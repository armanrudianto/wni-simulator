# WNI Simulator: Board Game Satir +62

Board game multiplayer online ala Monopoli dengan aturan khas WNI Simulator.
2–5 pemain, bisa ditambah Bot AI, dan dimainkan dari perangkat berbeda lewat browser.

## Cara menjalankan

Butuh **Node.js 18+**.

```bash
npm install
npm start
```

Terminal akan menampilkan alamat seperti:

```
Server berjalan di  http://localhost:3000
Satu Wi-Fi/LAN:     http://192.168.1.10:3000
```

1. Buka alamatnya, isi nama, pilih pion, lalu klik **Buat Room Online**.
2. Bagikan **kode room** (6 karakter) atau **link undangan** ke teman.
3. Teman membuka alamat yang sama dari HP/laptop masing-masing, lalu memasukkan kodenya.
4. Host boleh menambah Bot AI, lalu klik **Mulai Main**.

### Main lewat internet (bukan satu Wi-Fi)

Pilih salah satu cara:

- **Deploy gratis**: upload folder ini ke Render, Railway, Fly.io, atau Glitch sebagai Node web service
  dengan start command `npm start`. Port dibaca otomatis dari variabel `PORT`.
- **Tunnel sementara** dari laptopmu: `npx localtunnel --port 3000` atau `ngrok http 3000`,
  lalu bagikan URL yang muncul.

### Mode offline

Tombol **Main di Perangkat Ini** menjalankan game tanpa server, melawan Bot atau
gantian dengan teman di satu perangkat (hot-seat).

## Struktur

```
server.js          Server Express + Socket.io (otoritatif: dadu & aturan dihitung di server)
public/engine.js   Mesin aturan game, dipakai bersama server & browser (mode offline)
public/index.html  Tampilan: beranda, lobi, papan 32 petak, panel pemain, modal, suara
```

## Fitur multiplayer

- Kode room unik 6 karakter, plus tombol salin kode/link (`?room=KODE`).
- Host mengatur pemain: tambah Bot AI, keluarkan pemain, lalu mulai. Pemain bisa ganti nama/pion di lobi.
- Semua pemain melihat dadu, gerak pion, saldo, kepemilikan, bangunan, kartu, dan log secara real-time.
- Tombol aksi hanya aktif untuk pemain yang sedang giliran (juga divalidasi di server).
- Koneksi putus? Pion dimainkan **autopilot**. Buka lagi halamannya (atau masukkan kode yang sama),
  dan kamu otomatis kembali ke kursimu.
- Host keluar? Peran host pindah ke pemain lain. Room kosong dihapus setelah 30 menit.

## Aturan ringkas

| Mekanik | Nilai |
|---|---|
| Bansos awal | Rp15.000.000 |
| Gajian di START | Rp2.000.000, lalu boleh bangun/upgrade rumah (1 tingkat per tanah per gajian) |
| Sewa | Tanah kosong 10% harga (2x jika satu wilayah lengkap); naik x4, x11, x25, x36, x48 untuk 1–4 rumah & Apartemen |
| Jalan Tol (4 ruas) | Harga Rp2.000.000; tarif Rp250rb / 500rb / 1jt / 2jt sesuai jumlah ruas yang dimiliki |
| Tilang | Bayar Rp1.000.000 atau langsung masuk Lapas |
| Pungli | Bayar Rp500.000, atau tolak dengan risiko 50% masuk Lapas |
| Pengadilan | Dadu nasib: 1–2 denda Rp1,5jt, 3–4 bebas, 5–6 kompensasi Rp1jt |
| Pajak Tahunan | 10% kekayaan, min Rp500rb, maks Rp2jt |
| Dadu kembar | Jalan lagi; 3x berturut-turut langsung masuk Lapas |
| Lapas | Tebusan Rp500.000, Kartu Bebas Lapas, atau dadu kembar (maks 3 giliran, lalu wajib bayar) |
| Sita negara | Saldo minus: aset dilelang 50% nilainya (termurah dulu). Habis dan tetap minus: Bangkrut |
| Menang | Pemain terakhir yang bertahan jadi **WNI Seumur Hidup** |

Kartu Takdir (17) dan Kartu Musibah (17) ada di `public/engine.js` (konstanta `TAKDIR` dan `MUSIBAH`),
jadi gampang ditambah atau diubah. Semua angka aturan ada di objek `C` di file yang sama.
