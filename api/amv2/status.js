const { getAuthConfig, sendJson } = require("../../lib/auth-config");
const { getFirebaseWebConfig } = require("../../lib/firebase-config");
const { isFirebaseAdminConfigured } = require("../../lib/firebase-admin");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const config = getAuthConfig();
  const firebaseWebConfigured = getFirebaseWebConfig().configured;
  const firebaseAdminConfigured = isFirebaseAdminConfigured();
  const providerConfigured = Boolean(config.sessionReady && firebaseWebConfigured && firebaseAdminConfigured);

  return sendJson(res, 200, {
    status: true,
    provider: "firebase-neon",
    providerConfigured,
    databaseConfigured: config.databaseConfigured,
    appConfigured: config.appConfigured,
    secretConfigured: config.secretConfigured,
    firebaseWebConfigured,
    firebaseAdminConfigured,
    message: providerConfigured
      ? "Firebase Authentication dan sesi Neon telah dikonfigurasi."
      : "Lengkapi konfigurasi Firebase Web/Admin dan Neon di Vercel."
  });
};
