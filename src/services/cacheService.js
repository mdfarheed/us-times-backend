const { getRedis, redisReady } = require('../config/redis');

const memory = new Map();

async function get(key) {
  if (redisReady()) {
    try {
      const v = await getRedis().get(key);
      return v ? JSON.parse(v) : null;
    } catch { /* fall through to memory */ }
  }
  const hit = memory.get(key);
  if (!hit) return null;
  if (hit.exp < Date.now()) { memory.delete(key); return null; }
  return hit.value;
}

async function set(key, value, ttlSeconds = 60) {
  if (redisReady()) {
    try { await getRedis().set(key, JSON.stringify(value), 'EX', ttlSeconds); return; } catch { /* memory */ }
  }
  if (memory.size > 5000) memory.delete(memory.keys().next().value);
  memory.set(key, { value, exp: Date.now() + ttlSeconds * 1000 });
}

async function delPrefix(prefix) {
  for (const k of memory.keys()) if (k.startsWith(prefix)) memory.delete(k);
  if (redisReady()) {
    try {
      const r = getRedis();
      let cursor = '0';
      do {
        const [next, keys] = await r.scan(cursor, 'MATCH', `${prefix}*`, 'COUNT', 200);
        cursor = next;
        if (keys.length) await r.del(...keys);
      } while (cursor !== '0');
    } catch { /* ignore */ }
  }
}

async function remember(key, ttlSeconds, fn) {
  const hit = await get(key);
  if (hit !== null) return hit;
  const value = await fn();
  await set(key, value, ttlSeconds);
  return value;
}

async function clearPublic() {
  await Promise.all([delPrefix('public:'), delPrefix('sitemap:'), delPrefix('rss:')]);
}

module.exports = { get, set, delPrefix, remember, clearPublic };
