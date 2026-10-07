const Post = require('../models/Post');
const Category = require('../models/Category');
const Tag = require('../models/Tag');
const User = require('../models/User');
const ApiError = require('../utils/apiError');
const { postPath } = require('../utils/postUrl');
const { getPagination, paginationMeta } = require('../utils/pagination');
const { POST_STATUS, CACHE_KEYS } = require('../constants');
const cacheService = require('./cacheService');
const settingService = require('./settingService');
const categoryService = require('./categoryService');
const postService = require('./postService');
const seoService = require('./seoService');
const schema = require('./schemaService');
const redirectService = require('./redirectService');

const { LIST_FIELDS, CAT_POP, AUTHOR_POP, withUrl } = postService;
const PUBLISHED = { status: POST_STATUS.PUBLISHED };

const listPosts = (filter, { skip = 0, limit = 10, sort = { isPinned: -1, publishedAt: -1 } } = {}) => Post.find({ ...PUBLISHED, ...filter })
  .select(LIST_FIELDS).sort(sort).skip(skip).limit(limit).populate(CAT_POP).populate(AUTHOR_POP).lean().then((r) => r.map(withUrl));

async function categoryCrumbs(cat) {
  const ancestors = await Category.find({ _id: { $in: cat.ancestors } }).select('name path level').sort({ level: 1 }).lean();
  return [{ name: 'Home', path: '/' }, ...ancestors.map((a) => ({ name: a.name, path: `/${a.path}` })), { name: cat.name, path: `/${cat.path}` }];
}

async function home() {
  return cacheService.remember(CACHE_KEYS.HOME, 120, async () => {
    const s = await settingService.getSettings();
    const [breaking, featured, latest, trending, tree] = await Promise.all([
      listPosts({ isBreaking: true }, { limit: 8, sort: { publishedAt: -1 } }),
      listPosts({ $or: [{ isFeatured: true }, { isPinned: true }] }, { limit: 7 }),
      listPosts({}, { limit: 14, sort: { publishedAt: -1 } }),
      listPosts({ publishedAt: { $gte: new Date(Date.now() - 30 * 86400000) } }, { limit: 6, sort: { views: -1 } }),
      categoryService.publicTree(),
    ]);
    const sections = await Promise.all(tree.filter((c) => c.showInMenu).slice(0, 8).map(async (c) => ({
      category: { _id: c._id, name: c.name, path: c.path, color: c.color, children: c.children.map((k) => ({ name: k.name, path: k.path })) },
      posts: await listPosts({ category: { $in: await categoryService.descendantIds(c._id) } }, { limit: 5, sort: { publishedAt: -1 } }),
    })));
    const title = s.tagline ? `${s.siteName} — ${s.tagline}` : s.siteName;
    return {
      breaking, featured, latest, trending, sections: sections.filter((x) => x.posts.length),
      seo: seoService.buildMeta({ absoluteTitle: title, title: s.siteName, description: s.defaultMetaDescription || s.tagline, path: '/' }, s),
      schema: [schema.organization(s), schema.website(s)],
    };
  });
}

async function categoryPage(cat, query) {
  const s = await settingService.getSettings();
  const { page, limit, skip } = getPagination(query, 12, 50);
  const ids = await categoryService.descendantIds(cat._id);
  const filter = { $or: [{ category: { $in: ids } }, { additionalCategories: { $in: ids } }] };
  const [children, featured, posts, total, breadcrumbs] = await Promise.all([
    Category.find({ parent: cat._id, isActive: true }).select('name slug path').sort({ order: 1 }).lean(),
    page === 1 ? listPosts({ ...filter, isFeatured: true }, { limit: 3 }) : [],
    listPosts(filter, { skip, limit }),
    Post.countDocuments({ ...PUBLISHED, ...filter }),
    categoryCrumbs(cat),
  ]);
  const meta = paginationMeta(page, limit, total);
  const path = `/${cat.path}`;
  return {
    type: 'category',
    category: cat, children, featured, posts, breadcrumbs, pagination: meta,
    seo: seoService.buildMeta({ title: cat.seo?.metaTitle || `${cat.name} News`, description: cat.seo?.metaDescription || cat.description, path, canonical: cat.seo?.canonicalUrl, image: cat.seo?.ogImage?.url ? cat.seo.ogImage : cat.image, noindex: cat.seo?.noindex, page, totalPages: meta.pages }, s),
    schema: [schema.collectionPage(cat, posts, path), schema.breadcrumb(breadcrumbs)],
    rss: `/rss/category/${cat.path}`,
  };
}

