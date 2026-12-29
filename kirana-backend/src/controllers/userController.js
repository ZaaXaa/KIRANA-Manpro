const { User } = require('../models');
const { response } = require('../utils/response');

exports.promoteOrganizer = async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    if (!email) {
      return response(res, 400, false, 'Email wajib diisi');
    }

    const user = await User.findOne({ where: { email } });
    if (!user) {
      return response(res, 404, false, 'Pengguna dengan email tersebut tidak ditemukan');
    }

    if (user.role === 'admin') {
      return response(res, 400, false, 'Akun admin tidak dapat diubah melalui fitur ini');
    }

    if (user.role === 'penyelenggara') {
      return response(res, 200, true, `${user.name} (${user.email}) sudah menjadi penyelenggara`, {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
      });
    }

    user.role = 'penyelenggara';
    await user.save();

    return response(res, 200, true, `${user.name} (${user.email}) berhasil dijadikan penyelenggara`, {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
    });
  } catch (err) {
    next(err);
  }
};
