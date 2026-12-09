import mongoose from "mongoose";
import { randomBytes } from "node:crypto";
import { BLOOD_GROUPS } from "./Donor.js";

export const REQUEST_PRIORITIES = ["Critical", "High", "Normal"];
export const REQUEST_STATUSES = ["Searching", "Donor accepted", "In progress", "Completed", "Cancelled"];

const donorMatchSchema = new mongoose.Schema({
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true },
  matchedAt: { type: Date, default: Date.now },
}, { _id: false });

const donorResponseSchema = new mongoose.Schema({
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true },
  status: { type: String, enum: ["Accepted", "Declined"], required: true },
  respondedAt: { type: Date, default: Date.now },
}, { _id: false });

const statusHistorySchema = new mongoose.Schema({
  status: { type: String, required: true },
  stage: { type: String, enum: ["Request submitted", "Matching donors", "Donor response", "In progress", "Request completed", "Request cancelled"] },
  changedAt: { type: Date, default: Date.now },
  changedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  note: { type: String, trim: true, maxlength: 300 },
}, { _id: false });

const bloodRequestSchema = new mongoose.Schema({
  requestId: {
    type: String,
    unique: true,
    index: true,
    default: () => `LL-${Date.now().toString(36).toUpperCase()}-${randomBytes(2).toString("hex").toUpperCase()}`,
  },
  patientName: { type: String, required: true, trim: true, minlength: 2, maxlength: 100 },
  patient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true, index: true },
  units: { type: Number, required: true, min: 1, max: 50 },
  hospital: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital", index: true },
  hospitalName: { type: String, required: true, trim: true, maxlength: 150 },
  location: { type: String, required: true, trim: true, maxlength: 150, index: true },
  contactNumber: { type: String, required: true, trim: true, match: /^\+?[0-9\s().-]{7,20}$/ },
  priority: { type: String, enum: REQUEST_PRIORITIES, default: "Normal", index: true },
  requiredAt: { type: Date },
  additionalInformation: { type: String, trim: true, maxlength: 2000 },
  matchedDonors: [donorMatchSchema],
  acceptedDonors: [donorResponseSchema],
  status: { type: String, enum: REQUEST_STATUSES, default: "Searching", index: true },
  statusHistory: [statusHistorySchema],
}, { timestamps: true });

bloodRequestSchema.index({ status: 1, priority: 1, createdAt: -1 });
bloodRequestSchema.index({ location: 1, bloodGroup: 1, status: 1 });
const BloodRequest = mongoose.models.BloodRequest || mongoose.model("BloodRequest", bloodRequestSchema);
export default BloodRequest;
