const uploadService = require('../services/uploadService');
const { ok, created } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const upload = asyncHandler(async (req, res) => created(res, await uploadService.uploadImage(req.file, req.user, req.body), 'Uploaded'));
const list = asyncHandler(async (req, res) => {
  const { items, meta } = await uploadService.list(req.query);
  ok(res, items, 'OK', { ...meta, cloudinaryConfigured: uploadService.isCloudinaryConfigured });
});
const update = asyncHandler(async (req, res) => ok(res, await uploadService.update(req.params.id, req.body), 'Media updated'));
const remove = asyncHandler(async (req, res) => {
  await uploadService.remove(req.params.id);
  ok(res, null, 'Media deleted');
});

module.exports = { upload, list, update, remove };
