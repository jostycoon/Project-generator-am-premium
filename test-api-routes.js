const assert = require("node:assert/strict");
const send = require("./api/amv2/send");
const verify = require("./api/amv2/verif");
const status = require("./api/amv2/status");

function makeRes() {
  return {
    statusCode: 200, headers: {}, body: "",
    status(code) { this.statusCode = code; return this; },
    setHeader(key, value) { this.headers[key] = value; },
    end(value) { this.body = value; },
    json() { return JSON.parse(this.body); }
  };
}
function check(condition, message) {
  assert.ok(condition, message);
}

(async () => {
  const envNames = [
    "AUTH_SEND_ENDPOINT", "AUTH_SEND_API_KEY", "AUTH_VERIFY_ENDPOINT",
    "AUTH_VERIFY_API_KEY", "AUTH_ALLOWED_HOSTS"
  ];
  const oldEnv = Object.fromEntries(envNames.map((key) => [key, process.env[key]]));
  const oldFetch = global.fetch;
  let passed = 0;
  try {
    envNames.forEach((key) => delete process.env[key]);

    let res = makeRes();
    await send({ method: "GET" }, res);
    check(res.statusCode === 405, "send rejects non-POST methods"); passed++;

    res = makeRes();
    await send({ method: "POST", body: { email: "not-an-email" } }, res);
    check(res.statusCode === 400, "send validates email"); passed++;

    res = makeRes();
    await send({ method: "POST", body: { email: "user@example.com" } }, res);
    check(res.statusCode === 503 && res.json().code === "AUTH_SEND_PROVIDER_NOT_CONFIGURED", "send reports missing provider configuration"); passed++;

    process.env.AUTH_SEND_ENDPOINT = "https://auth.example.test/send";
    process.env.AUTH_SEND_API_KEY = "test-send-key";
    process.env.AUTH_ALLOWED_HOSTS = "auth.example.test,verify.example.test";
    let observed;
    global.fetch = async (url, options) => {
      observed = { url: String(url), options };
      return { ok: true, status: 200, text: async () => JSON.stringify({ status: true, message: "queued" }) };
    };
    res = makeRes();
    await send({ method: "POST", body: { email: "user@example.com" } }, res);
    check(res.statusCode === 200 && res.json().status === true, "send accepts normalized provider success");
    check(observed.options.headers["x-api-key"] === "test-send-key", "send keeps API key server-side in request header");
    check(observed.options.redirect === "manual", "send rejects automatic redirects");
    check(JSON.parse(observed.options.body).email === "user@example.com", "send sends only validated email");
    passed += 4;

    process.env.AUTH_SEND_ENDPOINT = "https://not-allowed.example.test/send";
    let fetchWasCalled = false;
    global.fetch = async () => { fetchWasCalled = true; throw new Error("must not call"); };
    res = makeRes();
    await send({ method: "POST", body: { email: "user@example.com" } }, res);
    check(res.statusCode === 503 && !fetchWasCalled, "send refuses endpoint outside hostname allowlist"); passed++;

    process.env.AUTH_VERIFY_ENDPOINT = "https://verify.example.test/verify";
    process.env.AUTH_VERIFY_API_KEY = "test-verify-key";
    global.fetch = async (url, options) => {
      observed = { url: String(url), options };
      return { ok: true, status: 200, text: async () => JSON.stringify({ status: true, result: { emailVerified: true } }) };
    };
    res = makeRes();
    await verify({ method: "POST", body: { email: "user@example.com", magicLink: "https://identity.example.test/action?code=sample" } }, res);
    check(res.statusCode === 200 && res.json().result.emailVerified === true, "verify accepts explicit provider emailVerified true"); passed++;
    check(observed.options.headers["x-api-key"] === "test-verify-key", "verify uses verification-specific server secret"); passed++;

    global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ status: true, result: { emailVerified: false } }) });
    res = makeRes();
    await verify({ method: "POST", body: { email: "user@example.com", magicLink: "https://identity.example.test/action?code=sample" } }, res);
    check(res.statusCode === 401 && res.json().code === "EMAIL_NOT_VERIFIED", "verify rejects unverified email"); passed++;

    global.fetch = async () => ({ ok: true, status: 200, text: async () => JSON.stringify({ result: { emailVerified: true } }) });
    res = makeRes();
    await verify({ method: "POST", body: { email: "user@example.com", magicLink: "https://identity.example.test/action?code=sample" } }, res);
    check(res.statusCode === 502 && res.json().code === "AUTH_PROVIDER_RESPONSE_UNEXPECTED", "verify requires an accepted provider response envelope"); passed++;

    res = makeRes();
    await verify({ method: "POST", body: { email: "user@example.com", magicLink: "http://identity.example.test/action?code=sample" } }, res);
    check(res.statusCode === 400, "verify rejects non-HTTPS magic links"); passed++;

    let invalidLinkReachedProvider = false;
    global.fetch = async () => { invalidLinkReachedProvider = true; throw new Error("invalid magic link must not reach provider"); };
    res = makeRes();
    await verify({ method: "POST", body: { email: "user@example.com", magicLink: "https://identity.example.test/no-code" } }, res);
    check(res.statusCode === 400 && res.json().code === "MAGIC_LINK_INVALID" && !invalidLinkReachedProvider, "verify rejects HTTPS URLs without an authentication code before provider call"); passed++;

    process.env.AUTH_SEND_ENDPOINT = "https://auth.example.test/send";
    res = makeRes();
    await status({ method: "GET" }, res);
    check(res.statusCode === 200 && res.json().providerConfigured === true, "status reports configuration without exposing secrets"); passed++;

    res = makeRes();
    await status({ method: "POST" }, res);
    check(res.statusCode === 405, "status only permits GET"); passed++;

    console.log(`Passed ${passed} API route tests.`);
  } finally {
    global.fetch = oldFetch;
    for (const key of envNames) {
      if (oldEnv[key] === undefined) delete process.env[key];
      else process.env[key] = oldEnv[key];
    }
  }
})().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
