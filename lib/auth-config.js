const crypto = require("node:crypto");
const { neon } = require("@neondatabase/serverless");

function getAuthConfig() {
  const databaseUrl = (process.env.DATABASE_URL || process.env.POSTGRES_URL || "").trim();
  const appBaseUrl = (process.env.APP_BASE_URL || "").trim();
  const tokenSecret = (process.env.AUTH_TOKEN_SECRET || "").trim();

  let parsedBase;
  try { parsedBase = new URL(appBaseUrl); } catch (_) {}
  const baseValid = Boolean(parsedBase && parsedBase.protocol === "https:" &&
    !parsedBase.username && !parsedBase.password && !parsedBase.search && !parsedBase.hash);

  return {
    databaseConfigured: Boolean(databaseUrl),
    appConfigured: baseValid,
    secretConfigured: tokenSecret.length >= 32,
    sessionReady: Boolean(databaseUrl && baseValid && tokenSecret.length >= 32),
    databaseUrl,
    appBaseUrl: baseValid ? parsedBase.origin : "",
    tokenSecret
  };
}

function getDb() {
  const config = getAuthConfig();
  if (!config.databaseConfigured) throw new Error("DATABASE_NOT_CONFIGURED");
  return neon(config.databaseUrl);
}

function hashToken(value, secret) {
  return crypto.createHmac("sha256", secret).update(value).digest("hex");
}

function sendJson(res, statusCode, body) {
  res.status(statusCode);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.setHeader("Pragma", "no-cache");
  res.end(JSON.stringify(body));
}

function validEmail(value) {
  return typeof value === "string" && value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

module.exports = { getAuthConfig, getDb, hashToken, sendJson, validEmail };
