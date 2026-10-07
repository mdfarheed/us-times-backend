const Redirect = require('../models/Redirect');
const ApiError = require('../utils/apiError');
const cacheService = require('./cacheService');
const { CACHE_KEYS } = require('../constants');
const { getPagination, paginationMeta } = require('../utils/pagination');

const normalize = (p = '') => {
  let s = String(p).trim();
  try { if (/^https?:\/\//i.test(s)) { const u = new URL(s); s = u.pathname + u.search; } } catch { /* keep */ }
  if (!s.startsWith('/')) s = `/${s}`;
  if (s.length > 1) s = s.replace(/\/+$/, '');
  return s.toLowerCase();
};

async function invalidate() { await cacheService.delPrefix(CACHE_KEYS.REDIRECTS); }

async function list(query) {
  const { page, limit, skip } = getPagination(query, 50);
  const filter = query.search ? { $or: [{ fromPath: new RegExp(query.search, 'i') }, { toPath: new RegExp(query.search, 'i') }] } : {};
  const [items, total] = await Promise.all([
    Redirect.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit).lean(),
    Redirect.countDocuments(filter),
  ]);
  return { items, meta: paginationMeta(page, limit, total) };
}

async function create({ fromPath, toPath, statusCode = 301 }, isAuto = false) {
  const from = normalize(fromPath);
  const to = /^https?:\/\//i.test(toPath) ? toPath.trim() : normalize(toPath);
  if (from === to) throw ApiError.badRequest('Source and destination cannot be the same');
  // Collapse chains: anything pointing at `from` now points at `to`.
  await Redirect.updateMany({ toPath: from }, { $set: { toPath: to } });
  // Avoid loops: a redirect away from the new destination is no longer valid.
  await Redirect.deleteMany({ fromPath: to });
  const doc = await Redirect.findOneAndUpdate({ fromPath: from }, { $set: { toPath: to, statusCode, isAuto } }, { returnDocument: 'after', upsert: true }).lean();
  await invalidate();
  return doc;
}

const addAuto = (fromPath, toPath) => create({ fromPath, toPath, statusCode: 301 }, true).catch((e) => console.warn('[redirect]', e.message));

async function update(id, data) {
  const set = {};
  if (data.fromPath) set.fromPath = normalize(data.fromPath);
  if (data.toPath) set.toPath = /^https?:\/\//i.test(data.toPath) ? data.toPath : normalize(data.toPath);
  if (data.statusCode) set.statusCode = data.statusCode;
  const doc = await Redirect.findByIdAndUpdate(id, { $set: set }, { returnDocument: 'after' }).lean();
  if (!doc) throw ApiError.notFound('Redirect not found');
  await invalidate();
  return doc;
}

async function remove(id) {
  const doc = await Redirect.findByIdAndDelete(id);
  if (!doc) throw ApiError.notFound('Redirect not found');
  await invalidate();
}

// CSV format: fromPath,toPath[,statusCode] (header row optional)
async function importCsv(text) {
  const lines = String(text).split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  let imported = 0;
  const errors = [];
  for (const [i, line] of lines.entries()) {
    const [from, to, code] = line.split(',').map((s) => (s || '').trim().replace(/^"|"$/g, ''));
    if (i === 0 && /from/i.test(from)) continue;
    if (!from || !to) { errors.push(`Line ${i + 1}: missing columns`); continue; }
    try {
      await create({ fromPath: from, toPath: to, statusCode: Number(code) === 302 ? 302 : 301 });
      imported += 1;
    } catch (e) { errors.push(`Line ${i + 1}: ${e.message}`); }
  }
  return { imported, errors };
}

async function publicMap() {
  return cacheService.remember(CACHE_KEYS.REDIRECTS, 300, async () => {
    const items = await Redirect.find().select('fromPath toPath statusCode -_id').lean();
    return items.reduce((acc, r) => { acc[r.fromPath] = [r.toPath, r.statusCode]; return acc; }, {});
  });
}

async function recordHit(fromPath) {
  await Redirect.updateOne({ fromPath: normalize(fromPath) }, { $inc: { hits: 1 }, $set: { lastHitAt: new Date() } });
}

module.exports = { list, create, addAuto, update, remove, importCsv, publicMap, recordHit, normalize };
