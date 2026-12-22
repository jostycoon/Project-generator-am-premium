const { getAuthConfig, getDb, sendJson } = require("../../lib/auth-config");
const { getSessionToken, findCurrentSession } = require("../../lib/session");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  if (!getSessionToken(req)) {
    return sendJson(res, 401, {
      status: false,
      code: "SESSION_INVALID",
      message: "Sesi tidak ditemukan atau sudah berakhir."
    });
  }

  const config = getAuthConfig();
  if (!config.databaseConfigured || !config.secretConfigured) {
    return sendJson(res, 503, {
      status: false,
      code: "SESSION_NOT_CONFIGURED",
      message: "Layanan sesi belum dikonfigurasi."
    });
  }

  try {
    const session = await findCurrentSession(req, config, getDb());
    if (!session) {
      return sendJson(res, 401, {
        status: false,
        code: "SESSION_INVALID",
        message: "Sesi tidak ditemukan atau sudah berakhir."
      });
    }
    return sendJson(res, 200, {
      status: true,
      authenticated: true,
      user: { id: session.user_id, email: session.email, verifiedAt: session.verified_at },
      expiresAt: session.expires_at
    });
  } catch (error) {
    console.error("[JOSTYCOON SESSION ERROR]", { code: error?.code || "UNKNOWN" });
    return sendJson(res, 500, {
      status: false,
      code: "SESSION_LOOKUP_FAILED",
      message: "Status sesi belum dapat diperiksa."
    });
  }
};
