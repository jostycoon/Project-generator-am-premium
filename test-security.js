const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");

const root = __dirname;
const blockedNames = new Set([".env"]);
const blockedExtensions = new Set([".pem", ".key", ".p12", ".pfx", ".keystore"]);
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    const rel = path.relative(root, full).split(path.sep).join("/");
    if (entry.isDirectory()) walk(full);
    else files.push({ full, rel, name: entry.name });
  }
}
walk(root);
for (const file of files) {
  assert.ok(!blockedNames.has(file.name), `private env file must not be packaged: ${file.rel}`);
  assert.ok(!blockedExtensions.has(path.extname(file.name).toLowerCase()), `private key/certificate must not be packaged: ${file.rel}`);
}
const example = fs.readFileSync(path.join(root, ".env.example"), "utf8");
assert.match(example, /replace-with-server-secret/, ".env.example must use placeholders, not live credentials");
const ignore = fs.readFileSync(path.join(root, ".gitignore"), "utf8");
for (const pattern of [".env", "*.pem", "*.key", "*.p12", "*.pfx", "*.keystore"]) {
  assert.ok(ignore.includes(pattern), `.gitignore should exclude ${pattern}`);
}
for (const file of files.filter((entry) => /\.(?:js|json|html|md|txt)$/.test(entry.name))) {
  const content = fs.readFileSync(file.full, "utf8");
  assert.ok(!/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/.test(content), `private key material found in ${file.rel}`);
}
console.log(`Passed security packaging checks for ${files.length} files.`);
