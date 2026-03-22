const express = require('express');
const router = express.Router();
const { db } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

// Semua route butuh login
router.use(requireAuth);

// ── GET /api/flows ── Ambil semua alur milik user
router.get('/', async (req, res) => {
  try {
    const result = await db.query(
      'SELECT * FROM flows WHERE user_id = $1 ORDER BY created_at DESC',
      [req.user.id]
    );
    res.json({ flows: result.rows });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── POST /api/flows ── Buat alur baru
router.post('/', async (req, res) => {
  try {
    const { name, platform, nodes, connections, keywords } = req.body;

    if (!name) return res.status(400).json({ error: 'Nama alur wajib diisi.' });

    const result = await db.query(
      `INSERT INTO flows (user_id, name, platform, nodes, connections, keywords)
       VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
      [req.user.id, name, platform || 'instagram',
       JSON.stringify(nodes || []),
       JSON.stringify(connections || []),
       keywords || []]
    );

    res.status(201).json({ flow: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── PUT /api/flows/:id ── Update alur (simpan canvas dari builder)
router.put('/:id', async (req, res) => {
  try {
    const { name, nodes, connections, keywords, is_active } = req.body;

    const result = await db.query(
      `UPDATE flows SET
        name = COALESCE($1, name),
        nodes = COALESCE($2, nodes),
        connections = COALESCE($3, connections),
        keywords = COALESCE($4, keywords),
        is_active = COALESCE($5, is_active),
        updated_at = NOW()
       WHERE id = $6 AND user_id = $7
       RETURNING *`,
      [name,
       nodes ? JSON.stringify(nodes) : null,
       connections ? JSON.stringify(connections) : null,
       keywords || null,
       is_active,
       req.params.id, req.user.id]
    );

    if (!result.rows[0]) {
      return res.status(404).json({ error: 'Alur tidak ditemukan.' });
    }

    res.json({ flow: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ── DELETE /api/flows/:id ── Hapus alur
router.delete('/:id', async (req, res) => {
  try {
    await db.query(
      'DELETE FROM flows WHERE id = $1 AND user_id = $2',
      [req.params.id, req.user.id]
    );
    res.json({ deleted: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
