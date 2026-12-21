const assert = require("node:assert/strict");
const handler = require("./api/page");
function response() {
  return {
    statusCode: 200, headers: {}, body: "",
    setHeader(k,v) { this.headers[k]=v; },
    status(code) { this.statusCode=code; return this; },
    end(body="") { this.body=body; }
  };
}
(async () => {
  let res=response();
  await handler({method:"GET",headers:{host:"localhost:3000"}},res);
  assert.equal(res.statusCode,200);
  assert.match(res.body,/og:image" content="http:\/\/localhost:3000\/assets\/og-jostycoon\.jpg"/);
  assert.match(res.body,/Generator AM Prem Jostycoon/);
  res=response();
  await handler({method:"GET",headers:{host:"attacker.invalid"}},res);
  assert.equal(res.statusCode,400);
  console.log("Passed 2 dynamic OG route tests.");
})().catch(error=>{console.error(error);process.exitCode=1;});
