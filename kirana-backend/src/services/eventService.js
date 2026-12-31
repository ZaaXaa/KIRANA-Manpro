const { event: Event, booking: Booking, ticket: Ticket } = require('../models');
const { Op } = require('sequelize');

const attachStats = async (events) => {
  if (!Array.isArray(events) || events.length === 0) return [];
  return Promise.all(
    events.map(async (ev) => {
      const json = typeof ev.toJSON === 'function' ? ev.toJSON() : { ...ev };
      const registered =
        typeof Booking.sum === 'function'
          ? (await Booking.sum('quantity', {
              where: { event_id: json.id, status: 'paid' },
            })) || 0
          : 0;
      const checkedIn =
        typeof Ticket.count === 'function'
          ? await Ticket.count({
              where: { is_used: true },
              include: [{ model: Booking, as: 'booking', where: { event_id: json.id }, required: true }],
            }).catch(() => 0)
          : 0;
      return {
        ...json,
        registered: Number(registered),
        checked_in: Number(checkedIn),
      };
    })
  );
};

const getAll = async (filters = {}) => {
  const where = {};
  if (filters.category) where.category = filters.category;
  if (filters.location) where.location = { [Op.like]: `%${filters.location}%` };
  if (filters.search) {
    where[Op.or] = [
      { title: { [Op.like]: `%${filters.search}%` } },
      { description: { [Op.like]: `%${filters.search}%` } },
    ];
  }
  const events = await Event.findAll({ where, order: [['start_date', 'ASC']] });
  return attachStats(events);
};

const getById = async (id) => {
  const ev = await Event.findByPk(id);
  if (!ev) return null;
  const [withStats] = await attachStats([ev]);
  return withStats;
};

const create = (data) => Event.create(data);
const update = async (id, data) => {
  const [affected] = await Event.update(data, { where: { id } });
  return affected;
};
const remove = (id) => Event.destroy({ where: { id } });

module.exports = { getAll, getById, create, update, remove, attachStats };
