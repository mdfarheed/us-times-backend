const rateLimit = require('express-rate-limit');

const handler = (req, res) => res.status(429).json({ success: false, message: 'Too many requests, please try again later', data: null });

const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false, handler });
const searchLimiter = rateLimit({ windowMs: 60 * 1000, limit: 60, standardHeaders: true, legacyHeaders: false, handler });
const apiLimiter = rateLimit({ windowMs: 60 * 1000, limit: 600, standardHeaders: true, legacyHeaders: false, handler });

module.exports = { loginLimiter, searchLimiter, apiLimiter };
