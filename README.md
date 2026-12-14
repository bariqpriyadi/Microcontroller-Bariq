# ⚡ MICROCODES BARIQ

**SETRUM, SETRUM, SETRUM, ELEKTRO JAYA⚡⚡⚡**

Kumpulan kode microcontroller Bariq (Arduino, ESP32, STM32, MicroPython, dan lainnya), dikelompokkan per board, per mata kuliah, dan per jenis project. Semua kode bisa dibaca dengan pewarnaan sintaks dan diunduh langsung dari web.

Ditulis dengan cinta, `delay(1000)`, dan `Serial.println("sampai sini")` ❤️⭐
*Bismillah semoga S.T. wkwkwkwk*

## 🌐 Link

| Halaman | Alamat | Untuk |
|---|---|---|
| Arsip kode | <https://bariqpriyadi.github.io/Microcontroller-Bariq/> | Semua orang: lihat kode, unduh file/ZIP |
| Upload kode | <https://bariqpriyadi.github.io/Microcontroller-Bariq/upload.html> | Khusus Bariq (butuh token GitHub) |
| Arsip laprak | <https://bariqpriyadi.github.io/Laprak-Bariq/> | PUSAT LAPRAK BARIQ |

## 📁 Struktur repo

Setiap project disimpan di salah satu dari tiga kategori:

```
Board/          # per board
  ESP32/
    Monitoring-Suhu/
      platformio.ini
      src/main.cpp
Mata-Kuliah/    # per mata kuliah
  Mikroprosesor/
    Praktikum-1/
      main.py
Project/        # per jenis project
  IoT/
    Smart-Home/
      Core/Src/main.c
```

Jenis project (Arduino, PlatformIO, STM32, MicroPython, C/C++) dikenali otomatis dari file di dalamnya.

## 📤 Cara upload (untuk Bariq)

1. Buka halaman **Upload kode** dan masukkan token GitHub.
2. Taruh **zip project**, file kode satuan (`.ino`, `.cpp`, `.py`, …), atau klik **Pilih folder project**.
3. Pilih **kategori**, lalu pilih atau buat **grup** (board, mata kuliah, atau jenis project), dan cek **nama project**.
4. Klik **Push ke GitHub**.

Hasil build (`.pio/`, `build/`, `Debug/`, `Release/`, `__pycache__/`, `.o`, `.elf`, …) otomatis tidak ikut di-push. Untuk mengupload versi terbaru, klik **Perbarui** pada project di panel "Kode tersimpan".

**Token:** Settings → Developer settings → **Fine-grained tokens**. Beri akses ke repo ini dengan izin **Contents: Read and write**. Satu token bisa dipakai untuk repo laprak dan repo ini sekaligus.

## 🔒 Keamanan

- Situsnya statis dan di-hosting di GitHub Pages, tanpa server atau database.
- Pengunjung hanya bisa membaca. Push ke repo butuh token milik Bariq.
- Content Security Policy hanya mengizinkan script dari situs ini sendiri dan koneksi hanya ke GitHub.
- Isi kode selalu ditampilkan sebagai teks (di-*escape*), jadi tidak bisa menjalankan script di browser.
- Library (JSZip, highlight.js) disimpan di repo ini, bukan diambil dari CDN.

## ⚠️ Disclaimer

Kode di sini "works on my board". Kalau board-mu meledak, itu di luar tanggung jawab Bariq ❤️⭐ Cek dulu pin dan tegangannya.

---

© 2026 Bariq · SETRUM, SETRUM, SETRUM, ELEKTRO JAYA⚡⚡⚡
