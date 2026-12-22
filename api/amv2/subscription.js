const { getAuthConfig, getDb, sendJson } = require("../../lib/auth-config");
const { findCurrentSession } = require("../../lib/session");

module.exports = async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  const config = getAuthConfig();
  if (!config.databaseConfigured || !config.secretConfigured) {
    return sendJson(res, 503, {
      status: false,
      code: "SUBSCRIPTION_STATUS_NOT_CONFIGURED",
      message: "Pemeriksaan status langganan belum dikonfigurasi."
    });
  }

  try {
    const sql = getDb();
    const session = await findCurrentSession(req, config, sql);
    if (!session) {
      return sendJson(res, 401, {
        status: false,
        code: "SESSION_INVALID",
        message: "Masuk terlebih dahulu untuk melihat status langganan."
      });
    }

    const rows = await sql`SELECT provider, product_id, status, verified_at, expires_at
      FROM public.jostycoon_entitlements
      WHERE user_id = ${session.user_id}
      ORDER BY updated_at DESC
      LIMIT 1`;
    const entitlement = rows[0] || null;
    const active = Boolean(entitlement && entitlement.status === "active" &&
      (!entitlement.expires_at || new Date(entitlement.expires_at).getTime() > Date.now()));

    return sendJson(res, 200, {
      status: true,
      authenticated: true,
      subscription: {
        active,
        state: entitlement ? (active ? "active" : entitlement.status) : "not_verified",
        provider: entitlement?.provider || null,
        productId: entitlement?.product_id || null,
        verifiedAt: entitlement?.verified_at || null,
        expiresAt: entitlement?.expires_at || null
      }
    });
  } catch (error) {
    console.error("[JOSTYCOON SUBSCRIPTION STATUS ERROR]", { code: error?.code || "UNKNOWN" });
    return sendJson(res, 503, {
      status: false,
      code: "SUBSCRIPTION_SCHEMA_OR_DATABASE_UNAVAILABLE",
      message: "Status langganan belum dapat diperiksa. Periksa migrasi database."
    });
  }
};