async function postPage(post) {
  const s = await settingService.getSettings();
  const url = postPath(post);
  const crumbs = await categoryCrumbs(post.category);
  const breadcrumbs = [...crumbs, { name: post.title, path: url }];
  const [related, prev, next] = await Promise.all([
    postService.related(post._id, 4),
    Post.findOne({ ...PUBLISHED, category: post.category._id, publishedAt: { $lt: post.publishedAt } }).select('title slug category').sort({ publishedAt: -1 }).populate('category', 'path').lean(),
    Post.findOne({ ...PUBLISHED, category: post.category._id, publishedAt: { $gt: post.publishedAt } }).select('title slug category').sort({ publishedAt: 1 }).populate('category', 'path').lean(),
  ]);
  const seo = post.seo || {};
  const { revisions, contentJson, ...clean } = post;
  return {
    type: 'post',
    post: { ...clean, url },
    breadcrumbs,
    related,
    prev: prev ? withUrl(prev) : null,
    next: next ? withUrl(next) : null,
    seo: seoService.buildMeta({
      title: seo.metaTitle || post.title, description: seo.metaDescription || post.excerpt, path: url, canonical: seo.canonicalUrl,
      image: seo.ogImage?.url ? seo.ogImage : post.featuredImage, type: 'article', noindex: seo.noindex, nofollow: seo.nofollow,
      publishedTime: post.publishedAt, modifiedTime: post.updatedAt, authors: [post.author?.name], section: post.category?.name,
      tags: (post.tags || []).map((t) => t.name), twitterCard: seo.twitterCard, ogTitle: seo.ogTitle, ogDescription: seo.ogDescription,
    }, s),
    schema: [schema.article(post, url, s), schema.breadcrumb(breadcrumbs), schema.faq(seo.faq)].filter(Boolean),
  };
}

// Resolves any hierarchical URL to a category, a post, a static page or a redirect.
async function resolve(rawPath, query) {
  const path = String(rawPath || '').replace(/^\/+|\/+$/g, '').toLowerCase();
  if (!path) throw ApiError.notFound('Not found');
  const key = `${CACHE_KEYS.PUBLIC}resolve:${path}:${query.page || 1}`;
  return cacheService.remember(key, 120, async () => {
    const segs = path.split('/');
    if (segs.length >= 2) {
      const slug = segs[segs.length - 1];
      const catPath = segs.slice(0, -1).join('/');
      const post = await Post.findOne({ slug, ...PUBLISHED }).select('-revisions')
        .populate({ path: 'category', select: 'name slug path ancestors color' }).populate({ path: 'author', select: 'name slug avatar bio jobTitle social' })
        .populate('coAuthors', 'name slug avatar').populate('tags', 'name slug').lean();
      if (post && post.category) {
        if (post.category.path === catPath) return postPage(post);
        redirectService.addAuto(`/${path}`, postPath(post));
        return { type: 'redirect', to: postPath(post), statusCode: 301 };
      }
    }
    const cat = await Category.findOne({ path, isActive: true }).lean();
    if (cat) return categoryPage(cat, query);
    if (segs.length === 1) {
      const s = await settingService.getSettings();
      const page = (s.pages || []).find((p) => p.slug === path && p.isPublished);
      if (page) {
        return {
          type: 'page', page,
          breadcrumbs: [{ name: 'Home', path: '/' }, { name: page.title, path: `/${page.slug}` }],
          seo: seoService.buildMeta({ title: page.title, description: page.metaDescription, path: `/${page.slug}` }, s),
          schema: [schema.breadcrumb([{ name: 'Home', path: '/' }, { name: page.title, path: `/${page.slug}` }])],
        };
      }
    }
    throw ApiError.notFound('Page not found');
  });
}

