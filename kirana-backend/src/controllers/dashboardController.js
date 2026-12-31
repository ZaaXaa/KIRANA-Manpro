const { Op } = require('sequelize');
const { Event, Booking, Ticket } = require('../models');
const aiService = require('../services/aiService');
const { response } = require('../utils/response');

exports.getStats = async (req, res, next) => {
  try {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date();
    endOfToday.setHours(23, 59, 59, 999);

    const [events, totalParticipants, checkedInToday, totalCheckedIn, clusters] = await Promise.all([
      Event.findAll(),
      Booking.sum('quantity', { where: { status: 'paid' } }).then((n) => Number(n) || 0),
      Ticket.count({
        where: {
          is_used: true,
          checked_in_at: { [Op.between]: [startOfToday, endOfToday] },
        },
      }).catch(() => 0),
      Ticket.count({ where: { is_used: true } }).catch(() => 0),
      aiService.getParticipantClusters(),
    ]);

    const totalEvents = events.length;
    const totalQuota = events.reduce((sum, ev) => sum + (Number(ev.quota) || 0), 0);
    const occupancyRate = totalQuota > 0 ? Math.min(100, Math.round((totalParticipants / totalQuota) * 100)) : 0;

    return response(res, 200, true, 'Statistik dashboard berhasil diambil', {
      totalEvents,
      totalParticipants,
      occupancyRate,
      checkedInToday,
      totalCheckedIn,
      clusters,
    });
  } catch (err) {
    next(err);
  }
};
