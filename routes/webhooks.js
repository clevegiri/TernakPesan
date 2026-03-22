const express = require('express');
const router = express.Router();
const { db } = require('../db/database');
const { processMessage } = require('../services/flowEngine');

// ════════════════════════════════════════
//   INSTAGRAM WEBHOOK
// ════════════════════════════════════════

// Verifikasi webhook (dipanggil sekali saat setup di Meta)
router.get('/instagram', (req, res) => {
  const mode      = req.query['hub.mode'];
  const token     = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.IG_VERIFY_TOKEN) {
    console.log('✅ Instagram webhook terverifikasi!');
    return res.status(200).send(challenge);
  }

  console.warn('⚠️  Verifikasi webhook Instagram gagal — cek IG_VERIFY_TOKEN');
  res.sendStatus(403);
});

// Terima event dari Instagram (DM dan komentar)
router.post('/instagram', async (req, res) => {
  // Balas 200 DULU ke Meta (wajib dalam 20 detik)
  res.sendStatus(200);

  const body = req.body;
  if (body.object !== 'instagram' && body.object !== 'page') return;

  for (const entry of (body.entry || [])) {
    // --- Handle DM (Direct Message) ---
    for (const event of (entry.messaging || [])) {
      if (event.message && !event.message.is_echo) {
        const senderId = event.sender.id;
        const text = event.message.text || '';
        if (!text) continue;

        // Cari user yang punya page ini
        const user = await getUserByPageId(entry.id);
        if (!user) continue;

        await processMessage({
          platform: 'instagram',
          senderId,
          text,
          userId: user.id
        });
      }
    }

    // --- Handle Komentar ---
    for (const change of (entry.changes || [])) {
      if (change.field === 'comments' && change.value) {
        const comment = change.value;
        const senderId = comment.from?.id;
        const text = comment.text || '';
        if (!senderId || !text) continue;

        const user = await getUserByPageId(entry.id);
        if (!user) continue;

        await processMessage({
          platform: 'instagram',
          senderId,
          text,
          userId: user.id
        });
      }
    }
  }
});

// ════════════════════════════════════════
//   WHATSAPP WEBHOOK
// ════════════════════════════════════════

// Verifikasi webhook WhatsApp
router.get('/whatsapp', (req, res) => {
  const mode      = req.query['hub.mode'];
  const token     = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];

  if (mode === 'subscribe' && token === process.env.WA_VERIFY_TOKEN) {
    console.log('✅ WhatsApp webhook terverifikasi!');
    return res.status(200).send(challenge);
  }

  console.warn('⚠️  Verifikasi webhook WhatsApp gagal — cek WA_VERIFY_TOKEN');
  res.sendStatus(403);
});

// Terima pesan WhatsApp masuk
router.post('/whatsapp', async (req, res) => {
  // Balas 200 DULU
  res.sendStatus(200);

  const body = req.body;
  if (body.object !== 'whatsapp_business_account') return;

  for (const entry of (body.entry || [])) {
    for (const change of (entry.changes || [])) {
      if (change.field !== 'messages') continue;

      const value = change.value;
      const messages = value.messages || [];

      for (const msg of messages) {
        if (msg.type !== 'text') continue; // skip gambar/file dulu

        const senderId = msg.from; // nomor WA pengirim
        const text = msg.text?.body || '';
        if (!text) continue;

        // Cari user berdasarkan phone number ID
        const user = await getUserByPhoneId(value.metadata?.phone_number_id);
        if (!user) {
          // Jika tidak ada user spesifik, pakai owner
          const ownerResult = await db.query('SELECT id FROM users WHERE is_owner = true LIMIT 1');
          if (!ownerResult.rows[0]) continue;

          await processMessage({
            platform: 'whatsapp',
            senderId,
            text,
            userId: ownerResult.rows[0].id
          });
          continue;
        }

        await processMessage({
          platform: 'whatsapp',
          senderId,
          text,
          userId: user.id
        });
      }
    }
  }
});

// ── Helper: cari user berdasarkan Instagram Page ID ──
async function getUserByPageId(pageId) {
  // Untuk sekarang, ambil owner (nanti bisa diperluas untuk multi-user)
  const result = await db.query('SELECT id FROM users WHERE is_owner = true LIMIT 1');
  return result.rows[0] || null;
}

// ── Helper: cari user berdasarkan WhatsApp Phone Number ID ──
async function getUserByPhoneId(phoneId) {
  const result = await db.query('SELECT id FROM users WHERE is_owner = true LIMIT 1');
  return result.rows[0] || null;
}

module.exports = router;
