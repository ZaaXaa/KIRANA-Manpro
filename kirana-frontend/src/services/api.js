import axios from 'axios';

const API_BASE_URL =
  import.meta.env.VITE_API_BASE_URL || 'http://localhost:3000/api/v1';

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 8000,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('kirana_token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err?.response?.status === 401) {
      const path = window.location.pathname;
      localStorage.removeItem('kirana_token');
      localStorage.removeItem('kirana_user');
      if (path !== '/login' && path !== '/register') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(err);
  }
);

function extractError(err, fallbackMsg = 'Terjadi kesalahan saat menghubungi server backend.') {
  return err?.response?.data?.message || err?.message || fallbackMsg;
}

export async function fetchEvents() {
  try {
    const res = await api.get('/events');
    const list = res.data?.data || res.data || [];
    return { ok: true, data: Array.isArray(list) ? list.map(normalizeEvent) : [], source: 'api' };
  } catch (err) {
    return { ok: false, data: [], error: extractError(err, 'Gagal memuat daftar event.'), source: 'api' };
  }
}

export async function fetchEventById(id) {
  try {
    const res = await api.get(`/events/${id}`);
    return { ok: true, data: normalizeEvent(res.data?.data || res.data), source: 'api' };
  } catch (err) {
    return { ok: false, data: null, error: extractError(err, 'Gagal memuat detail event.'), source: 'api' };
  }
}

function normalizeEvent(ev) {
  if (!ev) return ev;
  const formatTimeRange = (s, e) => {
    const d1 = s ? new Date(s) : null;
    const d2 = e ? new Date(e) : null;
    if (!d1 || Number.isNaN(d1.getTime())) return '09:00 - 17:00 WIB';
    const opts = { hour: '2-digit', minute: '2-digit' };
    const t1 = d1.toLocaleTimeString('id-ID', opts);
    const t2 = d2 && !Number.isNaN(d2.getTime()) ? d2.toLocaleTimeString('id-ID', opts) : '';
    return t2 && t2 !== t1 ? `${t1} - ${t2} WIB` : '09:00 - 17:00 WIB';
  };
  return {
    ...ev,
    date: ev.date || ev.start_date || '',
    time: ev.time || formatTimeRange(ev.start_date, ev.end_date),
    image:
      ev.image ||
      ev.image_url ||
      'https://images.unsplash.com/photo-1533174072545-7a4b6ad7a6c3?auto=format&fit=crop&w=1000&q=80',
    price: Number(ev.price ?? 0),
    quota: Number(ev.quota ?? 100),
    registered: Number(ev.registered ?? 0),
    checked_in: Number(ev.checked_in ?? 0),
  };
}

export async function searchEvents({ q = '', category = 'Semua', location = '' }) {
  try {
    const trimmedQ = q.trim();
    const trimmedCat = category && category !== 'Semua' ? category.trim() : '';
    const trimmedLoc = location.trim();
    const res = trimmedQ
      ? await api.get('/events/search', { params: { q: trimmedQ } })
      : await api.get('/events', {
          params: {
            ...(trimmedCat ? { category: trimmedCat } : {}),
            ...(trimmedLoc ? { location: trimmedLoc } : {}),
          },
        });
    const list = res.data?.data || res.data || [];
    let normalized = Array.isArray(list) ? list.map(normalizeEvent) : [];

    // Saat memakai smart search (/events/search), terapkan juga filter kategori & lokasi
    if (trimmedQ) {
      if (trimmedCat) {
        const catLower = trimmedCat.toLowerCase();
        normalized = normalized.filter(
          (ev) => String(ev.category || '').trim().toLowerCase() === catLower
        );
      }
      if (trimmedLoc) {
        const locLower = trimmedLoc.toLowerCase();
        normalized = normalized.filter((ev) =>
          String(ev.location || '').toLowerCase().includes(locLower)
        );
      }
    }

    return { ok: true, data: normalized, source: 'api' };
  } catch (err) {
    return { ok: false, data: [], error: extractError(err, 'Gagal mencari event.'), source: 'api' };
  }
}

export async function fetchRecommendations(preferredCategory = '') {
  try {
    const useCategory = preferredCategory && preferredCategory !== 'Semua' && preferredCategory !== 'Untuk Kamu';
    const res = await api.get('/events/recommendations', {
      params: useCategory ? { categories: preferredCategory } : {},
    });
    const list = res.data?.data || res.data || [];
    return { ok: true, data: Array.isArray(list) ? list.map(normalizeEvent) : [], source: 'api' };
  } catch (err) {
    return { ok: false, data: [], error: extractError(err, 'Gagal memuat rekomendasi event.'), source: 'api' };
  }
}

export async function fetchVenues() {
  try {
    const res = await api.get('/events/venues');
    const list = res.data?.data || res.data || [];
    return { ok: true, data: Array.isArray(list) ? list : [], source: 'api' };
  } catch (err) {
    return { ok: false, data: [], error: extractError(err, 'Gagal memuat daftar venue.'), source: 'api' };
  }
}

