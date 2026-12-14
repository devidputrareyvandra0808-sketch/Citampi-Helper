# 🍊 Citampi Helper

Panduan cepat untuk **Citampi Stories** (versi data game **1.89.0**): cari karakter,
hadiah spesial/favorit, jadwal & event, resep masakan dan crafting, spot mancing,
stok toko, sampai tips quest — semua dalam satu pencarian yang cepat di HP.

> Proyek penggemar, bukan afiliasi resmi Ikan Asin Production / Ikanstop.
> Item dengan tanda `?` dan garis putus-putus = belum terkonfirmasi; cek langsung di game.

🌐 **Live:** https://devidputrareyvandra0808-sketch.github.io/Citampi-Helper/

## Fitur

- **6 tab** — Karakter, Toko, Crafting, Masakan, Mancing, Info (dengan subfilter)
- **Pencarian fleksibel** — banyak kata kunci, pencarian terakhir & populer, favorit ★
- **Ketuk bahan apa pun** di resep/kartu untuk melihat:
  - cara mendapatkan itemnya,
  - resep pembuatnya,
  - dipakai untuk resep apa, dan hadiah untuk karakter siapa
- **Karakter** — badge *Bisa dinikahi* / *Baru*, lokasi hari ini berdasarkan hari di HP kamu,
  jadwal mingguan, event per hati, hadiah special/favorit/disukai
- **Foto karakter** — ikon karakter resmi di setiap kartu (Rin & Nayra masih inisial
  karena aset resminya belum tersedia)
- **6 tema warna** — Terang, Malam, Sakura, Samudra, Hutan, Larut (pemilih tema di header,
  tersimpan otomatis), plus ukuran huruf dan mode ringkas
- **Mode overlay** — tambahkan `?overlay=1` di URL untuk tampilan ringkas khusus
  jendela mengambang/split-screen saat bermain

## Menjalankan lokal

Tidak ada build step. Cukup sajikan folder ini dengan server statis:

```bash
npx serve .
# atau
python -m http.server 8000
```

Lalu buka `http://localhost:8000`. GitHub Pages langsung menyajikan file yang sama.

## Struktur file

```
index.html                  Kerangka halaman
assets/
  css/style.css             Semua gaya & tema
  js/app.js                 Logika tampilan, pencarian, sheet detail
  data/
    meta.js                 Versi data game + helper
    chars.js                Karakter (33)
    recipes.js              Resep crafting & masakan (119)
    fishing.js              Ikan per spot & waktu (5 area, 47 ikan)
    items.js                Sumber mendapatkan item (~299 item)
    shops.js                Toko (4)
    info.js                 Artikel tips/info (27)
  img/chars/                Foto/ikon karakter (\u00a9 Ikan Asin Production)
```

Setiap file data diawali komentar penjelasan field-nya.

## Menambah / memperbarui data

- **Karakter baru** — tambah satu baris objek di `chars.js` mengikuti baris lain:
  `n` nama, `li` bisa dinikahi, `t` syarat khusus, `s` special gift, `f` favorit,
  `lk` disukai, `loc` jadwal, `info` catatan, `ev` event, `u` hadiah belum terkonfirmasi.
  Isi field `new: "1.89.0"` untuk memunculkan badge *Baru*.
- **Resep baru** — tambah satu baris di `recipes.js`:
  `name`, `category` (`Meja Produksi` | `Tungku Pelebur` | `Media Pembenihan` | `Masakan`),
  `ingredients` (atau `v` untuk variasi pilihan bahan), `lv` level alat, `tm` waktu, `u` bila belum terkonfirmasi.
- **Sumber item** — tambah kunci baru di `items.js` (huruf kecil) berisi daftar cara mendapatkannya.
- Bahan boleh ditulis dengan jumlah, misalnya `"Apel ×1"` — aplikasi menormalkannya otomatis.
- Setelah menambah data game baru, naikkan `gameVersion` di `assets/data/meta.js`.

## Rencana Android (overlay mengambang)

Versi web di atas adalah fondasinya. Langkah berikutnya:

1. Shell Android native (Kotlin) kecil berisi:
   - halaman izin *Display over other apps*,
   - bubble mengambang yang bisa digeser,
   - panel WebView berisi file web yang sama (dimuat offline dari APK),
   - pengaturan ukuran panel (ringkas/sedang/besar) dan transparansi.
2. Build APK sideload dari Android Studio, pasang di HP, uji langsung bersama Citampi Stories.

File web sengaja dibuat tanpa framework/build step supaya mudah dibundel ke APK
dan tetap ringan di GitHub Pages.

## Lisensi

Penggunaan pribadi & penggemar. Data game adalah fakta permainan yang dikumpulkan
dari wiki game, update log resmi, dan pengujian di game.
