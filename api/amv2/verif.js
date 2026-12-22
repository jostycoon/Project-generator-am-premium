const { getSupabaseConfig, sendJson } = require("../../lib/supabase-config");

const ALLOWED_TYPES = new Set([
  "email", "signup", "invite", "magiclink", "recovery", "email_change"
]);

function extractSupabaseVerification(input, depth = 0) {
  if (typeof input !== "string") return { ok: false, reason: "not_text" };
  let value = input.trim();
  if (!value || value.length > 12000 || depth > 3) {
    return { ok: false, reason: "empty_or_too_long" };
  }

  if (/^https?%3a%2f%2f/i.test(value)) {
    try { value = decodeURIComponent(value); }
    catch (_) { return { ok: false, reason: "invalid_encoding" }; }
  }

  let url;
  try { url = new URL(value); }
  catch (_) { return { ok: false, reason: "invalid_url" }; }

  if (url.protocol !== "https:" || url.username || url.password) {
    return { ok: false, reason: "https_required" };
  }

  const nestedLink = url.searchParams.get("link");
  if (nestedLink) {
    const nested = extractSupabaseVerification(nestedLink, depth + 1);
    if (nested.ok) return nested;
  }

  const tokenHash = url.searchParams.get("token_hash");
  const token = url.searchParams.get("token");
  const typeValue = url.searchParams.get("type");
  const type = typeValue || (tokenHash ? "email" : "magiclink");

  if (!ALLOWED_TYPES.has(type)) {
    return { ok: false, reason: "unsupported_type" };
  }
  if (tokenHash && tokenHash.length >= 10 && tokenHash.length <= 4096) {
    return { ok: true, payload: { token_hash: tokenHash, type } };
  }
  if (token && token.length >= 6 && token.length <= 4096) {
    return { ok: true, payload: { token, type } };
  }

  return { ok: false, reason: url.searchParams.has("code") ? "pkce_link" : "token_missing" };
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const magicLink = typeof req.body?.magicLink === "string" ? req.body.magicLink.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { status: false, message: "Alamat email tidak valid." });
  }

  const extracted = extractSupabaseVerification(magicLink);
  if (!extracted.ok) {
    const message = extracted.reason === "pkce_link"
      ? "Tautan memakai PKCE. Buka tautan langsung di browser yang memulai proses masuk."
      : "Tautan Supabase tidak valid, kedaluwarsa, atau tidak memuat token verifikasi.";
    return sendJson(res, 400, { status: false, code: "SUPABASE_MAGIC_LINK_INVALID", message });
  }

  const config = getSupabaseConfig();
  if (!config.ready) {
    return sendJson(res, 503, {
      status: false,
      code: "SUPABASE_NOT_CONFIGURED",
      message: "Supabase Auth belum dikonfigurasi di Vercel."
    });
  }

  let response;
  try {
    response = await fetch(config.url + "/auth/v1/verify", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "apikey": config.publishableKey,
        "Authorization": "Bearer " + config.publishableKey
      },
      body: JSON.stringify({ email, ...extracted.payload }),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    console.error("[SUPABASE AUTH VERIFY ERROR]", {
      name: error?.name || "UnknownError",
      causeCode: error?.cause?.code || "UNKNOWN"
    });
    return sendJson(res, timedOut ? 504 : 502, {
      status: false,
      code: timedOut ? "SUPABASE_TIMEOUT" : "SUPABASE_UNREACHABLE",
      message: "Tidak dapat menyelesaikan verifikasi dengan Supabase."
    });
  }

  const raw = await response.text().catch(() => "");
  let payload = {};
  if (raw && raw.length <= 24000) {
    try { payload = JSON.parse(raw); } catch (_) { payload = {}; }
  }

  if (!response.ok) {
    return sendJson(res, response.status === 400 || response.status === 401 ? 401 : 502, {
      status: false,
      code: "SUPABASE_VERIFICATION_REJECTED",
      message: response.status === 429
        ? "Terlalu banyak percobaan verifikasi. Coba lagi nanti."
        : "Supabase tidak menerima tautan verifikasi. Pastikan tautan belum dipakai atau kedaluwarsa."
    });
  }

  if (
    typeof payload.access_token !== "string" ||
    typeof payload.refresh_token !== "string" ||
    typeof payload.user?.id !== "string"
  ) {
    return sendJson(res, 502, {
      status: false,
      code: "SUPABASE_SESSION_MISSING",
      message: "Supabase tidak mengembalikan sesi autentikasi yang valid."
    });
  }

  if (String(payload.user.email || "").toLowerCase() !== email.toLowerCase()) {
    return sendJson(res, 403, {
      status: false,
      code: "SUPABASE_EMAIL_MISMATCH",
      message: "Email pada tautan tidak cocok dengan email yang dimasukkan."
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: "Akun berhasil diverifikasi dan sesi masuk dibuat. Status langganan tidak diperiksa oleh autentikasi.",
    session: {
      access_token: payload.access_token,
      refresh_token: payload.refresh_token,
      token_type: payload.token_type,
      expires_in: payload.expires_in,
      expires_at: payload.expires_at
    },
    user: { id: payload.user.id, email: payload.user.email }
  });
};

module.exports.extractSupabaseVerification = extractSupabaseVerification;
