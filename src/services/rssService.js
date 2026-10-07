const Post = require('../models/Post');
const Category = require('../models/Category');
const User = require('../models/User');
const escapeXml = require('../utils/escapeXml');
const { absoluteUrl, postPath } = require('../utils/postUrl');
const cacheService = require('./cacheService');
const settingService = require('./settingService');
const { POST_STATUS, CACHE_KEYS } = require('../constants');

function render({ title, link, description, selfUrl, items }) {
  const entries = items.map((p) => {
    const url = absoluteUrl(postPath(p));
    const img = p.featuredImage?.url ? `<media:content url="${escapeXml(p.featuredImage.url)}" medium="image"/>` : '';
    return `<item><title>${escapeXml(p.title)}</title><link>${escapeXml(url)}</link><guid isPermaLink="true">${escapeXml(url)}</guid><pubDate>${new Date(p.publishedAt).toUTCString()}</pubDate><dc:creator>${escapeXml(p.author?.name || '')}</dc:creator><category>${escapeXml(p.category?.name || '')}</category><description>${escapeXml(p.excerpt || '')}</description>${img}</item>`;
  }).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:media="http://search.yahoo.com/mrss/">\n<channel><title>${escapeXml(title)}</title><link>${escapeXml(link)}</link><description>${escapeXml(description)}</description><language>en</language><lastBuildDate>${new Date().toUTCString()}</lastBuildDate><atom:link href="${escapeXml(selfUrl)}" rel="self" type="application/rss+xml"/>\n${entries}\n</channel></rss>`;
}

const fetchItems = (filter) => Post.find({ status: POST_STATUS.PUBLISHED, ...filter }).select('title slug excerpt publishedAt category author featuredImage').sort({ publishedAt: -1 }).limit(50)
  .populate('category', 'name path').populate('author', 'name').lean();

async function global() {
  return cacheService.remember(`${CACHE_KEYS.RSS}global`, 300, async () => {
    const s = await settingService.getSettings();
    return render({ title: s.siteName, link: absoluteUrl('/'), description: s.tagline || s.defaultMetaDescription || s.siteName, selfUrl: absoluteUrl('/rss.xml'), items: await fetchItems({}) });
  });
}

async function category(path) {
  return cacheService.remember(`${CACHE_KEYS.RSS}cat:${path}`, 300, async () => {
    const cat = await Category.findOne({ path, isActive: true }).lean();
    if (!cat) return null;
    const ids = [cat._id, ...(await Category.find({ ancestors: cat._id }).select('_id').lean()).map((c) => c._id)];
    const s = await settingService.getSettings();
    return render({ title: `${cat.name} | ${s.siteName}`, link: absoluteUrl(`/${cat.path}`), description: cat.description || cat.name, selfUrl: absoluteUrl(`/rss/category/${cat.path}`), items: await fetchItems({ category: { $in: ids } }) });
  });
}

async function author(slug) {
  return cacheService.remember(`${CACHE_KEYS.RSS}author:${slug}`, 300, async () => {
    const user = await User.findOne({ slug }).lean();
    if (!user) return null;
    const s = await settingService.getSettings();
    return render({ title: `${user.name} | ${s.siteName}`, link: absoluteUrl(`/author/${slug}`), description: user.bio || user.name, selfUrl: absoluteUrl(`/rss/author/${slug}`), items: await fetchItems({ author: user._id }) });
  });
}

module.exports = { global, category, author };
