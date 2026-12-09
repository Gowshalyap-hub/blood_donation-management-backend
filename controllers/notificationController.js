import Notification from "../models/Notification.js";
import AppError from "../utils/AppError.js";
import asyncHandler from "../utils/asyncHandler.js";
import { sendSuccess } from "../utils/apiResponse.js";
import { getPagination } from "../utils/query.js";

async function listNotifications(request, unreadOnly) {
  const { page, limit, skip } = getPagination(request.query);
  const filter = { recipient: request.user._id };
  if (unreadOnly) filter.isRead = false;
  const [items, total] = await Promise.all([
    Notification.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Notification.countDocuments(filter),
  ]);
  return { items, pagination: { page, limit, total, pages: Math.ceil(total / limit) } };
}

export const list = asyncHandler(async (request, response) => {
  const result = await listNotifications(request, false);
  return sendSuccess(response, 200, "Notifications loaded.", result.items, result.pagination);
});

export const unread = asyncHandler(async (request, response) => {
  const result = await listNotifications(request, true);
  return sendSuccess(response, 200, "Unread notifications loaded.", result.items, result.pagination);
});

export const markRead = asyncHandler(async (request, response) => {
  const notification = await Notification.findOneAndUpdate(
    { _id: request.params.id, recipient: request.user._id },
    { $set: { isRead: true } },
    { new: true, runValidators: true },
  );
  if (!notification) throw new AppError("Notification not found.", 404);
  return sendSuccess(response, 200, "Notification marked as read.", { notification });
});

export const markAllRead = asyncHandler(async (request, response) => {
  const result = await Notification.updateMany({ recipient: request.user._id, isRead: false }, { $set: { isRead: true } });
  return sendSuccess(response, 200, "All notifications marked as read.", { updatedCount: result.modifiedCount });
});

export const remove = asyncHandler(async (request, response) => {
  const result = await Notification.deleteOne({ _id: request.params.id, recipient: request.user._id });
  if (!result.deletedCount) throw new AppError("Notification not found.", 404);
  return sendSuccess(response, 200, "Notification deleted.", null);
});
