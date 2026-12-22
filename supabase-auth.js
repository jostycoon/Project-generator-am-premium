import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

let supabaseClientPromise;

export async function getSupabaseClient() {
  if (!supabaseClientPromise) {
    supabaseClientPromise = (async () => {
      const response = await fetch("/api/supabase/config", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store"
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.status !== true || !data.supabase) {
        throw new Error(data.message || "Konfigurasi Supabase belum tersedia.");
      }

      return createClient(data.supabase.url, data.supabase.publishableKey, {
        auth: {
          persistSession: true,
          autoRefreshToken: true,
          detectSessionInUrl: false,
          flowType: "implicit"
        }
      });
    })().catch((error) => {
      supabaseClientPromise = null;
      throw error;
    });
  }
  return supabaseClientPromise;
}

export async function setSupabaseSession(session) {
  if (
    !session ||
    typeof session.access_token !== "string" ||
    typeof session.refresh_token !== "string"
  ) {
    throw new Error("Data sesi Supabase tidak lengkap.");
  }

  const client = await getSupabaseClient();
  const { data, error } = await client.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token
  });
  if (error) throw new Error(error.message || "Sesi tidak dapat disimpan.");
  if (!data.session) throw new Error("Supabase tidak menghasilkan sesi aktif.");
  return data.session;
}

function getLinkUrl(input, depth = 0) {
  if (typeof input !== "string" || !input.trim() || input.length > 12000 || depth > 3) {
    throw new Error("Tautan verifikasi tidak valid.");
  }

  let value = input.trim();
  if (/^https?%3a%2f%2f/i.test(value)) {
    try { value = decodeURIComponent(value); }
    catch (_) { throw new Error("Format tautan tidak valid."); }
  }

  let url;
  try { url = new URL(value); }
  catch (_) { throw new Error("Tempel tautan HTTPS lengkap dari email."); }

  if (url.protocol !== "https:" || url.username || url.password) {
    throw new Error("Tautan verifikasi harus menggunakan HTTPS.");
  }

  const nested = url.searchParams.get("link");
  if (nested) return getLinkUrl(nested, depth + 1);
  return url;
}

export async function verifySupabaseMagicLink(email, magicLink) {
  const url = getLinkUrl(magicLink);
  const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
  const accessToken = hash.get("access_token");
  const refreshToken = hash.get("refresh_token");

  if (accessToken && refreshToken) {
    const session = await setSupabaseSession({
      access_token: accessToken,
      refresh_token: refreshToken
    });
    return {
      message: "Sesi akun berhasil dipulihkan melalui tautan verifikasi.",
      user: session.user
    };
  }

  const code = url.searchParams.get("code");
  if (code) {
    const client = await getSupabaseClient();
    const { data, error } = await client.auth.exchangeCodeForSession(code);
    if (error) {
      throw new Error("Tautan PKCE hanya dapat dibuka pada browser yang memulai proses masuk.");
    }
    return {
      message: "Akun berhasil diverifikasi dan sesi masuk dibuat.",
      user: data.user
    };
  }

  const response = await fetch("/api/amv2/verif", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ email, magicLink: url.toString() }),
    cache: "no-store",
    signal: AbortSignal.timeout(20000)
  });

  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.status !== true || !result.session) {
    throw new Error(result.message || "Verifikasi akun gagal.");
  }

  const session = await setSupabaseSession(result.session);
  return {
    message: result.message || "Akun berhasil diverifikasi.",
    user: result.user || session.user
  };
}

export async function handleSupabaseCallback() {
  const client = await getSupabaseClient();
  const url = new URL(window.location.href);
  const tokenHash = url.searchParams.get("token_hash");
  const type = url.searchParams.get("type") || "email";

  if (tokenHash) {
    const { error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
    if (error) throw new Error(error.message || "Tautan konfirmasi tidak valid.");
  } else {
    const hash = new URLSearchParams(url.hash.replace(/^#/, ""));
    const accessToken = hash.get("access_token");
    const refreshToken = hash.get("refresh_token");

    if (accessToken && refreshToken) {
      await setSupabaseSession({ access_token: accessToken, refresh_token: refreshToken });
    } else {
      const code = url.searchParams.get("code");
      if (code) {
        const { error } = await client.auth.exchangeCodeForSession(code);
        if (error) throw new Error("Kode PKCE tidak dapat ditukar. Mulai kembali dari halaman login.");
      }
    }
  }

  const { data, error } = await client.auth.getSession();
  if (error) throw new Error(error.message || "Sesi akun tidak dapat dibaca.");
  if (!data.session) {
    throw new Error("Sesi tidak ditemukan. Minta tautan masuk baru lalu buka di browser yang sama.");
  }

  window.history.replaceState({}, document.title, window.location.pathname);
  return data.session;
}
