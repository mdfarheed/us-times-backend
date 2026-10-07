const Post = require('../models/Post');
const Category = require('../models/Category');
const Tag = require('../models/Tag');
const User = require('../models/User');
const escapeXml = require('../utils/escapeXml');
const { absoluteUrl, postPath } = require('../utils/postUrl');
const cacheService = require('./cacheService');
const settingService = require('./settingService');
const { POST_STATUS, SITEMAP_PAGE_SIZE, NEWS_SITEMAP_HOURS, CACHE_KEYS } = require('../constants');

const TTL = 600;
const iso = (d) => new Date(d || Date.now()).toISOString();
const published = { status: POST_STATUS.PUBLISHED, 'seo.noindex': { $ne: true } };

const urlset = (body, extraNs = '') => `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${extraNs}>\n${body}\n</urlset>`;
const urlEntry = (loc, lastmod, extra = '') => `<url><loc>${escapeXml(loc)}</loc>${lastmod ? `<lastmod>${iso(lastmod)}</lastmod>` : ''}${extra}</url>`;

async function index() {
  return cacheService.remember(`${CACHE_KEYS.SITEMAP}index`, TTL, async () => {
    const [count, latest] = await Promise.all([Post.countDocuments(published), Post.findOne(published).sort({ updatedAt: -1 }).select('updatedAt').lean()]);
    const lastmod = latest?.updatedAt;
    const pages = Math.max(1, Math.ceil(count / SITEMAP_PAGE_SIZE));
    const files = [...Array.from({ length: pages }, (_, i) => `/sitemaps/posts-${i + 1}.xml`), '/sitemaps/categories.xml', '/sitemaps/tags.xml', '/sitemaps/authors.xml', '/sitemaps/pages.xml', '/news-sitemap.xml'];
    const body = files.map((f) => `<sitemap><loc>${escapeXml(absoluteUrl(f))}</loc><lastmod>${iso(lastmod)}</lastmod></sitemap>`).join('\n');
    return `<?xml version="1.0" encoding="UTF-8"?>\n<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${body}\n</sitemapindex>`;
  });
}

async function posts(page = 1) {
  return cacheService.remember(`${CACHE_KEYS.SITEMAP}posts-${page}`, TTL, async () => {
    const items = await Post.find(published).select('slug category updatedAt featuredImage title').sort({ publishedAt: -1 })
      .skip((page - 1) * SITEMAP_PAGE_SIZE).limit(SITEMAP_PAGE_SIZE).populate('category', 'path').lean();
    const body = items.map((p) => {
      const img = p.featuredImage?.url ? `<image:image><image:loc>${escapeXml(p.featuredImage.url)}</image:loc><image:title>${escapeXml(p.featuredImage.alt || p.title)}</image:title></image:image>` : '';
      return urlEntry(absoluteUrl(postPath(p)), p.updatedAt, img);
    }).join('\n');
    return urlset(body, ' xmlns:image="http://www.google.com/schemas/sitemap-image/1.1"');
  });
}

async function categories() {
  return cacheService.remember(`${CACHE_KEYS.SITEMAP}categories`, TTL, async () => {
    const cats = await Category.find({ isActive: true, 'seo.noindex': { $ne: true } }).select('path updatedAt').sort({ path: 1 }).lean();
    return urlset(cats.map((c) => urlEntry(absoluteUrl(`/${c.path}`), c.updatedAt)).join('\n'));
  });
}

async function tags() {
  return cacheService.remember(`${CACHE_KEYS.SITEMAP}tags`, TTL, async () => {
    const s = await settingService.getSettings();
    const counts = await Post.aggregate([{ $match: { status: POST_STATUS.PUBLISHED } }, { $unwind: '$tags' }, { $group: { _id: '$tags', count: { $sum: 1 }, lastmod: { $max: '$updatedAt' } } }, { $match: { count: { $gte: s.tagNoindexThreshold || 3 } } }]);
    const tagDocs = await Tag.find({ _id: { $in: counts.map((c) => c._id) }, 'seo.noindex': { $ne: true } }).select('slug').lean();
    const lm = Object.fromEntries(counts.map((c) => [String(c._id), c.lastmod]));
    return urlset(tagDocs.map((t) => urlEntry(absoluteUrl(`/tag/${t.slug}`), lm[String(t._id)])).join('\n'));
  });
}

async function authors() {
  return cacheService.remember(`${CACHE_KEYS.SITEMAP}authors`, TTL, async () => {
    const ids = await Post.distinct('author', { status: POST_STATUS.PUBLISHED });
    const users = await User.find({ _id: { $in: ids }, isActive: true }).select('slug updatedAt').lean();
    return urlset(users.map((u) => urlEntry(absoluteUrl(`/author/${u.slug}`), u.updatedAt)).join('\n'));
  });
}

async function pages() {
  return cacheService.remember(`${CACHE_KEYS.SITEMAP}pages`, TTL, async () => {
    const s = await settingService.getSettings();
    const entries = [urlEntry(absoluteUrl('/'), new Date()), ...(s.pages || []).filter((p) => p.isPublished).map((p) => urlEntry(absoluteUrl(`/${p.slug}`), p.updatedAt))];
    return urlset(entries.join('\n'));
  });
}

// Google News sitemap: only articles published in the last 48 hours.
async function news() {
  return cacheService.remember(`${CACHE_KEYS.SITEMAP}news`, 120, async () => {
    const s = await settingService.getSettings();
    const since = new Date(Date.now() - NEWS_SITEMAP_HOURS * 3600 * 1000);
    const items = await Post.find({ ...published, publishedAt: { $gte: since } }).select('title slug category publishedAt tags locale').sort({ publishedAt: -1 }).limit(1000).populate('category', 'path').populate('tags', 'name').lean();
    const body = items.map((p) => urlEntry(absoluteUrl(postPath(p)), null,
      `<news:news><news:publication><news:name>${escapeXml(s.siteName)}</news:name><news:language>${p.locale || 'en'}</news:language></news:publication><news:publication_date>${iso(p.publishedAt)}</news:publication_date><news:title>${escapeXml(p.title)}</news:title>${p.tags?.length ? `<news:keywords>${escapeXml(p.tags.map((t) => t.name).join(', '))}</news:keywords>` : ''}</news:news>`)).join('\n');
    return urlset(body, ' xmlns:news="http://www.google.com/schemas/sitemap-news/0.9"');
  });
}

async function byName(name) {
  const m = /^posts-(\d+)$/.exec(name);
  if (m) return posts(Number(m[1]));
  const map = { index, categories, tags, authors, pages, news };
  return map[name] ? map[name]() : null;
}

async function robots() {
  const s = await settingService.getSettings();
  const base = s.robotsTxt?.trim() || 'User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /search\nDisallow: /api/';
  const lines = [base];
  if (!/sitemap:/i.test(base)) lines.push('', `Sitemap: ${absoluteUrl('/sitemap.xml')}`, `Sitemap: ${absoluteUrl('/news-sitemap.xml')}`);
  return lines.join('\n');
}

module.exports = { byName, robots };
