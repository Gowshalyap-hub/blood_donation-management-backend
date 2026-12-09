import Hospital from "../models/Hospital.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import {
  acceptRequest,
  cancelRequest,
  canUserViewRequest,
  changeRequestStatus,
  createBloodRequest,
  declineRequest,
  findRequestById,
  findRequests,
  getUrgentRequests,
} from "../services/bloodRequestService.js";
import { findEligibleMatchingDonors } from "../services/donorService.js";

async function assertCanManageRequest(request, user) {
  if (user.role === "Admin" || String(request.patient?._id || request.patient) === String(user._id)) return;
  if (user.role === "Hospital") {
    const hospital = await Hospital.findOne({ user: user._id }).select("_id");
    if (hospital && String(request.hospital?._id || request.hospital) === String(hospital._id)) return;
  }
  throw new AppError("You do not have permission to change this blood request.", 403);
}

export const create = asyncHandler(async (request, response) => {
  const bloodRequest = await createBloodRequest(request.user, request.body);
  return sendSuccess(response, 201, "Blood request created.", { request: bloodRequest });
});

export const list = asyncHandler(async (request, response) => {
  const result = await findRequests(request.query, request.user);
  return sendSuccess(response, 200, "Blood requests loaded.", result.items, result.pagination);
});

export const myRequests = asyncHandler(async (request, response) => {
  const result = await findRequests(request.query, request.user);
  return sendSuccess(response, 200, "Your blood requests loaded.", result.items, result.pagination);
});

export const urgent = asyncHandler(async (request, response) => {
  const result = await getUrgentRequests(request.query, request.user);
  return sendSuccess(response, 200, "Critical requests loaded.", result.items, result.pagination);
});

export const getById = asyncHandler(async (request, response) => {
  const bloodRequest = await findRequestById(request.params.id);
  if (!(await canUserViewRequest(bloodRequest, request.user))) throw new AppError("You do not have access to this blood request.", 403);
  return sendSuccess(response, 200, "Blood request loaded.", { request: bloodRequest });
});

export const update = asyncHandler(async (request, response) => {
  const bloodRequest = await findRequestById(request.params.id);
  await assertCanManageRequest(bloodRequest, request.user);
  if (bloodRequest.status !== "Searching") throw new AppError("Only a request still searching for donors can be edited.", 409);
  const fields = ["patientName", "bloodGroup", "units", "hospitalName", "location", "contactNumber", "priority", "requiredAt", "additionalInformation"];
  for (const field of fields) if (Object.hasOwn(request.body, field)) bloodRequest[field] = request.body[field];
  if (request.body.bloodGroup || request.body.location) {
    const matchingDonors = await findEligibleMatchingDonors(bloodRequest);
    bloodRequest.matchedDonors = matchingDonors.map(donor => ({ donor: donor._id }));
  }
  await bloodRequest.save();
  return sendSuccess(response, 200, "Blood request updated.", { request: bloodRequest });
});

export const updateStatus = asyncHandler(async (request, response) => {
  const bloodRequest = await findRequestById(request.params.id);
  await changeRequestStatus(bloodRequest, request.body.status, request.user);
  return sendSuccess(response, 200, "Blood request status updated.", { request: bloodRequest });
});

export const cancel = asyncHandler(async (request, response) => {
  const bloodRequest = await findRequestById(request.params.id);
  await assertCanManageRequest(bloodRequest, request.user);
  await cancelRequest(bloodRequest, request.user);
  return sendSuccess(response, 200, "Blood request cancelled.", { request: bloodRequest });
});

export const accept = asyncHandler(async (request, response) => {
  const bloodRequest = await findRequestById(request.params.id);
  await acceptRequest(bloodRequest, request.user);
  return sendSuccess(response, 200, "You accepted this blood request.", { request: bloodRequest });
});

export const decline = asyncHandler(async (request, response) => {
  const bloodRequest = await findRequestById(request.params.id);
  await declineRequest(bloodRequest, request.user);
  return sendSuccess(response, 200, "You declined this blood request.", { request: bloodRequest });
});

export const track = asyncHandler(async (request, response) => {
  const bloodRequest = await findRequestById(request.params.id);
  if (!(await canUserViewRequest(bloodRequest, request.user))) throw new AppError("You do not have access to this blood request.", 403);
  return sendSuccess(response, 200, "Request tracking history loaded.", {
    requestId: bloodRequest.requestId,
    status: bloodRequest.status,
    statusHistory: bloodRequest.statusHistory,
    acceptedDonors: bloodRequest.acceptedDonors,
  });
});
