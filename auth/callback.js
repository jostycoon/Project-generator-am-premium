const statusNode = document.querySelector("#callbackStatus");
const token = new URLSearchParams(window.location.search).get("token");

async function completeVerification() {
  if (!token) throw new Error("Tautan verifikasi tidak ditemukan.");
  const response = await fetch("/api/amv2/verif", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Accept": "application/json" },
    body: JSON.stringify({ token }),
    cache: "no-store",
    credentials: "same-origin"
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.status !== true) throw new Error(data.message || "Tautan tidak valid atau kedaluwarsa.");
  window.history.replaceState({}, document.title, "/auth/callback.html");
  statusNode.textContent = "Email berhasil diverifikasi. Mengalihkan ke Jostycoon…";
  window.setTimeout(() => window.location.replace("/#console"), 1200);
}
completeVerification().catch(error => {
  statusNode.textContent = error?.message || "Verifikasi gagal. Silakan minta tautan baru.";
});
