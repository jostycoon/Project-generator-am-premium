import { handleSupabaseCallback } from "../supabase-auth.js";

const statusNode = document.querySelector("#callbackStatus");

try {
  const session = await handleSupabaseCallback();
  const email = session.user?.email || "akun Anda";
  statusNode.textContent = "Berhasil masuk sebagai " + email + ". Mengalihkan ke Jostycoon…";
  window.setTimeout(() => window.location.replace("/#console"), 1300);
} catch (error) {
  statusNode.textContent = error?.message || "Tautan tidak valid atau sudah kedaluwarsa.";
}
