const assert = require("node:assert/strict");
const { extractSupabaseVerification } = require("./api/amv2/verif");

const token = "abcdefghijklmnopqrstuvwx123456";
const cases = [
  ["https://project-ref.supabase.co/auth/v1/verify?token=" + token + "&type=magiclink", true, "token"],
  ["https://project-ref.supabase.co/auth/v1/verify?token_hash=" + token + "&type=email", true, "token_hash"],
  ["https://wrapper.example.test/?link=" + encodeURIComponent("https://project-ref.supabase.co/auth/v1/verify?token=" + token + "&type=magiclink"), true, "token"],
  [encodeURIComponent("https://project-ref.supabase.co/auth/v1/verify?token_hash=" + token + "&type=email"), true, "token_hash"],
  ["javascript:alert(1)", false],
  ["http://project-ref.supabase.co/auth/v1/verify?token=" + token + "&type=magiclink", false],
  ["https://project-ref.supabase.co/auth/v1/verify?code=pkce-code", false],
  ["https://project-ref.supabase.co/auth/v1/verify?token=" + token + "&type=unknown", false],
  ["https://project-ref.supabase.co/no-token", false],
  ["", false]
];

for (const [input, expected, payloadKey] of cases) {
  const result = extractSupabaseVerification(input);
  assert.equal(result.ok, expected, "case failed: " + String(input).slice(0, 32));
  if (expected) assert.ok(result.payload[payloadKey], "expected parsed token field");
}
console.log("Passed " + cases.length + " Supabase magic-link parser tests.");
