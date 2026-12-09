import Donor from "../models/Donor.js";
import Donation from "../models/Donation.js";
import BloodRequest from "../models/BloodRequest.js";
import { getCompatibleDonorGroups } from "../utils/bloodCompatibility.js";
import { escapeRegex, getPagination } from "../utils/query.js";
import AppError from "../utils/AppError.js";

function eligibilityFor(profile) {
  const minimumAge = Number(process.env.DONOR_MIN_AGE || 18);
  const maximumAge = Number(process.env.DONOR_MAX_AGE || 65);
  const minimumWeight = Number(process.env.DONOR_MIN_WEIGHT_KG || 50);
  const deferralDays = Number(process.env.DONATION_DEFERRAL_DAYS || 90);
  const reasons = [];

  if (!Number.isFinite(profile.age) || profile.age < minimumAge || profile.age > maximumAge) {
    reasons.push(`Age must be between ${minimumAge} and ${maximumAge} years.`);
  }
  if (!Number.isFinite(profile.weightKg) || profile.weightKg < minimumWeight) {
    reasons.push(`Weight must be at least ${minimumWeight} kg.`);
  }
  if (profile.lastDonationDate) {
    const eligibleDate = new Date(profile.lastDonationDate);
    eligibleDate.setDate(eligibleDate.getDate() + deferralDays);
    if (eligibleDate > new Date()) reasons.push(`Wait until ${eligibleDate.toISOString().slice(0, 10)} after your last donation.`);
  }
  return { eligibilityStatus: reasons.length ? "Ineligible" : "Eligible", eligibilityReason: reasons.join(" ") || "Meets the configured demo eligibility checks." };
}

export function calculateEligibility(profile) {
  return eligibilityFor(profile);
}

export async function createDonorProfile(userId, input) {
  if (await Donor.exists({ user: userId })) throw new AppError("A donor profile already exists for this account.", 409);
  const allowedFields = ["bloodGroup", "age", "gender", "weightKg", "city", "address", "availability", "lastDonationDate", "emergencyContact"];
  const profile = Object.fromEntries(allowedFields.filter(field => Object.hasOwn(input, field)).map(field => [field, input[field]]));
  const donor = new Donor({ ...profile, user: userId });
  Object.assign(donor, eligibilityFor(donor));
  if (donor.eligibilityStatus !== "Eligible") donor.availability = false;
  return donor.save();
}

export async function updateDonorProfile(userId, input) {
  const donor = await Donor.findOne({ user: userId });
  if (!donor) throw new AppError("Donor profile not found. Create your donor profile first.", 404);
  const allowedFields = ["bloodGroup", "age", "gender", "weightKg", "city", "address", "lastDonationDate", "emergencyContact"];
  for (const field of allowedFields) {
    if (Object.hasOwn(input, field)) donor[field] = input[field];
  }
  Object.assign(donor, eligibilityFor(donor));
  if (donor.eligibilityStatus !== "Eligible") donor.availability = false;
  return donor.save();
}

export async function setDonorAvailability(userId, available) {
  const donor = await Donor.findOne({ user: userId });
  if (!donor) throw new AppError("Donor profile not found.", 404);
  Object.assign(donor, eligibilityFor(donor));
  if (available && donor.eligibilityStatus !== "Eligible") {
    throw new AppError(`Availability cannot be enabled: ${donor.eligibilityReason}`, 422);
  }
  donor.availability = available;
  return donor.save();
}

export async function searchDonors(query) {
  const { page, limit, skip } = getPagination(query);
  const filter = {};
  const bloodGroup = query.recipientBloodGroup || query.bloodGroup;
  if (bloodGroup) {
    const groups = query.recipientBloodGroup ? getCompatibleDonorGroups(bloodGroup) : [bloodGroup];
    if (!groups.length) throw new AppError("Invalid blood group filter.", 422);
    filter.bloodGroup = { $in: groups };
  }
  const location = query.city || query.location;
  if (location) filter.city = { $regex: escapeRegex(location.trim()), $options: "i" };
  if (query.availability === "false") filter.availability = false;
  else if (query.availability !== "all") filter.availability = true;
  if (query.eligible === "false") filter.eligibilityStatus = "Ineligible";
  else if (query.eligible !== "all") filter.eligibilityStatus = "Eligible";

  const [donors, total] = await Promise.all([
    Donor.find(filter).select("bloodGroup city availability eligibilityStatus lastDonationDate user")
      .populate({ path: "user", select: "fullName profileImage" })
      .sort({ city: 1, createdAt: -1 }).skip(skip).limit(limit).lean(),
    Donor.countDocuments(filter),
  ]);
  return {
    donors: donors.map(donor => ({
      id: donor._id,
      name: donor.user?.fullName || "LifeLink donor",
      profileImage: donor.user?.profileImage?.url || "",
      bloodGroup: donor.bloodGroup,
      city: donor.city,
      availability: donor.availability,
      eligibilityStatus: donor.eligibilityStatus,
      lastDonationDate: donor.lastDonationDate,
    })),
    pagination: { page, limit, total, pages: Math.ceil(total / limit) },
  };
}

export async function getDonorDashboard(userId) {
  const donor = await Donor.findOne({ user: userId }).select("bloodGroup availability eligibilityStatus lastDonationDate");
  if (!donor) throw new AppError("Donor profile not found.", 404);
  const [donations, incomingRequests] = await Promise.all([
    Donation.countDocuments({ donor: donor._id, status: "Completed" }),
    BloodRequest.countDocuments({ "matchedDonors.donor": donor._id, status: { $in: ["Searching", "Donor accepted", "In progress"] } }),
  ]);
  return { donor, donations, incomingRequests };
}

export async function getDonorDonationHistory(userId, query) {
  const donor = await Donor.findOne({ user: userId }).select("_id");
  if (!donor) throw new AppError("Donor profile not found.", 404);
  const { page, limit, skip } = getPagination(query);
  const [items, total] = await Promise.all([
    Donation.find({ donor: donor._id }).populate("bloodRequest", "requestId hospitalName location")
      .populate("hospital", "hospitalName city").sort({ donationDate: -1 }).skip(skip).limit(limit),
    Donation.countDocuments({ donor: donor._id }),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function getIncomingRequests(userId, query) {
  const donor = await Donor.findOne({ user: userId }).select("_id");
  if (!donor) throw new AppError("Donor profile not found.", 404);
  const { page, limit, skip } = getPagination(query);
  const filter = { "matchedDonors.donor": donor._id };
  const [items, total] = await Promise.all([
    BloodRequest.find(filter).sort({ priority: 1, createdAt: -1 }).skip(skip).limit(limit)
      .select("requestId patientName bloodGroup units hospitalName location priority requiredAt status createdAt"),
    BloodRequest.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export async function findEligibleMatchingDonors(request) {
  const groups = getCompatibleDonorGroups(request.bloodGroup);
  const city = request.location ? { $regex: escapeRegex(request.location), $options: "i" } : undefined;
  const filter = { bloodGroup: { $in: groups }, availability: true, eligibilityStatus: "Eligible" };
  if (city) filter.city = city;
  return Donor.find(filter).select("_id user bloodGroup city");
}
