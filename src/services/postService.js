const mongoose = require('mongoose');
const Post = require('../models/Post');
const Category = require('../models/Category');
const ApiError = require('../utils/apiError');
const slugify = require('../utils/slugify');
const sanitizeHtml = require('../utils/sanitizeHtml');
const buildToc = require('../utils/toc');
const excerptOf = require('../utils/excerpt');
const { readingTime } = require('../utils/readingTime');
const { postPath, absoluteUrl } = require('../utils/postUrl');
const { getPagination, paginationMeta } = require('../utils/pagination');
const { POST_STATUS, ROLES, MAX_REVISIONS } = require('../constants');
const categoryService = require('./categoryService');
const redirectService = require('./redirectService');
const settingService = require('./settingService');
const auditService = require('./auditService');
const indexNowService = require('./indexNowService');
const { revalidateAsync } = require('./revalidateService');

const LIST_FIELDS = 'title slug subtitle excerpt featuredImage category author type status publishedAt scheduledAt updatedAt createdAt readingTime wordCount views isFeatured isBreaking isPinned seo.metaDescription seo.focusKeyword';
const CAT_POP = { path: 'category', select: 'name slug path color ancestors' };
const AUTHOR_POP = { path: 'author', select: 'name slug avatar' };

const withUrl = (p) => ({ ...p, url: postPath(p) });
const isStaff = (user) => [ROLES.SUPER_ADMIN, ROLES.EDITOR].includes(user.role);

function assertCanEdit(post, user) {
  if (isStaff(user)) return;
  if (String(post.author?._id || post.author) !== String(user._id)) throw ApiError.forbidden('Authors can only edit their own posts');
}

async function uniqueSlug(base, excludeId) {
  let slug = slugify(base);
  let i = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await Post.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) slug = `${slugify(base)}-${i++}`;
  return slug;
}

function processContent(html) {
  const { html: withIds, toc } = buildToc(sanitizeHtml(html));
  const rt = readingTime(withIds);
  return { content: withIds, toc, wordCount: rt.words, readingTime: rt.minutes };
}

async function applyStatus(doc, status, user, scheduledAt) {
  if (!status) return;
  const settings = await settingService.getSettings();
  const publishing = [POST_STATUS.PUBLISHED, POST_STATUS.SCHEDULED].includes(status);
  if (user.role === ROLES.AUTHOR) {
    if (status === POST_STATUS.ARCHIVED) throw ApiError.forbidden('Authors cannot archive posts');
    if (publishing && settings.reviewMode) throw ApiError.forbidden('Review mode is on: submit the post for review instead');
  }
  if (status === POST_STATUS.SCHEDULED) {
    const when = new Date(scheduledAt || doc.scheduledAt);
    if (!scheduledAt && !doc.scheduledAt) throw ApiError.badRequest('scheduledAt is required to schedule a post');
    if (when <= new Date()) throw ApiError.badRequest('Scheduled date must be in the future');
    doc.scheduledAt = when;
    doc.publishedAt = when;
  }
  if (status === POST_STATUS.PUBLISHED) {
    if (doc.status === POST_STATUS.SCHEDULED || !doc.publishedAt) doc.publishedAt = new Date();
    doc.scheduledAt = undefined;
  }
  doc.status = status;
}

async function list(query, user) {
  const { page, limit, skip } = getPagination(query, 20);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.type) filter.type = query.type;
  if (query.category) filter.category = { $in: await categoryService.descendantIds(query.category) };
  if (query.author) filter.author = query.author;
  if (query.tag) filter.tags = query.tag;
  if (query.search) filter.title = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  if (query.dateFrom || query.dateTo) {
    filter.createdAt = {};
    if (query.dateFrom) filter.createdAt.$gte = new Date(query.dateFrom);
    if (query.dateTo) filter.createdAt.$lte = new Date(query.dateTo);
  }
  if (user.role === ROLES.AUTHOR) filter.author = user._id;
  const [items, total] = await Promise.all([
    Post.find(filter).select(LIST_FIELDS).sort({ updatedAt: -1 }).skip(skip).limit(limit).populate(CAT_POP).populate(AUTHOR_POP).lean(),
    Post.countDocuments(filter),
  ]);
  return { items: items.map(withUrl), meta: paginationMeta(page, limit, total) };
}

async function getById(id, user) {
  const post = await Post.findById(id).select('-revisions').populate(CAT_POP).populate(AUTHOR_POP).populate('tags', 'name slug').lean();
  if (!post) throw ApiError.notFound('Post not found');
  assertCanEdit(post, user);
  return withUrl(post);
}

