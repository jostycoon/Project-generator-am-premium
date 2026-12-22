const assert=require("node:assert/strict");
const {extractMagicToken}=require("./api/amv2/verif");
const token="a".repeat(43);
const cases=[
  [token,true],
  ["https://generator-am-premium-1tahun.vercel.app/auth/callback.html?token="+token,true],
  ["http://generator-am-premium-1tahun.vercel.app/auth/callback.html?token="+token,false],
  ["javascript:alert(1)",false],
  ["https://example.test/?token=short",false],
  ["",false],
  ["not a link",false]
];
for(const [value,expected] of cases) assert.equal(Boolean(extractMagicToken(value)),expected);
console.log("Passed "+cases.length+" one-time magic-token parser tests.");
