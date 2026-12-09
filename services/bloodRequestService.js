import mongoose from "mongoose";
import BloodRequest, { REQUEST_STATUSES } from "../models/BloodRequest.js";
import Donor from "../models/Donor.js";
import Donation from "../models/Donation.js";
import Hospital from "../models/Hospital.js";
import { canDonateRedCells } from "../utils/bloodCompatibility.js";
import { escapeRegex, getPagination } from "../utils/query.js";
import AppError from "../utils/AppError.js";
import { createNotifications, notifyRequestParticipants } from "./notificationService.js";
import { calculateEligibility, findEligibleMatchingDonors } from "./donorService.js";

const idOf = value => String(value?._id || value);

export async function createBloodRequest(user, input) {
  let hospital = null;
  if (user.role === "Hospital") {
    hospital = await Hospital.findOne({ user: user._id });
    if (!hospital || hospital.verificationStatus !== "Verified") {
      throw new AppError("A verified hospital profile is required to create a hospital request.", 403);
    }
  }
  const request = new BloodRequest({
    patientName: input.patientName,
    patient: user._id,
    bloodGroup: input.bloodGroup,
    units: input.units,
    hospital: hospital?._id,
    hospitalName: hospital?.hospitalName || input.hospitalName,
    location: hospital?.city || input.location,
    contactNumber: input.contactNumber || hospital?.contactNumber,
    priority: input.priority,
    requiredAt: input.requiredAt,
    additionalInformation: input.additionalInformation,
    statusHistory: [
      { status: "Searching", stage: "Request submitted", changedBy: user._id, note: "Request submitted." },
      { status: "Searching", stage: "Matching donors", changedBy: user._id, note: "Matching eligible donors." },
    ],
  });
  const matches = await findEligibleMatchingDonors(request);
  request.matchedDonors = matches.map(donor => ({ donor: donor._id }));
  await request.save();
  await createNotifications(matches.map(donor => ({
    recipient: donor.user,
    title: request.priority === "Critical" ? "Emergency blood requirement" : "New matching blood request",
    message: `${request.bloodGroup} blood is needed in ${request.location}.`,
    type: request.priority === "Critical" ? "Emergency" : "Request",
    relatedRequestId: request.requestId,
  })));
  return request;
}

