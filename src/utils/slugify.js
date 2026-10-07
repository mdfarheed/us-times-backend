const slugifyLib = require('slugify');

function slugify(text = '') {
  return slugifyLib(String(text), { lower: true, strict: true, trim: true }).slice(0, 120) || 'untitled';
}

module.exports = slugify;
