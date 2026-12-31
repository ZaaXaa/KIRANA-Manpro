const sequelize = require('../config/database');
const { DataTypes } = require('sequelize');

// 1. Import model bawaan (mereka otomatis mendaftarkan diri ke instance sequelize)
const User = require('./user');
const Event = require('./event');
const Booking = require('./booking');
const Ticket = require('./ticket');

// 2. Definisikan model Notification langsung di sini agar formatnya seragam
const Notification = sequelize.define('Notification', {
  id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
  user_id: { type: DataTypes.INTEGER, allowNull: false },
  message: { type: DataTypes.STRING, allowNull: false },
  type: { type: DataTypes.STRING, defaultValue: 'info' },
  is_read: { type: DataTypes.BOOLEAN, defaultValue: false }
}, {
  tableName: 'notifications',
  timestamps: true
});

// 3. Atur relasi (associations) antar tabel
User.hasMany(Booking, { foreignKey: 'user_id', as: 'bookings' });
Booking.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

Event.hasMany(Booking, { foreignKey: 'event_id', as: 'bookings' });
Booking.belongsTo(Event, { foreignKey: 'event_id', as: 'event' });

Booking.hasMany(Ticket, { foreignKey: 'booking_id', as: 'tickets' });
Ticket.belongsTo(Booking, { foreignKey: 'booking_id', as: 'booking' });

User.hasMany(Notification, { foreignKey: 'user_id', as: 'notifications' });
Notification.belongsTo(User, { foreignKey: 'user_id', as: 'user' });

// 4. Export instance sequelize dan semua model
module.exports = {
  sequelize,
  // Huruf besar (untuk file baru seperti notificationService)
  User,
  Event,
  Booking,
  Ticket,
  Notification,
  // Alias huruf kecil (untuk kompatibilitas file lama: authService, eventService, dll)
  user: User,
  event: Event,
  booking: Booking,
  ticket: Ticket,
  notification: Notification,
};