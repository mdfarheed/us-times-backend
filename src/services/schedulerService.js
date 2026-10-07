const postService = require('./postService');

let timer = null;

// Publishes scheduled posts when their time arrives.
function startScheduler(intervalMs = 30000) {
  if (timer) return;
  const tick = () => postService.publishDue().then((n) => n && console.log(`[scheduler] published ${n} post(s)`)).catch((e) => console.warn('[scheduler]', e.message));
  timer = setInterval(tick, intervalMs);
  tick();
}

module.exports = { startScheduler };
