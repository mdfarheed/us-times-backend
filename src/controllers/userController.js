const userService = require('../services/userService');
const auditService = require('../services/auditService');
const { ok, created } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const list = asyncHandler(async (req, res) => ok(res, await userService.list()));
const create = asyncHandler(async (req, res) => {
  const user = await userService.create(req.body);
  auditService.log(req.user, 'create', 'user', user._id, user.email);
  created(res, user);
});
const update = asyncHandler(async (req, res) => {
  const user = await userService.update(req.params.id, req.body, req.user);
  auditService.log(req.user, 'update', 'user', user._id, user.email);
  ok(res, user, 'User updated');
});
const remove = asyncHandler(async (req, res) => {
  await userService.remove(req.params.id, req.user);
  auditService.log(req.user, 'delete', 'user', req.params.id);
  ok(res, null, 'User deleted');
});

module.exports = { list, create, update, remove };
