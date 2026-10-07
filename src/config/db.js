const mongoose = require('mongoose');
const env = require('./env');

async function connectDB() {
  mongoose.set('strictQuery', true);
  await mongoose.connect(env.mongoUri, { dbName: env.mongoDb, maxPoolSize: 20 });
  console.log(`[db] connected to ${env.mongoDb}`);
}

module.exports = connectDB;
