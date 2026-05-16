# Dompetku by Rafi YQ

Dompet digital + jasa pembuatan website & bot profesional.

## Fitur
- Dompet Digital (Nabung & Tarik)
- Riwayat Transaksi
- Jasa Website (Start Rp 25.000)
- Jasa Bot (Start Rp 25.000)
- Form Pemesanan

## Tech Stack
- Node.js + Express
- SQLite3 (file database, no server needed)

## Deploy ke Pterodactyl (autoresbot.com)

### 1. Clone dari GitHub
```bash
git clone https://github.com/USERNAME/dompetku-by-rafi.git
cd dompetku-by-rafi
```

### 2. Install dependencies
```bash
npm install
```

### 3. Setup Environment
```bash
cp .env.example .env
# Edit .env dengan nano:
nano .env
```

Isi `.env`:
```env
PORT=1942
XENDIT_KEY=xnd_development_KEY_KAMU
```

### 4. Jalankan
```bash
npm start
```

### 5. Auto-start dengan PM2 (kalau ada)
```bash
npm install -g pm2
pm2 start server.js --name dompetku
pm2 save
pm2 startup
```

## Struktur File
```
.
├── server.js          # Backend Express
├── index.html         # Frontend
├── style.css          # Styling
├── app.js             # Frontend JS
├── package.json       # Dependencies
├── .env.example       # Template config
└── data/              # Folder database SQLite
```

## API Endpoints
- `GET /api/balance` - Cek saldo
- `POST /api/deposit` - Nabung
- `POST /api/withdraw` - Tarik
- `GET /api/history` - Riwayat transaksi
- `POST /api/order` - Kirim pesanan
- `GET /api/health` - Health check
- `GET /api/debug` - Debug info

## License
MIT - Rafi YQ

