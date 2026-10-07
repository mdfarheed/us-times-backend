const cacheService = require('../services/cacheService');

// Caches successful JSON GET responses and sets CDN-friendly headers.
const cacheResponse = (ttlSeconds = 60) => async (req, res, next) => {
  res.set('Cache-Control', `public, max-age=${Math.min(ttlSeconds, 60)}, s-maxage=${ttlSeconds}, stale-while-revalidate=${ttlSeconds * 5}`);
  const key = `public:${req.originalUrl}`;
  const hit = await cacheService.get(key);
  if (hit) {
    res.set('X-Cache', 'HIT');
    return res.status(200).json(hit);
  }
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 200 && body && body.success) cacheService.set(key, body, ttlSeconds);
    res.set('X-Cache', 'MISS');
    return json(body);
  };
  next();
};

module.exports = cacheResponse;
