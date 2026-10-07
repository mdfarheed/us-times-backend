const settingService = require('../services/settingService');
const auditService = require('../services/auditService');
const { revalidateAsync } = require('../services/revalidateService');
const { ok } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const get = asyncHandler(async (req, res) => ok(res, await settingService.getSettings()));
const update = asyncHandler(async (req, res) => {
  const s = await settingService.updateSettings(req.body);
  auditService.log(req.user, 'update', 'settings');
  revalidateAsync({ paths: ['/', ...(s.pages || []).map((p) => `/${p.slug}`)], tags: ['settings'] });
  ok(res, s, 'Settings saved');
});

module.exports = { get, update };
