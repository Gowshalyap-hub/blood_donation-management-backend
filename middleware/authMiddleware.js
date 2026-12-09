import jwt from "jsonwebtoken";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { getRequiredEnv } from "../config/env.js";

const protect = asyncHandler(async (request, _response, next) => {
  const authorization = request.headers.authorization;
  if (!authorization?.startsWith("Bearer ")) throw new AppError("Authentication token is required.", 401);
  let payload;
  try {
    payload = jwt.verify(authorization.slice(7), getRequiredEnv("JWT_SECRET"), {
      issuer: "lifelink-api",
      audience: "lifelink-client",
    });
  } catch (error) {
    const message = error.name === "TokenExpiredError" ? "Authentication token has expired." : "Authentication token is invalid.";
    throw new AppError(message, 401);
  }
  const user = await User.findById(payload.sub).select("+tokenVersion");
  if (!user || user.accountStatus !== "Active") throw new AppError("This account is unavailable.", 401);
  if (payload.tokenVersion !== user.tokenVersion) throw new AppError("This session has been logged out. Sign in again.", 401);
  request.user = user;
  next();
});

export default protect;
