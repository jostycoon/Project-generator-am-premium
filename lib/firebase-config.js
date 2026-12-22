function getFirebaseWebConfig() {
  const config = {
    apiKey: (process.env.FIREBASE_API_KEY || "").trim(),
    authDomain: (process.env.FIREBASE_AUTH_DOMAIN || "").trim(),
    projectId: (process.env.FIREBASE_PROJECT_ID || "").trim(),
    appId: (process.env.FIREBASE_APP_ID || "").trim()
  };

  const appBaseUrl = (process.env.APP_BASE_URL || "").trim();
  let parsedBase;
  try { parsedBase = new URL(appBaseUrl); } catch (_) {}
  const appBaseValid = Boolean(parsedBase && parsedBase.protocol === "https:" &&
    !parsedBase.username && !parsedBase.password && !parsedBase.search && !parsedBase.hash);

  return {
    configured: Boolean(config.apiKey && config.authDomain && config.projectId && config.appId && appBaseValid),
    config,
    continueUrl: appBaseValid ? new URL("/auth/callback.html", parsedBase.origin).toString() : ""
  };
}

module.exports = { getFirebaseWebConfig };
