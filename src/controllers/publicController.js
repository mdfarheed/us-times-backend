const publicService = require('../services/publicService');
const categoryService = require('../services/categoryService');
const settingService = require('../services/settingService');
const postService = require('../services/postService');
const sitemapService = require('../services/sitemapService');
const rssService = require('../services/rssService');
const redirectService = require('../services/redirectService');
const env = require('../config/env');
const ApiError = require('../utils/apiError');
const { ok } = require('../utils/response');
const asyncHandler = require('../utils/asyncHandler');

const sendXml = (res, xml, type = 'application/xml') => {
  if (!xml) throw ApiError.notFound('Feed not found');
  res.set('Content-Type', `${type}; charset=utf-8`).set('Cache-Control', 'public, max-age=300, s-maxage=600, stale-while-revalidate=3600').send(xml);
};

const home = asyncHandler(async (req, res) => ok(res, await publicService.home()));
const tree = asyncHandler(async (req, res) => ok(res, await categoryService.publicTree()));
const settings = asyncHandler(async (req, res) => ok(res, await settingService.getPublicSettings()));
const resolve = asyncHandler(async (req, res) => ok(res, await publicService.resolve(req.params[0], req.query)));
const tag = asyncHandler(async (req, res) => ok(res, await publicService.tagPage(req.params.slug, req.query)));
const author = asyncHandler(async (req, res) => ok(res, await publicService.authorPage(req.params.slug, req.query)));
const search = asyncHandler(async (req, res) => ok(res, await publicService.search(req.query)));
const latest = asyncHandler(async (req, res) => ok(res, await publicService.latest(Number(req.query.limit) || 6)));
const related = asyncHandler(async (req, res) => ok(res, await postService.related(req.params.postId, Number(req.query.limit) || 4)));
const staticPaths = asyncHandler(async (req, res) => ok(res, await publicService.staticPaths()));
const view = asyncHandler(async (req, res) => { await publicService.addView(req.params.id); ok(res, null); });
const sitemap = asyncHandler(async (req, res) => sendXml(res, await sitemapService.byName(req.params.name)));
const robots = asyncHandler(async (req, res) => res.type('text/plain').send(await sitemapService.robots()));
const rssGlobal = asyncHandler(async (req, res) => sendXml(res, await rssService.global(), 'application/rss+xml'));
const rssCategory = asyncHandler(async (req, res) => sendXml(res, await rssService.category(req.params[0].replace(/\/+$/, '')), 'application/rss+xml'));
const rssAuthor = asyncHandler(async (req, res) => sendXml(res, await rssService.author(req.params.slug), 'application/rss+xml'));
const redirects = asyncHandler(async (req, res) => ok(res, await redirectService.publicMap()));
const redirectHit = asyncHandler(async (req, res) => { await redirectService.recordHit(req.body?.path || ''); ok(res, null); });
const indexNowKey = (req, res) => res.type('text/plain').send(env.indexNowKey || '');

module.exports = { home, tree, settings, resolve, tag, author, search, latest, related, staticPaths, view, sitemap, robots, rssGlobal, rssCategory, rssAuthor, redirects, redirectHit, indexNowKey };
