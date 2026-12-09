import request from "supertest";
import app from "../app.js";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";

export async function registerAccount(overrides = {}) {
  const payload = {
    fullName: "Test User",
    email: `test-${Date.now()}-${Math.random().toString(16).slice(2)}@example.test`,
    phone: "+1 555 123 4567",
    password: "SecurePass123",
    role: "Patient / Requester",
    ...overrides,
  };
  const response = await request(app).post("/api/auth/register").send(payload);
  return { payload, response };
}

export async function createAdmin() {
  const user = await User.create({
    fullName: "System Admin",
    email: "admin@example.test",
    phone: "+1 555 000 0000",
    password: "AdminPass123",
    role: "Admin",
  });
  return { user, token: generateToken(user) };
}

export function bearer(token) {
  return { Authorization: `Bearer ${token}` };
}
