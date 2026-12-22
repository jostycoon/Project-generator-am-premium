const crypto = require("node:crypto");
const { getAuthConfig, getDb, hashToken, sendJson, validEmail } = require("../../lib/auth-config");
const { getFirebaseAdminAuth, isFirebaseAdminConfigured } = require("../../lib/firebase-admin");

function requestOrigin(req) {
  const host = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "")
    .split(",")[0].trim().toLowerCase();
  if (!host || /[^a-z0-9.:-]/.test(host)) return null;
  const local = host === "localhost" || host.startsWith("localhost:") ||
    host === "127.0.0.1" || host.startsWith("127.0.0.1:");
  const forwarded = String(req.headers?.["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  return (local && forwarded !== "https" ? "http" : "https") + "://" + host;
}

function isAllowedOrigin(req) {
  const originHeader = typeof req.headers?.origin === "string" ? req.headers.origin : "";
  if (!originHeader) return req.headers?.["sec-fetch-site"] !== "cross-site";
  let origin;
  try { origin = new URL(originHeader).origin; } catch (_) { return false; }
  const expected = requestOrigin(req);
  return Boolean(expected && origin === expected);
}

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, { status: false, message: "Method tidak diizinkan." });
  }

  if (!isAllowedOrigin(req)) {
    return sendJson(res, 403, {
      status: false,
      code: "ORIGIN_NOT_ALLOWED",
      message: "Permintaan verifikasi berasal dari origin yang tidak diizinkan."
    });
  }

  const idToken = typeof req.body?.idToken === "string" ? req.body.idToken.trim() : "";
  if (idToken.length < 100 || idToken.length > 10000) {
    return sendJson(res, 400, {
      status: false,
      code: "INVALID_FIREBASE_TOKEN",
      message: "Token Firebase tidak valid."
    });
  }

  const config = getAuthConfig();
  if (!config.databaseConfigured || !config.secretConfigured || !config.appConfigured ||
      !isFirebaseAdminConfigured()) {
    return sendJson(res, 503, {
      status: false,
      code: "FIREBASE_SESSION_NOT_CONFIGURED",
      message: "Firebase Admin, database, atau konfigurasi sesi belum lengkap."
    });
  }

  try {
    const decoded = await getFirebaseAdminAuth().verifyIdToken(idToken, true);
    const email = typeof decoded.email === "string" ? decoded.email.trim().toLowerCase() : "";
    const firebaseUid = typeof decoded.uid === "string" ? decoded.uid : "";

    if (!firebaseUid || !validEmail(email) || decoded.email_verified !== true) {
      return sendJson(res, 403, {
        status: false,
        code: "FIREBASE_EMAIL_NOT_VERIFIED",
        message: "Firebase belum mengonfirmasi kepemilikan alamat email ini."
      });
    }

    const sql = getDb();
    const users = await sql`INSERT INTO public.jostycoon_users AS existing_user
        (email, firebase_uid, verified_at)
      VALUES (${email}, ${firebaseUid}, NOW())
      ON CONFLICT (email) DO UPDATE SET
        firebase_uid = COALESCE(existing_user.firebase_uid, EXCLUDED.firebase_uid),
        verified_at = COALESCE(existing_user.verified_at, NOW()),
        updated_at = NOW()
      WHERE existing_user.firebase_uid IS NULL
        OR existing_user.firebase_uid = EXCLUDED.firebase_uid
      RETURNING id, email`;

    const user = users[0];
    if (!user) {
      return sendJson(res, 409, {
        status: false,
        code: "ACCOUNT_IDENTITY_CONFLICT",
        message: "Email ini sudah terhubung dengan identitas Firebase yang berbeda."
      });
    }

    const sessionToken = crypto.randomBytes(32).toString("base64url");
    const sessionHash = hashToken(sessionToken, config.tokenSecret);
    const sessions = await sql`INSERT INTO public.jostycoon_sessions
        (user_id, token_hash, expires_at)
      VALUES (${user.id}, ${sessionHash}, NOW() + INTERVAL '30 days')
      RETURNING expires_at`;

    res.setHeader("Set-Cookie",
      "jostycoon_session=" + sessionToken +
      "; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000");

    return sendJson(res, 200, {
      status: true,
      message: "Email Firebase berhasil diverifikasi. Sesi akun Jostycoon telah dibuat.",
      user: { id: user.id, email: user.email },
      expiresAt: sessions[0]?.expires_at || null
    });
  } catch (error) {
    if (error?.code === "23505") {
      return sendJson(res, 409, {
        status: false,
        code: "ACCOUNT_IDENTITY_CONFLICT",
        message: "Identitas Firebase ini sudah terhubung dengan akun Jostycoon lain."
      });
    }
    console.error("[JOSTYCOON FIREBASE VERIFY ERROR]", { code: error?.code || "UNKNOWN" });
    return sendJson(res, 401, {
      status: false,
      code: "FIREBASE_TOKEN_REJECTED",
      message: "Token Firebase tidak valid, sudah kedaluwarsa, atau tidak dapat diverifikasi."
    });
  }
};

module.exports.requestOrigin = requestOrigin;
module.exports.isAllowedOrigin = isAllowedOrigin;
