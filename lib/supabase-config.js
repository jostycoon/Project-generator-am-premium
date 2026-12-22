function getSupabaseConfig() {
  const urlValue = (process.env.SUPABASE_URL || "").trim();
  const publishableKey = (process.env.SUPABASE_PUBLISHABLE_KEY || process.env.SUPABASE_ANON_KEY || "").trim();
  const redirectValue = (process.env.SUPABASE_REDIRECT_URL || "").trim();

  if (!urlValue || !publishableKey || !redirectValue) {
    return { ready: false, reason: "missing_environment" };
  }

  let projectUrl;
  let redirectUrl;
  try {
    projectUrl = new URL(urlValue);
    redirectUrl = new URL(redirectValue);
  } catch (_) {
    return { ready: false, reason: "invalid_url" };
  }

  if (
    projectUrl.protocol !== "https:" ||
    projectUrl.username ||
    projectUrl.password ||
    projectUrl.search ||
    projectUrl.hash ||
    (projectUrl.pathname !== "/" && projectUrl.pathname !== "")
  ) {
    return { ready: false, reason: "invalid_project_url" };
  }

  if (
    redirectUrl.protocol !== "https:" ||
    redirectUrl.username ||
    redirectUrl.password ||
    redirectUrl.hash
  ) {
    return { ready: false, reason: "invalid_redirect_url" };
  }

  return {
    ready: true,
    url: projectUrl.origin,
    publishableKey,
    redirectUrl: redirectUrl.toString()
  };
}

function sendJson(res, statusCode, body) {
  res.status(statusCode);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "no-referrer");
  res.end(JSON.stringify(body));
}

module.exports = { getSupabaseConfig, sendJson };
