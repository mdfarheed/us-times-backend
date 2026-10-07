const AuditLog = require('../models/AuditLog');

function log(user, action, entity, entityId, details = '') {
  AuditLog.create({ user: user?._id, userName: user?.name, action, entity, entityId: entityId ? String(entityId) : undefined, details }).catch(() => {});
}

async function list(limit = 50) {
  return AuditLog.find().sort({ createdAt: -1 }).limit(limit).lean();
}

module.exports = { log, list };
