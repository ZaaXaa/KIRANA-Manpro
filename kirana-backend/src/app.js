// src/app.js
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');
const routes = require('./routes');
const { errorHandler } = require('./middlewares/errorHandler');

const app = express();

// Trust proxy (dibutuhkan saat deploy di balik reverse proxy seperti Render)
app.set('trust proxy', 1);

// Konfigurasi CORS (gunakan CORS_ORIGIN dipisahkan koma di production)
const allowedOrigins = process.env.CORS_ORIGIN
  ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim()).filter(Boolean)
  : null;

// Middleware dasar & keamanan
app.use(helmet());
app.use(
  cors(
    allowedOrigins
      ? {
          origin: (origin, callback) => {
            if (!origin || allowedOrigins.includes(origin)) {
              return callback(null, true);
            }
            return callback(new Error('Origin tidak diizinkan oleh kebijakan CORS'));
          },
          credentials: true,
        }
      : {}
  )
);
app.use(express.json({ limit: '1mb' }));
app.use(morgan('dev'));

// Rate limiter untuk mencegah abuse / brute force
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Terlalu banyak permintaan, coba lagi nanti.' },
});

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 menit
  max: 30,
  standardHeaders: true,
  legacyHeaders: false,
  message: { success: false, message: 'Terlalu banyak percobaan autentikasi, coba lagi nanti.' },
});

// Health check endpoint (untuk tes apakah server jalan)
app.get('/api/v1/health', (req, res) => {
  res.json({
    success: true,
    message: 'Server KIRANA berjalan dengan baik!',
    timestamp: new Date().toISOString(),
  });
});

// Mount seluruh route API v1
app.use('/api/v1/auth', authLimiter);
app.use('/api/v1', apiLimiter, routes);

// 404 handler untuk endpoint yang tidak ditemukan
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: `Endpoint ${req.method} ${req.originalUrl} tidak ditemukan`,
  });
});

// Global error handler
app.use(errorHandler);

module.exports = app;
