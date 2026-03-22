const express = require('express');
const router = express.Router();
const { db } = require('../db/database');
const { requireAuth } = require('../middleware/auth');

router.use(requireAuth);

// GET riwayat pesan
router.get('/', async (req, res) => {
  try {
    const { contact_id, limit = 50 } = req.query;
    let query = `SELECT m.*, c.name as contact_name, c.username
                 FROM messages m
                 LEFT JOIN contacts c ON m.contact_id = c.id
                 WHERE m.user_id = $1`;
    const params = [req.user.id];

    if (contact_id) {
      params.push(contact_id);
      query += ` AND m.contact_id = $${params.length}`;
    }

    params.push(limit);
    query += ` ORDER BY m.created_at DESC LIMIT $${params.length}`;

    const result = await db.query(query, params);
    res.json({ messages: result.rows.reverse() });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET statistik pesan
router.get('/stats', async (req, res) => {
  try {
    const stats = await db.query(`
      SELECT
        COUNT(*) FILTER (WHERE direction = 'out') as sent,
        COUNT(*) FILTER (WHERE direction = 'in')  as received,
        COUNT(*) FILTER (WHERE direction = 'out' AND created_at > NOW() - INTERVAL '24 hours') as sent_today,
        COUNT(DISTINCT contact_id) as unique_contacts
      FROM messages WHERE user_id = $1
    `, [req.user.id]);

    const byPlatform = await db.query(`
      SELECT platform, COUNT(*) as total
      FROM messages WHERE user_id = $1
      GROUP BY platform
    `, [req.user.id]);

    res.json({
      stats: stats.rows[0],
      by_platform: byPlatform.rows
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
