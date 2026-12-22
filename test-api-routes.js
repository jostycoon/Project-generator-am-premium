const assert = require("node:assert/strict");
const send = require("./api/amv2/send");
const verify = require("./api/amv2/verif");
const status = require("./api/amv2/status");
function response() {
  return { statusCode: 200, headers: {}, body: "", status(n){this.statusCode=n;return this;},
    setHeader(k,v){this.headers[k]=v;}, end(v){this.body=v||"";}, json(){return JSON.parse(this.body);} };
}
(async () => {
  const keys=["DATABASE_URL","POSTGRES_URL","RESEND_API_KEY","MAIL_FROM","APP_BASE_URL","AUTH_TOKEN_SECRET"];
  const saved=Object.fromEntries(keys.map(k=>[k,process.env[k]]));
  try {
    keys.forEach(k=>delete process.env[k]);
    let res=response(); await status({method:"GET"},res);
    assert.equal(res.statusCode,200); assert.equal(res.json().provider,"neon-resend");
    assert.equal(res.json().providerConfigured,false);
    res=response(); await send({method:"GET"},res); assert.equal(res.statusCode,405);
    res=response(); await send({method:"POST",body:{email:"bad"}},res); assert.equal(res.statusCode,400);
    res=response(); await send({method:"POST",body:{email:"test@example.com"}},res); assert.equal(res.statusCode,503);
    res=response(); await verify({method:"GET"},res); assert.equal(res.statusCode,405);
    res=response(); await verify({method:"POST",body:{email:"bad",magicLink:"https://site.example/auth?token=abcdefghijklmnopqrstuvwx1234567890123456"}},res); assert.equal(res.statusCode,400);
    res=response(); await verify({method:"POST",body:{token:"invalid"}},res); assert.equal(res.statusCode,400);
    console.log("Passed 7 Neon/Resend API route assertions.");
  } finally {
    for(const k of keys){if(saved[k]===undefined) delete process.env[k]; else process.env[k]=saved[k];}
  }
})().catch(e=>{console.error(e);process.exitCode=1;});