function normalizeBooking(b) {
  if (!b) return b;
  const firstTicket = Array.isArray(b.tickets) ? b.tickets[0] : null;
  return {
    ...b,
    eventTitle: b.eventTitle || b.event?.title || 'Event KIRANA',
    eventDate: b.eventDate || b.event?.start_date || '',
    location: b.location || b.event?.location || 'Indonesia',
    totalPrice: Number(b.totalPrice ?? b.total_price ?? 0),
    qrCode: b.qrCode || firstTicket?.qr_token || `KRN-${b.id}`,
    qrDataUrl: b.qrDataUrl || firstTicket?.qr_data_url || '',
    checkedIn: Boolean(b.checkedIn ?? firstTicket?.is_used),
    attendeeName: b.attendeeName || b.user?.name || 'Peserta',
  };
}

export async function createBooking(payload) {
  try {
    const apiPayload = {
      event_id: Number(payload.event_id ?? payload.eventId),
      quantity: Number(payload.quantity) || 1,
    };
    const res = await api.post('/bookings', apiPayload);
    return { ok: true, data: res.data?.data || res.data, source: 'api' };
  } catch (err) {
    return { ok: false, error: extractError(err, 'Gagal memesan tiket.'), source: 'api' };
  }
}

export async function fetchMyBookings() {
  try {
    const res = await api.get('/bookings/my');
    const list = res.data?.data || res.data || [];
    return {
      ok: true,
      data: Array.isArray(list) ? list.map(normalizeBooking) : [],
      source: 'api',
    };
  } catch (err) {
    return { ok: false, data: [], error: extractError(err, 'Gagal memuat tiket Anda.'), source: 'api' };
  }
}

export async function submitCheckIn(qrCode) {
  try {
    const res = await api.post('/bookings/check-in', { qr_token: qrCode });
    return { ok: true, data: res.data, source: 'api' };
  } catch (err) {
    return {
      ok: false,
      data: { success: false, message: extractError(err, 'Gagal melakukan check-in QR Code.') },
      source: 'api',
    };
  }
}

export async function fetchDashboardStats() {
  try {
    const res = await api.get('/dashboard/stats');
    return { ok: true, data: res.data?.data || res.data, source: 'api' };
  } catch (err) {
    return { ok: false, data: null, error: extractError(err, 'Gagal memuat statistik dashboard.'), source: 'api' };
  }
}

export async function createEvent(payload) {
  const apiPayload = {
    title: payload.title,
    description: payload.description || '',
    location: payload.location,
    start_date: payload.start_date || payload.date || new Date().toISOString(),
    end_date: payload.end_date || payload.date || new Date().toISOString(),
    price: Number(payload.price) || 0,
    quota: Number(payload.quota) || 100,
    category: payload.category || '',
    ...(payload.image_url ? { image_url: payload.image_url } : {}),
  };
  try {
    const res = await api.post('/events', apiPayload);
    const created = res.data?.data || res.data;
    return {
      ok: true,
      data: {
        ...created,
        date: created.start_date || payload.date,
        image: created.image_url || '',
      },
      source: 'api',
    };
  } catch (err) {
    return { ok: false, error: extractError(err, 'Gagal menyimpan event.'), source: 'api' };
  }
}

export async function updateEvent(id, payload) {
  const apiPayload = {
    title: payload.title,
    description: payload.description || '',
    location: payload.location,
    start_date: payload.start_date || payload.date || new Date().toISOString(),
    end_date: payload.end_date || payload.date || new Date().toISOString(),
    price: Number(payload.price) || 0,
    quota: Number(payload.quota) || 100,
    category: payload.category || '',
    ...(payload.image_url ? { image_url: payload.image_url } : {}),
  };
  try {
    const res = await api.put(`/events/${id}`, apiPayload);
    const updated = res.data?.data || { id, ...apiPayload };
    return {
      ok: true,
      data: normalizeEvent(updated),
      source: 'api',
    };
  } catch (err) {
    return { ok: false, error: extractError(err, 'Gagal memperbarui event.'), source: 'api' };
  }
}

export async function deleteEvent(id) {
  try {
    await api.delete(`/events/${id}`);
    return { ok: true, source: 'api' };
  } catch (err) {
    return { ok: false, error: extractError(err, 'Gagal menghapus event.'), source: 'api' };
  }
}

export async function promoteToOrganizer(email) {
  try {
    const res = await api.patch('/users/promote-organizer', { email });
    return { ok: true, message: res.data?.message || 'Berhasil dijadikan penyelenggara.', data: res.data?.data };
  } catch (err) {
    return { ok: false, error: extractError(err, 'Gagal mengubah role pengguna.') };
  }
}

export async function fetchNotifications() {
  try {
    const res = await api.get('/notifications');
    const payload = res.data?.data || {};
    return {
      ok: true,
      data: Array.isArray(payload.notifications) ? payload.notifications : [],
      unreadCount: Number(payload.unreadCount) || 0,
    };
  } catch (err) {
    return { ok: false, data: [], unreadCount: 0, error: extractError(err, 'Gagal memuat notifikasi.') };
  }
}

export async function markNotificationRead(id) {
  try {
    await api.put(`/notifications/${id}/read`);
    return { ok: true };
  } catch (err) {
    return { ok: false, error: extractError(err, 'Gagal menandai notifikasi.') };
  }
}

export default api;
