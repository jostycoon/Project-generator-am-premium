const { getSupabaseConfig, sendJson } = require("../../lib/supabase-config");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const config = getSupabaseConfig();
  const ready = config.ready === true;

  return sendJson(res, 200, {
    status: true,
    provider: "supabase",
    providerConfigured: ready,
    supabaseConfigured: ready,
    sendConfigured: ready,
    verifyConfigured: ready,
    message: ready
      ? "Konfigurasi Supabase Auth tersedia."
      : "Konfigurasi Supabase belum lengkap."
  });
};
