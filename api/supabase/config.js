const { getSupabaseConfig, sendJson } = require("../../lib/supabase-config");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const config = getSupabaseConfig();
  if (!config.ready) {
    return sendJson(res, 503, {
      status: false,
      code: "SUPABASE_NOT_CONFIGURED",
      message: "Konfigurasi Supabase belum lengkap."
    });
  }

  // Only publishable values are returned to the same-origin browser client.
  return sendJson(res, 200, {
    status: true,
    supabase: {
      url: config.url,
      publishableKey: config.publishableKey,
      redirectUrl: config.redirectUrl
    }
  });
};
