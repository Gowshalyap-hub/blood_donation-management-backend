import BloodBank from "../models/BloodBank.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { escapeRegex, getPagination } from "../utils/query.js";

const editableFields = ["bloodBankName", "registrationNumber", "location", "city", "contactNumber", "email"];

export const register = asyncHandler(async (request, response) => {
  if (request.user.role !== "Blood Bank") throw new AppError("Register a Blood Bank account before creating this profile.", 403);
  if (await BloodBank.exists({ user: request.user._id })) throw new AppError("Blood bank profile already exists.", 409);
  const { bloodBankName, registrationNumber, location, city, contactNumber } = request.body;
  const profile = await BloodBank.create({
    bloodBankName,
    registrationNumber,
    location,
    city,
    contactNumber,
    user: request.user._id,
    email: request.body.email || request.user.email,
  });
  return sendSuccess(response, 201, "Blood bank profile submitted for admin verification.", { bloodBank: profile });
});

export const getProfile = asyncHandler(async (request, response) => {
  const bloodBank = await BloodBank.findOne({ user: request.user._id });
  if (!bloodBank) throw new AppError("Blood bank profile not found.", 404);
  return sendSuccess(response, 200, "Blood bank profile loaded.", { bloodBank });
});

export const updateProfile = asyncHandler(async (request, response) => {
  const bloodBank = await BloodBank.findOne({ user: request.user._id });
  if (!bloodBank) throw new AppError("Blood bank profile not found.", 404);
  for (const field of editableFields) if (Object.hasOwn(request.body, field)) bloodBank[field] = request.body[field];
  await bloodBank.save();
  return sendSuccess(response, 200, "Blood bank profile updated.", { bloodBank });
});

export const addInventory = asyncHandler(async (request, response) => {
  const { bloodGroup, units } = request.body;
  if (!Number.isInteger(units) || units < 0 || units > 100000) throw new AppError("Units must be a non-negative whole number.", 422);
  const bloodBank = request.bloodBank;
  let item = bloodBank.inventory.find(entry => entry.bloodGroup === bloodGroup);
  if (item) {
    const previousUnits = item.units;
    if (previousUnits + units > 100000) throw new AppError("Inventory cannot exceed 100000 units per blood group.", 422);
    item.units += units;
    item.updatedAt = new Date();
    item.history.push({ previousUnits, newUnits: item.units, changedBy: request.user._id });
    bloodBank.inventoryHistory.push({ bloodGroup, previousUnits, newUnits: item.units, action: "Added", changedBy: request.user._id });
  } else {
    bloodBank.inventory.push({ bloodGroup, units, history: [{ previousUnits: 0, newUnits: units, changedBy: request.user._id }] });
    bloodBank.inventoryHistory.push({ bloodGroup, previousUnits: 0, newUnits: units, action: "Added", changedBy: request.user._id });
  }
  await bloodBank.save();
  return sendSuccess(response, 201, "Inventory updated.", { inventory: bloodBank.inventory });
});

export const getInventory = asyncHandler(async (request, response) => {
  return sendSuccess(response, 200, "Inventory loaded.", { inventory: request.bloodBank.inventory });
});

export const updateInventory = asyncHandler(async (request, response) => {
  const item = request.bloodBank.inventory.id(request.params.id);
  if (!item) throw new AppError("Inventory entry not found.", 404);
  const units = request.body.units;
  if (!Number.isInteger(units) || units < 0 || units > 100000) throw new AppError("Units must be a non-negative whole number.", 422);
  const previousUnits = item.units;
  item.units = units;
  item.updatedAt = new Date();
  item.history.push({ previousUnits, newUnits: units, changedBy: request.user._id });
  request.bloodBank.inventoryHistory.push({ bloodGroup: item.bloodGroup, previousUnits, newUnits: units, action: "Adjusted", changedBy: request.user._id });
  await request.bloodBank.save();
  return sendSuccess(response, 200, "Inventory entry updated.", { item });
});

export const removeInventory = asyncHandler(async (request, response) => {
  const item = request.bloodBank.inventory.id(request.params.id);
  if (!item) throw new AppError("Inventory entry not found.", 404);
  request.bloodBank.inventoryHistory.push({ bloodGroup: item.bloodGroup, previousUnits: item.units, newUnits: 0, action: "Removed", changedBy: request.user._id });
  item.deleteOne();
  await request.bloodBank.save();
  return sendSuccess(response, 200, "Inventory entry removed.", null);
});

export const searchInventory = asyncHandler(async (request, response) => {
  const { page, limit, skip } = getPagination(request.query);
  const filter = { verificationStatus: "Verified" };
  if (request.query.city || request.query.location) filter.city = { $regex: escapeRegex(request.query.city || request.query.location), $options: "i" };
  if (request.query.bloodGroup) filter.inventory = { $elemMatch: { bloodGroup: request.query.bloodGroup, units: { $gt: 0 } } };
  else filter["inventory.units"] = { $gt: 0 };
  const [banks, total] = await Promise.all([
    BloodBank.find(filter).select("bloodBankName city location contactNumber inventory")
      .sort({ city: 1 }).skip(skip).limit(limit).lean(),
    BloodBank.countDocuments(filter),
  ]);
  const results = banks.map(bank => ({
    id: bank._id,
    bloodBankName: bank.bloodBankName,
    city: bank.city,
    location: bank.location,
    contactNumber: bank.contactNumber,
    inventory: bank.inventory.filter(item => item.units > 0 && (!request.query.bloodGroup || item.bloodGroup === request.query.bloodGroup)),
  }));
  return sendSuccess(response, 200, "Blood bank inventory search completed.", results, { page, limit, total, pages: Math.ceil(total / limit) });
});
