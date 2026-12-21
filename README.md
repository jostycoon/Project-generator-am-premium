# Generator AM Prem Jostycoon V1.12
## Midnight Navy Liquid Glass Edition

Paket ini melanjutkan proyek dari source V1.12. Struktur utama, nama file lama, background, musik, dan alur antarmuka dipertahankan. Backend autentikasi sekarang memiliki kontrak provider yang eksplisit, validasi allowlist HTTPS, endpoint status konfigurasi, dan verifikasi server-side yang tidak menganggap email terverifikasi tanpa bukti dari provider.

## Menjalankan lokal di Android (Acode + Termux)

1. Ekstrak ZIP ke folder proyek.
2. Buka folder proyek di Acode.
3. Pasang Node.js 18 atau lebih baru di Termux.
4. Instal Vercel CLI: `npm install -g vercel`.
5. Jalankan `vercel dev --listen 0.0.0.0:3000`.
6. Buka `http://localhost:3000`.
7. Untuk menguji endpoint autentikasi lokal, isi environment variable provider pada shell sebelum menjalankan `vercel dev`. Gunakan akun/provider sandbox yang memang kamu miliki atau diizinkan.

## Deploy ke Vercel

1. Ekstrak ZIP, lalu unggah folder proyek ke repository GitHub atau import folder ke Vercel.
2. Di Vercel, pilih proyek → **Settings → Environment Variables**.
3. Tambahkan environment variable yang dijelaskan di `VERCEL-ENV-SETUP.md`.
4. Pilih environment yang sesuai (Production, Preview, atau Development).
5. Simpan lalu buat deployment baru agar variabel diterapkan.
6. Setelah deployment, buka `/api/amv2/status`. Endpoint hanya menampilkan apakah konfigurasi tersedia; endpoint tidak menampilkan URL, API Key, atau nilai rahasia.
7. Periksa UI: label `AUTH CONFIG: READY` berarti pasangan endpoint/kunci dan allowlist terisi, bukan bukti bahwa provider hidup atau autentikasi sudah diuji.

## Kontrak provider autentikasi

Semua endpoint provider wajib HTTPS, berada pada hostname yang dicantumkan secara persis di `AUTH_ALLOWED_HOSTS`, menggunakan port standar HTTPS, menerima header `x-api-key`, dan mengembalikan JSON. Redirect HTTP 3xx ditolak.

### Kirim magic link

Jostycoon mengirim POST JSON `{ "email": "user@example.com" }` ke `AUTH_SEND_ENDPOINT`, dengan header `x-api-key`. Provider harus mengembalikan HTTP 2xx dan salah satu bentuk respons berikut:

- `{ "status": true, "message": "Permintaan diterima" }`
- `{ "ok": true, "message": "Permintaan diterima" }`

### Verifikasi magic link

Jostycoon memvalidasi bentuk tautan terlebih dahulu (HTTPS, kode `oobCode`/`code`/`token`/`actionCode`, tautan pembungkus `link`, URL percent-encoded, atau kode aksi mentah). Pemeriksaan bentuk ini bukan verifikasi. Backend kemudian mengirim POST JSON `{ "email": "user@example.com", "magicLink": "https://..." }` ke `AUTH_VERIFY_ENDPOINT`, dengan header `x-api-key`. Provider harus mengembalikan HTTP 2xx dan bukti terverifikasi eksplisit, contohnya:

- `{ "status": true, "result": { "emailVerified": true } }`
- `{ "ok": true, "emailVerified": true }`

Jika provider tidak mengembalikan flag verifikasi bernilai boolean `true`, backend menolak verifikasi. Provider yang memakai format berbeda memerlukan adapter server-side khusus yang mengikuti dokumentasi resminya; jangan mengubah hasil menjadi `true` secara manual.

## Environment variable Vercel

| Variable | Wajib | Tujuan |
|---|---:|---|
| `AUTH_SEND_ENDPOINT` | Ya | URL HTTPS endpoint pengiriman magic link. |
| `AUTH_SEND_API_KEY` | Ya | Secret khusus server untuk endpoint pengiriman. |
| `AUTH_VERIFY_ENDPOINT` | Ya | URL HTTPS endpoint verifikasi magic link. |
| `AUTH_VERIFY_API_KEY` | Ya | Secret khusus server untuk endpoint verifikasi. |
| `AUTH_ALLOWED_HOSTS` | Ya | Hostname persis dari endpoint, dipisahkan koma. Tanpa `https://` dan tanpa path. |
| `OG_ALLOWED_HOSTS` | Opsional | Custom domain untuk metadata Open Graph dinamis. |

Contoh `AUTH_ALLOWED_HOSTS`: `auth.example.com,verify.example.com`. Ganti seluruh nilai contoh dengan detail provider resmi yang kamu miliki/diizinkan. Jangan menggunakan domain contoh di production. Jangan menaruh secret di `index.html`, `script.js`, atau GitHub. `.gitignore` juga mengecualikan environment file dan file private key/certificate. Jika secret pernah terunggah, rotasi/ganti secret di provider.

## Endpoint internal

| Endpoint | Method | Fungsi |
|---|---|---|
| `/api/amv2/send` | POST | Validasi email dan meneruskan permintaan magic link melalui provider. |
| `/api/amv2/verif` | POST | Memvalidasi magic link melalui provider dan hanya menerima konfirmasi email terverifikasi eksplisit. |
| `/api/amv2/status` | GET | Menampilkan status kelengkapan konfigurasi tanpa mengungkap secret. |
| `/api/page` | GET/HEAD | Menyajikan halaman HTML dengan URL Open Graph dinamis. |

**Penting:** autentikasi email bukan bukti langganan Premium. Proyek ini tidak membuat akun Premium otomatis, tidak mengaktifkan entitlement, dan tidak melewati pembatasan unduhan. Tidak ada endpoint entitlement/langganan yang dikonfigurasi dalam paket ini. Jangan tampilkan status Premium aktif kecuali diverifikasi melalui provider resmi yang berwenang.

## Musik dan tombol speaker

- File `assets/yuki-ambient.mp3` asli tetap dipakai, dengan `autoplay` dan `loop`.
- Script mencoba memulai audio saat halaman dimuat.
- Jika browser mengizinkan autoplay bersuara, musik langsung berjalan.
- Jika browser memblokir autoplay, script mencoba lagi pada interaksi pertama pengguna di area halaman. Bila interaksi pertama adalah tombol speaker, tombol itu sendiri menjalankan musik.
- Ikon speaker ON/OFF mengikuti kondisi audio yang benar-benar berjalan. OFF menampilkan speaker dengan satu garis miring tanpa gelombang.
- Browser Android dapat tetap mensyaratkan interaksi pengguna. JavaScript tidak dapat memaksa browser melewati kebijakan autoplay.

## Aset yang dipertahankan

- `assets/yuki-background.jpg` — gambar latar asli.
- `assets/yuki-ambient.mp3` — audio ambient asli.
- `assets/og-jostycoon.jpg` — gambar Open Graph brand Jostycoon (JPEG).

## Pengujian

Jalankan:

```bash
node --check script.js
node --check lib/auth-provider.js
node --check api/amv2/send.js
node --check api/amv2/verif.js
node --check api/amv2/status.js
node test-api-routes.js
node test-magic-link.js
node test-og-page.js
node test-frontend.js
node test-security.js
```

Pengujian otomatis menggunakan mock provider dan tidak membuktikan integrasi terhadap provider produksi. Pengujian browser Android, suara autoplay pada perangkat nyata, dan deployment Vercel harus dilakukan setelah kamu mengisi endpoint/secret provider yang sah.
