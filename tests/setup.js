import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import { MongoMemoryServer } from "mongodb-memory-server";
import { afterAll, beforeAll, beforeEach, jest } from "@jest/globals";

let memoryServer;
jest.setTimeout(60000);

function databaseIdentity(uri) {
  try {
    const parsed = new URL(uri);
    return `${parsed.host.toLowerCase()}${parsed.pathname.replace(/\/+$/, "")}`;
  } catch {
    return uri.trim();
  }
}

function databaseName(uri) {
  const parsed = new URL(uri);
  return decodeURIComponent(parsed.pathname.replace(/^\/+/, "").split("/")[0] || "");
}

beforeAll(async () => {
  process.env.JWT_SECRET = randomBytes(48).toString("hex");
  process.env.JWT_EXPIRES_IN = "15m";
  const testUri = process.env.MONGO_TEST_URI?.trim();
  const developmentUri = process.env.MONGO_URI?.trim();
  if (testUri) {
    let testDatabase;
    let developmentDatabase = "";
    try {
      testDatabase = databaseName(testUri);
      if (developmentUri) developmentDatabase = databaseName(developmentUri);
    } catch {
      throw new Error("MONGO_TEST_URI and MONGO_URI must be valid MongoDB URIs before tests can connect.");
    }
    if (!/test/i.test(testDatabase)) throw new Error("MONGO_TEST_URI database name must include 'test' to protect development data.");
    if (developmentUri && (databaseIdentity(testUri) === databaseIdentity(developmentUri) || testDatabase.toLowerCase() === developmentDatabase.toLowerCase())) {
      throw new Error("MONGO_TEST_URI points to the same database as MONGO_URI. Use a separately named test database.");
    }
  }

  if (testUri) {
    await mongoose.connect(testUri, { serverSelectionTimeoutMS: 10000 });
  } else {
    memoryServer = await MongoMemoryServer.create({ instance: { args: ["--wiredTigerCacheSizeGB", "1"] } });
    await mongoose.connect(memoryServer.getUri("lifelink_test"));
  }
  await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).init()));
});

beforeEach(async () => {
  await Promise.all(mongoose.modelNames().map(name => mongoose.model(name).deleteMany({})));
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (memoryServer) await memoryServer.stop();
});
