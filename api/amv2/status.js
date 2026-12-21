const { getProviderConfig, sendJson } = require("../../lib/auth-provider");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const sendReady = getProviderConfig("AUTH_SEND_ENDPOINT", "AUTH_SEND_API_KEY").ready;
  const verifyReady = getProviderConfig("AUTH_VERIFY_ENDPOINT", "AUTH_VERIFY_API_KEY").ready;
  const ready = sendReady && verifyReady;

  return sendJson(res, 200, {
    status: true,
    providerConfigured: ready,
    sendConfigured: sendReady,
    verifyConfigured: verifyReady,
    message: ready
      ? "Konfigurasi endpoint autentikasi tersedia."
      : "Konfigurasi provider autentikasi belum lengkap."
  });
};
