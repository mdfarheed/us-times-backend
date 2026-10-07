const http = require('http');
const env = require('./config/env');
const connectDB = require('./config/db');
const { getRedis } = require('./config/redis');
const app = require('./app');
const authService = require('./services/authService');
const { startScheduler } = require('./services/schedulerService');
const { seedDemoIfEmpty } = require('./seed/demoData');

async function start() {
  await connectDB();
  getRedis();
  await authService.seedSuperAdmin();
  await seedDemoIfEmpty();
  startScheduler();
  const server = http.createServer(app);
  server.keepAliveTimeout = 65000;
  server.headersTimeout = 66000;
  server.listen(env.port, '0.0.0.0', () => console.log(`[server] Express listening on ${env.port}`));
}

start().catch((e) => {
  console.error('[server] failed to start', e);
  process.exit(1);
});
