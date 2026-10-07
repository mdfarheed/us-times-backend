const mongoose = require('mongoose');

const tagSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, default: '' },
    seo: { metaTitle: String, metaDescription: String, noindex: { type: Boolean, default: false } },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Tag', tagSchema);
