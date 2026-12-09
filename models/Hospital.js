import mongoose from "mongoose";

const hospitalSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, unique: true, index: true },
  hospitalName: { type: String, required: true, trim: true, maxlength: 150 },
  registrationNumber: { type: String, required: true, unique: true, trim: true, uppercase: true },
  address: { type: String, required: true, trim: true, maxlength: 300 },
  city: { type: String, required: true, trim: true, maxlength: 100, index: true },
  contactNumber: { type: String, required: true, trim: true, match: /^\+?[0-9\s().-]{7,20}$/ },
  email: { type: String, required: true, lowercase: true, trim: true, match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/ },
  verificationStatus: { type: String, enum: ["Pending", "Verified", "Rejected"], default: "Pending", index: true },
  verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
  verifiedAt: { type: Date },
}, { timestamps: true });

const Hospital = mongoose.models.Hospital || mongoose.model("Hospital", hospitalSchema);
export default Hospital;
