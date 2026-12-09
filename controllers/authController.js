import bcrypt from "bcryptjs";
import User from "../models/User.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import generateToken from "../utils/generateToken.js";

export const register = asyncHandler(async (request, response) => {
  const { fullName, email, phone, password, role = "Patient / Requester", city, address } = request.body;
  if (role === "Admin") throw new AppError("Admin accounts cannot be created through public registration.", 403);
  const normalizedEmail = email.trim().toLowerCase();
  if (await User.exists({ email: normalizedEmail })) throw new AppError("An account with this email already exists.", 409);
  const user = await User.create({ fullName, email: normalizedEmail, phone, password, role, city, address });
  const token = generateToken(user);
  return sendSuccess(response, 201, "Account registered successfully.", { user, token });
});

export const login = asyncHandler(async (request, response) => {
  const email = String(request.body.email).trim().toLowerCase();
  const user = await User.findOne({ email }).select("+password +tokenVersion");
  if (!user || !(await bcrypt.compare(String(request.body.password), user.password))) {
    throw new AppError("Invalid email or password.", 401);
  }
  if (user.accountStatus !== "Active") throw new AppError("This account is blocked. Contact an administrator.", 403);
  return sendSuccess(response, 200, "Login successful.", { user, token: generateToken(user) });
});

export const getCurrentUser = asyncHandler(async (request, response) => {
  return sendSuccess(response, 200, "Current account loaded.", { user: request.user });
});

export const changePassword = asyncHandler(async (request, response) => {
  const { currentPassword, newPassword } = request.body;
  if (!currentPassword || typeof newPassword !== "string" || newPassword.length < 8 || !/[A-Za-z]/.test(newPassword) || !/\d/.test(newPassword)) {
    throw new AppError("Current password and a new password of at least 8 characters containing a letter and a number are required.", 422);
  }
  const user = await User.findById(request.user._id).select("+password +tokenVersion");
  if (!user || !(await user.comparePassword(currentPassword))) throw new AppError("Current password is incorrect.", 401);
  user.password = newPassword;
  user.tokenVersion += 1;
  await user.save();
  return sendSuccess(response, 200, "Password changed. Existing sessions have been invalidated.", {
    user,
    token: generateToken(user),
  });
});

export const logout = asyncHandler(async (request, response) => {
  await User.updateOne({ _id: request.user._id }, { $inc: { tokenVersion: 1 } });
  return sendSuccess(response, 200, "Logged out. Existing tokens for this account are invalidated.", null);
});
