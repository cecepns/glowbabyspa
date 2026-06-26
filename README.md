# GlowBabySpa POS

Aplikasi Point of Sale (POS) fullstack untuk baby spa **GlowBabySpa**.

## Tech Stack

- **Frontend:** React + Vite + PWA + TailwindCSS + Lucide React + react-hot-toast + react-datepicker + react-select
- **Backend:** Express.js + MySQL
- **Export:** jsPDF + xlsx

## Fitur

1. **Kasir / POS** - dengan diskon opsional & benefit membership otomatis
2. **Customer** - manajemen data customer & bayi
3. **Jadwal Booking** - status: booked, checkin, selesai, batal
4. **Layanan & Produk** - tipe layanan (baby massage, swim, spa) & produk (sabun, minyak telon)
5. **Terapis & Absensi** - manajemen terapis + catat kehadiran
6. **Laporan** - filter tanggal/bulan, download PDF & Excel
7. **Inventory & Stok** - kelola stok produk + riwayat mutasi
8. **Manajemen Diskon** - persentase atau nominal
9. **Membership** - paket dengan benefit layanan/produk, auto-apply di POS (harga tercoret/gratis)
10. **Broadcast WhatsApp** - kirim struk, alert membership, pengingat booking H-1 (manual via wa.me)

## Setup

### 1. Database

```bash
mysql -u root -p < backend/sql/database.sql
```

### 2. Backend

```bash
cd backend
cp .env.example .env
# Edit .env sesuai konfigurasi MySQL
npm install
npm run dev
```

Backend berjalan di `http://localhost:5001`

### 3. Frontend

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend berjalan di `http://localhost:5173`

## Login Default

| Email | Password | Role |
|-------|----------|------|
| admin@glowbabyspa.com | admin123 | admin |
| kasir@glowbabyspa.com | admin123 | kasir |

## Struktur Project

```
glowbabyspa/
├── backend/
│   ├── server.js          # API server utama
│   ├── sql/database.sql   # Database schema + sample data
│   ├── uploads-glowbabyspa/   # Folder upload
│   └── .env.example
├── frontend/
│   └── src/
│       ├── components/    # Reusable UI components
│       ├── pages/         # Halaman aplikasi
│       ├── hooks/         # Custom hooks
│       └── utils/         # api.js, endpoints.js, request.js
```
# glowbabyspa
