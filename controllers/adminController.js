import User, { USER_ROLES } from "../models/User.js";
import Donor from "../models/Donor.js";
import Hospital from "../models/Hospital.js";
import BloodBank from "../models/BloodBank.js";
import BloodRequest from "../models/BloodRequest.js";
import Donation from "../models/Donation.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { escapeRegex, getPagination } from "../utils/query.js";
import { createNotification } from "../services/notificationService.js";
import { findRequests } from "../services/bloodRequestService.js";

export const dashboard = asyncHandler(async (_request, response) => {
  const [totalUsers, donors, hospitals, bloodBanks, totalRequests, completedRequests, pendingRequests, criticalRequests, recentRequests, recentUsers] = await Promise.all([
    User.countDocuments(),
    Donor.countDocuments(),
    Hospital.countDocuments(),
    BloodBank.countDocuments(),
    BloodRequest.countDocuments(),
    BloodRequest.countDocuments({ status: "Completed" }),
    BloodRequest.countDocuments({ status: { $in: ["Searching", "Donor accepted", "In progress"] } }),
    BloodRequest.countDocuments({ priority: "Critical", status: { $nin: ["Completed", "Cancelled"] } }),
    BloodRequest.find().sort({ createdAt: -1 }).limit(5).select("requestId patientName status priority createdAt"),
    User.find().sort({ createdAt: -1 }).limit(5).select("fullName role createdAt"),
  ]);
  const recentActivities = [
    ...recentRequests.map(item => ({ type: "Request", message: `${item.requestId}: ${item.status}`, createdAt: item.createdAt })),
    ...recentUsers.map(item => ({ type: "User", message: `${item.fullName} registered as ${item.role}`, createdAt: item.createdAt })),
  ].sort((a, b) => b.createdAt - a.createdAt).slice(0, 10);
  return sendSuccess(response, 200, "Admin dashboard loaded.", {
    totalUsers, donors, hospitals, bloodBanks, totalRequests, completedRequests, pendingRequests, criticalRequests, recentActivities,
  });
});

export const listUsers = asyncHandler(async (request, response) => {
  const { page, limit, skip } = getPagination(request.query);
  const filter = {};
  if (request.query.role && USER_ROLES.includes(request.query.role)) filter.role = request.query.role;
  if (request.query.status && ["Active", "Blocked"].includes(request.query.status)) filter.accountStatus = request.query.status;
  if (request.query.search) {
    const pattern = new RegExp(escapeRegex(request.query.search.trim()), "i");
    filter.$or = [{ fullName: pattern }, { email: pattern }, { phone: pattern }];
  }
  const [items, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);
  return sendSuccess(response, 200, "Users loaded.", items, { page, limit, total, pages: Math.ceil(total / limit) });
});

export const getUser = asyncHandler(async (request, response) => {
  const user = await User.findById(request.params.id);
  if (!user) throw new AppError("User not found.", 404);
  let profile = null;
  if (user.role === "Donor") profile = await Donor.findOne({ user: user._id });
  if (user.role === "Hospital") profile = await Hospital.findOne({ user: user._id });
  if (user.role === "Blood Bank") profile = await BloodBank.findOne({ user: user._id });
  return sendSuccess(response, 200, "User details loaded.", { user, profile });
});

export const setUserStatus = asyncHandler(async (request, response) => {
  const { status } = request.body;
  if (!["Active", "Blocked"].includes(status)) throw new AppError("Status must be Active or Blocked.", 422);
  if (String(request.params.id) === String(request.user._id)) throw new AppError("Administrators cannot change their own account status.", 409);
  const user = await User.findByIdAndUpdate(
    request.params.id,
    { $set: { accountStatus: status }, $inc: { tokenVersion: 1 } },
    { new: true, runValidators: true, select: "+tokenVersion" },
  );
  if (!user) throw new AppError("User not found.", 404);
  return sendSuccess(response, 200, `User account ${status.toLowerCase()}.`, { user });
});

