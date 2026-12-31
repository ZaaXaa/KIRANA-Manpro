const eventService = require('../services/eventService');
const aiService = require('../services/aiService');
const { response } = require('../utils/response');

exports.getAll = async (req, res, next) => {
  try {
    const data = await eventService.getAll(req.query);
    return response(res, 200, true, 'Daftar event', data);
  } catch (err) { next(err); }
};

exports.getById = async (req, res, next) => {
  try {
    const data = await eventService.getById(req.params.id);
    if (!data) return response(res, 404, false, 'Event tidak ditemukan');
    return response(res, 200, true, 'Detail event', data);
  } catch (err) { next(err); }
};

exports.create = async (req, res, next) => {
  try {
    const data = await eventService.create(req.body);
    return response(res, 201, true, 'Event berhasil dibuat', data);
  } catch (err) { next(err); }
};

exports.update = async (req, res, next) => {
  try {
    const existing = await eventService.getById(req.params.id);
    if (!existing) return response(res, 404, false, 'Event tidak ditemukan');
    await eventService.update(req.params.id, req.body);
    const updated = await eventService.getById(req.params.id);
    return response(res, 200, true, 'Event berhasil diperbarui', updated);
  } catch (err) { next(err); }
};

exports.remove = async (req, res, next) => {
  try {
    const deleted = await eventService.remove(req.params.id);
    if (!deleted) return response(res, 404, false, 'Event tidak ditemukan');
    return response(res, 200, true, 'Event berhasil dihapus');
  } catch (err) { next(err); }
};

exports.search = async (req, res, next) => {
  try {
    const raw = await aiService.smartSearch(req.query.q);
    const data = await eventService.attachStats(raw);
    return response(res, 200, true, 'Hasil pencarian cerdas', data);
  } catch (err) { next(err); }
};

exports.recommend = async (req, res, next) => {
  try {
    const categories = req.query.categories ? req.query.categories.split(',').map((c) => c.trim()).filter(Boolean) : [];
    const limit = parseInt(req.query.limit, 10) || 10;
    const result = await aiService.getRecommendations(categories, limit, req.user?.id || null);
    const data = await eventService.attachStats(result.events);
    return response(res, 200, true, 'Rekomendasi event', data);
  } catch (err) { next(err); }
};

exports.getVenues = async (req, res, next) => {
  try {
    const events = await eventService.getAll();
    const map = new Map();
    for (const ev of events) {
      const name = String(ev.location || '').trim() || 'Lokasi Lainnya';
      if (!map.has(name)) {
        map.set(name, {
          id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
          name,
          address: name,
          type: 'Venue Event',
          capacity: 0,
          eventCount: 0,
          categories: new Set(),
          registered: 0,
        });
      }
      const v = map.get(name);
      v.eventCount += 1;
      v.capacity = Math.max(v.capacity, Number(ev.quota) || 0);
      v.registered += Number(ev.registered) || 0;
      if (ev.category) v.categories.add(ev.category);
    }
    const venues = Array.from(map.values())
      .map((v) => ({
        ...v,
        categories: Array.from(v.categories),
      }))
      .sort((a, b) => b.eventCount - a.eventCount);
    return response(res, 200, true, 'Daftar venue dari data event', venues);
  } catch (err) { next(err); }
};