async function tagPage(slug, query) {
  const s = await settingService.getSettings();
  const tag = await Tag.findOne({ slug }).lean();
  if (!tag) throw ApiError.notFound('Tag not found');
  const { page, limit, skip } = getPagination(query, 12, 50);
  const [posts, total] = await Promise.all([listPosts({ tags: tag._id }, { skip, limit, sort: { publishedAt: -1 } }), Post.countDocuments({ ...PUBLISHED, tags: tag._id })]);
  const meta = paginationMeta(page, limit, total);
  const breadcrumbs = [{ name: 'Home', path: '/' }, { name: `#${tag.name}`, path: `/tag/${tag.slug}` }];
  const thin = total < (s.tagNoindexThreshold || 3);
  return {
    tag, posts, breadcrumbs, pagination: meta,
    seo: seoService.buildMeta({ title: tag.seo?.metaTitle || `${tag.name}: Latest News & Updates`, description: tag.seo?.metaDescription || tag.description || `All stories tagged ${tag.name}.`, path: `/tag/${tag.slug}`, noindex: tag.seo?.noindex || thin, page, totalPages: meta.pages }, s),
    schema: [schema.breadcrumb(breadcrumbs)],
  };
}

async function authorPage(slug, query) {
  const s = await settingService.getSettings();
  const user = await User.findOne({ slug, isActive: true }).select('name slug avatar bio jobTitle social seo createdAt').lean();
  if (!user) throw ApiError.notFound('Author not found');
  const { page, limit, skip } = getPagination(query, 12, 50);
  const [posts, total] = await Promise.all([listPosts({ author: user._id }, { skip, limit, sort: { publishedAt: -1 } }), Post.countDocuments({ ...PUBLISHED, author: user._id })]);
  const meta = paginationMeta(page, limit, total);
  const breadcrumbs = [{ name: 'Home', path: '/' }, { name: user.name, path: `/author/${user.slug}` }];
  return {
    author: user, posts, breadcrumbs, pagination: meta,
    seo: seoService.buildMeta({ title: user.seo?.metaTitle || `${user.name}${user.jobTitle ? `, ${user.jobTitle}` : ''}`, description: user.seo?.metaDescription || user.bio, path: `/author/${user.slug}`, image: user.avatar, type: 'profile', noindex: user.seo?.noindex, page, totalPages: meta.pages }, s),
    schema: [schema.person(user), schema.breadcrumb(breadcrumbs)],
    rss: `/rss/author/${user.slug}`,
  };
}

async function search(query) {
  const q = String(query.q || '').trim().slice(0, 100);
  const { page, limit, skip } = getPagination(query, 12, 30);
  if (!q) return { q, posts: [], pagination: paginationMeta(page, limit, 0) };
  const filter = { ...PUBLISHED, $text: { $search: q } };
  const [posts, total] = await Promise.all([
    Post.find(filter, { score: { $meta: 'textScore' } }).select(LIST_FIELDS).sort({ score: { $meta: 'textScore' } }).skip(skip).limit(limit).populate(CAT_POP).populate(AUTHOR_POP).lean(),
    Post.countDocuments(filter),
  ]);
  return { q, posts: posts.map(withUrl), pagination: paginationMeta(page, limit, total) };
}

async function latest(limit = 6) {
  return listPosts({}, { limit, sort: { publishedAt: -1 } });
}

async function addView(id) {
  if (postService.isValidId(id)) await Post.updateOne({ _id: id, ...PUBLISHED }, { $inc: { views: 1 } });
}

async function staticPaths() {
  const posts = await Post.find(PUBLISHED).select('slug category').sort({ publishedAt: -1 }).limit(200).populate('category', 'path').lean();
  const cats = await Category.find({ isActive: true }).select('path').lean();
  return { posts: posts.map(postPath), categories: cats.map((c) => `/${c.path}`) };
}

module.exports = { home, resolve, tagPage, authorPage, search, latest, addView, staticPaths };
