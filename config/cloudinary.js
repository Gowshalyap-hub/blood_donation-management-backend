import { v2 as cloudinary } from "cloudinary";
import AppError from "../utils/AppError.js";

const cloudinaryVariables = ["CLOUDINARY_CLOUD_NAME", "CLOUDINARY_API_KEY", "CLOUDINARY_API_SECRET"];

export function isCloudinaryConfigured() {
  return cloudinaryVariables.every(name => Boolean(process.env[name]?.trim()));
}

export function getCloudinary() {
  const missing = cloudinaryVariables.filter(name => !process.env[name]?.trim());
  if (missing.length) {
    throw new AppError(`Profile image upload is unavailable. Configure ${missing.join(", ")} in blood_backend/.env.`, 503);
  }
  cloudinary.config({
    cloud_name: process.env.CLOUDINARY_CLOUD_NAME,
    api_key: process.env.CLOUDINARY_API_KEY,
    api_secret: process.env.CLOUDINARY_API_SECRET,
    secure: true,
  });
  return cloudinary;
}
