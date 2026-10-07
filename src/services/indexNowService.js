const env = require('../config/env');

// Notifies Bing/Yandex/Seznam (IndexNow) about new or updated URLs.
// Google retired its sitemap ping endpoint in 2023; it discovers updates via the sitemap lastmod.
async function ping(urls = []) {
  if (!env.indexNowKey || !urls.length || /localhost|preview\.emergentagent/.test(env.siteUrl)) return;
  const host = new URL(env.siteUrl).host;
  try {
    await fetch('https://api.indexnow.org/indexnow', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json; charset=utf-8' },
      body: JSON.stringify({ host, key: env.indexNowKey, keyLocation: `${env.siteUrl}/api/public/indexnow-key`, urlList: urls }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    console.warn('[indexnow] ping failed:', e.message);
  }
}

module.exports = { ping };
