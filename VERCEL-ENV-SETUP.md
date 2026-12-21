# Pengaturan Environment Variable Vercel

Panduan ini dipakai setelah ZIP diekstrak dan proyek diimpor ke Vercel.

## A. Siapkan provider autentikasi

Pastikan kamu memiliki izin memakai provider yang menyediakan pengiriman dan verifikasi magic link. Minta dokumentasi request/response resminya. Provider harus mendukung HTTPS, header `x-api-key`, JSON request, dan kontrak respons yang ditentukan di README. Jika format providermu berbeda, diperlukan penyesuaian adapter sebelum integrasi dapat dinyatakan cocok.

## B. Tambahkan variabel

1. Buka Vercel Dashboard.
2. Pilih proyek Generator AM Prem Jostycoon.
3. Buka **Settings → Environment Variables**.
4. Tambahkan satu per satu variabel berikut:

| Name | Contoh format nilai (ganti dengan nilai asli) |
|---|---|
| `AUTH_SEND_ENDPOINT` | `https://auth.example.com/api/send-link` |
| `AUTH_SEND_API_KEY` | secret pengiriman dari provider |
| `AUTH_VERIFY_ENDPOINT` | `https://auth.example.com/api/verify-link` |
| `AUTH_VERIFY_API_KEY` | secret verifikasi dari provider |
| `AUTH_ALLOWED_HOSTS` | `auth.example.com` |
| `OG_ALLOWED_HOSTS` | `generator-domainmu.vercel.app` (opsional untuk custom host yang tidak terdeteksi otomatis) |

Untuk beberapa domain provider, gunakan daftar hostname dipisahkan koma, misalnya `auth.example.com,verify.example.com`. Jangan masukkan protokol, path, atau API Key ke `AUTH_ALLOWED_HOSTS`.

5. Pilih scope Production, Preview, dan/atau Development sesuai kebutuhan.
6. Klik Save.
7. Redeploy proyek agar environment variable diterapkan ke deployment baru.

## C. Verifikasi konfigurasi

Buka `https://DOMAIN-PROYEK.vercel.app/api/amv2/status`.

- `sendConfigured: true`: URL pengiriman, key, dan host allowlist valid secara konfigurasi.
- `verifyConfigured: true`: URL verifikasi, key, dan host allowlist valid secara konfigurasi.
- `providerConfigured: true`: keduanya siap secara konfigurasi.

Status ini belum melakukan request ke provider. Uji pengiriman magic link dan verifikasi dengan akun uji yang kamu kuasai.

## D. Keamanan

- Jangan commit `.env` atau mengirim nilai secret ke chat.
- `.env.example` hanya berisi placeholder, bukan secret asli.
- Jika secret pernah terpublikasi, cabut/rotasi di dashboard provider lalu perbarui Vercel.
- Jangan mengganti endpoint dengan layanan yang tidak kamu miliki atau tidak memberi izin integrasi.
- Jangan percaya pada status Premium dari sekadar email terverifikasi. Membership harus diperiksa melalui jalur entitlement resmi yang terpisah.
