const { sendJson } = require("../../lib/auth-config");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  res.setHeader("Cache-Control", "no-store");
  return sendJson(res, 410, {
    status: false,
    code: "LEGACY_EMAIL_PROVIDER_DISABLED",
    message: "Pengiriman link lama telah dinonaktifkan. Gunakan autentikasi Firebase pada halaman terbaru."
  });
};
