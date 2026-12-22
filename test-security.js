const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const root=__dirname,files=[];
function walk(dir){for(const e of fs.readdirSync(dir,{withFileTypes:true})){if(e.isDirectory()&&["node_modules",".git",".vercel"].includes(e.name))continue;const full=path.join(dir,e.name);if(e.isDirectory())walk(full);else files.push(full);}}
walk(root);
for(const f of files){assert.notEqual(path.basename(f),".env","private env file excluded");assert.ok(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(fs.readFileSync(f,"utf8")),"no private key in source");}
const example=fs.readFileSync(path.join(root,".env.example"),"utf8");
for(const key of ["DATABASE_URL=","FIREBASE_API_KEY=","FIREBASE_AUTH_DOMAIN=","FIREBASE_PROJECT_ID=","FIREBASE_APP_ID=","FIREBASE_SERVICE_ACCOUNT_JSON=","APP_BASE_URL=","AUTH_TOKEN_SECRET="]) assert.ok(example.includes(key),"missing env placeholder "+key);
assert.doesNotMatch(example,/-----BEGIN PRIVATE KEY-----/,"no Firebase service account private key");
assert.doesNotMatch(example,/"private_key"\s*:/,"no embedded service account credential");
const ignore=fs.readFileSync(path.join(root,".gitignore"),"utf8");
assert.ok(ignore.includes(".env"));assert.ok(ignore.includes("*.pem"));
console.log("Passed security packaging checks for "+files.length+" files.");
