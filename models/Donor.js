import mongoose from "mongoose";

export const BLOOD_GROUPS = ["O+", "O-", "A+", "A-", "B+", "B-", "AB+", "AB-"];

const donorSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true, index: true },
  age: { type: Number, min: 16, max: 100 },
  gender: { type: String, enum: ["Male", "Female", "Other", "Prefer not to say"] },
  weightKg: { type: Number, min: 1, max: 400 },
  city: { type: String, trim: true, maxlength: 100, index: true },
  address: { type: String, trim: true, maxlength: 300 },
  availability: { type: Boolean, default: false, index: true },
  lastDonationDate: { type: Date },
  eligibilityStatus: { type: String, enum: ["Eligible", "Ineligible"], default: "Ineligible", index: true },
  eligibilityReason: { type: String, default: "Complete age and weight details to check eligibility." },
  emergencyContact: { type: String, trim: true, match: /^\+?[0-9\s().-]{7,20}$/ },
  donationHistory: [{ type: mongoose.Schema.Types.ObjectId, ref: "Donation" }],
}, { timestamps: true });

donorSchema.index({ bloodGroup: 1, city: 1, availability: 1, eligibilityStatus: 1 });
const Donor = mongoose.models.Donor || mongoose.model("Donor", donorSchema);
export default Donor;