function revisionOf(doc, user, note) {
  return { title: doc.title, content: doc.content, contentJson: doc.contentJson, editor: user._id, editorName: user.name, note, createdAt: new Date() };
}

async function create(data, user) {
  if (!(await Category.exists({ _id: data.category }))) throw ApiError.badRequest('Category not found');
  const doc = new Post({ ...data, status: POST_STATUS.DRAFT, author: data.author && isStaff(user) ? data.author : user._id, lastEditedBy: user._id });
  doc.slug = await uniqueSlug(data.slug || data.title);
  Object.assign(doc, processContent(data.content || ''));
  if (!data.excerpt) doc.excerpt = excerptOf(doc.content);
  await applyStatus(doc, data.status || POST_STATUS.DRAFT, user, data.scheduledAt);
  doc.revisions.push(revisionOf(doc, user, 'Created'));
  await doc.save();
  auditService.log(user, 'create', 'post', doc._id, doc.title);
  if (doc.status === POST_STATUS.PUBLISHED) await afterPublishChange(doc._id);
  return getById(doc._id, user);
}

async function update(id, data, user, { autosave = false } = {}) {
  const doc = await Post.findById(id).populate('category', 'path');
  if (!doc) throw ApiError.notFound('Post not found');
  assertCanEdit(doc, user);
  const wasPublished = doc.status === POST_STATUS.PUBLISHED;
  const oldUrl = postPath(doc);
  const prevStatus = doc.status;

  const { status, scheduledAt, slug, content, revisions, author, ...rest } = data;
  if (rest.category && !(await Category.exists({ _id: rest.category }))) throw ApiError.badRequest('Category not found');
  Object.assign(doc, rest);
  if (author && isStaff(user)) doc.author = author;
  if (slug !== undefined && slugify(slug || doc.title) !== doc.slug) doc.slug = await uniqueSlug(slug || doc.title, doc._id);
  if (content !== undefined) {
    Object.assign(doc, processContent(content));
    if (!data.excerpt && !doc.excerpt) doc.excerpt = excerptOf(doc.content);
  }
  if (scheduledAt !== undefined && status !== POST_STATUS.SCHEDULED) doc.scheduledAt = scheduledAt || undefined;
  await applyStatus(doc, status, user, scheduledAt);
  doc.lastEditedBy = user._id;
  if (!autosave) {
    doc.revisions.push(revisionOf(doc, user, status && status !== prevStatus ? `Status: ${status}` : 'Saved'));
    if (doc.revisions.length > MAX_REVISIONS) doc.revisions = doc.revisions.slice(-MAX_REVISIONS);
  }
  await doc.save();
  await doc.populate('category', 'path');
  const newUrl = postPath(doc);
  if (wasPublished && oldUrl !== newUrl) await redirectService.addAuto(oldUrl, newUrl);
  if (!autosave) auditService.log(user, status && status !== prevStatus ? `status:${status}` : 'update', 'post', doc._id, doc.title);
  if (wasPublished || doc.status === POST_STATUS.PUBLISHED) await afterPublishChange(doc._id, [oldUrl]);
  return getById(doc._id, user);
}

async function changeStatus(id, { status, scheduledAt }, user) {
  if (user.role === ROLES.AUTHOR) return update(id, { status, scheduledAt }, user);
  return update(id, { status, scheduledAt }, user);
}

async function remove(id, user) {
  const doc = await Post.findById(id).populate('category', 'path');
  if (!doc) throw ApiError.notFound('Post not found');
  assertCanEdit(doc, user);
  if (user.role === ROLES.AUTHOR && doc.status === POST_STATUS.PUBLISHED) throw ApiError.forbidden('Authors cannot delete published posts');
  const url = postPath(doc);
  await doc.deleteOne();
  auditService.log(user, 'delete', 'post', id, doc.title);
  revalidateAsync({ paths: [url, `/${doc.category?.path || ''}`] });
}

async function revisions(id, user) {
  const doc = await Post.findById(id).select('revisions author').lean();
  if (!doc) throw ApiError.notFound('Post not found');
  assertCanEdit(doc, user);
  return [...doc.revisions].reverse().map((r) => ({ ...r, wordCount: readingTime(r.content || '').words }));
}

