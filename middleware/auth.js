const jwt = require('jsonwebtoken');
const { db } = require('../db/database');

// Cek token JWT di setiap request yang butuh login
async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
      return res.status(401).json({ error: 'Token tidak ditemukan. Silakan login.' });
    }

    const token = header.split(' ')[1];
    const decoded = jwt.verify(token, process.env.JWT_SECRET);

    // Ambil data user dari database
    const result = await db.query(
      'SELECT id, email, name, plan, is_owner FROM users WHERE id = $1',
      [decoded.userId]
    );

    if (!result.rows[0]) {
      return res.status(401).json({ error: 'Akun tidak ditemukan.' });
    }

    req.user = result.rows[0];
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Token tidak valid atau sudah kadaluarsa.' });
  }
}

// Khusus untuk halaman admin (owner only)
function requireOwner(req, res, next) {
  if (!req.user?.is_owner) {
    return res.status(403).json({ error: 'Hanya Owner yang bisa mengakses halaman ini.' });
  }
  next();
}

module.exports = { requireAuth, requireOwner };
