import multer from "multer";
import mongoose from "mongoose";
import jwt from "jsonwebtoken";
import { sendError } from "../utils/apiResponse.js";

export default function errorHandler(error, _request, response, _next) {
  let statusCode = error.statusCode || 500;
  let message = error.message || "An unexpected server error occurred.";
  let details = error.details;

  if (error instanceof mongoose.Error.ValidationError) {
    statusCode = 422;
    message = "Request validation failed.";
    details = Object.values(error.errors).map(item => ({ field: item.path, message: item.message }));
  } else if (error instanceof mongoose.Error.CastError) {
    statusCode = 400;
    message = `Invalid value for ${error.path}.`;
  } else if (error?.code === 11000) {
    statusCode = 409;
    const field = Object.keys(error.keyPattern || {})[0] || "value";
    message = `A record with this ${field} already exists.`;
  } else if (error instanceof multer.MulterError) {
    statusCode = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    message = error.code === "LIMIT_FILE_SIZE" ? "Profile image must be 5 MB or smaller." : "The uploaded file could not be accepted.";
  } else if (error instanceof jwt.JsonWebTokenError) {
    statusCode = 401;
    message = "Authentication token is invalid.";
  } else if (error?.type === "entity.parse.failed") {
    statusCode = 400;
    message = "Request body must contain valid JSON.";
  }

  if (statusCode >= 500) {
    console.error(error);
    if (process.env.NODE_ENV === "production") message = "An unexpected server error occurred.";
  }
  return sendError(response, statusCode, message, details);
}
