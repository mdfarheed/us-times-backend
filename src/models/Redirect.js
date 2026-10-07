const mongoose = require('mongoose');

const redirectSchema = new mongoose.Schema(
  {
    fromPath: { type: String, required: true, unique: true },
    toPath: { type: String, required: true },
    statusCode: { type: Number, enum: [301, 302], default: 301 },
    hits: { type: Number, default: 0 },
    isAuto: { type: Boolean, default: false },
    lastHitAt: Date,
  },
  { timestamps: true }
);

module.exports = mongoose.model('Redirect', redirectSchema);
