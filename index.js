require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const path = require('path');

const { initDatabase } = require('./db/database');
const app = express();
const PORT = process.env.PORT || 3000;

// ── Middleware ──
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors());
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// ── Sajikan file HTML dashboard (frontend) ──
app.use(express.static(path.join(__dirname, 'public')));

// ── Routes API ──
app.use('/api/auth',     require('./routes/auth'));
app.use('/api/flows',    require('./routes/flows'));
app.use('/api/contacts', require('./routes/contacts'));
app.use('/api/messages', require('./routes/messages'));
app.use('/webhook',      require('./routes/webhooks'));

// ── Health check (Railway pakai ini untuk cek server hidup) ──
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    app: 'TernakPesan',
    version: '1.0.0',
    time: new Date().toISOString()
  });
});

// ── Semua route lain → dashboard HTML ──
app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, 'public', 'index.html'));
});

// ── Error handler ──
app.use((err, req, res, next) => {
  console.error('ERROR:', err.message);
  res.status(500).json({ error: 'Terjadi kesalahan server', detail: err.message });
});

// ── Start server ──
initDatabase(); // Buat tabel + akun owner otomatis
app.listen(PORT, () => {
  console.log(`
╔══════════════════════════════════╗
║   TernakPesan Server Berjalan!   ║
║   Port: ${PORT}                     ║
║   Env:  ${process.env.NODE_ENV || 'development'}               ║
╚══════════════════════════════════╝
  `);
});

module.exports = app;
