# Jostycoon subscription integration boundary

## Current behavior

The account login system and subscription state are separate. A successful Jostycoon email verification proves control of an email address; it does not prove an Alight Motion Premium purchase.

The read-only endpoint `GET /api/amv2/subscription` requires a valid Jostycoon session and returns the latest entitlement recorded for that account. If no verified record exists, it returns `active: false` and `state: "not_verified"`.

## Trusted writes only

The table `public.jostycoon_entitlements` is a server-side record. Browser requests must never be allowed to insert or update entitlement rows. A future provider adapter must:
1. Use an official provider API or an authorized partner API with documented permission.
2. Verify the provider response or webhook signature on the server.
3. Validate package/app identity, product identifier, purchase state, ownership, and expiration/revocation.
4. Make event processing idempotent and reject stale or replayed events.
5. Store only the minimum provider reference data; hash external transaction references where possible.
6. Record the verification source and timestamp for audit.

No private Alight Motion endpoint, copied mobile-app certificate header, reverse-engineered token flow, or client-supplied "success" value is accepted by this implementation.

## Database migration

Apply `database/subscription-entitlements.sql` to the same Neon database after `database/auth-schema.sql`. The API returns a setup/database error until the migration has been applied.

## Endpoints

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/amv2/session` | Read the current authenticated Jostycoon session |
| POST | `/api/amv2/logout` | Revoke the current server-side session and clear its cookie |
| GET | `/api/amv2/subscription` | Read a subscription record verified by a trusted provider adapter |

These endpoints do not activate Premium and do not modify the Alight Motion account.
