const assert = require("node:assert/strict");
const send = require("./api/amv2/send");
const verify = require("./api/amv2/verif");
const status = require("./api/amv2/status");
const firebaseConfig = require("./api/amv2/firebase-config");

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

    let res = response();
    await status({ method: "GET" }, res);
    assert.equal(res.statusCode, 200);
    assert.equal(res.json().provider, "firebase-neon");
    assert.equal(res.json().providerConfigured, false);

    res = response();
    await status({ method: "POST" }, res);
    assert.equal(res.statusCode, 405);

    res = response();
    await firebaseConfig({ method: "POST" }, res);
    assert.equal(res.statusCode, 405);

    res = response();
    await firebaseConfig({ method: "GET" }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.json().code, "FIREBASE_WEB_CONFIG_MISSING");

    res = response();
    await send({ method: "GET" }, res);
    assert.equal(res.statusCode, 405);

    res = response();
    await send({ method: "POST", body: { email: "test@example.com" } }, res);
    assert.equal(res.statusCode, 410);
    assert.equal(res.json().code, "LEGACY_EMAIL_PROVIDER_DISABLED");

    res = response();
    await verify({ method: "GET" }, res);
    assert.equal(res.statusCode, 405);

    res = response();
    await verify({ method: "POST", headers: {}, body: { idToken: "short" } }, res);
    assert.equal(res.statusCode, 400);
    assert.equal(res.json().code, "INVALID_FIREBASE_TOKEN");

    res = response();
    await verify({ method: "POST", headers: {}, body: { idToken: "a".repeat(200) } }, res);
    assert.equal(res.statusCode, 503);
    assert.equal(res.json().code, "FIREBASE_SESSION_NOT_CONFIGURED");

    console.log("Passed Firebase status, configuration, legacy-route, and token-shape assertions.");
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
