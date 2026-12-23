const env = require('../src/config/env');
const { connectDB, disconnectDB } = require('../src/config/db');
const seedDemo = require('../src/seed/demo');

(async () => {
  try {
    await connectDB(env.mongoUri);
    await seedDemo({ password: process.env.DEMO_PASSWORD });
  } catch (err) {
    console.error(err.message);
    process.exitCode = 1;
  } finally {
    await disconnectDB();
  }
})();
