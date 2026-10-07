const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const env = require('../config/env');
const ApiError = require('../utils/apiError');
const slugify = require('../utils/slugify');
const { generateToken } = require('../utils/generateToken');
const emailService = require('./emailService');
const { ROLES } = require('../constants');

const publicUser = (u) => {
  const { password, resetToken, resetTokenExpires, ...rest } = u;
  return rest;
};

async function login(email, password) {
  const user = await User.findOne({ email: email.toLowerCase() }).select('+password').lean();
  if (!user || !(await bcrypt.compare(password, user.password))) throw ApiError.unauthorized('Invalid email or password');
  if (!user.isActive) throw ApiError.forbidden('Account is disabled');
  return { user: publicUser(user), token: generateToken(user) };
}

async function forgotPassword(email) {
  const user = await User.findOne({ email: email.toLowerCase() });
  if (!user) return; // never reveal whether an email exists
  const token = crypto.randomBytes(32).toString('hex');
  user.resetToken = crypto.createHash('sha256').update(token).digest('hex');
  user.resetTokenExpires = new Date(Date.now() + 60 * 60 * 1000);
  await user.save();
  const link = `${env.clientUrls[0]}/admin/reset-password?token=${token}`;
  await emailService.sendMail({ to: user.email, subject: 'Reset your password', text: `Reset your password: ${link}`, html: `<p><a href="${link}">Reset your password</a> (valid for 1 hour)</p>` });
}

async function resetPassword(token, password) {
  const hash = crypto.createHash('sha256').update(token).digest('hex');
  const user = await User.findOne({ resetToken: hash, resetTokenExpires: { $gt: new Date() } }).select('+resetToken +resetTokenExpires');
  if (!user) throw ApiError.badRequest('Reset link is invalid or has expired');
  user.password = await bcrypt.hash(password, 12);
  user.resetToken = undefined;
  user.resetTokenExpires = undefined;
  await user.save();
}

async function seedSuperAdmin() {
  const { email, password, name } = env.admin;
  if (!email || !password) return;
  const existing = await User.findOne({ email: email.toLowerCase() }).select('+password');
  if (!existing) {
    await User.create({ name, email, password: await bcrypt.hash(password, 12), role: ROLES.SUPER_ADMIN, slug: slugify(name), bio: 'Editor-in-chief and platform administrator.' });
    console.log(`[seed] super admin created: ${email}`);
  } else if (!(await bcrypt.compare(password, existing.password))) {
    existing.password = await bcrypt.hash(password, 12);
    await existing.save();
  }
}

module.exports = { login, forgotPassword, resetPassword, seedSuperAdmin, publicUser };
