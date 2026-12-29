const notificationService = require('../services/notificationService');
const { response } = require('../utils/response');

exports.getMyNotifications = async (req, res, next) => {
  try {
    const data = await notificationService.getUserNotifications(req.user.id);
    const unreadCount = await notificationService.getUnreadCount(req.user.id);
    return response(res, 200, true, 'Daftar notifikasi', { notifications: data, unreadCount });
  } catch (err) { next(err); }
};

exports.markRead = async (req, res, next) => {
  try {
    await notificationService.markAsRead(req.params.id, req.user.id);
    return response(res, 200, true, 'Notifikasi ditandai sudah dibaca');
  } catch (err) { next(err); }
};
