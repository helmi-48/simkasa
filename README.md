# SIMKASA

Aplikasi web untuk mencatat panen, biaya, dan hutang kebun sawit. Dibuat untuk HP dan tetap bisa mencatat tanpa sinyal.

- `hitung.js`: semua rumus laba dan hutang
- `data.js`: penyimpanan (mode coba di HP, atau Firebase bila `config.js` terisi)
- `app.js`: tampilan dan isian
- `foto.js` dan folder `drive/`: foto nota ke Google Drive lewat Apps Script
- `excel.js`: pembuat cadangan Excel
- `grafik.js`: grafik di Beranda dan Rekap
- `sw.js`: membuat aplikasi bisa dibuka tanpa internet. Naikkan nomor `simkasa-…` setiap kali berkas berubah.

Data kebun tidak pernah disimpan di repositori ini.
