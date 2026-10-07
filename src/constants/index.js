const ROLES = { SUPER_ADMIN: 'super_admin', EDITOR: 'editor', AUTHOR: 'author' };
const ROLE_LIST = Object.values(ROLES);

const POST_STATUS = {
  DRAFT: 'draft',
  IN_REVIEW: 'in_review',
  SCHEDULED: 'scheduled',
  PUBLISHED: 'published',
  ARCHIVED: 'archived',
};
const POST_STATUS_LIST = Object.values(POST_STATUS);
const POST_TYPES = ['news', 'blog', 'opinion'];
const SCHEMA_TYPES = ['NewsArticle', 'Article', 'BlogPosting'];
const MAX_REVISIONS = 20;
const SITEMAP_PAGE_SIZE = 1000;
const NEWS_SITEMAP_HOURS = 48;

const EMBED_DOMAINS = [
  'www.youtube.com', 'youtube.com', 'www.youtube-nocookie.com', 'player.vimeo.com',
  'platform.twitter.com', 'www.instagram.com', 'www.facebook.com', 'www.linkedin.com',
  'www.google.com', 'maps.google.com', 'open.spotify.com', 'codepen.io', 'w.soundcloud.com',
];

const CACHE_KEYS = {
  HOME: 'public:home',
  TREE: 'public:tree',
  SETTINGS: 'public:settings',
  REDIRECTS: 'public:redirects',
  SITEMAP: 'sitemap:',
  RSS: 'rss:',
  PUBLIC: 'public:',
};

const UPLOAD = { MAX_SIZE: 8 * 1024 * 1024, MAX_DIMENSION: 8000, MIME: ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/avif', 'image/svg+xml'] };

module.exports = {
  ROLES, ROLE_LIST, POST_STATUS, POST_STATUS_LIST, POST_TYPES, SCHEMA_TYPES, MAX_REVISIONS,
  SITEMAP_PAGE_SIZE, NEWS_SITEMAP_HOURS, EMBED_DOMAINS, CACHE_KEYS, UPLOAD,
};
