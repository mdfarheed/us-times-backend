const env = require('../config/env');
const cacheService = require('./cacheService');

// Clears API cache and triggers Next.js on-demand ISR for the affected paths.
async function revalidate({ paths = [], tags = [] } = {}) {
  await cacheService.clearPublic();
  if (!env.clientInternalUrl || !env.revalidateSecret) return;
  const unique = [...new Set(['/', ...paths])];
  try {
    await fetch(`${env.clientInternalUrl}/api/revalidate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-revalidate-secret': env.revalidateSecret },
      body: JSON.stringify({ paths: unique, tags: [...new Set(['public', ...tags])] }),
      signal: AbortSignal.timeout(5000),
    });
  } catch (e) {
    console.warn('[revalidate] failed:', e.message);
  }
}

const revalidateAsync = (opts) => { revalidate(opts).catch(() => {}); };

module.exports = { revalidate, revalidateAsync };
