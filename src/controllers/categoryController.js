const categoryService = require('../services/categoryService');
const auditService = require('../services/auditService');
const { ok, created } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const tree = asyncHandler(async (req, res) => ok(res, await categoryService.adminTree()));

const create = asyncHandler(async (req, res) => {
  const cat = await categoryService.create(req.body);
  auditService.log(req.user, 'create', 'category', cat._id, cat.path);
  created(res, cat, 'Category created');
});

const update = asyncHandler(async (req, res) => {
  const cat = await categoryService.update(req.params.id, req.body);
  auditService.log(req.user, 'update', 'category', cat._id, cat.path);
  ok(res, cat, 'Category updated');
});

const reorder = asyncHandler(async (req, res) => {
  await categoryService.reorder(req.body);
  ok(res, null, 'Order saved');
});

const move = asyncHandler(async (req, res) => {
  const cat = await categoryService.move(req.params.id, req.body);
  auditService.log(req.user, 'move', 'category', cat._id, cat.path);
  ok(res, cat, 'Category moved');
});

const remove = asyncHandler(async (req, res) => {
  await categoryService.remove(req.params.id);
  auditService.log(req.user, 'delete', 'category', req.params.id);
  ok(res, null, 'Category deleted');
});

module.exports = { tree, create, update, reorder, move, remove };
