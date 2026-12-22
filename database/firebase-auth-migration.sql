-- Add Firebase identity mapping without removing existing Neon account/session data.
ALTER TABLE public.jostycoon_users
  ADD COLUMN IF NOT EXISTS firebase_uid TEXT;

CREATE UNIQUE INDEX IF NOT EXISTS jostycoon_users_firebase_uid_unique_idx
  ON public.jostycoon_users(firebase_uid)
  WHERE firebase_uid IS NOT NULL;
