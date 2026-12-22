const { getSupabaseConfig, sendJson } = require("../../lib/supabase-config");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { status: false, message: "Alamat email tidak valid." });
  }

  const config = getSupabaseConfig();
  if (!config.ready) {
    return sendJson(res, 503, {
      status: false,
      code: "SUPABASE_NOT_CONFIGURED",
      message: "Supabase Auth belum dikonfigurasi di Vercel."
    });
  }

  const endpoint = new URL(config.url + "/auth/v1/otp");
  endpoint.searchParams.set("redirect_to", config.redirectUrl);

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Accept": "application/json",
        "apikey": config.publishableKey
      },
      body: JSON.stringify({ email, create_user: false }),
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(15000)
    });
  } catch (error) {
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    console.error("[SUPABASE AUTH SEND ERROR]", {
      name: error?.name || "UnknownError",
      causeCode: error?.cause?.code || "UNKNOWN"
    });
    return sendJson(res, timedOut ? 504 : 502, {
      status: false,
      code: timedOut ? "SUPABASE_TIMEOUT" : "SUPABASE_UNREACHABLE",
      message: timedOut
        ? "Supabase melewati batas waktu. Coba lagi nanti."
        : "Tidak dapat menghubungi Supabase Auth."
    });
  }

  if (response.status >= 300 && response.status < 400) {
    return sendJson(res, 502, {
      status: false,
      code: "SUPABASE_REDIRECT_REJECTED",
      message: "Supabase mengalihkan request. Periksa URL proyek."
    });
  }

  if (!response.ok) {
    let providerError = {};
    try {
      providerError = await response.json();
    } catch (_) {
      providerError = {};
    }

    // Log only provider status/code; never log email, API key, or request body.
    const providerCode = typeof providerError.code === "string"
      ? providerError.code
      : typeof providerError.error_code === "string"
        ? providerError.error_code
        : "UNKNOWN";
    console.error("[SUPABASE AUTH SEND REJECTED]", {
      status: response.status,
      code: providerCode
    });

    const rateLimited = response.status === 429;
    let message;
    if (providerCode === "otp_disabled") {
      message = "Metode masuk email/OTP sedang dinonaktifkan di Supabase. Aktifkan Email Provider pada Authentication > Sign In / Providers > Email, lalu coba lagi.";
    } else if (rateLimited) {
      message = "Batas pengiriman email tercapai. Tunggu sebelum mencoba lagi.";
    } else if (providerCode === "email_not_found" || providerCode === "user_not_found") {
      message = "Email belum terdaftar. Pastikan email yang dimasukkan sudah memiliki akun.";
    } else if (providerCode === "email_address_not_authorized" || providerCode === "smtp_not_configured") {
      message = "Layanan email Supabase belum diizinkan atau SMTP belum dikonfigurasi.";
    } else if (providerCode === "redirect_to_not_allowed" || providerCode === "validation_failed") {
      message = "URL Redirect belum diizinkan di pengaturan Supabase Auth.";
    } else if (response.status >= 500) {
      message = "Supabase Auth sedang mengalami gangguan. Coba lagi nanti.";
    } else {
      message = "Supabase menolak permintaan. Periksa konfigurasi Email Auth, SMTP, dan URL Redirect.";
    }

    return sendJson(res, rateLimited ? 429 : (response.status >= 500 ? 502 : 400), {
      status: false,
      code: providerCode === "otp_disabled" ? "SUPABASE_OTP_DISABLED" :
        rateLimited ? "SUPABASE_RATE_LIMITED" : "SUPABASE_SEND_REJECTED",
      providerCode,
      message
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: "Jika email terdaftar, tautan masuk akan dikirim. Periksa inbox dan folder spam.",
    result: { email }
  });
};
