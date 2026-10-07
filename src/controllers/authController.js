const authService = require('../services/authService');
const { ok } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');
const { COOKIE_NAME } = require('../middleware/authMiddleware');

const cookieOptions = (req) => ({
  httpOnly: true,
  secure: req.secure || req.headers['x-forwarded-proto'] === 'https',
  sameSite: 'lax',
  path: '/',
  maxAge: 7 * 24 * 60 * 60 * 1000,
});

const login = asyncHandler(async (req, res) => {
  const { user, token } = await authService.login(req.body.email, req.body.password);
  res.cookie(COOKIE_NAME, token, cookieOptions(req));
  ok(res, { user, token }, 'Logged in');
});

const logout = asyncHandler(async (req, res) => {
  res.clearCookie(COOKIE_NAME, { ...cookieOptions(req), maxAge: undefined });
  ok(res, null, 'Logged out');
});

const me = asyncHandler(async (req, res) => ok(res, authService.publicUser(req.user)));

const forgotPassword = asyncHandler(async (req, res) => {
  await authService.forgotPassword(req.body.email);
  ok(res, null, 'If that email exists, a reset link has been sent');
});

const resetPassword = asyncHandler(async (req, res) => {
  await authService.resetPassword(req.body.token, req.body.password);
  ok(res, null, 'Password updated');
});

module.exports = { login, logout, me, forgotPassword, resetPassword };
