const env = require('../config/env');

const notFound = (req, res) => res.status(404).json({ success: false, message: `Route not found: ${req.method} ${req.originalUrl}`, data: null });

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  let status = err.status || 500;
  let message = err.message || 'Server error';
  let details = err.details;

  if (err.name === 'CastError') { status = 400; message = `Invalid ${err.path}`; }
  if (err.name === 'ValidationError') { status = 400; details = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message })); message = details.map((d) => d.message).join('; '); }
  if (err.code === 11000) { status = 409; message = `Duplicate value for ${Object.keys(err.keyValue || {}).join(', ')}`; }
  if (err.code === 'LIMIT_FILE_SIZE') { status = 400; message = 'File too large'; }

  if (status >= 500) console.error('[error]', err);
  const body = { success: false, message, data: null };
  if (details) body.errors = details;
  if (!env.isProd && status >= 500) body.stack = err.stack;
  res.status(status).json(body);
};

module.exports = { notFound, errorHandler };
