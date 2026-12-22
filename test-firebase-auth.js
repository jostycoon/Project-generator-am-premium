const assert = require("node:assert/strict");
const { getFirebaseWebConfig } = require("./lib/firebase-config");
const { isFirebaseAdminConfigured } = require("./lib/firebase-admin");
const firebaseConfigRoute = require("./api/amv2/firebase-config");
const statusRoute = require("./api/amv2/status");
const verifyRoute = require("./api/amv2/verif");

function response() {
  return {
    statusCode: 200, headers: {}, body: "",
    status(code) { this.statusCode = code; return this; },
    setHeader(name, value) { this.headers[name] = value; },
    end(value) { this.body = value || ""; },
    json() { return JSON.parse(this.body); }
  };
}

(async () => {
  const keys = [
    "DATABASE_URL", "POSTGRES_URL", "APP_BASE_URL", "AUTH_TOKEN_SECRET",
    "FIREBASE_API_KEY", "FIREBASE_AUTH_DOMAIN", "FIREBASE_PROJECT_ID",
    "FIREBASE_APP_ID", "FIREBASE_SERVICE_ACCOUNT_JSON"
  ];
  const saved = Object.fromEntries(keys.map((key) => [key, process.env[key]]));

  try {
    keys.forEach((key) => delete process.env[key]);

    assert.equal(getFirebaseWebConfig().configured, false);
    assert.equal(isFirebaseAdminConfigured(), false);

    process.env.APP_BASE_URL = "https://jostycoon-preview.vercel.app";
    process.env.FIREBASE_API_KEY = "public-web-key";
    process.env.FIREBASE_AUTH_DOMAIN = "jostycoon.firebaseapp.com";
    process.env.FIREBASE_PROJECT_ID = "jostycoon";
    process.env.FIREBASE_APP_ID = "1:123456789:web:abcdef";

    const web = getFirebaseWebConfig();
    assert.equal(web.configured, true);
    assert.equal(web.continueUrl,
      "https://jostycoon-preview.vercel.app/auth/callback.html");

    let res = response();
    await firebaseConfigRoute({ method: "GET" }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().config.projectId, "jostycoon");

    res = response();
    await statusRoute({ method: "GET" }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().provider, "firebase-neon");
    assert.equal(res.json().firebaseWebConfigured, true);
    assert.equal(res.json().firebaseAdminConfigured, false);
    assert.equal(res.json().providerConfigured, false);

    res = response();
    await verifyRoute({
      method: "POST",
      headers: {
        host: "jostycoon-preview.vercel.app",
        origin: "https://attacker.example",
        "x-forwarded-proto": "https"
      },
      body: { idToken: "x".repeat(200) }
    }, res);
    assert.equal(res.statusCode, 403);
    assert.equal(res.json().code, "ORIGIN_NOT_ALLOWED");

    res = response();
    await verifyRoute({
      method: "POST",
      headers: {
        host: "jostycoon-preview.vercel.app",
        origin: "https://jostycoon-preview.vercel.app",
        "x-forwarded-proto": "https"
      },
      body: { idToken: "x".repeat(200) }
    }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.json().code, "FIREBASE_SESSION_NOT_CONFIGURED");

    process.env.FIREBASE_SERVICE_ACCOUNT_JSON = "{invalid-json";
    assert.equal(isFirebaseAdminConfigured(), false);

    console.log("Passed Firebase Web config, status, origin validation, and setup checks.");
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
