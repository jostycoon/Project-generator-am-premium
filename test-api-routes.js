const assert = require("node:assert/strict");
const send = require("./api/amv2/send");
const verify = require("./api/amv2/verif");
const status = require("./api/amv2/status");
const configRoute = require("./api/supabase/config");

function makeRes() {
  return {
    statusCode: 200,
    headers: {},
    body: "",
    status(code) { this.statusCode = code; return this; },
    setHeader(key, value) { this.headers[key] = value; },
    end(value) { this.body = value || ""; },
    json() { return JSON.parse(this.body); }
  };
}

function check(condition, message) {
  assert.ok(condition, message);
}

(async () => {
  const envNames = ["SUPABASE_URL", "SUPABASE_PUBLISHABLE_KEY", "SUPABASE_ANON_KEY", "SUPABASE_REDIRECT_URL"];
  const oldEnv = Object.fromEntries(envNames.map((key) => [key, process.env[key]]));
  const oldFetch = global.fetch;
  let passed = 0;

  try {
    for (const key of envNames) delete process.env[key];

    let res = makeRes();
    await status({ method: "GET" }, res);
    check(res.statusCode === 200 && res.json().providerConfigured === false, "status reports missing Supabase config");
    passed++;

    res = makeRes();
    await configRoute({ method: "GET" }, res);
    check(res.statusCode === 503 && res.json().code === "SUPABASE_NOT_CONFIGURED", "public config refuses missing configuration");
    passed++;

    res = makeRes();
    await send({ method: "GET" }, res);
    check(res.statusCode === 405, "send only accepts POST");
    passed++;

    res = makeRes();
    await send({ method: "POST", body: { email: "bad-email" } }, res);
    check(res.statusCode === 400, "send validates email");
    passed++;

    res = makeRes();
    await send({ method: "POST", body: { email: "user@example.com" } }, res);
    check(res.statusCode === 503, "send requires Supabase config");
    passed++;

    Object.assign(process.env, {
      SUPABASE_URL: "https://project-ref.supabase.co",
      SUPABASE_PUBLISHABLE_KEY: "sb_publishable_test_key",
      SUPABASE_REDIRECT_URL: "https://generator-am-premium-1tahun.vercel.app/auth/callback.html"
    });

    global.fetch = async (url, options) => {
      check(String(url).startsWith("https://project-ref.supabase.co/auth/v1/otp?"), "send targets Supabase Auth OTP endpoint");
      check(new URL(String(url)).searchParams.get("redirect_to") === process.env.SUPABASE_REDIRECT_URL, "send uses configured callback URL");
      check(options.headers.apikey === "sb_publishable_test_key", "send uses publishable key header");
      check(options.redirect === "manual", "send does not follow redirects");
      const body = JSON.parse(options.body);
      check(body.email === "user@example.com" && body.create_user === false, "send requests existing-account magic link only");
      return { ok: true, status: 200, text: async () => "{}" };
    };

    res = makeRes();
    await send({ method: "POST", body: { email: "user@example.com" } }, res);
    check(res.statusCode === 200 && res.json().status === true, "send accepts Supabase success");
    passed += 6;

    res = makeRes();
    await configRoute({ method: "GET" }, res);
    const publicConfig = res.json();
    check(res.statusCode === 200 && publicConfig.supabase.publishableKey === "sb_publishable_test_key", "config returns publishable key for browser client");
    check(!JSON.stringify(publicConfig).includes("service_role"), "config never exposes service-role key");
    passed += 2;

    res = makeRes();
    await status({ method: "GET" }, res);
    check(res.json().providerConfigured === true && res.json().provider === "supabase", "status reports Supabase configuration");
    check(!JSON.stringify(res.json()).includes("sb_publishable_test_key"), "status does not expose keys");
    passed += 2;

    global.fetch = async (url, options) => {
      check(String(url) === "https://project-ref.supabase.co/auth/v1/verify", "verification targets Supabase verify endpoint");
      check(options.headers.apikey === "sb_publishable_test_key", "verification uses publishable key");
      const body = JSON.parse(options.body);
      check(body.email === "user@example.com" && body.token === "sample-token" && body.type === "magiclink", "verification binds Supabase token to the supplied email");
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({
          access_token: "mock-access-token",
          refresh_token: "mock-refresh-token",
          token_type: "bearer",
          expires_in: 3600,
          user: { id: "user-id", email: "user@example.com" }
        })
      };
    };

    res = makeRes();
    await verify({
      method: "POST",
      body: {
        email: "user@example.com",
        magicLink: "https://project-ref.supabase.co/auth/v1/verify?token=sample-token&type=magiclink"
      }
    }, res);
    check(res.statusCode === 200 && res.json().session.access_token === "mock-access-token", "verify returns a Supabase session after successful verification");
    passed += 4;

    res = makeRes();
    await verify({ method: "POST", body: { email: "bad", magicLink: "https://project-ref.supabase.co/auth/v1/verify?token=x&type=magiclink" } }, res);
    check(res.statusCode === 400, "verify validates email");
    passed++;

    res = makeRes();
    await verify({ method: "POST", body: { email: "user@example.com", magicLink: "http://project-ref.supabase.co/auth/v1/verify?token=x&type=magiclink" } }, res);
    check(res.statusCode === 400, "verify rejects non-HTTPS link");
    passed++;

    console.log("Passed " + passed + " Supabase API route assertions.");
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
