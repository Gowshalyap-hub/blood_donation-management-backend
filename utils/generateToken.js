import jwt from "jsonwebtoken";
import { getRequiredEnv } from "../config/env.js";

export default function generateToken(user) {
  return jwt.sign(
    { sub: user.id, tokenVersion: user.tokenVersion },
    getRequiredEnv("JWT_SECRET"),
    { expiresIn: process.env.JWT_EXPIRES_IN || "15m", issuer: "lifelink-api", audience: "lifelink-client" }
  );
}