export const listDonors = asyncHandler(async (request, response) => {
  const { page, limit, skip } = getPagination(request.query);
  const filter = {};
  if (request.query.bloodGroup) filter.bloodGroup = request.query.bloodGroup;
  if (request.query.city) filter.city = { $regex: escapeRegex(request.query.city), $options: "i" };
  const [items, total] = await Promise.all([
    Donor.find(filter).populate({ path: "user", select: "fullName email phone accountStatus" }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Donor.countDocuments(filter),
  ]);
  return sendSuccess(response, 200, "Donors loaded.", items, { page, limit, total, pages: Math.ceil(total / limit) });
});

export const listHospitals = asyncHandler(async (request, response) => {
  const { page, limit, skip } = getPagination(request.query);
  const filter = {};
  if (request.query.status && ["Pending", "Verified", "Rejected"].includes(request.query.status)) filter.verificationStatus = request.query.status;
  if (request.query.city) filter.city = { $regex: escapeRegex(request.query.city), $options: "i" };
  const [items, total] = await Promise.all([
    Hospital.find(filter).populate({ path: "user", select: "fullName email accountStatus" }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Hospital.countDocuments(filter),
  ]);
  return sendSuccess(response, 200, "Hospitals loaded.", items, { page, limit, total, pages: Math.ceil(total / limit) });
});

export const verifyHospital = asyncHandler(async (request, response) => {
  const status = request.body.status;
  if (!["Verified", "Rejected"].includes(status)) throw new AppError("Verification status must be Verified or Rejected.", 422);
  const hospital = await Hospital.findByIdAndUpdate(
    request.params.id,
    { $set: { verificationStatus: status, verifiedBy: request.user._id, verifiedAt: new Date() } },
    { new: true, runValidators: true },
  );
  if (!hospital) throw new AppError("Hospital not found.", 404);
  await createNotification({
    recipient: hospital.user,
    title: "Hospital verification updated",
    message: `Your hospital profile verification status is ${status.toLowerCase()}.`,
    type: "Verification",
  });
  return sendSuccess(response, 200, "Hospital verification updated.", { hospital });
});

export const listBloodBanks = asyncHandler(async (request, response) => {
  const { page, limit, skip } = getPagination(request.query);
  const filter = {};
  if (request.query.status && ["Pending", "Verified", "Rejected"].includes(request.query.status)) filter.verificationStatus = request.query.status;
  if (request.query.city) filter.city = { $regex: escapeRegex(request.query.city), $options: "i" };
  const [items, total] = await Promise.all([
    BloodBank.find(filter).populate({ path: "user", select: "fullName email accountStatus" }).sort({ createdAt: -1 }).skip(skip).limit(limit),
    BloodBank.countDocuments(filter),
  ]);
  return sendSuccess(response, 200, "Blood banks loaded.", items, { page, limit, total, pages: Math.ceil(total / limit) });
});

export const verifyBloodBank = asyncHandler(async (request, response) => {
  const status = request.body.status;
  if (!["Verified", "Rejected"].includes(status)) throw new AppError("Verification status must be Verified or Rejected.", 422);
  const bloodBank = await BloodBank.findByIdAndUpdate(
    request.params.id,
    { $set: { verificationStatus: status, verifiedBy: request.user._id, verifiedAt: new Date() } },
    { new: true, runValidators: true },
  );
  if (!bloodBank) throw new AppError("Blood bank not found.", 404);
  await createNotification({
    recipient: bloodBank.user,
    title: "Blood bank verification updated",
    message: `Your blood bank profile verification status is ${status.toLowerCase()}.`,
    type: "Verification",
  });
  return sendSuccess(response, 200, "Blood bank verification updated.", { bloodBank });
});

export const listRequests = asyncHandler(async (request, response) => {
  const result = await findRequests(request.query, request.user);
  return sendSuccess(response, 200, "All blood requests loaded.", result.items, result.pagination);
});

export const listDonations = asyncHandler(async (request, response) => {
  const { page, limit, skip } = getPagination(request.query);
  const [items, total] = await Promise.all([
    Donation.find().populate({ path: "donor", select: "bloodGroup user", populate: { path: "user", select: "fullName" } })
      .populate("bloodRequest", "requestId hospitalName").populate("hospital", "hospitalName city")
      .sort({ donationDate: -1 }).skip(skip).limit(limit),
    Donation.countDocuments(),
  ]);
  return sendSuccess(response, 200, "Donation records loaded.", items, { page, limit, total, pages: Math.ceil(total / limit) });
});

export const analytics = asyncHandler(async (_request, response) => {
  const [donorsByBloodGroup, requestsByStatus, requestsByPriority] = await Promise.all([
    Donor.aggregate([{ $group: { _id: "$bloodGroup", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    BloodRequest.aggregate([{ $group: { _id: "$status", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
    BloodRequest.aggregate([{ $group: { _id: "$priority", count: { $sum: 1 } } }, { $sort: { _id: 1 } }]),
  ]);
  return sendSuccess(response, 200, "Platform analytics loaded.", { donorsByBloodGroup, requestsByStatus, requestsByPriority });
});
