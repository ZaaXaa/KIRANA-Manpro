import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MapPin, Users, Building2, Calendar } from 'lucide-react';
import { fetchVenues } from '../services/api';

export default function VenuesPage() {
  const [venues, setVenues] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    fetchVenues().then((res) => {
      if (res.ok) {
        setVenues(res.data);
      } else {
        setError(res.error || 'Gagal memuat daftar venue.');
      }
      setLoading(false);
    });
  }, []);

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600">
        <Building2 className="h-4 w-4" /> Manajemen Venue
      </div>
      <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Daftar Venue Indonesia</h1>
      <p className="mt-2 text-sm text-slate-600">
        Daftar lokasi penyelenggaraan yang dirangkum langsung dari data event aktif di database.
      </p>

      {error && (
        <div className="mt-6 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {[1, 2].map((i) => (
            <div key={i} className="card h-44 animate-pulse bg-slate-200/60" />
          ))}
        </div>
      ) : venues.length === 0 ? (
        <div className="card mt-8 p-10 text-center text-sm text-slate-500">
          Belum ada data venue dari event yang terdaftar.
        </div>
      ) : (
        <div className="mt-8 grid gap-6 md:grid-cols-2">
          {venues.map((venue) => (
            <div key={venue.id} className="card p-6">
              <div className="flex items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-3 py-1 text-xs font-semibold text-brand-700">
                    <Calendar className="h-3.5 w-3.5" /> {venue.eventCount} Event
                  </span>
                  <h2 className="mt-3 text-xl font-bold text-slate-900">{venue.name}</h2>
                  <p className="mt-1 flex items-center gap-1.5 text-sm text-slate-500">
                    <MapPin className="h-4 w-4 text-accent-500" /> {venue.address}
                  </p>
                </div>
                <div className="rounded-xl bg-slate-50 px-4 py-2 text-center">
                  <Users className="mx-auto h-4 w-4 text-brand-600" />
                  <p className="mt-0.5 text-sm font-extrabold text-slate-900">
                    {Number(venue.capacity || 0).toLocaleString('id-ID')}
                  </p>
                  <p className="text-[10px] text-slate-500">kapasitas maks.</p>
                </div>
              </div>

              <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-4">
                <div className="flex flex-wrap gap-2">
                  {(venue.categories || []).map((cat) => (
                    <span
                      key={cat}
                      className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-700"
                    >
                      {cat}
                    </span>
                  ))}
                </div>
                <Link
                  to={`/events?location=${encodeURIComponent(venue.name)}`}
                  className="text-xs font-semibold text-brand-600 hover:underline"
                >
                  Lihat event di sini →
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
