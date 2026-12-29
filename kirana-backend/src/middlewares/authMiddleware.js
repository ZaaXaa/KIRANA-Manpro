const jwt = require('jsonwebtoken');
const { User } = require('../models');
const { response } = require('../utils/response');

const authenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return response(res, 401, false, 'Token tidak ditemukan');
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    const user = await User.findByPk(decoded.id, {
      attributes: { exclude: ['password_hash'] },
    });

    if (!user) {
      return response(res, 401, false, 'User tidak ditemukan');
    }

    req.user = user;
    next();
  } catch (error) {
    if (error.name === 'TokenExpiredError') {
      return response(res, 401, false, 'Token sudah kedaluwarsa');
    }
    return response(res, 401, false, 'Token tidak valid');
  }
};

const optionalAuthenticate = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next();
    }
    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findByPk(decoded.id, {
      attributes: { exclude: ['password_hash'] },
    });
    if (user) {
      req.user = user;
    }
  } catch {
    // Abaikan token tidak valid untuk endpoint publik opsional
  }
  return next();
};

module.exports = { authenticate, optionalAuthenticate };