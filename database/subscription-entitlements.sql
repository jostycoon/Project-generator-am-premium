-- Official subscription state only.
-- Rows must be written by a trusted server-side verifier after confirmation
-- from a provider API or an authorized partner integration. Never accept
-- entitlement updates directly from browser input.
CREATE TABLE IF NOT EXISTS public.jostycoon_entitlements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.jostycoon_users(id) ON DELETE CASCADE,
  provider TEXT NOT NULL CHECK (provider IN ('google_play', 'apple_app_store', 'authorized_partner')),
  product_id TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('pending', 'active', 'inactive', 'expired', 'revoked')),
  verification_source TEXT NOT NULL CHECK (verification_source IN (
    'google_play_developer_api',
    'app_store_server_api',
    'authorized_partner_api'
  )),
  verified_at TIMESTAMPTZ NOT NULL,
  expires_at TIMESTAMPTZ,
  external_reference_hash TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS jostycoon_entitlements_user_updated_idx
  ON public.jostycoon_entitlements(user_id, updated_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS jostycoon_entitlements_provider_reference_idx
  ON public.jostycoon_entitlements(provider, external_reference_hash)
  WHERE external_reference_hash IS NOT NULL;
