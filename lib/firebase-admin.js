const APP_NAME = "jostycoon-firebase-admin";

function readServiceAccount() {
  const raw = (process.env.FIREBASE_SERVICE_ACCOUNT_JSON || "").trim();
  const expectedProjectId = (process.env.FIREBASE_PROJECT_ID || "").trim();
  if (!raw || !expectedProjectId) return null;

  let account;
  try {
    account = JSON.parse(raw);
  } catch (_) {
    return null;
  }

  if (!account || typeof account !== "object") return null;
  const projectId = String(account.project_id || "").trim();
  const clientEmail = String(account.client_email || "").trim();
  const privateKey = String(account.private_key || "").replace(/\\n/g, "\n").trim();
  if (!projectId || projectId !== expectedProjectId || !clientEmail || !privateKey) return null;

  return { projectId, clientEmail, privateKey };
}

function isFirebaseAdminConfigured() {
  return Boolean(readServiceAccount());
}

function getFirebaseAdminAuth() {
  const account = readServiceAccount();
  if (!account) {
    const error = new Error("FIREBASE_ADMIN_NOT_CONFIGURED");
    error.code = "FIREBASE_ADMIN_NOT_CONFIGURED";
    throw error;
  }

  // Load the Admin SDK only when token verification is actually requested.
  // Status/config endpoints can then run even before Admin credentials exist.
  const { cert, getApps, initializeApp } = require("firebase-admin/app");
  const { getAuth } = require("firebase-admin/auth");

  const existing = getApps().find((app) => app.name === APP_NAME);
  const app = existing || initializeApp({
    credential: cert({
      projectId: account.projectId,
      clientEmail: account.clientEmail,
      privateKey: account.privateKey
    }),
    projectId: account.projectId
  }, APP_NAME);

  return getAuth(app);
}

module.exports = { isFirebaseAdminConfigured, getFirebaseAdminAuth };
