const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const { randomUUID } = require('node:crypto');

let mongo;
const testUri = process.env.MONGODB_TEST_URI;
const testDatabase = `meditrack_jest_${randomUUID().replaceAll('-', '')}`;

beforeAll(async () => {
  if (testUri) {
    // Each Jest suite uses its own database, even on a shared CI MongoDB instance.
    await mongoose.connect(testUri, { dbName: testDatabase });
    return;
  }
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

afterEach(async () => {
  if (!mongoose.connection.db) return;
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((c) => c.deleteMany({})));
});

afterAll(async () => {
  try {
    if (testUri && mongoose.connection.name === testDatabase) await mongoose.connection.dropDatabase();
  } finally {
    await mongoose.disconnect();
    if (mongo) await mongo.stop();
  }
});
