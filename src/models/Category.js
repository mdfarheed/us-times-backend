const mongoose = require('mongoose');

const seoSchema = new mongoose.Schema(
  {
    metaTitle: String,
    metaDescription: String,
    canonicalUrl: String,
    ogImage: { url: String, publicId: String, alt: String },
    noindex: { type: Boolean, default: false },
  },
  { _id: false }
);

const categorySchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, trim: true, lowercase: true },
    description: { type: String, default: '' },
    parent: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null },
    ancestors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Category' }],
    path: { type: String, required: true },
    level: { type: Number, default: 0 },
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
    showInMenu: { type: Boolean, default: true },
    color: { type: String, default: '' },
    image: { url: String, publicId: String, alt: String, width: Number, height: Number },
    icon: { type: String, default: '' },
    seo: { type: seoSchema, default: () => ({}) },
  },
  { timestamps: true }
);

categorySchema.index({ slug: 1 });
categorySchema.index({ parent: 1, order: 1 });
categorySchema.index({ path: 1 }, { unique: true });
categorySchema.index({ ancestors: 1 });
categorySchema.index({ parent: 1, slug: 1 }, { unique: true });

module.exports = mongoose.model('Category', categorySchema);
