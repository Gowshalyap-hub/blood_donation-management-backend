import request from "supertest";
import bcrypt from "bcryptjs";
import app from "../app.js";
import User from "../models/User.js";
import { bearer, registerAccount } from "./helpers.js";

describe("authentication APIs", () => {
  test("registers an account with a hash and never returns the password", async () => {
    const { payload, response } = await registerAccount();
    expect(response.status).toBe(201);
    expect(response.body.data.user.password).toBeUndefined();
    const savedUser = await User.findOne({ email: payload.email }).select("+password");
    expect(savedUser.password).not.toBe(payload.password);
    expect(await bcrypt.compare(payload.password, savedUser.password)).toBe(true);
    expect(response.body.data.token).toBeTruthy();
  });

  test("rejects duplicate email registration", async () => {
    const { payload } = await registerAccount();
    const duplicate = await request(app).post("/api/auth/register").send(payload);
    expect(duplicate.status).toBe(409);
    expect(duplicate.body.success).toBe(false);
  });

  test("rejects invalid credentials and returns the signed-in profile", async () => {
    const { payload } = await registerAccount();
    const invalid = await request(app).post("/api/auth/login").send({ email: payload.email, password: "WrongPass123" });
    expect(invalid.status).toBe(401);
    const login = await request(app).post("/api/auth/login").send({ email: payload.email, password: payload.password });
    expect(login.status).toBe(200);
    const profile = await request(app).get("/api/auth/me").set(bearer(login.body.data.token));
    expect(profile.status).toBe(200);
    expect(profile.body.data.user.email).toBe(payload.email);
    expect(profile.body.data.user.password).toBeUndefined();
  });

  test("requires authentication and invalidates a token on logout", async () => {
    const unauthorized = await request(app).get("/api/donors/dashboard");
    expect(unauthorized.status).toBe(401);
    const { response } = await registerAccount();
    const token = response.body.data.token;
    const loggedOut = await request(app).post("/api/auth/logout").set(bearer(token));
    expect(loggedOut.status).toBe(200);
    const staleToken = await request(app).get("/api/auth/me").set(bearer(token));
    expect(staleToken.status).toBe(401);
  });

  test("does not allow public administrator registration", async () => {
    const { response } = await registerAccount({ role: "Admin" });
    expect(response.status).toBe(422);
  });
});