async function restoreRevision(id, revId, user) {
  const doc = await Post.findById(id).select('revisions author').lean();
  if (!doc) throw ApiError.notFound('Post not found');
  const rev = doc.revisions.find((r) => String(r._id) === String(revId));
  if (!rev) throw ApiError.notFound('Revision not found');
  return update(id, { title: rev.title, content: rev.content, contentJson: rev.contentJson }, user);
}

async function bulk({ action, ids, categoryId }, user) {
  const results = { ok: 0, failed: [] };
  for (const id of ids) {
    try {
      if (action === 'publish') await update(id, { status: POST_STATUS.PUBLISHED }, user);
      else if (action === 'unpublish') await update(id, { status: POST_STATUS.DRAFT }, user);
      else if (action === 'archive') await update(id, { status: POST_STATUS.ARCHIVED }, user);
      else if (action === 'move') await update(id, { category: categoryId }, user);
      else if (action === 'delete') await remove(id, user);
      results.ok += 1;
    } catch (e) { results.failed.push({ id, message: e.message }); }
  }
  return results;
}

async function linkSearch(q) {
  const filter = { status: POST_STATUS.PUBLISHED };
  if (q) filter.title = new RegExp(q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
  const items = await Post.find(filter).select('title slug category publishedAt').sort({ publishedAt: -1 }).limit(10).populate('category', 'path name').lean();
  return items.map((p) => ({ _id: p._id, title: p.title, url: postPath(p), category: p.category?.name }));
}

async function related(postId, limit = 4) {
  const post = await Post.findById(postId).select('category tags').lean();
  if (!post) return [];
  const candidates = await Post.find({ _id: { $ne: post._id }, status: POST_STATUS.PUBLISHED, $or: [{ category: post.category }, { tags: { $in: post.tags } }] })
    .select(`${LIST_FIELDS} tags`).sort({ publishedAt: -1 }).limit(30).populate(CAT_POP).populate(AUTHOR_POP).lean();
  const tagSet = new Set(post.tags.map(String));
  const score = (p) => p.tags.filter((t) => tagSet.has(String(t))).length * 2 + (String(p.category?._id) === String(post.category) ? 1 : 0);
  return candidates.sort((a, b) => score(b) - score(a)).slice(0, limit).map(withUrl);
}

// Purges caches, revalidates ISR pages and pings IndexNow after any published content change.
async function afterPublishChange(id, extraPaths = []) {
  const p = await Post.findById(id).select('slug category tags status author').populate('category', 'path').populate('tags', 'slug').populate('author', 'slug').lean();
  if (!p) return;
  const url = postPath(p);
  const segs = (p.category?.path || '').split('/');
  const catPaths = segs.map((_, i) => `/${segs.slice(0, i + 1).join('/')}`);
  const paths = [url, ...extraPaths, ...catPaths, ...p.tags.map((t) => `/tag/${t.slug}`), `/author/${p.author?.slug}`];
  revalidateAsync({ paths, tags: ['posts', 'sitemap', 'rss'] });
  if (p.status === POST_STATUS.PUBLISHED) indexNowService.ping([absoluteUrl(url)]);
}

async function publishDue() {
  const due = await Post.find({ status: POST_STATUS.SCHEDULED, scheduledAt: { $lte: new Date() } }).select('_id title').lean();
  for (const p of due) {
    await Post.updateOne({ _id: p._id }, { $set: { status: POST_STATUS.PUBLISHED, publishedAt: new Date() }, $unset: { scheduledAt: 1 } });
    auditService.log(null, 'auto-publish', 'post', p._id, p.title);
    await afterPublishChange(p._id);
  }
  return due.length;
}

async function stats() {
  const [byStatus, totalViews, recent] = await Promise.all([
    Post.aggregate([{ $group: { _id: '$status', count: { $sum: 1 } } }]),
    Post.aggregate([{ $group: { _id: null, views: { $sum: '$views' }, words: { $sum: '$wordCount' } } }]),
    Post.find().select(LIST_FIELDS).sort({ updatedAt: -1 }).limit(8).populate(CAT_POP).populate(AUTHOR_POP).lean(),
  ]);
  return { byStatus: Object.fromEntries(byStatus.map((s) => [s._id, s.count])), views: totalViews[0]?.views || 0, words: totalViews[0]?.words || 0, recent: recent.map(withUrl) };
}

const isValidId = (id) => mongoose.isValidObjectId(id);

module.exports = { list, getById, create, update, changeStatus, remove, revisions, restoreRevision, bulk, linkSearch, related, publishDue, stats, LIST_FIELDS, CAT_POP, AUTHOR_POP, withUrl, isValidId };
