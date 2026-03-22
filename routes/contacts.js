const express = require('express');
const router = express.Router();
const { db } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

// GET semua kontak
router.get('/', async (req, res) => {
  try {
    const { tag, platform, search } = req.query;
    let query = 'SELECT * FROM contacts WHERE user_id = $1';
    const params = [req.user.id];

    if (tag) {
      params.push(tag);
      query += ` AND $${params.length} = ANY(tags)`;
    }
    if (platform) {
      params.push(platform);
      query += ` AND platform = $${params.length}`;
    }
    if (search) {
      params.push(`%${search}%`);
      query += ` AND (name ILIKE $${params.length} OR username ILIKE $${params.length})`;
    }

    query += ' ORDER BY last_seen DESC';
    const result = await db.query(query, params);
    res.json({ contacts: result.rows, total: result.rows.length });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST tambah kontak
router.post('/', async (req, res) => {
  try {
    const { name, platform, platform_id, username, tags } = req.body;
    const result = await db.query(
      `INSERT INTO contacts (user_id, name, platform, platform_id, username, tags)
       VALUES ($1, $2, $3, $4, $5, $6)
       ON CONFLICT (user_id, platform, platform_id)
       DO UPDATE SET name = $2, tags = $6, last_seen = NOW()
       RETURNING *`,
      [req.user.id, name, platform, platform_id, username, tags || []]
    );
    res.status(201).json({ contact: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// PUT tambah/hapus tag
router.put('/:id/tags', async (req, res) => {
  try {
    const { add, remove } = req.body;
    let query = 'UPDATE contacts SET ';
    const params = [req.params.id, req.user.id];

    if (add) {
      params.push(add);
      query += `tags = array_append(tags, $${params.length}::text) `;
    } else if (remove) {
      params.push(remove);
      query += `tags = array_remove(tags, $${params.length}::text) `;
    }

    query += 'WHERE id = $1 AND user_id = $2 RETURNING *';
    const result = await db.query(query, params);
    res.json({ contact: result.rows[0] });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
