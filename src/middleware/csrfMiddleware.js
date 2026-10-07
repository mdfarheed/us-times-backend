const env = require('../config/env');
const ApiError = require('../utils/apiError');

const SAFE = ['GET', 'HEAD', 'OPTIONS'];

// CSRF protection: SameSite cookies + Origin/Referer check on state-changing requests.
const csrfProtection = (req, res, next) => {
  if (SAFE.includes(req.method)) return next();
  const origin = req.headers.origin || (req.headers.referer ? new URL(req.headers.referer).origin : '');
  if (!origin) return next(); // non-browser clients (curl, server-to-server) carry no ambient cookies risk
  const allowed = [...env.clientUrls, env.siteUrl];
  if (!allowed.includes(origin)) return next(ApiError.forbidden('Invalid request origin'));
  next();
};

module.exports = csrfProtection;
