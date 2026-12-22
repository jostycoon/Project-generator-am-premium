const { hashToken } = require("./auth-config");

function getSessionToken(req) {
  const header = req && req.headers ? req.headers.cookie : "";
  if (typeof header !== "string") return null;

  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0) continue;
    const name = part.slice(0, separator).trim();
    const value = part.slice(separator + 1).trim();
    if (name !== "jostycoon_session") continue;
    return /^[A-Za-z0-9_-]{43}$/.test(value) ? value : null;
  }
  return null;
}

async function findCurrentSession(req, config, sql) {
  const rawToken = getSessionToken(req);
  if (!rawToken) return null;
  const tokenHash = hashToken(rawToken, config.tokenSecret);
  const rows = await sql`SELECT s.id AS session_id, s.user_id, s.expires_at,
      u.email, u.verified_at
    FROM public.jostycoon_sessions s
    JOIN public.jostycoon_users u ON u.id = s.user_id
    WHERE s.token_hash = ${tokenHash}
      AND s.revoked_at IS NULL
      AND s.expires_at > NOW()
    LIMIT 1`;
  return rows[0] || null;
}

function clearSessionCookie(res) {
  res.setHeader("Set-Cookie",
    "jostycoon_session=; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=0");
}

module.exports = { getSessionToken, findCurrentSession, clearSessionCookie };
