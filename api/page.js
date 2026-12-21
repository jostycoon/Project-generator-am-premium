const fs = require("node:fs/promises");
const path = require("node:path");

function getTrustedOrigin(req) {
  const rawHost = String(req.headers["x-forwarded-host"] || req.headers.host || "").split(",")[0].trim().toLowerCase();
  const host = rawHost.replace(/:\d+$/, "");
  const isLocal = host === "localhost" || host === "127.0.0.1";
  const localOriginHost = isLocal ? rawHost : host;
  const isVercel = /^[a-z0-9-]+(?:\.[a-z0-9-]+)*\.vercel\.app$/.test(host);
  const allowed = (process.env.OG_ALLOWED_HOSTS || "")
    .split(",").map(value => value.trim().toLowerCase()).filter(Boolean);
  if (!isLocal && !isVercel && !allowed.includes(host)) return null;
  const forwardedProto = String(req.headers["x-forwarded-proto"] || "").split(",")[0].trim().toLowerCase();
  const protocol = isLocal ? "http" : (forwardedProto === "https" ? "https" : "https");
  return `${protocol}://${localOriginHost}`;
}

module.exports = async function handler(req, res) {
  if (req.method !== "GET" && req.method !== "HEAD") {
    res.setHeader("Allow", "GET, HEAD");
    res.status(405).end("Method not allowed");
    return;
  }
  const origin = getTrustedOrigin(req);
  if (!origin) {
    res.status(400).setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Host tidak diizinkan. Atur OG_ALLOWED_HOSTS untuk custom domain.");
    return;
  }
  try {
    const htmlPath = path.join(process.cwd(), "index.html");
    let html = await fs.readFile(htmlPath, "utf8");
    const imageUrl = `${origin}/assets/og-jostycoon.jpg`;
    html = html
      .replace(/<meta property="og:image" content="[^"]*">/, `<meta property="og:image" content="${imageUrl}">`)
      .replace(/<meta name="twitter:image" content="[^"]*">/, `<meta name="twitter:image" content="${imageUrl}">`)
      .replace(/<link rel="canonical"[^>]*>/, "");
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.setHeader("Cache-Control", "no-store");
    res.status(200);
    if (req.method === "HEAD") return res.end();
    res.end(html);
  } catch (error) {
    res.status(500).setHeader("Content-Type", "text/plain; charset=utf-8");
    res.end("Halaman tidak dapat dimuat.");
  }
};
