const mongoose = require('mongoose');
const { POST_STATUS_LIST, POST_TYPES, SCHEMA_TYPES, POST_STATUS } = require('../constants');

const { ObjectId } = mongoose.Schema.Types;

const imageSchema = new mongoose.Schema(
  { url: String, publicId: String, alt: String, caption: String, credit: String, width: Number, height: Number },
  { _id: false }
);

const revisionSchema = new mongoose.Schema(
  {
    title: String,
    content: String,
    contentJson: mongoose.Schema.Types.Mixed,
    editor: { type: ObjectId, ref: 'User' },
    editorName: String,
    note: String,
    createdAt: { type: Date, default: Date.now },
  },
  { _id: true }
);

const postSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    subtitle: { type: String, default: '' },
    excerpt: { type: String, default: '' },
    content: { type: String, default: '' },
    contentJson: { type: mongoose.Schema.Types.Mixed, default: null },
    featuredImage: { type: imageSchema, default: () => ({}) },
    category: { type: ObjectId, ref: 'Category', required: true },
    additionalCategories: [{ type: ObjectId, ref: 'Category' }],
    tags: [{ type: ObjectId, ref: 'Tag' }],
    author: { type: ObjectId, ref: 'User', required: true },
    coAuthors: [{ type: ObjectId, ref: 'User' }],
    type: { type: String, enum: POST_TYPES, default: 'news' },
    status: { type: String, enum: POST_STATUS_LIST, default: POST_STATUS.DRAFT },
    publishedAt: Date,
    scheduledAt: Date,
    readingTime: { type: Number, default: 1 },
    wordCount: { type: Number, default: 0 },
    views: { type: Number, default: 0 },
    isFeatured: { type: Boolean, default: false },
    isBreaking: { type: Boolean, default: false },
    isPinned: { type: Boolean, default: false },
    toc: [{ _id: false, id: String, text: String, level: Number }],
    locale: { type: String, default: 'en' },
    hreflang: [{ _id: false, locale: String, url: String }],
    seo: {
      metaTitle: String,
      metaDescription: String,
      focusKeyword: String,
      canonicalUrl: String,
      ogTitle: String,
      ogDescription: String,
      ogImage: { url: String, publicId: String, alt: String },
      twitterCard: { type: String, enum: ['summary', 'summary_large_image'], default: 'summary_large_image' },
      noindex: { type: Boolean, default: false },
      nofollow: { type: Boolean, default: false },
      schemaType: { type: String, enum: SCHEMA_TYPES, default: 'NewsArticle' },
      faq: [{ _id: false, question: String, answer: String }],
    },
    revisions: { type: [revisionSchema], default: [] },
    lastEditedBy: { type: ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

postSchema.index({ category: 1, status: 1, publishedAt: -1 });
postSchema.index({ status: 1, publishedAt: -1 });
postSchema.index({ tags: 1 });
postSchema.index({ author: 1 });
postSchema.index({ status: 1, scheduledAt: 1 });
postSchema.index({ title: 'text', content: 'text' }, { weights: { title: 5, content: 1 } });

module.exports = mongoose.model('Post', postSchema);
