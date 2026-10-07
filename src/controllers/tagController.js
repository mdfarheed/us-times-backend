const tagService = require('../services/tagService');
const { ok, created } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => ok(res, await tagService.list(req.query)));
const create = asyncHandler(async (req, res) => created(res, await tagService.create(req.body), 'Tag saved'));
const update = asyncHandler(async (req, res) => ok(res, await tagService.update(req.params.id, req.body), 'Tag updated'));
const remove = asyncHandler(async (req, res) => {
  await tagService.remove(req.params.id);
  ok(res, null, 'Tag deleted');
});

module.exports = { list, create, update, remove };
