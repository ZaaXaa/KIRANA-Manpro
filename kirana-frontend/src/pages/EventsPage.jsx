import React, { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Search, MapPin, Sparkles, RotateCcw, AlertCircle } from 'lucide-react';
import EventCard from '../components/EventCard';
import { CATEGORIES } from '../data/mockData';
import { fetchEvents, searchEvents } from '../services/api';

export default function EventsPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [q, setQ] = useState(searchParams.get('q') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'Semua');
  const [location, setLocation] = useState(searchParams.get('location') || '');
  const [availableCategories, setAvailableCategories] = useState(CATEGORIES);
  const [results, setResults] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Sinkronkan state ketika query URL berubah (mis. navigasi dari Beranda / Venue)
  useEffect(() => {
    const urlQ = searchParams.get('q') || '';
    const urlCategory = searchParams.get('category') || 'Semua';
    const urlLocation = searchParams.get('location') || '';
    setQ((prev) => (prev === urlQ ? prev : urlQ));
    setCategory((prev) => (prev === urlCategory ? prev : urlCategory));
    setLocation((prev) => (prev === urlLocation ? prev : urlLocation));
  }, [searchParams]);

  // Ambil daftar kategori unik dari backend agar kategori baru tetap muncul di filter
  useEffect(() => {
    let active = true;
    fetchEvents().then((res) => {
      if (!active || !res.ok || !Array.isArray(res.data)) return;
      const merged = new Set(CATEGORIES);
      for (const ev of res.data) {
        const cat = String(ev.category || '').trim();
        if (cat) merged.add(cat);
      }
      setAvailableCategories(Array.from(merged));
    });
    return () => {
      active = false;
    };
  }, []);

  // Jalankan pencarian dengan debounce & pembatalan respons lama (cegah race condition)
  useEffect(() => {
    let active = true;
    setLoading(true);
    setError('');

    const timer = setTimeout(() => {
      searchEvents({ q, category, location }).then((res) => {
        if (!active) return;
        if (res.ok) {
          setResults(res.data);
          setError('');
        } else {
          setResults([]);
          setError(res.error || 'Gagal memuat daftar event.');
        }
        setLoading(false);
      });
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [q, category, location]);

  const syncUrlParams = (nextQ, nextCategory, nextLocation) => {
    const params = {};
    if (nextQ.trim()) params.q = nextQ.trim();
    if (nextCategory && nextCategory !== 'Semua') params.category = nextCategory;
    if (nextLocation.trim()) params.location = nextLocation.trim();
    setSearchParams(params, { replace: true });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    syncUrlParams(q, category, location);
  };

  const handleCategoryChange = (nextCategory) => {
    setCategory(nextCategory);
    syncUrlParams(q, nextCategory, location);
  };

  const handleReset = () => {
    setQ('');
    setCategory('Semua');
    setLocation('');
    setError('');
    setSearchParams({}, { replace: true });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="max-w-2xl">
        <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-brand-600">
          <Sparkles className="h-3.5 w-3.5" /> Smart Search Event
        </span>
        <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Katalog Event KIRANA</h1>
        <p className="mt-2 text-sm text-slate-600">
          Cari acara berdasarkan kata kunci, minat kategori, atau lokasi venue di seluruh Indonesia.
        </p>
      </div>

      {/* Filter Bar */}
      <form onSubmit={handleSubmit} className="card mt-6 grid gap-3 p-4 sm:grid-cols-12">
        <div className="relative sm:col-span-5">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={q}
            onChange={(e) => {
              const val = e.target.value;
              setQ(val);
              syncUrlParams(val, category, location);
            }}
            placeholder="Kata kunci (mis. festival, batik, kuliner)..."
            className="input-field pl-10"
          />
        </div>
        <div className="relative sm:col-span-3">
          <MapPin className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={location}
            onChange={(e) => {
              const val = e.target.value;
              setLocation(val);
              syncUrlParams(q, category, val);
            }}
            placeholder="Lokasi (mis. Pantai)"
            className="input-field pl-10"
          />
        </div>
        <div className="sm:col-span-3">
          <select
            value={category}
            onChange={(e) => handleCategoryChange(e.target.value)}
            className="input-field"
          >
            {availableCategories.map((cat) => (
              <option key={cat} value={cat}>
                {cat}
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={handleReset}
          className="btn-secondary !px-3 sm:col-span-1"
          title="Reset filter"
        >
          <RotateCcw className="h-4 w-4" />
        </button>
      </form>

      {/* Category Pills */}
      <div className="mt-4 flex flex-wrap gap-2">
        {availableCategories.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => handleCategoryChange(cat)}
            className={`rounded-full px-3.5 py-1.5 text-xs font-semibold transition ${
              category === cat
                ? 'bg-brand-600 text-white'
                : 'border border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      <p className="mt-6 text-sm text-slate-500">
        Menampilkan <span className="font-bold text-slate-900">{results.length}</span> event
      </p>

      {error && (
        <div className="mt-4 flex items-center gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="card h-80 animate-pulse bg-slate-200/60" />
          ))}
        </div>
      ) : results.length === 0 ? (
        <div className="card mt-6 p-12 text-center">
          <p className="text-base font-bold text-slate-900">
            {error ? 'Gagal memuat event' : 'Event tidak ditemukan'}
          </p>
          <p className="mt-1 text-sm text-slate-500">
            {error
              ? 'Pastikan server backend aktif lalu coba lagi.'
              : 'Coba gunakan kata kunci lain atau ubah filter kategori.'}
          </p>
          <button type="button" onClick={handleReset} className="btn-primary mt-4">
            Reset Pencarian
          </button>
        </div>
      ) : (
        <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {results.map((ev) => (
            <EventCard key={ev.id} event={ev} />
          ))}
        </div>
      )}
    </div>
  );
}
