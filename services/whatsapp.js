const axios = require('axios');

const WA_API = 'https://graph.facebook.com/v18.0';

// Kirim pesan WhatsApp
async function sendWhatsAppMessage(to, text) {
  try {
    const token = process.env.WA_ACCESS_TOKEN;
    const phoneId = process.env.WA_PHONE_NUMBER_ID;

    if (!token || !phoneId) {
      console.warn('⚠️  WA_ACCESS_TOKEN atau WA_PHONE_NUMBER_ID belum diset');
      return;
    }

    // Format nomor: harus dimulai dengan kode negara, tanpa +
    // Contoh: 628123456789 (Indonesia)
    const formattedNumber = to.replace(/\+/g, '').replace(/^0/, '62');

    const response = await axios.post(
      `${WA_API}/${phoneId}/messages`,
      {
        messaging_product: 'whatsapp',
        recipient_type: 'individual',
        to: formattedNumber,
        type: 'text',
        text: { body: text }
      },
      {
        headers: {
          'Authorization': `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      }
    );

    console.log(`✅ Pesan WA terkirim ke ${formattedNumber}`);
    return response.data;

  } catch (err) {
    const errMsg = err.response?.data?.error?.message || err.message;
    console.error(`❌ Gagal kirim pesan WA: ${errMsg}`);
  }
}

module.exports = { sendWhatsAppMessage };
