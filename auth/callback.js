import {
  completeFirebaseEmailLink,
  getStoredFirebaseEmail
} from "./firebase-client.js";

const statusNode = document.querySelector("#callbackStatus");

async function completeVerification() {
  statusNode.textContent = "Memeriksa tautan Firebase dan menyiapkan sesi akun…";

  const data = await completeFirebaseEmailLink(
    getStoredFirebaseEmail(),
    window.location.href
  );

  window.history.replaceState({}, document.title, "/auth/callback.html");
  statusNode.textContent = data.message || "Email berhasil diverifikasi. Mengalihkan ke Jostycoon…";
  window.setTimeout(() => window.location.replace("/#console"), 1200);
}

completeVerification().catch((error) => {
  statusNode.textContent = error?.message ||
    "Verifikasi gagal. Periksa email atau minta tautan baru.";
});
