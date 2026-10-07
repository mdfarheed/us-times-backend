const mongoose = require('mongoose');
const { ROLE_LIST, ROLES } = require('../constants');

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    role: { type: String, enum: ROLE_LIST, default: ROLES.AUTHOR },
    avatar: { url: String, publicId: String, alt: String },
    bio: { type: String, default: '' },
    jobTitle: { type: String, default: '' },
    slug: { type: String, unique: true, index: true },
    social: { twitter: String, linkedin: String, facebook: String, instagram: String, website: String },
    isActive: { type: Boolean, default: true },
    resetToken: { type: String, select: false },
    resetTokenExpires: { type: Date, select: false },
    seo: { metaTitle: String, metaDescription: String, noindex: { type: Boolean, default: false } },
  },
  { timestamps: true }
);

module.exports = mongoose.model('User', userSchema);
