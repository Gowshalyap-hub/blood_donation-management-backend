import Donor from "../models/Donor.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import {
  createDonorProfile,
  getDonorDashboard,
  getDonorDonationHistory,
  getIncomingRequests,
  searchDonors,
  setDonorAvailability,
  updateDonorProfile,
} from "../services/donorService.js";

export const createProfile = asyncHandler(async (request, response) => {
  const donor = await createDonorProfile(request.user._id, request.body);
  return sendSuccess(response, 201, "Donor profile created.", { donor });
});

export const getProfile = asyncHandler(async (request, response) => {
  const donor = await Donor.findOne({ user: request.user._id }).populate({ path: "user", select: "fullName email phone city profileImage" });
  if (!donor) throw new AppError("Donor profile not found.", 404);
  return sendSuccess(response, 200, "Donor profile loaded.", { donor });
});

export const updateProfile = asyncHandler(async (request, response) => {
  const donor = await updateDonorProfile(request.user._id, request.body);
  return sendSuccess(response, 200, "Donor profile updated.", { donor });
});

export const updateAvailability = asyncHandler(async (request, response) => {
  if (typeof request.body.available !== "boolean") throw new AppError("The available field must be true or false.", 422);
  const donor = await setDonorAvailability(request.user._id, request.body.available);
  return sendSuccess(response, 200, "Donor availability updated.", { availability: donor.availability, eligibilityStatus: donor.eligibilityStatus });
});

export const search = asyncHandler(async (request, response) => {
  const result = await searchDonors(request.query);
  return sendSuccess(response, 200, "Donor search completed.", result.donors, result.pagination);
});

export const history = asyncHandler(async (request, response) => {
  const result = await getDonorDonationHistory(request.user._id, request.query);
  return sendSuccess(response, 200, "Donation history loaded.", result.items, result.pagination);
});

export const dashboard = asyncHandler(async (request, response) => {
  const stats = await getDonorDashboard(request.user._id);
  return sendSuccess(response, 200, "Donor dashboard loaded.", stats);
});

export const incomingRequests = asyncHandler(async (request, response) => {
  const result = await getIncomingRequests(request.user._id, request.query);
  return sendSuccess(response, 200, "Incoming requests loaded.", result.items, result.pagination);
});
