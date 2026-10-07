const Category = require('../models/Category');
const Post = require('../models/Post');
const ApiError = require('../utils/apiError');
const slugify = require('../utils/slugify');
const buildTree = require('../utils/buildTree');
const cacheService = require('./cacheService');
const redirectService = require('./redirectService');
const { revalidateAsync } = require('./revalidateService');
const { CACHE_KEYS, POST_STATUS } = require('../constants');

async function computeLocation(parentId, slug) {
  if (!parentId) return { parent: null, ancestors: [], level: 0, path: slug };
  const parent = await Category.findById(parentId).lean();
  if (!parent) throw ApiError.badRequest('Parent category not found');
  return { parent: parent._id, ancestors: [...parent.ancestors, parent._id], level: parent.level + 1, path: `${parent.path}/${slug}` };
}

async function adminTree() {
  const [cats, counts] = await Promise.all([
    Category.find().sort({ level: 1, order: 1 }).lean(),
    Post.aggregate([{ $group: { _id: '$category', count: { $sum: 1 } } }]),
  ]);
  const countMap = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  return buildTree(cats.map((c) => ({ ...c, postCount: countMap[String(c._id)] || 0 })));
}

async function publicTree() {
  return cacheService.remember(CACHE_KEYS.TREE, 600, async () => {
    const cats = await Category.find({ isActive: true })
      .select('name slug path parent level order showInMenu color description')
      .sort({ level: 1, order: 1 })
      .lean();
    return buildTree(cats);
  });
}

async function assertSiblingFree(parent, slug, excludeId) {
  const exists = await Category.exists({ parent: parent || null, slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) });
  if (exists) throw ApiError.conflict(`A category with slug "${slug}" already exists at this level`);
}

async function create(data) {
  const slug = slugify(data.slug || data.name);
  const loc = await computeLocation(data.parent, slug);
  await assertSiblingFree(loc.parent, slug);
  const order = await Category.countDocuments({ parent: loc.parent });
  const cat = await Category.create({ ...data, slug, ...loc, order });
  afterChange([`/${cat.path}`]);
  return cat.toObject();
}

// Moves/renames a category; rewrites descendant paths and creates 301s for categories and published posts.
async function relocate(cat, parentId, slug) {
  const oldPath = cat.path;
  const loc = await computeLocation(parentId, slug);
  if (loc.path === oldPath) return [];
  await assertSiblingFree(loc.parent, slug, cat._id);
  const descendants = await Category.find({ ancestors: cat._id }).sort({ level: 1 });
  const catIds = [cat._id, ...descendants.map((d) => d._id)];
  const pathById = { [String(cat._id)]: oldPath };
  descendants.forEach((d) => { pathById[String(d._id)] = d.path; });
  const posts = await Post.find({ category: { $in: catIds }, status: POST_STATUS.PUBLISHED }).select('slug category').lean();

  Object.assign(cat, { slug, ...loc });
  await cat.save();
  const newPathById = { [String(cat._id)]: loc.path };
  for (const d of descendants) {
    const idx = d.ancestors.findIndex((a) => String(a) === String(cat._id));
    d.ancestors = [...loc.ancestors, cat._id, ...d.ancestors.slice(idx + 1)];
    d.level = d.ancestors.length;
    d.path = loc.path + d.path.slice(oldPath.length);
    newPathById[String(d._id)] = d.path;
    await d.save();
  }

  const changed = [];
  for (const id of Object.keys(pathById)) {
    await redirectService.addAuto(`/${pathById[id]}`, `/${newPathById[id]}`);
    changed.push(`/${pathById[id]}`, `/${newPathById[id]}`);
  }
  for (const p of posts) {
    const id = String(p.category);
    await redirectService.addAuto(`/${pathById[id]}/${p.slug}`, `/${newPathById[id]}/${p.slug}`);
    changed.push(`/${newPathById[id]}/${p.slug}`);
  }
  return changed;
}

async function update(id, data) {
  const cat = await Category.findById(id);
  if (!cat) throw ApiError.notFound('Category not found');
  const newSlug = data.slug !== undefined ? slugify(data.slug || data.name || cat.name) : cat.slug;
  const parentGiven = Object.prototype.hasOwnProperty.call(data, 'parent');
  const newParent = parentGiven ? data.parent || null : cat.parent;
  if (parentGiven && newParent) {
    if (String(newParent) === String(id)) throw ApiError.badRequest('A category cannot be its own parent');
    const p = await Category.findById(newParent).lean();
    if (p && p.ancestors.some((a) => String(a) === String(id))) throw ApiError.badRequest('Cannot move a category inside its own descendant');
  }
  let changed = [];
  if (newSlug !== cat.slug || String(newParent || '') !== String(cat.parent || '')) {
    changed = await relocate(cat, newParent, newSlug);
  }
  const { slug, parent, path, ancestors, level, ...rest } = data;
  Object.assign(cat, rest);
  await cat.save();
  afterChange([`/${cat.path}`, ...changed]);
  return cat.toObject();
}

async function move(id, { parent = null, position }) {
  const cat = await update(id, { parent });
  const siblings = await Category.find({ parent: cat.parent, _id: { $ne: cat._id } }).sort({ order: 1 }).select('_id').lean();
  const ids = siblings.map((s) => String(s._id));
  const pos = Number.isInteger(position) ? Math.max(0, Math.min(position, ids.length)) : ids.length;
  ids.splice(pos, 0, String(cat._id));
  await reorder({ ids });
  return cat;
}

async function reorder({ ids }) {
  await Category.bulkWrite(ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { $set: { order } } } })));
  afterChange([]);
}

async function remove(id) {
  const cat = await Category.findById(id).lean();
  if (!cat) throw ApiError.notFound('Category not found');
  const [children, posts] = await Promise.all([Category.countDocuments({ parent: id }), Post.countDocuments({ $or: [{ category: id }, { additionalCategories: id }] })]);
  if (children || posts) {
    throw ApiError.conflict(`Category has ${children} sub-categories and ${posts} posts. Move or reassign them first.`);
  }
  await Category.deleteOne({ _id: id });
  afterChange([`/${cat.path}`]);
}

async function descendantIds(id) {
  const kids = await Category.find({ ancestors: id }).select('_id').lean();
  return [id, ...kids.map((k) => k._id)];
}

function afterChange(paths) {
  cacheService.delPrefix(CACHE_KEYS.TREE);
  revalidateAsync({ paths, tags: ['categories'] });
}

module.exports = { adminTree, publicTree, create, update, move, reorder, remove, descendantIds };
