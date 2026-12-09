import mongoose from "mongoose";
import { getRequiredEnv } from "./env.js";

export async function connectDatabase(uri = getRequiredEnv("MONGO_URI")) {
  try {
    await mongoose.connect(uri, { serverSelectionTimeoutMS: 10000 });
    console.info(`MongoDB connected (${mongoose.connection.name}).`);
    return mongoose.connection;
  } catch (error) {
    throw new Error(`MongoDB connection failed (${error.name}). Verify MONGO_URI, network access, and database credentials.`);
  }
}

export async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}
