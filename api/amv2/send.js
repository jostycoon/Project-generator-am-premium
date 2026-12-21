const response = await fetch("https://am-api-service.vercel.app/api/send-link", {
  method: "POST",
  headers: {
    "Content-Type": "application/json",
    "x-api-key": "AUTH_SEND_API_KEY"
  },
  body: JSON.stringify({"email":"user@example.com"})
});
const data = await response.json();
console.log(data);

const { getProviderConfig, postProviderJson, sendJson } = require("../../lib/auth-provider");

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const email = typeof req.body?.email === "string" ? req.body.email.trim() : "";
  if (!email || email.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return sendJson(res, 400, { status: false, message: "Alamat email tidak valid." });
  }

  const config = getProviderConfig("AUTH_SEND_ENDPOINT", "AUTH_SEND_API_KEY");
  if (!config.ready) {
    return sendJson(res, 503, {
      status: false,
      code: "AUTH_SEND_PROVIDER_NOT_CONFIGURED",
      message: "Layanan pengiriman autentikasi belum siap. Periksa AUTH_SEND_ENDPOINT, AUTH_SEND_API_KEY, dan AUTH_ALLOWED_HOSTS di Vercel."
    });
  }

  const result = await postProviderJson(config, { email });
  if (!result.ok) {
    const status = result.code === "PROVIDER_TIMEOUT" ? 504 : 502;
    return sendJson(res, status, { status: false, code: result.code, message: result.message });
  }

  const accepted = result.payload.status === true || result.payload.ok === true;
  if (!accepted) {
    return sendJson(res, 502, {
      status: false,
      code: "AUTH_PROVIDER_RESPONSE_UNEXPECTED",
      message: "Format respons layanan pengiriman tidak sesuai kontrak integrasi."
    });
  }

  return sendJson(res, 200, {
    status: true,
    message: typeof result.payload.message === "string" && result.payload.message.length <= 240
      ? result.payload.message
      : "Permintaan magic link diteruskan oleh penyedia autentikasi.",
    result: { email }
  });
};
