const { event: Event, booking: Booking, sequelize } = require('../models');
const { Op } = require('sequelize');

const CLUSTER_COLORS = [
  'bg-brand-500',
  'bg-accent-500',
  'bg-emerald-500',
  'bg-indigo-500',
  'bg-rose-500',
  'bg-sky-500',
];

const smartSearch = async (query) => {
  if (!query || query.trim() === '') return [];
  const keywords = query.toLowerCase().split(/\s+/).filter(Boolean);
  const conditions = keywords.map((kw) => ({
    [Op.or]: [
      { title: { [Op.like]: `%${kw}%` } },
      { description: { [Op.like]: `%${kw}%` } },
      { location: { [Op.like]: `%${kw}%` } },
      { category: { [Op.like]: `%${kw}%` } },
    ],
  }));
  return Event.findAll({ where: { [Op.and]: conditions }, order: [['start_date', 'ASC']] });
};

/**
 * Rekomendasi event sederhana:
 * 1. Jika kategori diminta eksplisit lewat query param, prioritaskan kategori tersebut.
 * 2. Jika tidak ada kategori eksplisit namun user login (userId tersedia),
 *    ambil kategori favorit dari riwayat booking user (urut total tiket terbanyak)
 *    dan prioritaskan event yang belum pernah dipesan user.
 * 3. Jika belum ada riwayat atau tamu, tampilkan event mendatang paling awal/populer.
 */
const getRecommendations = async (preferredCategories = [], limit = 10, userId = null) => {
  const now = new Date();
  let categories = preferredCategories.filter(Boolean);
  let bookedEventIds = [];
  let source = categories.length > 0 ? 'preference' : 'upcoming';

  if (userId) {
    const history = await Booking.findAll({
      where: { user_id: userId, status: { [Op.ne]: 'cancelled' } },
      include: [{ model: Event, as: 'event', attributes: ['id', 'category'] }],
    });

    bookedEventIds = history.map((b) => b.event_id);

    if (categories.length === 0 && history.length > 0) {
      const freq = {};
      for (const b of history) {
        const cat = b.event?.category;
        if (cat) {
          freq[cat] = (freq[cat] || 0) + (Number(b.quantity) || 1);
        }
      }
      categories = Object.entries(freq)
        .sort((a, b) => b[1] - a[1])
        .map(([cat]) => cat);
      if (categories.length > 0) source = 'history';
    }
  }

  const baseWhere = { start_date: { [Op.gte]: now } };
  const unbookedWhere =
    bookedEventIds.length > 0
      ? { ...baseWhere, id: { [Op.notIn]: bookedEventIds } }
      : baseWhere;

  let events = [];
  if (categories.length > 0) {
    events = await Event.findAll({
      where: { ...unbookedWhere, category: { [Op.in]: categories } },
      order: [['start_date', 'ASC']],
      limit,
    });
  }

  // Fallback jika kategori favorit / event belum dipesan kurang dari limit
  if (events.length < limit) {
    const existingIds = events.map((e) => e.id);
    const excludeIds = [...new Set([...bookedEventIds, ...existingIds])];
    const extraWhere =
      excludeIds.length > 0
        ? { ...baseWhere, id: { [Op.notIn]: excludeIds } }
        : baseWhere;
    const extras = await Event.findAll({
      where: extraWhere,
      order: [['start_date', 'ASC']],
      limit: limit - events.length,
    });
    events = [...events, ...extras];
  }

  // Jika semua event mendatang sudah pernah dipesan user, tetap tampilkan yang mendatang
  if (events.length === 0) {
    events = await Event.findAll({
      where: baseWhere,
      order: [['start_date', 'ASC']],
      limit,
    });
  }

  return { events, meta: { source, categories } };
};

const getEventGrouping = async () => {
  return Event.findAll({
    attributes: ['category', [sequelize.fn('COUNT', sequelize.col('id')), 'total']],
    group: ['category'],
    raw: true,
  });
};

/**
 * Pengelompokan nyata event & peserta berdasarkan kategori
 * menggunakan data tabel events dan bookings (status = 'paid').
 */
const getParticipantClusters = async () => {
  const [eventGroups, bookings] = await Promise.all([
    getEventGrouping(),
    Booking.findAll({
      where: { status: 'paid' },
      attributes: ['user_id', 'quantity'],
      include: [{ model: Event, as: 'event', attributes: ['category'] }],
    }),
  ]);

  const map = new Map();

  for (const row of eventGroups) {
    const category = row.category || 'Lainnya';
    map.set(category, {
      category,
      eventCount: Number(row.total) || 0,
      participantCount: 0,
      uniqueUsers: new Set(),
    });
  }

  for (const b of bookings) {
    const category = b.event?.category || 'Lainnya';
    if (!map.has(category)) {
      map.set(category, {
        category,
        eventCount: 0,
        participantCount: 0,
        uniqueUsers: new Set(),
      });
    }
    const bucket = map.get(category);
    bucket.participantCount += Number(b.quantity) || 0;
    bucket.uniqueUsers.add(b.user_id);
  }

  const totalParticipants = Array.from(map.values()).reduce(
    (sum, item) => sum + item.participantCount,
    0
  );
  const totalEvents = Array.from(map.values()).reduce(
    (sum, item) => sum + item.eventCount,
    0
  );

  return Array.from(map.values())
    .sort((a, b) => b.participantCount - a.participantCount || b.eventCount - a.eventCount)
    .map((item, idx) => {
      const share =
        totalParticipants > 0
          ? Math.round((item.participantCount / totalParticipants) * 100)
          : totalEvents > 0
            ? Math.round((item.eventCount / totalEvents) * 100)
            : 0;
      const slug = item.category.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      return {
        id: `cluster-${slug || idx}`,
        name: `Segmen ${item.category}`,
        category: item.category,
        count: item.participantCount,
        uniqueUsers: item.uniqueUsers.size,
        eventCount: item.eventCount,
        share,
        color: CLUSTER_COLORS[idx % CLUSTER_COLORS.length],
        description: `${item.eventCount} event • ${item.uniqueUsers.size} akun pemesan unik • ${item.participantCount} tiket terjual pada kategori ${item.category}.`,
      };
    });
};

module.exports = {
  smartSearch,
  getRecommendations,
  getEventGrouping,
  getParticipantClusters,
};
