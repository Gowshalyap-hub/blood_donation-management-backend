import Hospital from "../models/Hospital.js";
import BloodRequest from "../models/BloodRequest.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPagination } from "../utils/query.js";

const editableFields = ["hospitalName", "registrationNumber", "address", "city", "contactNumber", "email"];

export const register = asyncHandler(async (request, response) => {
  if (request.user.role !== "Hospital") throw new AppError("Register a Hospital account before creating this profile.", 403);
  if (await Hospital.exists({ user: request.user._id })) throw new AppError("Hospital profile already exists.", 409);
  const { hospitalName, registrationNumber, address, city, contactNumber } = request.body;
  const profile = await Hospital.create({
    hospitalName,
    registrationNumber,
    address,
    city,
    contactNumber,
    user: request.user._id,
    email: request.body.email || request.user.email,
  });
  return sendSuccess(response, 201, "Hospital profile submitted for admin verification.", { hospital: profile });
});

export const getProfile = asyncHandler(async (request, response) => {
  const hospital = await Hospital.findOne({ user: request.user._id });
  if (!hospital) throw new AppError("Hospital profile not found.", 404);
  return sendSuccess(response, 200, "Hospital profile loaded.", { hospital });
});

export const updateProfile = asyncHandler(async (request, response) => {
  const hospital = await Hospital.findOne({ user: request.user._id });
  if (!hospital) throw new AppError("Hospital profile not found.", 404);
  for (const field of editableFields) if (Object.hasOwn(request.body, field)) hospital[field] = request.body[field];
  await hospital.save();
  return sendSuccess(response, 200, "Hospital profile updated.", { hospital });
});

export const dashboard = asyncHandler(async (request, response) => {
  const hospital = request.hospital;
  const [totalRequests, activeRequests, completedRequests, criticalRequests] = await Promise.all([
    BloodRequest.countDocuments({ hospital: hospital._id }),
    BloodRequest.countDocuments({ hospital: hospital._id, status: { $nin: ["Completed", "Cancelled"] } }),
    BloodRequest.countDocuments({ hospital: hospital._id, status: "Completed" }),
    BloodRequest.countDocuments({ hospital: hospital._id, priority: "Critical", status: { $nin: ["Completed", "Cancelled"] } }),
  ]);
  return sendSuccess(response, 200, "Hospital dashboard loaded.", { totalRequests, activeRequests, completedRequests, criticalRequests });
});

export const requests = asyncHandler(async (request, response) => {
  const { page, limit, skip } = getPagination(request.query);
  const filter = { hospital: request.hospital._id };
  const [items, total] = await Promise.all([
    BloodRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    BloodRequest.countDocuments(filter),
  ]);
  return sendSuccess(response, 200, "Hospital requests loaded.", items, { page, limit, total, pages: Math.ceil(total / limit) });
});
