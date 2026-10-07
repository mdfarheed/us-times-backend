const postService = require('../services/postService');
const { ok, created } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await postService.list(req.query, req.user);
  ok(res, items, 'OK', meta);
});
const stats = asyncHandler(async (req, res) => ok(res, await postService.stats()));
const linkSearch = asyncHandler(async (req, res) => ok(res, await postService.linkSearch(req.query.q)));
const getOne = asyncHandler(async (req, res) => ok(res, await postService.getById(req.params.id, req.user)));
const create = asyncHandler(async (req, res) => created(res, await postService.create(req.body, req.user), 'Post created'));
const update = asyncHandler(async (req, res) => ok(res, await postService.update(req.params.id, req.body, req.user, { autosave: req.query.autosave === '1' }), 'Post saved'));
const changeStatus = asyncHandler(async (req, res) => ok(res, await postService.changeStatus(req.params.id, req.body, req.user), 'Status updated'));
const remove = asyncHandler(async (req, res) => {
  await postService.remove(req.params.id, req.user);
  ok(res, null, 'Post deleted');
});
const revisions = asyncHandler(async (req, res) => ok(res, await postService.revisions(req.params.id, req.user)));
const restore = asyncHandler(async (req, res) => ok(res, await postService.restoreRevision(req.params.id, req.params.revId, req.user), 'Revision restored'));
const bulk = asyncHandler(async (req, res) => ok(res, await postService.bulk(req.body, req.user), 'Bulk action complete'));

module.exports = { list, stats, linkSearch, getOne, create, update, changeStatus, remove, revisions, restore, bulk };
