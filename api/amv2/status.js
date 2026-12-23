"use strict";

const { readSupabaseConfig } = require("../../lib/supabase-auth");
const { sendJson } = require("../../lib/response");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, {
      status: false,
      message: "Method tidak diizinkan."
    });
  }

  const config = readSupabaseConfig();
  const ready = config.ok && typeof fetch === "function";

  return sendJson(res, 200, {
    status: true,
    provider: "supabase",
    providerConfigured: Boolean(ready),
    sendConfigured: Boolean(ready),
    verifyConfigured: Boolean(ready),
    message: ready
      ? "Supabase Auth siap digunakan."
      : "Konfigurasi Supabase Auth belum lengkap."
  });
};
