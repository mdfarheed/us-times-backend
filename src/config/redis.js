const env = require('./env');

let client = null;

function getRedis() {
  if (!env.redisUrl) return null;
  if (client) return client;
  const Redis = require('ioredis');
  client = new Redis(env.redisUrl, { maxRetriesPerRequest: 1, lazyConnect: false, enableOfflineQueue: false });
  client.on('error', (e) => console.warn('[redis] unavailable, using memory cache:', e.message));
  return client;
}

function redisReady() {
  return Boolean(client && client.status === 'ready');
}

module.exports = { getRedis, redisReady };
