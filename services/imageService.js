import streamifier from "streamifier";
import User from "../models/User.js";
import { getCloudinary } from "../config/cloudinary.js";
import AppError from "../utils/AppError.js";

function uploadBuffer(cloudinary, buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { folder: "lifelink/profile-images", resource_type: "image" },
      (error, result) => {
        if (error) return reject(new AppError("Cloudinary profile image upload failed. Check Cloudinary configuration and try again.", 502));
        if (!result?.secure_url || !result.public_id) return reject(new AppError("Cloudinary did not return a valid image result.", 502));
        return resolve(result);
      },
    );
    streamifier.createReadStream(buffer).pipe(stream);
  });
}

export async function uploadUserProfileImage(user, file) {
  const cloudinary = getCloudinary();
  const uploaded = await uploadBuffer(cloudinary, file.buffer);
  try {
    await User.updateOne({ _id: user._id }, {
      $set: { profileImage: { url: uploaded.secure_url, publicId: uploaded.public_id } },
    });
  } catch (error) {
    await cloudinary.uploader.destroy(uploaded.public_id).catch(cleanupError => {
      console.error(`Uploaded profile image cleanup failed (${cleanupError.name || "Cloudinary error"}).`);
    });
    throw error;
  }
  if (user.profileImage?.publicId) {
    await cloudinary.uploader.destroy(user.profileImage.publicId).catch(error => {
      console.error(`Old profile image cleanup failed (${error.name || "Cloudinary error"}).`);
    });
  }
  return { url: uploaded.secure_url, publicId: uploaded.public_id };
}
