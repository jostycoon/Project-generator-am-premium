const { getAuthConfig, getDb, hashToken, sendJson } = require("../../lib/auth-config");
const { getSessionToken, clearSessionCookie } = require("../../lib/session");

function getRequestOrigin(req) {
  const rawHost = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "")
    .split(",")[0].trim().toLowerCase();
  if (!rawHost || /[^a-z0-9.:-]/.test(rawHost)) return null;
  const isLocal = rawHost.startsWith("localhost:") || rawHost === "localhost" ||
    rawHost.startsWith("127.0.0.1:");
  const forwardedProto = String(req.headers?.["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  const protocol = isLocal ? "http" : (forwardedProto === "http" ? "http" : "https");
  return `${protocol}://${rawHost}`;
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const config = getAuthConfig();
  const origin = typeof req.headers?.origin === "string" ? req.headers.origin : "";
  if (origin) {
    let originValue = "";
    try { originValue = new URL(origin).origin; } catch (_) {}
    const requestOrigin = getRequestOrigin(req);
    if (!requestOrigin || originValue !== requestOrigin) {
      return sendJson(res, 403, {
        status: false,
        code: "ORIGIN_NOT_ALLOWED",
        message: "Permintaan logout berasal dari origin yang tidak diizinkan."
      });
    }
  } else if (req.headers?.["sec-fetch-site"] === "cross-site") {
    return sendJson(res, 403, {
      status: false,
      code: "CROSS_SITE_REQUEST_BLOCKED",
      message: "Permintaan lintas situs tidak diizinkan."
    });
  }

  const rawToken = getSessionToken(req);
  if (!rawToken) {
    clearSessionCookie(res);
    return sendJson(res, 200, { status: true, message: "Sesi lokal telah dibersihkan." });
  }
  if (!config.databaseConfigured || !config.secretConfigured) {
    return sendJson(res, 503, {
      status: false,
      code: "LOGOUT_NOT_CONFIGURED",
      message: "Layanan logout belum dikonfigurasi."
    });
  }

  try {
    const tokenHash = hashToken(rawToken, config.tokenSecret);
    const sql = getDb();
    await sql`UPDATE public.jostycoon_sessions
      SET revoked_at = COALESCE(revoked_at, NOW())
      WHERE token_hash = ${tokenHash}`;
    clearSessionCookie(res);
    return sendJson(res, 200, { status: true, message: "Anda telah keluar dari akun Jostycoon." });
  } catch (error) {
    console.error("[JOSTYCOON LOGOUT ERROR]", { code: error?.code || "UNKNOWN" });
    return sendJson(res, 500, {
      status: false,
      code: "LOGOUT_FAILED",
      message: "Sesi belum dapat diakhiri. Coba lagi nanti."
    });
  }
};

module.exports.getRequestOrigin = getRequestOrigin;
