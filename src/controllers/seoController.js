const seoService = require('../services/seoService');
const settingService = require('../services/settingService');
const auditService = require('../services/auditService');
const { revalidateAsync } = require('../services/revalidateService');
const { ok } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const getSettings = asyncHandler(async (req, res) => ok(res, await settingService.getSettings()));
const updateSettings = asyncHandler(async (req, res) => {
  const s = await settingService.updateSettings(req.body);
  auditService.log(req.user, 'update', 'seo-settings');
  revalidateAsync({ paths: ['/'], tags: ['settings'] });
  ok(res, s, 'SEO settings saved');
});
const audit = asyncHandler(async (req, res) => ok(res, await seoService.audit()));
const auditLog = asyncHandler(async (req, res) => ok(res, await auditService.list(Number(req.query.limit) || 50)));

module.exports = { getSettings, updateSettings, audit, auditLog };
