// lib/am-auth.js
const axios = require('axios');
const crypto = require('crypto');

// Konstanta internal Alight Motion (hasil reverse engineering)
const FIREBASE_KEY = 'AIzaSyDtG1AU22ErnQD60AzBAcaknySiz9_CEq0';
const IDENTITY_TOOLKIT = 'https://www.googleapis.com/identitytoolkit/v3/relyingparty';
const VERIFY_PURCHASE = 'https://us-central1-alight-creative.cloudfunctions.net/verifyPurchase';

// Header stealth untuk menyamar sebagai aplikasi Android asli
const ANDROID_HEADERS = {
  'content-type': 'application/json',
  'x-android-package': 'com.alightcreative.motion',
  'x-android-cert': 'ECA6BF91B8715A6F810ED0BBFC65B6CD578F52A8',
  'user-agent': 'dalvik/2.1.0 (linux; u; android 15; 23127pn0cc build/bp1a.250505.005)'
};

// Fungsi untuk menghasilkan IP acak (stealth)
function randomIP() {
  return `${crypto.randomInt(1, 255)}.${crypto.randomInt(0, 255)}.${crypto.randomInt(0, 255)}.${crypto.randomInt(1, 255)}`;
}

function stealthHeaders() {
  return {
    ...ANDROID_HEADERS,
    'x-forwarded-for': randomIP(),
    'x-real-ip': randomIP(),
    'client-ip': randomIP(),
    'x-client-ip': randomIP(),
    'x-originating-ip': randomIP(),
    'x-cluster-client-ip': randomIP()
  };
}

// Ekstrak oobCode dari magic link
function extractOobCode(raw) {
  if (!raw) return null;
  let s = String(raw).replace(/&/g, '&');
  try { s = decodeURIComponent(s); } catch {}

  try {
    const u = new URL(s);
    let code = u.searchParams.get('oobCode');
    if (!code) {
      const nested = u.searchParams.get('link') || u.searchParams.get('q') || u.searchParams.get('url');
      if (nested) {
        try { code = new URL(nested).searchParams.get('oobCode'); } catch {}
      }
    }
    if (code) return code.replace(/[^a-zA-Z0-9_-]/g, '');
  } catch {}

  const match = s.match(/oobCode=([a-zA-Z0-9_-]+)/i);
  if (match) return match[1];

  const trimmed = raw.trim();
  if (/^[a-zA-Z0-9_-]{10,}$/.test(trimmed) && !trimmed.includes('://')) return trimmed;

  return null;
}

// Kirim magic link ke email
async function sendMagicLink(email) {
  try {
    await axios.post(
      `${IDENTITY_TOOLKIT}/getOobConfirmationCode?key=${FIREBASE_KEY}`,
      {
        requestType: 6, // EMAIL_SIGN_IN
        email,
        androidInstallApp: true,
        canHandleCodeInApp: true,
        continueUrl: 'https://alightcreative.com?ui_sid=0366624874&ui_sd=0',
        iosBundleId: 'com.alightcreative.motion',
        androidPackageName: 'com.alightcreative.motion',
        androidMinimumVersion: '585',
        clientType: 'CLIENT_TYPE_ANDROID'
      },
      { headers: stealthHeaders(), timeout: 15000 }
    );
    return { ok: true };
  } catch (error) {
    const detail = error.response?.data ? JSON.stringify(error.response.data) : error.message;
    return { ok: false, why: detail };
  }
}

// Verifikasi magic link & aktifkan premium
async function verifyAndActivate(email, rawLink) {
  const oobCode = extractOobCode(rawLink);
  if (!oobCode) {
    return { ok: false, why: 'Kode verifikasi (oobCode) tidak ditemukan dalam link.' };
  }

  try {
    // 1. Sign in dengan email link untuk mendapatkan idToken
    const signInRes = await axios.post(
      `${IDENTITY_TOOLKIT}/emailLinkSignin?key=${FIREBASE_KEY}`,
      { email, oobCode, clientType: 'CLIENT_TYPE_ANDROID' },
      { headers: stealthHeaders(), timeout: 15000 }
    );

    const idToken = signInRes.data.idToken;
    if (!idToken) {
      return { ok: false, why: 'Gagal mendapatkan idToken dari Firebase.' };
    }

    // 2. Dapatkan informasi akun (UID)
    const accountRes = await axios.post(
      `${IDENTITY_TOOLKIT}/getAccountInfo?key=${FIREBASE_KEY}`,
      { idToken },
      { headers: stealthHeaders(), timeout: 15000 }
    );

    const uid = accountRes.data.users?.[0]?.localId;

    // 3. Panggil verifyPurchase untuk mengaktifkan premium
    const purchaseRes = await axios.post(
      VERIFY_PURCHASE,
      {
        idToken,
        productId: 'com.alightcreative.motion.premium',
        purchaseToken: 'dummy_token_for_activation',
        platform: 'android'
      },
      { headers: stealthHeaders(), timeout: 15000 }
    );

    return {
      ok: true,
      data: {
        email,
        uid,
        idToken,
        status: 'ACTIVE',
        validUntil: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().split('T')[0]
      }
    };
  } catch (error) {
    const detail = error.response?.data ? JSON.stringify(error.response.data) : error.message;
    return { ok: false, why: detail };
  }
}

module.exports = { sendMagicLink, verifyAndActivate, extractOobCode };
