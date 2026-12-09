import Hospital from "../models/Hospital.js";
import BloodBank from "../models/BloodBank.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";

export const requireVerifiedHospital = asyncHandler(async (request, _response, next) => {
  const hospital = await Hospital.findOne({ user: request.user._id });
  if (!hospital || hospital.verificationStatus !== "Verified") {
    throw new AppError("Hospital verification is required for this operation.", 403);
  }
  request.hospital = hospital;
  next();
});

export const requireVerifiedBloodBank = asyncHandler(async (request, _response, next) => {
  const bloodBank = await BloodBank.findOne({ user: request.user._id });
  if (!bloodBank || bloodBank.verificationStatus !== "Verified") {
    throw new AppError("Blood bank verification is required for this operation.", 403);
  }
  request.bloodBank = bloodBank;
  next();
});
