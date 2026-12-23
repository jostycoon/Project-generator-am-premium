"use strict";

const {
  verifySupabaseMagicLink,
  extractSupabaseVerification
} = require("../../lib/supabase-auth");
const { sendJson } = require("../../lib/response");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, {
      status: false,
      message: "Method tidak diizinkan."
    });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  const magicLink =
    typeof req.body?.magicLink === "string" ? req.body.magicLink.trim() : "";

  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, {
      status: false,
      message: "Alamat email tidak valid."
    });
  }

  if (!magicLink || magicLink.length > 12000) {
    return sendJson(res, 400, {
      status: false,
      message: "Link verifikasi wajib diisi."
    });
  }

  const result = await verifySupabaseMagicLink(email, magicLink);
  if (!result.ok) {
    return sendJson(res, result.status || 400, {
      status: false,
      code: "SUPABASE_VERIFY_FAILED",
      message: result.message || "Verifikasi email gagal."
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: "Verifikasi email berhasil. Sesi akun telah dipulihkan.",
    session: result.session
  });
};

module.exports.extractSupabaseVerification = extractSupabaseVerification;
