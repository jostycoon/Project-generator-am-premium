const assert = require("node:assert/strict");
const session = require("./api/amv2/session");
const logout = require("./api/amv2/logout");
const subscription = require("./api/amv2/subscription");
const { getSessionToken } = require("./lib/session");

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
  const keys = ["DATABASE_URL", "POSTGRES_URL", "AUTH_TOKEN_SECRET", "APP_BASE_URL"];
  const saved = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  try {
    keys.forEach(key => delete process.env[key]);

    assert.equal(getSessionToken({ headers: { cookie: "other=value; jostycoon_session=" + "a".repeat(43) } }), "a".repeat(43));
    assert.equal(getSessionToken({ headers: { cookie: "jostycoon_session=short" } }), null);
    assert.equal(getSessionToken({ headers: { cookie: "jostycoon_session=" + "a".repeat(43) + "x" } }), null);

    let res = response();
    await session({ method: "POST", headers: {} }, res);
    assert.equal(res.statusCode, 405);

    res = response();
    await session({ method: "GET", headers: {} }, res);
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().code, "SESSION_INVALID");

    res = response();
    await subscription({ method: "POST", headers: {} }, res);
    assert.equal(res.statusCode, 405);

    res = response();
    await subscription({ method: "GET", headers: {} }, res);
    assert.equal(res.statusCode, 401);
    assert.equal(res.json().code, "SESSION_INVALID");

    res = response();
    await logout({ method: "GET", headers: {} }, res);
    assert.equal(res.statusCode, 405);

    res = response();
    await logout({ method: "POST", headers: {} }, res);
    assert.equal(res.statusCode, 200);
    assert.match(res.headers["Set-Cookie"], /Max-Age=0/);

    res = response();
    await logout({
      method: "POST",
      headers: {
        host: "preview-jostycoon.vercel.app",
        "x-forwarded-proto": "https",
        origin: "https://preview-jostycoon.vercel.app"
      }
    }, res);
    assert.equal(res.statusCode, 200);

    res = response();
    await logout({ method: "POST", headers: { origin: "https://evil.example" } }, res);
    assert.equal(res.statusCode, 403);

    console.log("Passed session, logout, origin validation, and subscription API assertions.");
  } finally {
    for (const key of keys) {
      if (saved[key] === undefined) delete process.env[key];
      else process.env[key] = saved[key];
    }
  }
})().catch(error => {
  console.error(error);
  process.exitCode = 1;
});
