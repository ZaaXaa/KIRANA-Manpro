import React, { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Ticket, Calendar, MapPin, CheckCircle2, Sparkles, ChevronLeft, ChevronRight } from 'lucide-react';
import QRCodeDisplay from '../components/QRCodeDisplay';
import { fetchMyBookings } from '../services/api';
import { formatDateID, formatRupiah } from '../data/mockData';

function TicketCarousel({ tickets }) {
  const [index, setIndex] = useState(0);
  const total = tickets.length;
  const tkt = tickets[index] || tickets[0];

  const prev = () => setIndex((i) => (i - 1 + total) % total);
  const next = () => setIndex((i) => (i + 1) % total);

  return (
    <div className="flex flex-col items-center">
      <div className="flex items-center gap-3">
        {total > 1 && (
          <button
            type="button"
            onClick={prev}
            className="btn-secondary !h-9 !w-9 shrink-0 rounded-full !p-0"
            aria-label="Tiket sebelumnya"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        )}

        <div className="flex flex-col items-center rounded-xl border border-slate-200 bg-slate-50/50 p-4">
          {tkt.qr_data_url ? (
            <img
              src={tkt.qr_data_url}
              alt={`QR ${tkt.qr_token}`}
              className="h-36 w-36 rounded bg-white object-contain p-1"
            />
          ) : (
            <QRCodeDisplay value={tkt.qr_token} size={132} />
          )}
          <span className="mt-2 select-all break-all text-center font-mono text-[11px] font-bold text-slate-700">
            {tkt.qr_token}
          </span>
          <span
            className={`mt-1.5 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
              tkt.is_used
                ? 'bg-emerald-100 text-emerald-700'
                : 'bg-white text-slate-600 ring-1 ring-slate-200'
            }`}
          >
            {tkt.is_used ? 'SUDAH CHECK-IN' : `Tiket ${index + 1} dari ${total}`}
          </span>
        </div>

        {total > 1 && (
          <button
            type="button"
            onClick={next}
            className="btn-secondary !h-9 !w-9 shrink-0 rounded-full !p-0"
            aria-label="Tiket berikutnya"
          >
            <ChevronRight className="h-4 w-4" />
          </button>
        )}
      </div>
    </div>
  );
}

export default function MyBookingsPage() {
  const location = useLocation();
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const bookedTitle = location.state?.booked;

  useEffect(() => {
    fetchMyBookings().then((res) => {
      setBookings(res.data || []);
      setLoading(false);
    });
  }, []);

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-brand-600">
        <Ticket className="h-4 w-4" /> E-Tiket Digital
      </div>
      <h1 className="mt-1 text-3xl font-extrabold text-slate-900">Tiket Saya</h1>
      <p className="mt-2 text-sm text-slate-600">
        Tunjukkan QR Code di bawah ini kepada petugas saat melakukan check-in di lokasi event.
      </p>

      {bookedTitle && (
        <div className="mt-6 flex items-center gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
          Pendaftaran untuk <strong>{bookedTitle}</strong> berhasil! E-tiket Anda sudah siap.
        </div>
      )}

      {loading ? (
        <div className="mt-8 space-y-4">
          <div className="card h-44 animate-pulse bg-slate-200/60" />
        </div>
      ) : bookings.length === 0 ? (
        <div className="card mt-8 p-12 text-center">
          <Sparkles className="mx-auto h-10 w-10 text-brand-400" />
          <p className="mt-3 text-base font-bold text-slate-900">Belum ada tiket aktif</p>
          <p className="mt-1 text-sm text-slate-500">
            Jelajahi katalog event Indonesia dan daftar sekarang.
          </p>
          <Link to="/events" className="btn-primary mt-5">
            Jelajahi Event
          </Link>
        </div>
      ) : (
        <div className="mt-8 space-y-5">
          {bookings.map((b) => (
            <div
              key={b.id}
              className="card flex flex-col gap-5 p-6"
            >
              <div className="flex flex-col justify-between gap-2 sm:flex-row sm:items-start">
                <div className="space-y-1.5">
                  <span
                    className={`inline-block rounded-full px-3 py-1 text-xs font-bold ${
                      b.checkedIn
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-brand-50 text-brand-700'
                    }`}
                  >
                    {b.checkedIn ? 'SUDAH CHECK-IN' : b.status || 'TERKONFIRMASI'}
                  </span>
                  <h2 className="text-xl font-bold text-slate-900">{b.eventTitle}</h2>
                  <p className="text-sm font-medium text-slate-700">
                    Peserta: {b.attendeeName} ({b.quantity} tiket)
                  </p>
                  <div className="flex flex-wrap gap-4 pt-1 text-xs text-slate-500">
                    <span className="flex items-center gap-1.5">
                      <Calendar className="h-3.5 w-3.5 text-brand-600" />
                      {formatDateID(b.eventDate)}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-accent-500" />
                      {b.location}
                    </span>
                  </div>
                </div>
                <p className="text-sm font-bold text-brand-700 sm:text-right">
                  Total: {formatRupiah(b.totalPrice)}
                </p>
              </div>

              <div className="border-t border-slate-100 pt-4">
                {Array.isArray(b.tickets) && b.tickets.length > 0 ? (
                  <TicketCarousel tickets={b.tickets} />
                ) : b.qrDataUrl ? (
                  <div className="inline-flex flex-col items-center rounded-xl border border-slate-200 bg-white p-3">
                    <img
                      src={b.qrDataUrl}
                      alt={`QR ${b.qrCode}`}
                      className="h-32 w-32 object-contain"
                    />
                    <span className="mt-2 font-mono text-[11px] font-bold tracking-wider text-slate-700">
                      {b.qrCode}
                    </span>
                  </div>
                ) : (
                  <QRCodeDisplay value={b.qrCode} size={112} />
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
