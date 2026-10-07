const router = require('express').Router();

router.get('/health', (req, res) => res.json({ success: true, message: 'OK', data: { uptime: process.uptime() } }));
router.use('/auth', require('./authRoutes'));
router.use('/users', require('./userRoutes'));
router.use('/categories', require('./categoryRoutes'));
router.use('/posts', require('./postRoutes'));
router.use('/tags', require('./tagRoutes'));
router.use('/media', require('./mediaRoutes'));
router.use('/seo', require('./seoRoutes'));
router.use('/redirects', require('./redirectRoutes'));
router.use('/settings', require('./settingRoutes'));
router.use('/public', require('./publicRoutes'));

module.exports = router;
