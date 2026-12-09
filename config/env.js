import dotenv from "dotenv";

dotenv.config();

export function getEnv(name, fallback) {
  return process.env[name] ?? fallback;
}

export function getRequiredEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) {
    throw new Error(`Missing required environment variable ${name}. Set it in blood_backend/.env.`);
  }
  return value;
}

export function validateServerConfig() {
  const missing = ["MONGO_URI", "JWT_SECRET"].filter(name => !process.env[name]?.trim());
  if (missing.length) {
    throw new Error(`Missing required environment variable(s): ${missing.join(", ")}. Fill them in blood_backend/.env before starting the API.`);
  }
  if (process.env.JWT_SECRET.trim().length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters. Generate a random secret and set it in blood_backend/.env.");
  }
  const tokenExpiry = process.env.JWT_EXPIRES_IN || "15m";
  if (!/^[1-9]\d*(ms|s|m|h|d|w|y)$/i.test(tokenExpiry)) {
    throw new Error("JWT_EXPIRES_IN must be a positive duration such as 15m, 1h, or 7d.");
  }
  const port = Number(process.env.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be a valid TCP port from 1 to 65535.");
  }
  return { port, mongoUri: process.env.MONGO_URI.trim() };
}

export function getClientOrigins() {
  return (process.env.CLIENT_URL || "http://localhost:5173")
    .split(",")
    .map(origin => origin.trim())
    .filter(Boolean);
}
