const { Sequelize } = require('sequelize');
const config = require('../config/database');

const sequelize = new Sequelize(
  config.database,
  config.username,
  config.password,
  {
    host: config.host,
    port: config.port || 3306,
    dialect: 'mysql',
    logging: false,
    timezone: '+07:00',
    define: {
      charset: 'utf8mb4',
      collate: 'utf8mb4_unicode_ci',
    },
  }
);

// Import models
const userModel = require('./user');
const eventModel = require('./event');
const bookingModel = require('./booking');
const ticketModel = require('./ticket');
const notificationModel = require('./notification');

// Initialize models
const User = userModel(sequelize);
const Event = eventModel(sequelize);
const Booking = bookingModel(sequelize);
const Ticket = ticketModel(sequelize);
const Notification = notificationModel(sequelize);

// Define associations (relationships)
User.hasMany(Booking, { foreignKey: 'user_id', as: 'bookings' });
Booking.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Event.hasMany(Booking, { foreignKey: 'event_id', as: 'bookings' });
Booking.belongsTo(Event, { foreignKey: 'event_id', as: 'event' });

Booking.hasMany(Ticket, { foreignKey: 'booking_id', as: 'tickets' });
Ticket.belongsTo(Booking, { foreignKey: 'booking_id', as: 'booking' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

module.exports = {
  sequelize,
  User,
  Event,
  Booking,
  Ticket,
  Notification,
};
