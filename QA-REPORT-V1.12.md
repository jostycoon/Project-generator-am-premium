# LAPORAN QA — GENERATOR AM PREM JOSTYCOON V1.12
Tema: Midnight Navy Liquid Glass Edition
Basis: ZIP V1.12 speaker/autoplay update dari proyek Jostycoon.
Tanggal pemeriksaan: 22 Desember 2026.

## Perubahan yang diterapkan

- Struktur proyek dan nama file sumber lama dipertahankan. Ditambahkan `lib/auth-provider.js`, `api/amv2/status.js`, dokumentasi environment Vercel, dan test frontend.
- `api/amv2/send.js` menggunakan provider yang dikonfigurasi server-side, validasi HTTPS, hostname allowlist, timeout, dan penolakan redirect.
- `api/amv2/verif.js` memvalidasi format magic link HTTPS, mendukung tautan Firebase dengan `oobCode`, tautan pembungkus dengan parameter `link`, URL yang disalin dalam bentuk percent-encoded, serta kode mentah. Parser hanya memeriksa bentuk input; verifikasi tetap harus dikonfirmasi provider secara eksplisit melalui `emailVerified: true` atau `verified: true`.
- API Key tidak dikirim ke frontend atau respons browser. Endpoint status hanya mengungkap status kelengkapan konfigurasi.
- Musik mencoba autoplay bersuara ketika halaman dibuka dan loop tetap aktif. Jika browser memblokir autoplay, kode mencoba kembali pada interaksi pertama di halaman.
- Ikon, label aksesibilitas, `aria-pressed`, dan status tombol speaker disinkronkan dengan status audio yang benar-benar berjalan. OFF memakai satu garis diagonal tanpa gelombang.
- File background dan musik asli dipertahankan.

## Hasil pengujian otomatis

| Pemeriksaan | Hasil |
|---|---|
| `node --check script.js` | PASS |
| `node --check lib/auth-provider.js` | PASS |
| `node --check api/amv2/send.js` | PASS |
| `node --check api/amv2/verif.js` | PASS |
| `node --check api/amv2/status.js` | PASS |
| `node --check api/page.js` | PASS |
| `node test-api-routes.js` | PASS — 16 pemeriksaan route dengan mock |
| `node test-magic-link.js` | PASS — 9 pemeriksaan parser magic link |
| `node test-og-page.js` | PASS — 2 pemeriksaan, termasuk path aset JPEG |
| `node test-frontend.js` | PASS — 15 pemeriksaan frontend, referensi aset, dan audio |
| `node test-security.js` | PASS — pemeriksaan isi paket dan aturan pengecualian kredensial |
| Pemeriksaan referensi aset lokal | PASS — semua path gambar/audio lokal yang dirujuk tersedia |
| Integritas ZIP | PASS — diverifikasi setelah arsip dibuat |

## Tidak diuji / batasan

- Tidak ada endpoint, API Key, atau kontrak dokumentasi provider autentikasi resmi yang diberikan. Karena itu live magic-link delivery dan verifikasi belum dikonfigurasi dan tidak diuji. Gunakan `VERCEL-ENV-SETUP.md` setelah memperoleh provider resmi yang diizinkan.
- Provider perlu mendukung kontrak request/response yang dijelaskan di README. Provider dengan format lain memerlukan adapter khusus.
- `AUTH CONFIG: READY` hanya berarti URL, secret, dan hostname allowlist terisi secara struktural; bukan bukti provider dapat dijangkau.
- Email terverifikasi tidak sama dengan status membership Premium. Paket ini tidak membuat akun Premium, mengaktifkan subscription, atau melakukan entitlement lookup.
- Autoplay bersuara tunduk pada kebijakan browser. Situs mencoba memutar saat load dan mencoba lagi ketika ada interaksi pertama, tetapi browser Android masih dapat mensyaratkan interaksi pengguna. Tidak ada bypass kebijakan browser.
- Pemutaran audio pada perangkat Android nyata dan tampilan responsif nyata belum diuji.
- Vercel deployment/build tidak dijalankan; deploy tetap dilakukan pengguna.

## Aset dipertahankan

`assets/yuki-background.jpg` dan `assets/yuki-ambient.mp3` tersedia pada path sumber; aset Open Graph yang benar di paket ini adalah `assets/og-jostycoon.jpg`. Referensi lama `.png` sudah diperbaiki agar cocok dengan file yang benar-benar tersedia.
