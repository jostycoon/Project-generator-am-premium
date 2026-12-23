import { getSupabaseClient } from "../supabase-auth.js";

export async function handleSupabaseCallback() {
  const status = document.getElementById("callbackStatus");
  const email = document.getElementById("callbackEmail");

  try {
    if (status) status.textContent = "Memeriksa sesi masuk…";

    const supabase = await getSupabaseClient();
    const result = await supabase.auth.getSession();

    if (result.error) throw result.error;
    if (!result.data.session) {
      throw new Error("Sesi tidak ditemukan. Gunakan tautan masuk terbaru dari email.");
    }

    const accountEmail = result.data.session.user?.email || "Akun terverifikasi";
    if (email) email.textContent = accountEmail;
    if (status) status.textContent = "Verifikasi berhasil. Sesi akun telah disimpan pada browser ini.";
  } catch (error) {
    if (status) {
      status.textContent = error.message || "Callback autentikasi tidak dapat diselesaikan.";
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  void handleSupabaseCallback();
}, { once: true });
