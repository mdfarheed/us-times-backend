const mongoose = require('mongoose');
const connectDB = require('../config/db');
const authService = require('../services/authService');
const Post = require('../models/Post');
const { seedDemoIfEmpty } = require('./demoData');

// Usage: node --env-file=.env src/seed/seed.js [--reset]
(async () => {
  await connectDB();
  if (process.argv.includes('--reset')) await Post.deleteMany({});
  await authService.seedSuperAdmin();
  await seedDemoIfEmpty();
  await mongoose.disconnect();
})();
