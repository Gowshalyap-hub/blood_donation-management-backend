import mongoose from "mongoose";
import { BLOOD_GROUPS } from "./Donor.js";

const donationSchema = new mongoose.Schema({
  donor: { type: mongoose.Schema.Types.ObjectId, ref: "Donor", required: true, index: true },
  bloodRequest: { type: mongoose.Schema.Types.ObjectId, ref: "BloodRequest", required: true },
  hospital: { type: mongoose.Schema.Types.ObjectId, ref: "Hospital" },
  bloodGroup: { type: String, enum: BLOOD_GROUPS, required: true },
  unitsDonated: { type: Number, required: true, min: 1, max: 50 },
  donationDate: { type: Date, required: true, default: Date.now },
  status: { type: String, enum: ["Scheduled", "Completed", "Cancelled"], default: "Scheduled", index: true },
}, { timestamps: true });

donationSchema.index({ donor: 1, bloodRequest: 1 }, { unique: true });
const Donation = mongoose.models.Donation || mongoose.model("Donation", donationSchema);
export default Donation;
