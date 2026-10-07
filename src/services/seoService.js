const Post = require('../models/Post');
const Category = require('../models/Category');
const Redirect = require('../models/Redirect');
const { absoluteUrl, postPath } = require('../utils/postUrl');
const { stripTags } = require('../utils/readingTime');
const { POST_STATUS } = require('../constants');

const clip = (s = '', n) => (s.length > n ? `${s.slice(0, n - 1).trim()}…` : s);

function applyTemplate(title, s) {
  return (s.titleTemplate || '%title% | %sitename%').replace('%title%', title).replace('%sitename%', s.siteName);
}

// Builds a uniform meta object consumed by Next.js generateMetadata.
function buildMeta(opts, s) {
  const {
    title, absoluteTitle, description, path = '/', canonical, image, type = 'website', noindex = false, nofollow = false,
    publishedTime, modifiedTime, authors, section, tags, twitterCard = 'summary_large_image', ogTitle, ogDescription, page, totalPages,
  } = opts;
  const fullTitle = absoluteTitle || applyTemplate(title, s);
  const desc = clip(stripTags(description || s.defaultMetaDescription || ''), 160);
  const base = canonical || absoluteUrl(path);
  const canonicalUrl = page && page > 1 ? `${base}?page=${page}` : base;
  const img = image?.url ? image : s.defaultOgImage;
  const images = img?.url ? [{ url: img.url, width: img.width || 1200, height: img.height || 630, alt: img.alt || title }] : [];
  return {
    title: fullTitle,
    description: desc,
    canonical: canonicalUrl,
    prev: page && page > 1 ? (page === 2 ? base : `${base}?page=${page - 1}`) : null,
    next: page && totalPages && page < totalPages ? `${base}?page=${page + 1}` : null,
    robots: { index: !noindex, follow: !nofollow },
    openGraph: {
      title: ogTitle || title || fullTitle, description: ogDescription || desc, url: canonicalUrl, type, siteName: s.siteName, images, locale: 'en_US',
      ...(type === 'article' ? { publishedTime, modifiedTime, authors, section, tags } : {}),
    },
    twitter: { card: twitterCard, title: ogTitle || fullTitle, description: ogDescription || desc, images: images.map((i) => i.url), site: s.social?.twitter || undefined },
  };
}

// Content-quality report for the SEO audit dashboard.
async function audit() {
  const posts = await Post.find({ status: { $ne: POST_STATUS.ARCHIVED } }).select('title slug status content wordCount featuredImage seo category updatedAt').populate('category', 'path').lean();
  const [cats, redirects] = await Promise.all([Category.find().select('path').lean(), Redirect.find().select('fromPath').lean()]);
  const validPaths = new Set(['/', '/search', ...cats.map((c) => `/${c.path}`), ...posts.filter((p) => p.status === POST_STATUS.PUBLISHED).map((p) => postPath(p)), ...redirects.map((r) => r.fromPath)]);
  const site = new URL(absoluteUrl('/'));

  const missingMeta = [];
  const missingAlt = [];
  const shortContent = [];
  const brokenLinks = [];
  const titleMap = {};

  for (const p of posts) {
    const ref = { _id: p._id, title: p.title, status: p.status, url: postPath(p) };
    if (!p.seo?.metaDescription) missingMeta.push(ref);
    const imgs = (p.content || '').match(/<img[^>]*>/gi) || [];
    const noAlt = imgs.filter((t) => !/alt="[^"]+"/i.test(t)).length + (p.featuredImage?.url && !p.featuredImage?.alt ? 1 : 0);
    if (noAlt) missingAlt.push({ ...ref, count: noAlt });
    if ((p.wordCount || 0) < 300) shortContent.push({ ...ref, wordCount: p.wordCount || 0 });
    const key = p.title.trim().toLowerCase();
    (titleMap[key] = titleMap[key] || []).push(ref);
    const hrefs = [...(p.content || '').matchAll(/href="([^"]+)"/gi)].map((m) => m[1]);
    for (const href of hrefs) {
      let path = null;
      if (href.startsWith('/')) path = href;
      else { try { const u = new URL(href); if (u.host === site.host) path = u.pathname; } catch { /* external */ } }
      if (path) {
        const clean = path.split('#')[0].split('?')[0].replace(/\/+$/, '') || '/';
        if (!validPaths.has(clean) && !/^\/(tag|author)\//.test(clean)) brokenLinks.push({ ...ref, href });
      }
    }
  }
  const duplicateTitles = Object.values(titleMap).filter((g) => g.length > 1);
  const total = posts.length || 1;
  const issues = missingMeta.length + missingAlt.length + shortContent.length + brokenLinks.length + duplicateTitles.length;
  const score = Math.max(0, Math.round(100 - (issues / (total * 3)) * 100));
  return { score, totals: { posts: posts.length, missingMeta: missingMeta.length, missingAlt: missingAlt.length, shortContent: shortContent.length, brokenLinks: brokenLinks.length, duplicateTitles: duplicateTitles.length }, missingMeta, missingAlt, shortContent, brokenLinks, duplicateTitles };
}

module.exports = { buildMeta, applyTemplate, audit };
