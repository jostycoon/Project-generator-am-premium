import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

let supabaseClientInstance = null;
let supabaseConfigPromise = null;

export async function getSupabaseClient() {
  if (supabaseClientInstance) return supabaseClientInstance;

  if (!supabaseConfigPromise) {
    supabaseConfigPromise = (async () => {
      const response = await fetch("/api/supabase/config", {
        method: "GET",
        headers: { Accept: "application/json" },
        cache: "no-store"
      });

      let payload = {};
      try {
        payload = await response.json();
      } catch {
        throw new Error("Konfigurasi autentikasi tidak dapat dibaca.");
      }

      if (!response.ok || !payload.supabase?.url || !payload.supabase?.publishableKey) {
        throw new Error(payload.message || "Supabase Auth belum dikonfigurasi.");
      }

      return createClient(
        payload.supabase.url,
        payload.supabase.publishableKey,
        {
          auth: {
            persistSession: true,
            autoRefreshToken: true,
            detectSessionInUrl: true,
            flowType: "implicit"
          }
        }
      );
    })();
  }

  try {
    supabaseClientInstance = await supabaseConfigPromise;
    return supabaseClientInstance;
  } catch (error) {
    supabaseConfigPromise = null;
    throw error;
  }
}

export async function verifySupabaseMagicLink(email, magicLink) {
  const response = await fetch("/api/amv2/verif", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json"
    },
    body: JSON.stringify({ email, magicLink }),
    cache: "no-store"
  });

  let payload = {};
  try {
    payload = await response.json();
  } catch {
    throw new Error("Respons verifikasi tidak dapat dibaca.");
  }

  if (!response.ok || payload.status !== true || !payload.session) {
    throw new Error(payload.message || "Verifikasi email gagal.");
  }

  const client = await getSupabaseClient();
  const session = payload.session;

  if (!session.access_token || !session.refresh_token) {
    throw new Error("Sesi autentikasi dari Supabase tidak lengkap.");
  }

  const result = await client.auth.setSession({
    access_token: session.access_token,
    refresh_token: session.refresh_token
  });

  if (result.error) throw result.error;

  return {
    session: result.data.session,
    user: result.data.user
  };
}

export async function signOutSupabase() {
  const client = await getSupabaseClient();
  const result = await client.auth.signOut();
  if (result.error) throw result.error;
  return true;
}
