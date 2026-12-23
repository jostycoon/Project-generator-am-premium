"use strict";

const { sendMagicLink } = require("../../lib/supabase-auth");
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
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, {
      status: false,
      message: "Alamat email tidak valid."
    });
  }

  const result = await sendMagicLink(email);
  if (!result.ok) {
    return sendJson(res, result.status || 502, {
      status: false,
      code: "SUPABASE_SEND_FAILED",
      message: result.message || "Permintaan link masuk gagal."
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: "Jika alamat tersebut terdaftar, link masuk akan dikirim ke email."
  });
};
