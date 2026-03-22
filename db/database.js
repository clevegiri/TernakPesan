const { Pool } = require('pg');

// Koneksi ke PostgreSQL
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
});

// ── Buat semua tabel saat server pertama kali start ──
async function initDatabase() {
  console.log('📦 Menginisialisasi database...');
  try {
    await pool.query(`
      -- Tabel pengguna platform
      CREATE TABLE IF NOT EXISTS users (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        email       TEXT UNIQUE NOT NULL,
        password    TEXT NOT NULL,
        name        TEXT NOT NULL DEFAULT 'Pengguna',
        plan        TEXT NOT NULL DEFAULT 'starter',
        is_owner    BOOLEAN DEFAULT false,
        created_at  TIMESTAMPTZ DEFAULT NOW()
      );

      -- Tabel alur otomasi
      CREATE TABLE IF NOT EXISTS flows (
        id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id     UUID REFERENCES users(id) ON DELETE CASCADE,
        name        TEXT NOT NULL,
        platform    TEXT DEFAULT 'instagram',
        is_active   BOOLEAN DEFAULT true,
        nodes       JSONB DEFAULT '[]',
        connections JSONB DEFAULT '[]',
        keywords    TEXT[] DEFAULT '{}',
        run_count   INTEGER DEFAULT 0,
        created_at  TIMESTAMPTZ DEFAULT NOW(),
        updated_at  TIMESTAMPTZ DEFAULT NOW()
      );

      -- Tabel kontak / pelanggan
      CREATE TABLE IF NOT EXISTS contacts (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id      UUID REFERENCES users(id) ON DELETE CASCADE,
        name         TEXT,
        platform     TEXT NOT NULL,
        platform_id  TEXT NOT NULL,
        username     TEXT,
        tags         TEXT[] DEFAULT '{}',
        last_seen    TIMESTAMPTZ DEFAULT NOW(),
        created_at   TIMESTAMPTZ DEFAULT NOW(),
        UNIQUE(user_id, platform, platform_id)
      );

      -- Tabel riwayat pesan
      CREATE TABLE IF NOT EXISTS messages (
        id           UUID PRIMARY KEY DEFAULT gen_random_uuid(),
        user_id      UUID REFERENCES users(id) ON DELETE CASCADE,
        contact_id   UUID REFERENCES contacts(id) ON DELETE SET NULL,
        flow_id      UUID REFERENCES flows(id) ON DELETE SET NULL,
        platform     TEXT NOT NULL,
        direction    TEXT NOT NULL CHECK (direction IN ('in', 'out')),
        content      TEXT NOT NULL,
        is_bot       BOOLEAN DEFAULT true,
        created_at   TIMESTAMPTZ DEFAULT NOW()
      );

      -- Index untuk performa query
      CREATE INDEX IF NOT EXISTS idx_messages_user    ON messages(user_id, created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_contacts_platid  ON contacts(user_id, platform, platform_id);
      CREATE INDEX IF NOT EXISTS idx_flows_user       ON flows(user_id, is_active);
    `);

    // Buat akun Owner otomatis jika belum ada
    await createOwnerAccount();

    console.log('✅ Database siap!');
  } catch (err) {
    console.error('❌ Error inisialisasi database:', err.message);
    // Jangan crash server kalau DB belum tersedia
  }
}

// Buat akun owner (pemilik platform = kamu)
async function createOwnerAccount() {
  const bcrypt = require('bcrypt');
  const email = process.env.OWNER_EMAIL || 'owner@ternakpesan.id';
  const password = process.env.OWNER_PASSWORD || 'owner123';

  const existing = await pool.query('SELECT id FROM users WHERE email = $1', [email]);
  if (existing.rows.length > 0) return; // sudah ada

  const hash = await bcrypt.hash(password, 12);
  await pool.query(
    `INSERT INTO users (email, password, name, plan, is_owner)
     VALUES ($1, $2, 'Owner TernakPesan', 'owner_lifetime', true)`,
    [email, hash]
  );
  console.log(`👑 Akun Owner dibuat: ${email}`);
}

// Helper query
const db = {
  query: (text, params) => pool.query(text, params),
  pool
};

module.exports = { db, initDatabase };
