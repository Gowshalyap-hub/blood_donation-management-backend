import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { uploadUserProfileImage } from "../services/imageService.js";

export const getProfile = asyncHandler(async (request, response) => {
  return sendSuccess(response, 200, "Profile loaded.", { user: request.user });
});

export const updateProfile = asyncHandler(async (request, response) => {
  const allowedFields = ["fullName", "email", "phone", "city", "address"];
  for (const field of allowedFields) {
    if (Object.hasOwn(request.body, field)) request.user[field] = request.body[field];
  }
  if (request.user.email) request.user.email = request.user.email.trim().toLowerCase();
  await request.user.save();
  return sendSuccess(response, 200, "Profile updated.", { user: request.user });
});

export const uploadProfileImage = asyncHandler(async (request, response) => {
  if (!request.file) throw new AppError("Profile image is required.", 422);
  const profileImage = await uploadUserProfileImage(request.user, request.file);
  return sendSuccess(response, 200, "Profile image uploaded.", { profileImage });
});
