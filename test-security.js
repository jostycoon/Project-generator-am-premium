const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=__dirname,files=[];
function walk(dir){
  for(const entry of fs.readdirSync(dir,{withFileTypes:true})){
    if(entry.isDirectory()&&["node_modules",".git",".vercel"].includes(entry.name)) continue;
    const full=path.join(dir,entry.name);
    if(entry.isDirectory()) walk(full); else files.push(full);
  }
}
walk(root);

const privateKeyMarker=["-----BEGIN","PRIVATE KEY-----"].join(" ");
const privateKeyField=["private","key"].join("_");
for(const file of files){
  const source=fs.readFileSync(file,"utf8");
  assert.ok(!source.includes(privateKeyMarker),"no private key material in source: "+path.relative(root,file));
}

const example=fs.readFileSync(path.join(root,".env.example"),"utf8");
for(const key of [
  "DATABASE_URL=","FIREBASE_API_KEY=","FIREBASE_AUTH_DOMAIN=",
  "FIREBASE_PROJECT_ID=","FIREBASE_APP_ID=","FIREBASE_SERVICE_ACCOUNT_JSON=",
  "APP_BASE_URL=","AUTH_TOKEN_SECRET="
]) assert.ok(example.includes(key),"missing env placeholder "+key);
assert.ok(!example.includes(privateKeyMarker),"no Firebase private key in env example");
assert.ok(!example.includes(privateKeyField+"\":"),"no embedded service-account credential");

const ignore=fs.readFileSync(path.join(root,".gitignore"),"utf8");
assert.ok(ignore.includes(".env"));
assert.ok(ignore.includes("*.pem"));
console.log("Passed security packaging checks for "+files.length+" repository files.");
