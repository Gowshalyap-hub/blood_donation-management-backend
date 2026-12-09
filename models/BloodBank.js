import mongoose from "mongoose";
import { BLOOD_GROUPS } from "./Donor.js";

const inventoryHistorySchema = new mongoose.Schema({
  previousUnits: { type: Number, required: true, min: 0 },
  newUnits: { type: Number, required: true, min: 0 },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  changedAt: { type: Date, default: Date.now },
}, { _id: false });

const inventoryItemSchema = new mongoose.Schema({
  bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
  units: { type: Number, required: true, min: 0, max: 100000 },
  updatedAt: { type: Date, default: Date.now },
  history: [inventoryHistorySchema],
});

const inventoryActivitySchema = new mongoose.Schema({
  bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
  previousUnits: { type: Number, required: true, min: 0 },
  newUnits: { type: Number, required: true, min: 0 },
  action: { type: String, enum: ["Added", "Adjusted", "Removed"], required: true },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  changedAt: { type: Date, default: Date.now },
}, { _id: false });

const bloodBankSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  bloodBankName: { type: String, required: true, trim: true, maxlength: 150 },
  registrationNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  location: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 100, index: true },
  contactNumber: { type: String, required: true, trim: true, match: /^\+?[0-9\s().-]{7,20}$/ },
  email: { type: String, required: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  verificationStatus: { type: String, enum: ["Pending", "Verified", "Rejected"], default: "Pending", index: true },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  verifiedAt: { type: Date },
  inventory: { type: [inventoryItemSchema], default: [] },
  inventoryHistory: { type: [inventoryActivitySchema], default: [] },
}, { timestamps: true });

bloodBankSchema.path("inventory").validate(items => {
  const groups = items.map(item => item.bloodGroup);
  return new Set(groups).size === groups.length;
}, "Inventory can only contain one entry per blood group.");

const BloodBank = mongoose.models.BloodBank || mongoose.model("BloodBank", bloodBankSchema);
export default BloodBank;
