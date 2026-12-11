import Notification from '../models/Notification.js';
import ApiError from '../utils/ApiError.js';
import asyncHandler from '../utils/asyncHandler.js';

export const listNotifications = asyncHandler(async (req, res) => {
  const query = req.user
    ? { $or: [{ userId: req.user._id }, { userId: null }] }
    : {};

  const [notifications, unreadCount] = await Promise.all([
    Notification.find(query).sort({ createdAt: -1 }).limit(30).lean(),
    Notification.countDocuments({ ...query, isRead: false }),
  ]);

  res.status(200).json({
    success: true,
    unreadCount,
    notifications,
  });
});

export const markAsRead = asyncHandler(async (req, res) => {
  const notification = await Notification.findByIdAndUpdate(
    req.params.id,
    { isRead: true },
    { new: true }
  );
  if (!notification) {
    throw new ApiError(404, 'Notification not found.');
  }
  res.status(200).json({ success: true, notification });
});

export const markAllAsRead = asyncHandler(async (req, res) => {
  const query = req.user ? { userId: req.user._id, isRead: false } : { isRead: false };
  await Notification.updateMany(query, { isRead: true });
  res.status(200).json({ success: true });
});
