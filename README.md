# TernakPesan 🐔
### Platform Otomasi Chat #1 untuk UMKM Indonesia

---

## Cara Deploy (Tanpa Coding!)

### 1. Upload ke GitHub
- Buka github.com → New Repository → nama: `ternakpesan`
- Upload semua file ini

### 2. Deploy ke Railway
- Buka railway.app → New Project → Deploy from GitHub
- Pilih repo `ternakpesan`
- Tambah PostgreSQL database
- Isi Environment Variables (lihat .env.example)

### 3. Hubungkan Instagram & WhatsApp
- Buka developers.facebook.com
- Daftarkan webhook URL:
  - Instagram: `https://URL-RAILWAY-KAMU/webhook/instagram`
  - WhatsApp:  `https://URL-RAILWAY-KAMU/webhook/whatsapp`

### Akun Owner
- Email: isi OWNER_EMAIL di Railway
- Password: isi OWNER_PASSWORD di Railway
- Akses penuh semua fitur Pro gratis selamanya 👑
