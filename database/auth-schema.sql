-- Jostycoon Firebase email-link authentication and server-side sessions.
CREATE TABLE IF NOT EXISTS public.jostycoon_users (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 email TEXT NOT NULL UNIQUE,
 firebase_uid TEXT,
 verified_at TIMESTAMPTZ,
 created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
 updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE UNIQUE INDEX IF NOT EXISTS jostycoon_users_firebase_uid_unique_idx
 ON public.jostycoon_users(firebase_uid) WHERE firebase_uid IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.jostycoon_magic_tokens (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES public.jostycoon_users(id) ON DELETE CASCADE,
 email TEXT NOT NULL, token_hash TEXT NOT NULL UNIQUE, expires_at TIMESTAMPTZ NOT NULL,
 used_at TIMESTAMPTZ, request_ip_hash TEXT, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jostycoon_magic_tokens_email_created_idx
 ON public.jostycoon_magic_tokens(email,created_at DESC);
CREATE INDEX IF NOT EXISTS jostycoon_magic_tokens_ip_created_idx
 ON public.jostycoon_magic_tokens(request_ip_hash,created_at DESC);

CREATE TABLE IF NOT EXISTS public.jostycoon_sessions (
 id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id UUID NOT NULL REFERENCES public.jostycoon_users(id) ON DELETE CASCADE,
 token_hash TEXT NOT NULL UNIQUE, expires_at TIMESTAMPTZ NOT NULL,
 revoked_at TIMESTAMPTZ, created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS jostycoon_sessions_user_idx
 ON public.jostycoon_sessions(user_id,expires_at DESC);
