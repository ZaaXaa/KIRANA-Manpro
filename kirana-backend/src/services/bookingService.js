const { sequelize } = require('../models');
const { Op } = require('sequelize');
const QRCode = require('qrcode');
const crypto = require('crypto');
const notificationService = require('./notificationService');

exports.createBooking = async (userId, eventId, quantity = 1) => {
  const t = await sequelize.transaction();
  try {
    const event = await sequelize.models.Event.findByPk(eventId, { transaction: t });
    if (!event) {
      throw new Error('Event tidak ditemukan');
    }

    // Cek kuota
    const existingBookings = await sequelize.models.Booking.sum('quantity', {
      where: { event_id: eventId },
      transaction: t,
    });
    const totalRegistered = Number(existingBookings) || 0;
    if (totalRegistered + quantity > event.quota) {
      throw new Error('Kuota event sudah penuh');
    }

    // Buat booking
    const booking = await sequelize.models.Booking.create(
      {
        user_id: userId,
        event_id: eventId,
        quantity,
        total_price: event.price * quantity,
        status: 'confirmed',
      },
      { transaction: t }
    );

    // Buat tiket + QR Code
    const tickets = [];
    for (let i = 0; i < quantity; i++) {
      const qrToken = crypto.randomBytes(16).toString('hex');
      const qrDataUrl = await QRCode.toDataURL(
        JSON.stringify({ booking_id: booking.id, token: qrToken, event_id: eventId })
      );

      const ticket = await sequelize.models.Ticket.create(
        {
          booking_id: booking.id,
          qr_token: qrToken,
          qr_data_url: qrDataUrl,
          is_used: false,
        },
        { transaction: t }
      );
      tickets.push(ticket);
    }

    await t.commit();

    // 🔔 Kirim notifikasi setelah transaksi berhasil
    try {
      await notificationService.createNotification(
        userId,
        `Booking berhasil untuk event: ${event.title}. Jumlah tiket: ${quantity}`,
        'success'
      );

      // Notifikasi ke penyelenggara (admin/penyelenggara event)
      // Opsional: bisa ditambahkan jika ada field organizer_id di event
    } catch (notifErr) {
      // Jangan gagalkan booking jika notifikasi gagal
      console.error('Gagal membuat notifikasi:', notifErr.message);
    }

    return {
      booking,
      tickets,
      event: {
        id: event.id,
        title: event.title,
        start_date: event.start_date,
        end_date: event.end_date,
        location: event.location,
      },
    };
  } catch (err) {
    await t.rollback();
    throw err;
  }
};

exports.getUserBookings = async (userId) => {
  const bookings = await sequelize.models.Booking.findAll({
    where: { user_id: userId },
    include: [
      {
        model: sequelize.models.Event,
        as: 'event',
        attributes: ['id', 'title', 'start_date', 'end_date', 'location', 'image_url'],
      },
      {
        model: sequelize.models.Ticket,
        as: 'tickets',
        attributes: ['id', 'qr_token', 'qr_data_url', 'is_used'],
      },
    ],
    order: [['createdAt', 'DESC']],
  });
  return bookings;
};

exports.checkIn = async (qrToken) => {
  if (!qrToken) throw new Error('QR token wajib diisi');

  let parsed;
  try {
    parsed = typeof qrToken === 'string' ? JSON.parse(qrToken) : qrToken;
  } catch (e) {
    // fallback: anggap qrToken langsung adalah token string
    parsed = { token: qrToken };
  }

  const token = parsed.token || qrToken;

  const ticket = await sequelize.models.Ticket.findOne({
    where: { qr_token: token },
    include: [
      {
        model: sequelize.models.Booking,
        as: 'booking',
        include: [{ model: sequelize.models.Event, as: 'event' }],
      },
    ],
  });

  if (!ticket) throw new Error('Tiket tidak ditemukan');
  if (ticket.is_used) throw new Error('Tiket sudah digunakan (check-in ganda)');

  const event = ticket.booking.event;
  const now = new Date();
  const start = new Date(event.start_date);
  const end = new Date(event.end_date);
  end.setHours(23, 59, 59, 999);

  if (now < start || now > end) {
    throw new Error('Check-in hanya dapat dilakukan pada hari berlangsungnya event');
  }

  ticket.is_used = true;
  ticket.checked_in_at = now;
  await ticket.save();

  return {
    ticket: {
      id: ticket.id,
      qr_token: ticket.qr_token,
      is_used: ticket.is_used,
      checked_in_at: ticket.checked_in_at,
    },
    event: {
      id: event.id,
      title: event.title,
      location: event.location,
    },
  };
};
