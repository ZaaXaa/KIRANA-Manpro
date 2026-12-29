const { sequelize } = require('../models');

exports.createNotification = async (userId, message, type = 'info') => {
  return await sequelize.models.Notification.create({
    user_id: userId,
    message,
    type,
    is_read: false
  });
};

exports.getUserNotifications = async (userId) => {
  return await sequelize.models.Notification.findAll({
    where: { user_id: userId },
    order: [['createdAt', 'DESC']],
    limit: 20
  });
};

exports.markAsRead = async (id, userId) => {
  return await sequelize.models.Notification.update(
    { is_read: true },
    { where: { id, user_id: userId } }
  );
};

exports.getUnreadCount = async (userId) => {
  return await sequelize.models.Notification.count({
    where: { user_id: userId, is_read: false }
  });
};
