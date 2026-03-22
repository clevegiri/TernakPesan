const axios = require('axios');

const IG_API = 'https://graph.facebook.com/v18.0';

// Kirim DM ke pengguna Instagram
async function sendInstagramMessage(recipientId, text) {
  try {
    const token = process.env.IG_PAGE_ACCESS_TOKEN;
    if (!token) {
      console.warn('⚠️  IG_PAGE_ACCESS_TOKEN belum diset — pesan tidak terkirim');
      return;
    }

    const response = await axios.post(
      `${IG_API}/me/messages`,
      {
        recipient: { id: recipientId },
        message: { text: text }
      },
      {
        params: { access_token: token },
        headers: { 'Content-Type': 'application/json' }
      }
    );

    console.log(`✅ Pesan IG terkirim ke ${recipientId}`);
    return response.data;

  } catch (err) {
    const errMsg = err.response?.data?.error?.message || err.message;
    console.error(`❌ Gagal kirim pesan IG: ${errMsg}`);
  }
}

// Balas komentar di postingan Instagram
async function replyToComment(commentId, text) {
  try {
    const token = process.env.IG_PAGE_ACCESS_TOKEN;
    if (!token) return;

    await axios.post(
      `${IG_API}/${commentId}/replies`,
      { message: text },
      { params: { access_token: token } }
    );

    console.log(`✅ Komentar dibalas: ${commentId}`);
  } catch (err) {
    console.error(`❌ Gagal balas komentar: ${err.message}`);
  }
}

module.exports = { sendInstagramMessage, replyToComment };
