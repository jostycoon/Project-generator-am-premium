const assert = require("node:assert/strict");
const { validateMagicLink } = require("./api/amv2/verif");

const code = "AbCdEf0123456789_XyZ-123456789";
const cases = [
  [`https://alight-creative.firebaseapp.com/__/auth/links?oobCode=${code}&mode=signIn`, true],
  [`https://auth.example.test/action?link=${encodeURIComponent(`https://alight-creative.firebaseapp.com/__/auth/links?oobCode=${code}`)}`, true],
  [encodeURIComponent(`https://alight-creative.firebaseapp.com/__/auth/links?oobCode=${code}`), true],
  [code, true],
  ["javascript:alert(1)", false],
  ["https://example.com/no-auth-code", false],
  ["https://user:pass@example.com/action?code=some-code", false],
  ["not-a-valid-magic-code", false],
  ["", false]
];
for (const [input, expected] of cases) {
  assert.equal(validateMagicLink(input).ok, expected, `case failed: ${input.slice(0, 32)}`);
}
console.log(`Passed ${cases.length} magic-link parser tests.`);
