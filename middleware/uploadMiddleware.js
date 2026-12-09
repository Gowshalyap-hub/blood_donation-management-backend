import multer from "multer";
import { fileTypeFromBuffer } from "file-type";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

const supportedImageTypes = new Set(["image/jpeg", "image/png", "image/webp"]);
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1 },
  fileFilter(_request, file, callback) {
    if (!supportedImageTypes.has(file.mimetype)) {
      return callback(new AppError("Only JPEG, PNG, and WebP profile images are supported.", 415));
    }
    return callback(null, true);
  },
});

export const uploadProfileImage = upload.single("image");

export const validateImageSignature = asyncHandler(async (request, _response, next) => {
  if (!request.file) throw new AppError("Select an image file using the 'image' field.", 422);
  const detected = await fileTypeFromBuffer(request.file.buffer);
  if (!detected || !supportedImageTypes.has(detected.mime) || detected.mime !== request.file.mimetype) {
    throw new AppError("The uploaded file content is not a supported image.", 415);
  }
  next();
});
