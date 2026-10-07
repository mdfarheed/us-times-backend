const { cloudinary, isCloudinaryConfigured } = require('../config/cloudinary');
const env = require('../config/env');
const Media = require('../models/Media');
const ApiError = require('../utils/apiError');
const { UPLOAD } = require('../constants');
const { getPagination, paginationMeta } = require('../utils/pagination');

function assertConfigured() {
  if (!isCloudinaryConfigured) {
    throw new ApiError(503, 'Cloudinary is not configured. Add CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY and CLOUDINARY_API_SECRET to backend .env');
  }
}

// Streams the in-memory buffer to Cloudinary. Nothing touches local disk.
function streamToCloudinary(buffer, folder) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream({ folder, resource_type: 'image' }, (err, result) => (err ? reject(err) : resolve(result)));
    stream.end(buffer);
  });
}

async function uploadImage(file, user, meta = {}) {
  assertConfigured();
  if (!file) throw ApiError.badRequest('No file provided');
  const result = await streamToCloudinary(file.buffer, `${env.cloudinary.folder}/${meta.folder || 'media'}`);
  if (result.width > UPLOAD.MAX_DIMENSION || result.height > UPLOAD.MAX_DIMENSION) {
    await cloudinary.uploader.destroy(result.public_id).catch(() => {});
    throw ApiError.badRequest(`Image dimensions exceed ${UPLOAD.MAX_DIMENSION}px`);
  }
  const media = await Media.create({
    url: result.secure_url,
    publicId: result.public_id,
    width: result.width,
    height: result.height,
    size: result.bytes,
    mimeType: file.mimetype,
    alt: meta.alt || '',
    caption: meta.caption || '',
    credit: meta.credit || '',
    uploadedBy: user._id,
  });
  return media.toObject();
}

async function list(query) {
  const { page, limit, skip } = getPagination(query, 40);
  const filter = query.search ? { $or: [{ alt: new RegExp(query.search, 'i') }, { caption: new RegExp(query.search, 'i') }, { publicId: new RegExp(query.search, 'i') }] } : {};
  const [items, total] = await Promise.all([
    Media.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).populate('uploadedBy', 'name').lean(),
    Media.countDocuments(filter),
  ]);
  return { items, meta: paginationMeta(page, limit, total) };
}

async function update(id, { alt, caption, credit }) {
  const doc = await Media.findByIdAndUpdate(id, { $set: { alt, caption, credit } }, { returnDocument: 'after', omitUndefined: true }).lean();
  if (!doc) throw ApiError.notFound('Media not found');
  return doc;
}

async function remove(id) {
  const doc = await Media.findById(id);
  if (!doc) throw ApiError.notFound('Media not found');
  if (isCloudinaryConfigured) await cloudinary.uploader.destroy(doc.publicId).catch(() => {});
  await doc.deleteOne();
}

module.exports = { uploadImage, list, update, remove, isCloudinaryConfigured };
