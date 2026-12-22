// lib/am-auth.js
const crypto = require('crypto');

const FIREBASE_KEY = 'AIzaSyDtG1AU22ErnQD60AzBAcaknySiz9_CEq0';
const IDENTITY_TOOLKIT = 'https://www.googleapis.com/identitytoolkit/v3/relyingparty';
const VERIFY_PURCHASE = 'https://us-central1-alight-creative.cloudfunctions.net/verifyPurchase';

const ANDROID_HEADERS = {
  'content-type': 'application/json',
  'x-android-package': 'com.alightcreative.motion',
  'x-android-cert': 'ECA6BF91B8715A6F810ED0BBFC65B6CD578F52A8',
  'user-agent': 'dalvik/2.1.0 (linux; u; android 15; 23127pn0cc build/bp1a.250505.005)'
};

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

// Helper POST pakai fetch bawaan
async function postJson(url, body, headers) {
  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify(body)
  });
  const text = await res.text();
  let data = {};
  try { data = JSON.parse(text); } catch {}
  return { ok: res.ok, status: res.status, data, text };
}

async function sendMagicLink(email) {
  const url = `https://identitytoolkit.googleapis.com/v1/accounts:sendOobCode?key=${FIREBASE_KEY}`;

  const payload = {
    requestType: 'EMAIL_SIGNIN',
    email,
    continueUrl: 'https://alightcreative.com/',
    canHandleCodeInApp: true,
    androidPackageName: 'com.alightcreative.motion',
    androidInstallApp: true,
    androidMinimumVersion: '585',
    clientType: 'CLIENT_TYPE_ANDROID'
  };

  try {
    const r = await postJson(url, payload, stealthHeaders());
    console.log('[AM SEND RESPONSE]', r.status, r.text);

    if (!r.ok) {
      return { ok: false, why: r.text || `HTTP ${r.status}` };
    }

    // Google bisa balas 200 {"email":"..."} tapi tidak mengirim.
    // Cek field error atau response kosong.
    if (r.data?.error) {
      return { ok: false, why: JSON.stringify(r.data.error) };
    }

    return { ok: true };
  } catch (e) {
    return { ok: false, why: e.message };
  }
}

async function verifyAndActivate(email, rawLink) {
  const oobCode = extractOobCode(rawLink);
  if (!oobCode) {
    return { ok: false, why: 'Kode verifikasi (oobCode) tidak ditemukan dalam link.' };
  }

  try {
    const signIn = await postJson(
      `${IDENTITY_TOOLKIT}/emailLinkSignin?key=${FIREBASE_KEY}`,
      { email, oobCode, clientType: 'CLIENT_TYPE_ANDROID' },
      stealthHeaders()
    );

    const idToken = signIn.data?.idToken;
    if (!idToken) {
      return { ok: false, why: `Gagal mendapatkan idToken. ${signIn.text}` };
    }

    const acc = await postJson(
      `${IDENTITY_TOOLKIT}/getAccountInfo?key=${FIREBASE_KEY}`,
      { idToken },
      stealthHeaders()
    );
    const uid = acc.data?.users?.[0]?.localId;

    const purchase = await postJson(
      VERIFY_PURCHASE,
      {
        idToken,
        productId: 'com.alightcreative.motion.premium',
        purchaseToken: 'dummy_token_for_activation',
        platform: 'android'
      },
      stealthHeaders()
    );

    if (!purchase.ok) {
      return { ok: false, why: `verifyPurchase gagal: ${purchase.text || `HTTP ${purchase.status}`}` };
    }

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
    return { ok: false, why: error.message };
  }
}

module.exports = { sendMagicLink, verifyAndActivate, extractOobCode };
