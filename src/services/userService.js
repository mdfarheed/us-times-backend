const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Post = require('../models/Post');
const ApiError = require('../utils/apiError');
const slugify = require('../utils/slugify');
const { ROLES } = require('../constants');

async function uniqueSlug(name, excludeId) {
  let slug = slugify(name);
  let i = 2;
  // eslint-disable-next-line no-await-in-loop
  while (await User.exists({ slug, ...(excludeId ? { _id: { $ne: excludeId } } : {}) })) slug = `${slugify(name)}-${i++}`;
  return slug;
}

async function list() {
  const [users, counts] = await Promise.all([
    User.find().sort({ createdAt: 1 }).lean(),
    Post.aggregate([{ $group: { _id: '$author', count: { $sum: 1 } } }]),
  ]);
  const map = Object.fromEntries(counts.map((c) => [String(c._id), c.count]));
  return users.map((u) => ({ ...u, postCount: map[String(u._id)] || 0 }));
}

async function create(data) {
  if (await User.exists({ email: data.email.toLowerCase() })) throw ApiError.conflict('Email already in use');
  const user = await User.create({ ...data, password: await bcrypt.hash(data.password, 12), slug: await uniqueSlug(data.slug || data.name) });
  const { password, ...rest } = user.toObject();
  return rest;
}

async function update(id, data, actor) {
  const user = await User.findById(id);
  if (!user) throw ApiError.notFound('User not found');
  const self = String(actor._id) === String(id);
  if (actor.role !== ROLES.SUPER_ADMIN && !self) throw ApiError.forbidden();
  if (actor.role !== ROLES.SUPER_ADMIN) { delete data.role; delete data.isActive; }
  if (self && data.role && data.role !== ROLES.SUPER_ADMIN && user.role === ROLES.SUPER_ADMIN) throw ApiError.badRequest('You cannot demote yourself');
  if (data.password) data.password = await bcrypt.hash(data.password, 12);
  else delete data.password;
  if (data.slug !== undefined) data.slug = await uniqueSlug(data.slug || data.name || user.name, id);
  Object.assign(user, data);
  await user.save();
  const { password, ...rest } = user.toObject();
  return rest;
}

async function remove(id, actor) {
  if (String(actor._id) === String(id)) throw ApiError.badRequest('You cannot delete yourself');
  if (await Post.exists({ author: id })) throw ApiError.conflict('User has posts. Deactivate the account or reassign posts first.');
  const res = await User.deleteOne({ _id: id });
  if (!res.deletedCount) throw ApiError.notFound('User not found');
}

module.exports = { list, create, update, remove };
