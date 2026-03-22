const { db } = require('../db/database');
const { sendInstagramMessage } = require('./instagram');
const { sendWhatsAppMessage } = require('./whatsapp');

// ── OTAK TERNAKPESAN ──
// Fungsi ini dipanggil setiap kali ada pesan masuk dari IG atau WA
async function processMessage({ platform, senderId, text, userId }) {
  console.log(`📨 Pesan masuk [${platform}] dari ${senderId}: "${text}"`);

  try {
    // 1. Simpan / update kontak
    const contact = await upsertContact({ userId, platform, senderId, text });

    // 2. Simpan pesan masuk ke database
    await saveMessage({ userId, contactId: contact.id, platform, direction: 'in', content: text });

    // 3. Cari alur yang cocok berdasarkan kata kunci
    const flow = await findMatchingFlow({ userId, platform, text, contact });
    if (!flow) {
      console.log(`⚠️  Tidak ada alur yang cocok untuk: "${text}"`);
      return;
    }

    // 4. Jalankan alur
    await executeFlow({ flow, contact, userId, platform, inputText: text });

  } catch (err) {
    console.error('❌ Error processMessage:', err.message);
  }
}

// Buat atau update data kontak
async function upsertContact({ userId, platform, senderId, text }) {
  const result = await db.query(
    `INSERT INTO contacts (user_id, platform, platform_id, name, last_seen)
     VALUES ($1, $2, $3, $4, NOW())
     ON CONFLICT (user_id, platform, platform_id)
     DO UPDATE SET last_seen = NOW()
     RETURNING *`,
    [userId, platform, senderId, `Kontak ${senderId.slice(-6)}`]
  );
  return result.rows[0];
}

// Simpan pesan ke database
async function saveMessage({ userId, contactId, platform, direction, content, flowId = null }) {
  await db.query(
    `INSERT INTO messages (user_id, contact_id, flow_id, platform, direction, content, is_bot)
     VALUES ($1, $2, $3, $4, $5, $6, $7)`,
    [userId, contactId, flowId, platform, direction, content, direction === 'out']
  );
}

// Cari alur yang cocok untuk pesan ini
async function findMatchingFlow({ userId, platform, text, contact }) {
  const result = await db.query(
    `SELECT * FROM flows
     WHERE user_id = $1 AND is_active = true
     AND (platform = $2 OR platform = 'all')
     ORDER BY created_at ASC`,
    [userId, platform]
  );

  const textUpper = text.toUpperCase().trim();

  for (const flow of result.rows) {
    const keywords = flow.keywords || [];
    // Cek apakah teks mengandung salah satu kata kunci
    const matched = keywords.some(kw => textUpper.includes(kw.toUpperCase()));
    if (matched || keywords.length === 0) {
      return flow;
    }
  }
  return null;
}

// Eksekusi alur node per node
async function executeFlow({ flow, contact, userId, platform, inputText }) {
  console.log(`⚡ Menjalankan alur: "${flow.name}"`);

  const nodes = flow.nodes || [];
  const conns = flow.connections || [];

  // Mulai dari node trigger
  let currentNode = nodes.find(n => n.type === 'trigger');
  if (!currentNode) return;

  // Update run_count
  await db.query('UPDATE flows SET run_count = run_count + 1 WHERE id = $1', [flow.id]);

  // Traversal node
  let steps = 0;
  while (currentNode && steps < 20) {
    steps++;
    console.log(`  → Node: ${currentNode.type} — ${currentNode.title}`);

    switch (currentNode.type) {

      case 'trigger':
        // Lanjut ke node berikutnya
        currentNode = getNextNode(nodes, conns, currentNode.id, 'out');
        break;

      case 'message': {
        // Personalisasi pesan dengan nama kontak
        const text = personalize(currentNode.desc || currentNode.title, contact);
        await sendReply(platform, contact.platform_id, text);
        await saveMessage({ userId, contactId: contact.id, flowId: flow.id, platform, direction: 'out', content: text });
        currentNode = getNextNode(nodes, conns, currentNode.id, 'out');
        break;
      }

      case 'condition': {
        // Cek apakah kontak punya tag tertentu
        const tagToCheck = currentNode.desc || '';
        const hasTags = contact.tags || [];
        const conditionMet = hasTags.some(t =>
          tagToCheck.toLowerCase().includes(t.toLowerCase())
        );
        currentNode = getNextNode(nodes, conns, currentNode.id, conditionMet ? 'yes' : 'no');
        break;
      }

      case 'tag': {
        // Tambah tag ke kontak
        const tagName = currentNode.desc || 'Prospek';
        await db.query(
          `UPDATE contacts SET tags = array_append(tags, $1)
           WHERE id = $2 AND NOT ($1 = ANY(tags))`,
          [tagName, contact.id]
        );
        currentNode = getNextNode(nodes, conns, currentNode.id, 'out');
        break;
      }

      case 'delay': {
        // Untuk delay, kita stop dulu (implementasi queue bisa ditambah nanti)
        console.log(`  ⏳ Delay node — alur dijeda`);
        return;
      }

      case 'end':
      default:
        console.log(`  🏁 Alur selesai`);
        return;
    }
  }
}

// Personalisasi teks dengan data kontak
function personalize(text, contact) {
  if (!text) return '';
  return text
    .replace(/\{nama\}/gi, contact.name || 'Kak')
    .replace(/\{platform\}/gi, contact.platform)
    .replace(/\{waktu\}/gi, new Date().toLocaleTimeString('id-ID', { hour: '2-digit', minute: '2-digit' }));
}

// Ambil node berikutnya berdasarkan koneksi
function getNextNode(nodes, conns, fromId, portType) {
  const conn = conns.find(c => c.from === fromId && (c.fp === portType || c.fromPort === portType));
  if (!conn) return null;
  return nodes.find(n => n.id === conn.to) || null;
}

// Kirim balasan ke platform yang sesuai
async function sendReply(platform, recipientId, text) {
  if (platform === 'instagram') {
    await sendInstagramMessage(recipientId, text);
  } else if (platform === 'whatsapp') {
    await sendWhatsAppMessage(recipientId, text);
  }
}

module.exports = { processMessage };
