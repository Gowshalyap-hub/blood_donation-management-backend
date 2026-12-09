import mongoose from "mongoose";

const notificationSchema = new mongoose.Schema({
  recipient: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
  title: { type: String, required: true, trim: true, maxlength: 150 },
  message: { type: String, required: true, trim: true, maxlength: 1000 },
  type: { type: String, enum: ["Request", "Emergency", "Response", "Status", "Verification", "System"], default: "System", index: true },
  relatedRequestId: { type: String, trim: true },
  isRead: { type: Boolean, default: false, index: true },
}, { timestamps: true });

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
const Notification = mongoose.models.Notification || mongoose.model("Notification", notificationSchema);
export default Notification;
