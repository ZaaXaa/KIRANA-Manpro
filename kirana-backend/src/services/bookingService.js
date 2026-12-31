const { booking: Booking, ticket: Ticket, event: Event, user: User, sequelize } = require('../models');
const QRCode = require('qrcode');
const notificationService = require('./notificationService');

const createBooking = async (userId, eventId, quantity = 1) => {
  const t = await sequelize.transaction();
  try {
    const event = await Event.findByPk(eventId, { transaction: t, lock: t.LOCK.UPDATE });
    if (!event) {
      throw new Error('Event tidak ditemukan');
    }

    // Cek kuota hanya untuk booking yang aktif (status = 'paid')
    const booked = await Booking.sum('quantity', {
      where: { event_id: eventId, status: 'paid' },
      transaction: t,
    });
    const available = Number(event.quota) - (Number(booked) || 0);
    if (available < quantity) {
      throw new Error(`Kuota tidak cukup. Tersisa: ${Math.max(0, available)}`);
    }

    // Buat booking (status harus sesuai ENUM model: pending | paid | cancelled)
    const booking = await Booking.create(
      {
        user_id: userId,
        event_id: eventId,
        quantity,
        total_price: Number(event.price) * quantity,
        status: 'paid',
      },
      { transaction: t }
    );

    // Buat tiket + generate qr_data_url untuk respons (tidak disimpan ke kolom DB)
    const tickets = [];
    for (let i = 0; i < quantity; i++) {
      const tkt = await Ticket.create(
        {
          booking_id: booking.id,
          is_used: false,
        },
        { transaction: t }
      );
      const qrDataUrl = await QRCode.toDataURL(tkt.qr_token, { width: 220, margin: 1 });
      tickets.push({ ...tkt.toJSON(), qr_data_url: qrDataUrl });
    }

    await t.commit();

    // Kirim notifikasi setelah transaksi berhasil (jangan gagalkan booking bila notifikasi error)
    try {
      await notificationService.createNotification(
        userId,
        `Booking berhasil untuk event: ${event.title}. Jumlah tiket: ${quantity}`,
        'success'
      );
    } catch (notifErr) {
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

const getUserBookings = async (userId) => {
  const bookings = await Booking.findAll({
    where: { user_id: userId },
    include: [
      {
        model: Event,
        as: 'event',
        attributes: ['id', 'title', 'start_date', 'end_date', 'location', 'image_url'],
      },
      {
        model: Ticket,
        as: 'tickets',
        attributes: ['id', 'qr_token', 'is_used', 'checked_in_at'],
      },
      {
        model: User,
        as: 'user',
        attributes: ['id', 'name', 'email'],
      },
    ],
    order: [['createdAt', 'DESC']],
  });

  return Promise.all(
    bookings.map(async (b) => {
      const json = b.toJSON();
      json.tickets = await Promise.all(
        (json.tickets || []).map(async (tkt) => ({
          ...tkt,
          qr_data_url: await QRCode.toDataURL(tkt.qr_token, { width: 220, margin: 1 }),
        }))
      );
      return json;
    })
  );
};

const checkIn = async (qrToken) => {
  if (!qrToken) throw new Error('QR token wajib diisi');

  // Mendukung token string polos maupun payload JSON { token: "..." }
  let token = qrToken;
  if (typeof qrToken === 'string') {
    const trimmed = qrToken.trim();
    token = trimmed;
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object' && parsed.token) {
        token = parsed.token;
      }
    } catch {
      // Bukan JSON, gunakan string token langsung
    }
  } else if (typeof qrToken === 'object' && qrToken.token) {
    token = qrToken.token;
  }

  const ticket = await Ticket.findOne({
    where: { qr_token: token },
    include: [
      {
        model: Booking,
        as: 'booking',
        include: [{ model: Event, as: 'event' }],
      },
    ],
  });

  if (!ticket) throw new Error('Tiket tidak ditemukan');
  if (ticket.is_used) throw new Error('Tiket sudah digunakan (check-in ganda)');

  const event = ticket.booking.event;
  const now = new Date();
  const start = new Date(event.start_date);
  start.setHours(0, 0, 0, 0);
  const end = new Date(event.end_date);
  end.setHours(23, 59, 59, 999);

  if (now < start || now > end) {
    throw new Error('Check-in hanya dapat dilakukan pada hari berlangsungnya event');
  }

  ticket.is_used = true;
  ticket.checked_in_at = now;
  await ticket.save();

  return {
    ticket_id: ticket.id,
    event_title: event.title,
    checked_in_at: ticket.checked_in_at,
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

module.exports = { createBooking, getUserBookings, checkIn };
