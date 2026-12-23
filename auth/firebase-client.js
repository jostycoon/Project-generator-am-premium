const FIREBASE_SDK_VERSION = "13.5.1";
const EMAIL_STORAGE_KEY = "jostycoon_firebase_email";
let firebaseClientPromise;

function validEmail(value) {
  return typeof value === "string" && value.length <= 254 &&
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

async function getFirebaseClient() {
  if (!firebaseClientPromise) {
    firebaseClientPromise = (async () => {
      const configResponse = await fetch("/api/amv2/firebase-config", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store",
        credentials: "same-origin"
      });
      const configData = await configResponse.json().catch(() => ({}));
      if (!configResponse.ok || configData.status !== true || !configData.config) {
        throw new Error(configData.message || "Konfigurasi Firebase belum tersedia.");
      }

      const sdkBase = "https://www.gstatic.com/firebasejs/" + FIREBASE_SDK_VERSION + "/";
      const [appSdk, authSdk] = await Promise.all([
        import(sdkBase + "firebase-app.js"),
        import(sdkBase + "firebase-auth.js")
      ]);

      const appName = "jostycoon-firebase-auth";
      const app = appSdk.getApps().find((item) => item.name === appName) ||
        appSdk.initializeApp(configData.config, appName);
      const auth = authSdk.getAuth(app);
      await authSdk.setPersistence(auth, authSdk.browserLocalPersistence);

      return { auth, authSdk, continueUrl: configData.continueUrl };
    })().catch((error) => {
      firebaseClientPromise = null;
      throw error;
    });
  }

  return firebaseClientPromise;
}

export async function requestFirebaseEmailLink(email) {
  if (!validEmail(email)) throw new Error("Alamat email tidak valid.");
  const client = await getFirebaseClient();
  if (!client.continueUrl) throw new Error("Alamat callback Firebase belum dikonfigurasi.");

  await client.authSdk.sendSignInLinkToEmail(client.auth, email, {
    url: client.continueUrl,
    handleCodeInApp: true
  });

  window.localStorage.setItem(EMAIL_STORAGE_KEY, email);
  return true;
}

export async function completeFirebaseEmailLink(email, emailLink) {
  const client = await getFirebaseClient();
  let normalizedEmail = typeof email === "string" ? email.trim().toLowerCase() : "";

  if (!validEmail(normalizedEmail)) {
    normalizedEmail = window.prompt("Masukkan kembali email yang menerima tautan masuk:") || "";
    normalizedEmail = normalizedEmail.trim().toLowerCase();
  }
  if (!validEmail(normalizedEmail)) throw new Error("Email untuk tautan masuk tidak valid.");

  let user = client.auth.currentUser;
  const currentLink = typeof emailLink === "string" && emailLink.trim()
    ? emailLink.trim()
    : window.location.href;

  if (client.authSdk.isSignInWithEmailLink(client.auth, currentLink)) {
    const credential = await client.authSdk.signInWithEmailLink(
      client.auth,
      normalizedEmail,
      currentLink
    );
    user = credential.user;
  } else if (!user) {
    throw new Error("Tautan Firebase tidak valid atau sudah kedaluwarsa.");
  }

  if (!user) throw new Error("Firebase belum mengautentikasi akun.");
  window.localStorage.removeItem(EMAIL_STORAGE_KEY);

  const idToken = await user.getIdToken(true);
  const response = await fetch("/api/amv2/verif", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ idToken }),
    cache: "no-store",
    credentials: "same-origin"
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status !== true) {
    throw new Error(data.message || "Sesi akun belum dapat dibuat di server.");
  }
  return data;
}

export function getStoredFirebaseEmail() {
  try { return window.localStorage.getItem(EMAIL_STORAGE_KEY) || ""; }
  catch (_) { return ""; }
}


export async function signOutFirebaseClient() {
  try {
    const client = await getFirebaseClient();
    await client.authSdk.signOut(client.auth);
  } finally {
    try { window.localStorage.removeItem(EMAIL_STORAGE_KEY); } catch (_) {}
  }
}