export async function findRequests(query, user) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};
  if (user.role === "Admin") {
    // Admin can search all requests.
  } else if (user.role === "Hospital") {
    const hospital = await Hospital.findOne({ user: user._id }).select("_id");
    if (!hospital) throw new AppError("Hospital profile not found.", 404);
    filter.hospital = hospital._id;
  } else if (user.role === "Patient / Requester") {
    filter.patient = user._id;
  } else if (user.role === "Donor") {
    const donor = await Donor.findOne({ user: user._id }).select("_id");
    if (!donor) throw new AppError("Donor profile not found.", 404);
    filter["matchedDonors.donor"] = donor._id;
  } else {
    filter._id = { $exists: false };
  }
  if (query.status && REQUEST_STATUSES.includes(query.status)) filter.status = query.status;
  if (query.bloodGroup) filter.bloodGroup = query.bloodGroup;
  if (query.priority) filter.priority = query.priority;
  if (query.location) filter.location = { $regex: escapeRegex(query.location), $options: "i" };
  const [items, total] = await Promise.all([
    BloodRequest.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    BloodRequest.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function findRequestById(id) {
  const filter = mongoose.isValidObjectId(id) ? { $or: [{ _id: id }, { requestId: id }] } : { requestId: id };
  const request = await BloodRequest.findOne(filter)
    .populate({ path: "patient", select: "fullName phone" })
    .populate({ path: "hospital", select: "hospitalName city contactNumber" })
    .populate({ path: "acceptedDonors.donor", select: "bloodGroup user", populate: { path: "user", select: "fullName phone" } });
  if (!request) throw new AppError("Blood request not found.", 404);
  return request;
}

export async function canUserViewRequest(request, user) {
  if (user.role === "Admin" || String(request.patient?._id || request.patient) === String(user._id)) return true;
  if (user.role === "Hospital") {
    const hospital = await Hospital.findOne({ user: user._id }).select("_id");
    return Boolean(hospital && String(request.hospital?._id || request.hospital) === String(hospital._id));
  }
  if (user.role === "Donor") {
    const donor = await Donor.findOne({ user: user._id }).select("_id");
    return Boolean(donor && request.matchedDonors.some(match => String(match.donor?._id || match.donor) === String(donor._id)));
  }
  return false;
}

export async function acceptRequest(request, user) {
  if (["Completed", "Cancelled"].includes(request.status)) throw new AppError("This request is no longer accepting responses.", 409);
  const donor = await Donor.findOne({ user: user._id });
  if (!donor) throw new AppError("Create a donor profile before responding to requests.", 404);
  Object.assign(donor, calculateEligibility(donor));
  if (!donor.availability || donor.eligibilityStatus !== "Eligible") {
    throw new AppError(`You cannot accept this request: ${donor.eligibilityReason}`, 422);
  }
  if (!canDonateRedCells(donor.bloodGroup, request.bloodGroup)) {
    throw new AppError("Your blood group is not compatible with this request. A medical professional must confirm suitability.", 422);
  }
  if (!request.matchedDonors.some(match => idOf(match.donor) === String(donor._id))) {
    throw new AppError("This request is not currently matched to your donor profile.", 403);
  }
  if (request.acceptedDonors.some(response => idOf(response.donor) === String(donor._id))) {
    throw new AppError("You have already responded to this request.", 409);
  }
  request.acceptedDonors.push({ donor: donor._id, status: "Accepted" });
  request.status = "Donor accepted";
  request.statusHistory.push({ status: request.status, stage: "Donor response", changedBy: user._id, note: "A donor accepted the request." });
  await request.save();
  await notifyRequestParticipants(request, "Donor accepted your request", `A donor has accepted request ${request.requestId}.`, "Response", [user._id]);
  return request;
}

export async function declineRequest(request, user) {
  if (["Completed", "Cancelled"].includes(request.status)) throw new AppError("This request is no longer accepting responses.", 409);
  const donor = await Donor.findOne({ user: user._id }).select("_id");
  if (!donor) throw new AppError("Create a donor profile before responding to requests.", 404);
  if (!request.matchedDonors.some(match => idOf(match.donor) === String(donor._id))) {
    throw new AppError("This request is not currently matched to your donor profile.", 403);
  }
  if (request.acceptedDonors.some(response => idOf(response.donor) === String(donor._id))) {
    throw new AppError("You have already responded to this request.", 409);
  }
  request.acceptedDonors.push({ donor: donor._id, status: "Declined" });
  request.statusHistory.push({ status: request.status, stage: "Donor response", changedBy: user._id, note: "A matched donor declined the request." });
  await request.save();
  await notifyRequestParticipants(request, "Donor declined a request", `A matched donor declined request ${request.requestId}.`, "Response", [user._id]);
  return request;
}

async function recordCompletedDonations(request) {
  const accepted = request.acceptedDonors.filter(response => response.status === "Accepted");
  if (!accepted.length) return;
  const baseUnits = Math.floor(request.units / accepted.length);
  let remainder = request.units % accepted.length;
  const date = new Date();
  for (const response of accepted) {
    const donorId = response.donor?._id || response.donor;
    const units = baseUnits + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder -= 1;
    if (units < 1) continue;
    const donation = await Donation.findOneAndUpdate(
      { donor: donorId, bloodRequest: request._id },
      { $setOnInsert: { donor: donorId, bloodRequest: request._id, hospital: request.hospital, bloodGroup: request.bloodGroup, unitsDonated: units, donationDate: date, status: "Completed" } },
      { new: true, upsert: true, runValidators: true },
    );
    await Donor.updateOne({ _id: donorId }, {
      $set: { lastDonationDate: date, availability: false, eligibilityStatus: "Ineligible", eligibilityReason: "A recent donation requires a deferral period." },
      $addToSet: { donationHistory: donation._id },
    });
  }
}

export async function changeRequestStatus(request, status, user) {
  const transitions = {
    Searching: ["Donor accepted", "In progress", "Completed"],
    "Donor accepted": ["In progress", "Completed"],
    "In progress": ["Completed"],
  };
  if (!REQUEST_STATUSES.includes(status)) throw new AppError("Invalid request status.", 422);
  if (!transitions[request.status]?.includes(status)) throw new AppError(`Cannot change request status from ${request.status} to ${status}.`, 409);
  if (status === "Completed" && !request.acceptedDonors.some(response => response.status === "Accepted")) {
    throw new AppError("A request cannot be completed before a donor accepts it.", 409);
  }
  request.status = status;
  const stage = status === "In progress" ? "In progress" : status === "Completed" ? "Request completed" : "Donor response";
  request.statusHistory.push({ status, stage, changedBy: user._id, note: `Status changed to ${status}.` });
  await request.save();
  if (status === "Completed") await recordCompletedDonations(request);
  await notifyRequestParticipants(request, "Blood request status updated", `Request ${request.requestId} is now ${status}.`, status === "Completed" ? "Status" : "Status");
  return request;
}

export async function cancelRequest(request, user) {
  if (["Completed", "Cancelled"].includes(request.status)) throw new AppError(`Cannot cancel a ${request.status.toLowerCase()} request.`, 409);
  request.status = "Cancelled";
  request.statusHistory.push({ status: "Cancelled", stage: "Request cancelled", changedBy: user._id, note: "Request cancelled." });
  await request.save();
  await notifyRequestParticipants(request, "Blood request cancelled", `Request ${request.requestId} was cancelled.`, "Status");
  return request;
}

export async function getUrgentRequests(query, user) {
  return findRequests({ ...query, priority: "Critical" }, user);
}
