const { getFirebaseWebConfig } = require("../../lib/firebase-config");
const { sendJson } = require("../../lib/auth-config");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const result = getFirebaseWebConfig();
  if (!result.configured) {
    return sendJson(res, 503, {
      status: false,
      code: "FIREBASE_WEB_CONFIG_MISSING",
      message: "Konfigurasi Firebase Web belum lengkap."
    });
  }

  return sendJson(res, 200, {
    status: true,
    config: result.config,
    continueUrl: result.continueUrl
  });
};
