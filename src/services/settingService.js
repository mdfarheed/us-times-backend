const SiteSetting = require('../models/SiteSetting');
const cacheService = require('./cacheService');
const { CACHE_KEYS } = require('../constants');
const slugify = require('../utils/slugify');
const sanitizeHtml = require('../utils/sanitizeHtml');

async function getSettings() {
  return cacheService.remember(CACHE_KEYS.SETTINGS, 300, async () => {
    let doc = await SiteSetting.findOne({ key: 'site' }).lean();
    if (!doc) doc = (await SiteSetting.create({ key: 'site' })).toObject();
    return doc;
  });
}

async function updateSettings(data) {
  const update = { ...data };
  delete update._id; delete update.key; delete update.createdAt; delete update.updatedAt;
  if (Array.isArray(update.pages)) {
    update.pages = update.pages.map((p) => ({ ...p, slug: slugify(p.slug || p.title), content: sanitizeHtml(p.content || '') }));
  }
  const doc = await SiteSetting.findOneAndUpdate({ key: 'site' }, { $set: update }, { returnDocument: 'after', upsert: true, runValidators: true }).lean();
  await cacheService.clearPublic();
  return doc;
}

// Public-safe subset (no internal flags).
async function getPublicSettings() {
  const s = await getSettings();
  const { siteName, tagline, logo, favicon, social, googleAnalyticsId, googleVerification, bingVerification, headerScripts, footerScripts, organization, defaultOgImage, defaultMetaDescription } = s;
  const pages = (s.pages || []).filter((p) => p.isPublished).map((p) => ({ title: p.title, slug: p.slug }));
  return { siteName, tagline, logo, favicon, social, googleAnalyticsId, googleVerification, bingVerification, headerScripts, footerScripts, organization, defaultOgImage, defaultMetaDescription, pages };
}

module.exports = { getSettings, updateSettings, getPublicSettings };
