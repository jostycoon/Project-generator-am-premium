"use strict";

function readSupabaseConfig() {
  const url = String(process.env.SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const publishableKey = String(
    process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || ""
  ).trim();
  const redirectUrl = String(process.env.SUPABASE_REDIRECT_URL || "").trim();

  if (!url || !publishableKey || !redirectUrl) {
    return {
      ok: false,
      status: 503,
      message: "Konfigurasi Supabase Auth belum lengkap."
    };
  }

  try {
    const projectUrl = new URL(url);
    const callbackUrl = new URL(redirectUrl);

    if (projectUrl.protocol !== "https:" || callbackUrl.protocol !== "https:") {
      throw new Error("HTTPS wajib digunakan.");
    }
    if (projectUrl.username || projectUrl.password) {
      throw new Error("URL project tidak valid.");
    }
    if (callbackUrl.username || callbackUrl.password) {
      throw new Error("URL callback tidak valid.");
    }
  } catch {
    return {
      ok: false,
      status: 503,
      message: "URL Supabase atau URL callback tidak valid."
    };
  }

  return {
    ok: true,
    url,
    publishableKey,
    redirectUrl
  };
}

async function readResponse(response) {
  const raw = await response.text();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function sendMagicLink(email) {
  const config = readSupabaseConfig();
  if (!config.ok) return config;

  const endpoint =
    config.url +
    "/auth/v1/otp?redirect_to=" +
    encodeURIComponent(config.redirectUrl);

  try {
    const response = await fetch(endpoint, {
      method: "POST",
      headers: {
        apikey: config.publishableKey,
        Authorization: "Bearer " + config.publishableKey,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify({
        email,
        create_user: false
      }),
      redirect: "manual",
      cache: "no-store"
    });

    const body = await readResponse(response);
    if (!response.ok || body.error || body.msg) {
      return {
        ok: false,
        status: response.status >= 400 ? response.status : 502,
        message: "Permintaan link masuk gagal. Periksa konfigurasi email Supabase."
      };
    }

    return { ok: true };
  } catch {
    return {
      ok: false,
      status: 502,
      message: "Layanan autentikasi tidak dapat dihubungi."
    };
  }
}

function decodeCandidate(value) {
  let current = String(value || "").trim();
  for (let i = 0; i < 3; i += 1) {
    try {
      const decoded = decodeURIComponent(current);
      if (decoded === current) break;
      current = decoded;
    } catch {
      break;
    }
  }
  return current;
}

function extractSupabaseVerification(raw) {
  const initial = String(raw || "").trim();
  if (!initial || initial.length > 12000) {
    return { ok: false, why: "Link verifikasi kosong atau terlalu panjang." };
  }

  const queue = [initial];
  const visited = new Set();

  while (queue.length) {
    const candidate = String(queue.shift() || "").trim();
    if (!candidate || visited.has(candidate)) continue;
    visited.add(candidate);

    let url;
    try {
      url = new URL(candidate);
    } catch {
      const decoded = decodeCandidate(candidate);
      if (decoded && decoded !== candidate && !visited.has(decoded)) {
        queue.push(decoded);
      }
      continue;
    }

    for (const key of ["link", "url", "q"]) {
      const nested = url.searchParams.get(key);
      if (nested && !visited.has(nested)) queue.push(nested);
    }

    if (
      url.protocol !== "https:" ||
      !/^[a-z0-9-]+\.supabase\.co$/i.test(url.hostname) ||
      url.pathname !== "/auth/v1/verify"
    ) {
      continue;
    }

    const token = url.searchParams.get("token");
    const tokenHash = url.searchParams.get("token_hash");
    const type = String(url.searchParams.get("type") || "").toLowerCase();

    if (!["magiclink", "email"].includes(type)) {
      return { ok: false, why: "Tipe link verifikasi tidak didukung." };
    }

    if (token && /^[a-zA-Z0-9._~+-]{10,}$/.test(token)) {
      return { ok: true, origin: url.origin, payload: { token, type } };
    }

    if (tokenHash && /^[a-zA-Z0-9._~+-]{10,}$/.test(tokenHash)) {
      return { ok: true, origin: url.origin, payload: { token_hash: tokenHash, type } };
    }
  }

  return {
    ok: false,
    why: "Link harus berasal dari Supabase Auth dan memuat token verifikasi yang valid."
  };
}

async function verifySupabaseMagicLink(email, magicLink) {
  const config = readSupabaseConfig();
  if (!config.ok) return config;

  const parsed = extractSupabaseVerification(magicLink);
  if (!parsed.ok) {
    return { ok: false, status: 400, message: parsed.why };
  }

  let projectOrigin;
  try {
    projectOrigin = new URL(config.url).origin;
  } catch {
    return { ok: false, status: 503, message: "URL Supabase tidak valid." };
  }

  if (parsed.origin !== projectOrigin) {
    return {
      ok: false,
      status: 400,
      message: "Link verifikasi tidak berasal dari project Supabase yang digunakan."
    };
  }

  const payload = Object.assign({ email }, parsed.payload);

  try {
    const response = await fetch(config.url + "/auth/v1/verify", {
      method: "POST",
      headers: {
        apikey: config.publishableKey,
        Authorization: "Bearer " + config.publishableKey,
        "Content-Type": "application/json",
        Accept: "application/json"
      },
      body: JSON.stringify(payload),
      redirect: "manual",
      cache: "no-store"
    });

    const body = await readResponse(response);
    if (!response.ok || !body.access_token || !body.refresh_token || !body.user) {
      return {
        ok: false,
        status: response.status >= 400 ? response.status : 401,
        message: "Verifikasi gagal. Pastikan link masih berlaku dan sesuai dengan email."
      };
    }

    return {
      ok: true,
      session: {
        access_token: body.access_token,
        refresh_token: body.refresh_token,
        token_type: body.token_type || "bearer",
        expires_in: body.expires_in,
        expires_at: body.expires_at,
        user: body.user
      }
    };
  } catch {
    return {
      ok: false,
      status: 502,
      message: "Layanan verifikasi tidak dapat dihubungi."
    };
  }
}

module.exports = {
  readSupabaseConfig,
  sendMagicLink,
  verifySupabaseMagicLink,
  extractSupabaseVerification
};
