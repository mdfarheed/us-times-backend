const redirectService = require('../services/redirectService');
const { ok, created } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => {
  const { items, meta } = await redirectService.list(req.query);
  ok(res, items, 'OK', meta);
});
const create = asyncHandler(async (req, res) => created(res, await redirectService.create(req.body), 'Redirect saved'));
const update = asyncHandler(async (req, res) => ok(res, await redirectService.update(req.params.id, req.body), 'Redirect updated'));
const remove = asyncHandler(async (req, res) => {
  await redirectService.remove(req.params.id);
  ok(res, null, 'Redirect deleted');
});
const importCsv = asyncHandler(async (req, res) => {
  const text = req.file ? req.file.buffer.toString('utf8') : req.body.csv;
  ok(res, await redirectService.importCsv(text), 'Import complete');
});

module.exports = { list, create, update, remove, importCsv };
