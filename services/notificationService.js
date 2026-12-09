import Notification from "../models/Notification.js";
import Hospital from "../models/Hospital.js";
import Donor from "../models/Donor.js";

export async function createNotification(notification) {
  return Notification.create(notification);
}

export async function createNotifications(notifications) {
  if (!notifications.length) return [];
  return Notification.insertMany(notifications, { ordered: true });
}

export async function notifyRequestParticipants(request, title, message, type = "Status", excludedUserIds = []) {
  const recipientIds = [request.patient];
  if (request.hospital) {
    const hospital = await Hospital.findById(request.hospital).select("user");
    if (hospital) recipientIds.push(hospital.user);
  }
  const acceptedDonorIds = (request.acceptedDonors || [])
    .filter(response => response.status === "Accepted")
    .map(response => response.donor?._id || response.donor);
  if (acceptedDonorIds.length) {
    const donors = await Donor.find({ _id: { $in: acceptedDonorIds } }).select("user");
    recipientIds.push(...donors.map(donor => donor.user));
  }
  const excluded = new Set(excludedUserIds.map(id => String(id)));
  const uniqueRecipients = [...new Map(recipientIds.filter(Boolean).filter(id => !excluded.has(String(id))).map(id => [String(id), id])).values()];
  return createNotifications(uniqueRecipients.map(recipient => ({
    recipient,
    title,
    message,
    type,
    relatedRequestId: request.requestId,
  })));
}
