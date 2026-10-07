const Tag = require('../models/Tag');
const Post = require('../models/Post');
const ApiError = require('../utils/apiError');
const slugify = require('../utils/slugify');
const { revalidateAsync } = require('./revalidateService');

async function list(query = {}) {
  const filter = query.search ? { name: new RegExp(query.search, 'i') } : {};
  const [tags, counts] = await Promise.all([
    Tag.find(filter).sort({ name: 1 }).limit(Number(query.limit) || 500).lean(),
    Post.aggregate([{ $unwind: '$tags' }, { $group: { _id: '$tags', count: { $sum: 1 } } }]),
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  return tags.map((t) => ({ ...t, postCount: map[String(t._id)] || 0 }));
}

async function create(data) {
  const slug = slugify(data.slug || data.name);
  const existing = await Tag.findOne({ slug }).lean();
  if (existing) return existing;
  return (await Tag.create({ ...data, slug })).toObject();
}

async function update(id, data) {
  if (data.slug !== undefined || data.name) data.slug = slugify(data.slug || data.name);
  const tag = await Tag.findByIdAndUpdate(id, data, { returnDocument: 'after', runValidators: true }).lean();
  if (!tag) throw ApiError.notFound('Tag not found');
  revalidateAsync({ paths: [`/tag/${tag.slug}`] });
  return tag;
}

async function remove(id) {
  const tag = await Tag.findByIdAndDelete(id);
  if (!tag) throw ApiError.notFound('Tag not found');
  await Post.updateMany({ tags: id }, { $pull: { tags: id } });
}

module.exports = { list, create, update, remove };
