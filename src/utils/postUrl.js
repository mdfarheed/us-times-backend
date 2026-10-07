const env = require('../config/env');

function postPath(post) {
  const catPath = post.category && post.category.path ? post.category.path : 'news';
  return `/${catPath}/${post.slug}`;
}

const absoluteUrl = (path = '/') => `${env.siteUrl}${path.startsWith('/') ? path : `/${path}`}`;

module.exports = { postPath, absoluteUrl };
