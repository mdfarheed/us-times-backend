const mongoose = require('mongoose');

const pageSchema = new mongoose.Schema(
  { title: String, slug: String, content: String, metaDescription: String, isPublished: { type: Boolean, default: true } },
  { _id: true, timestamps: true }
);

const siteSettingSchema = new mongoose.Schema(
  {
    key: { type: String, default: 'site', unique: true },
    siteName: { type: String, default: 'The Biz Frontier' },
    tagline: { type: String, default: '' },
    logo: { url: String, publicId: String, alt: String },
    favicon: { url: String, publicId: String },
    titleTemplate: { type: String, default: '%title% | %sitename%' },
    defaultMetaDescription: { type: String, default: '' },
    defaultOgImage: { url: String, publicId: String, alt: String },
    social: { twitter: String, facebook: String, instagram: String, linkedin: String, youtube: String },
    googleAnalyticsId: { type: String, default: '' },
    googleVerification: { type: String, default: '' },
    bingVerification: { type: String, default: '' },
    robotsTxt: { type: String, default: '' },
    headerScripts: { type: String, default: '' },
    footerScripts: { type: String, default: '' },
    organization: { name: String, legalName: String, logoUrl: String, foundingDate: String, sameAs: [String] },
    reviewMode: { type: Boolean, default: false },
    tagNoindexThreshold: { type: Number, default: 3 },
    pages: { type: [pageSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('SiteSetting', siteSettingSchema);
