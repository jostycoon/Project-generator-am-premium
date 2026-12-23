"use strict";

const assert = require("node:assert/strict");

// Vercel's CommonJS function loader runs without Node's experimental
// synchronous require(ESM) support. Keep this smoke test in that mode.
const firebaseAuth = require("firebase-admin/auth");
assert.equal(typeof firebaseAuth.getAuth, "function");

const jwksEntry = require.resolve("jwks-rsa");
const joseEntry = require.resolve("jose", {
  paths: [require("node:path").dirname(jwksEntry)]
});
const jose = require(joseEntry);

assert.equal(typeof jose.importJWK, "function");
assert.equal(typeof jose.exportSPKI, "function");

console.log("Firebase Admin CommonJS runtime smoke test passed.");
