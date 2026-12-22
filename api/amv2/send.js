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
        "apikey": config.publishableKey,
        "Authorization": "Bearer " + config.publishableKey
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
    const rateLimited = response.status === 429;
    return sendJson(res, rateLimited ? 429 : (response.status >= 500 ? 502 : 400), {
      status: false,
      code: rateLimited ? "SUPABASE_RATE_LIMITED" : "SUPABASE_SEND_REJECTED",
      message: rateLimited
        ? "Batas pengiriman email tercapai. Tunggu sebelum mencoba lagi."
        : response.status >= 500
          ? "Supabase Auth sedang mengalami gangguan."
          : "Supabase menolak permintaan. Periksa pengaturan Email Auth dan URL Redirect."
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: "Jika email terdaftar, tautan masuk akan dikirim. Periksa inbox dan folder spam.",
    result: { email }
  });
};
