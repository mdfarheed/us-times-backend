const router = require('express').Router();
const c = require('../controllers/publicController');
const cache = require('../middleware/cacheMiddleware');
const { searchLimiter } = require('../middleware/rateLimitMiddleware');

router.get('/home', cache(120), c.home);
router.get('/categories/tree', cache(600), c.tree);
router.get('/settings', cache(300), c.settings);
router.get('/resolve/*', cache(120), c.resolve);
router.get('/category/*', cache(120), c.resolve);
router.get('/posts/*', cache(120), c.resolve);
router.get('/tags/:slug', cache(300), c.tag);
router.get('/authors/:slug', cache(300), c.author);
router.get('/search', searchLimiter, c.search);
router.get('/latest', cache(120), c.latest);
router.get('/related/:postId', cache(300), c.related);
router.get('/static-paths', cache(300), c.staticPaths);
router.post('/views/:id', c.view);
router.get('/sitemap/:name', c.sitemap);
router.get('/robots', c.robots);
router.get('/rss/global', c.rssGlobal);
router.get('/rss/category/*', c.rssCategory);
router.get('/rss/author/:slug', c.rssAuthor);
router.get('/redirects', c.redirects);
router.post('/redirects/hit', c.redirectHit);
router.get('/indexnow-key', c.indexNowKey);

module.exports = router;
