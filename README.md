# Hobel Cyatra

**Aplikasi kasir sumber terbuka untuk usaha mikro di Indonesia.**

Hobel Cyatra dirancang untuk pelaku usaha yang baru mulai mencatat keuangan. Pengguna dapat memulai dari kebutuhan sehari-hari, seperti mencatat uang masuk dan keluar serta memantau saldo kas.

## Rencana pengembangan

- **Produk dan satuan** — Pengelolaan produk, penggunaan beberapa satuan untuk satu produk, dan integrasi dengan timbangan.
- **Label dan kode batang** — Pencetakan label harga dan kode batang.
- **Pembelian dan mitra usaha** — Pencatatan pembelian serta pengelolaan data pemasok dan pelanggan.

## Panduan pengembang

Pengembangan saat ini berfokus pada **Windows x64**. Dukungan untuk Linux dan macOS belum menjadi prioritas.

### Persiapan di Windows

1. Pasang [Microsoft C++ Build Tools dan WebView2](https://v2.tauri.app/start/prerequisites/). Pilih **Desktop development with C++** beserta MSVC x64 dan Windows SDK. Pasang Evergreen WebView2 Runtime jika belum tersedia.
2. Pasang [Rust](https://rustup.rs/) versi stabil untuk `x86_64-pc-windows-msvc`.
3. Pasang [Node.js](https://nodejs.org/) versi 24 LTS atau 26 dengan npm 11.

### Menjalankan aplikasi

Buka PowerShell di direktori utama proyek, lalu jalankan perintah berikut secara berurutan.

```powershell
rustup component add rustfmt clippy
npm.cmd ci
npm.cmd run dev
```

Saat kompilasi pertama, Cargo mengunduh dependensi Rust. Selama pengembangan, Vite memperbarui antarmuka secara otomatis dan Tauri mengompilasi ulang kode Rust yang berubah. Tekan **Ctrl+C** di terminal untuk menghentikan proses.

### Perintah pengembangan

| Perintah                   | Kegunaan                                                                                   |
| -------------------------- | ------------------------------------------------------------------------------------------ |
| `npm run dev`              | Menjalankan aplikasi desktop melalui Tauri.                                                |
| `npm run dev:web`          | Meninjau tema di peramban. Fitur yang memerlukan autentikasi hanya tersedia melalui Tauri. |
| `npm run check`            | Memeriksa kode Svelte, TypeScript, dan Rust.                                               |
| `npm run lint`             | Menganalisis kode dengan ESLint dan Clippy.                                                |
| `npm run format`           | Merapikan kode dengan Prettier dan rustfmt.                                                |
| `npm run format:check`     | Memeriksa format kode tanpa mengubah berkas.                                               |
| `npm run test:unit`        | Menjalankan pengujian unit dengan Vitest dan Rust.                                         |
| `npm run test:integration` | Menjalankan pengujian integrasi Rust dengan basis data SQLite sementara.                   |
| `npm test`                 | Menjalankan seluruh pengujian unit dan integrasi.                                          |
| `npm run build:web`        | Menghasilkan berkas statis di direktori `build/`.                                          |
| `npm run build`            | Membuat aplikasi Windows dan paket instalasi berbahasa Indonesia.                          |

> Jika PowerShell memblokir `npm.ps1`, gunakan `npm.cmd` sebagai pengganti `npm` pada perintah di atas.

### Hasil kompilasi Windows

| Hasil           | Lokasi                                      |
| --------------- | ------------------------------------------- |
| Aplikasi        | `src-tauri/target/release/hobel-cyatra.exe` |
| Paket instalasi | `src-tauri/target/release/bundle/nsis/`     |

## Lisensi

Hak cipta © 2026 [Kristain Putra](NOTICE). Hobel Cyatra menggunakan [GNU Affero General Public License versi 3](LICENSE) (AGPL-3.0-only).
