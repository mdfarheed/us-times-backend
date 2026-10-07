const router = require('express').Router();
const c = require('../controllers/authController');
const validate = require('../middleware/validateMiddleware');
const { protect } = require('../middleware/authMiddleware');
const { loginLimiter } = require('../middleware/rateLimitMiddleware');
const v = require('../validators/authValidator');

router.post('/login', loginLimiter, validate(v.loginSchema), c.login);
router.post('/logout', c.logout);
router.get('/me', protect, c.me);
router.post('/forgot-password', loginLimiter, validate(v.forgotSchema), c.forgotPassword);
router.post('/reset-password', loginLimiter, validate(v.resetSchema), c.resetPassword);

module.exports = router;
