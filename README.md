# Generator AM Prem Jostycoon V1.12

## Midnight Navy Liquid Glass Edition

The existing visual design, background image, ambient audio, world clock, speaker controls, responsive layout, and existing form layout are retained. Account authentication uses Firebase Authentication Email Link, with Neon PostgreSQL storing the Jostycoon account mapping and server-side sessions.

## Authentication flow

- A visitor enters an email address in the existing form.
- Firebase Authentication sends the sign-in link to the email address. The website does not display the link.
- A first-time email-link sign-in creates the Firebase account automatically when the Email/Password and Email Link providers are enabled.
- The callback completes Firebase email-link sign-in and obtains a Firebase ID token.
- The backend verifies the ID token with Firebase Admin SDK, checks that the email is verified, maps the Firebase UID to the Jostycoon account, and creates a server-side session.
- The session cookie is HttpOnly, Secure, and SameSite=Lax.
- Firebase authentication confirms account identity only. It does not confirm or activate a third-party Premium subscription.

## Session management

- `GET /api/amv2/session` checks the HttpOnly session cookie against the Neon session record.
- `POST /api/amv2/logout` revokes the server-side session and clears the cookie.
- Session tokens are stored as HMAC hashes in Neon, not as raw bearer tokens.
- Invalid, expired, revoked, or missing sessions are rejected.

## Subscription status boundary

- `GET /api/amv2/subscription` reads the most recent entitlement for the authenticated Jostycoon account.
- An account without a trusted verification record receives `active: false` and `state: "not_verified"`.
- The browser cannot create or modify an entitlement.
- Only a future server-side adapter using an official provider API or an authorized partner API may write verified records.

## Database

Neon stores:
- `public.jostycoon_users`, including the Firebase UID mapping
- `public.jostycoon_sessions`
- `public.jostycoon_entitlements`

The legacy magic-token table remains for compatibility and historical cleanup; the Firebase Email Link flow does not use it. Apply `database/firebase-auth-migration.sql` to add the Firebase UID column to an existing Neon database. The full schema is in `database/auth-schema.sql`.

## Vercel environment variables

Required:
- `DATABASE_URL` (provided by Neon integration)
- `APP_BASE_URL`
- `AUTH_TOKEN_SECRET` (at least 32 random characters)
- `FIREBASE_API_KEY`
- `FIREBASE_AUTH_DOMAIN`
- `FIREBASE_PROJECT_ID`
- `FIREBASE_APP_ID`
- `FIREBASE_SERVICE_ACCOUNT_JSON` (Sensitive; full Firebase service-account JSON)

The Firebase Web configuration is public app configuration. The Firebase service-account JSON is a private credential and must be stored only as a Sensitive Vercel environment variable. Never commit it or paste it into chat.

## Vercel API routes

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/amv2/firebase-config` | Return public Firebase Web configuration |
| GET | `/api/amv2/status` | Report Firebase/Neon configuration flags |
| POST | `/api/amv2/verif` | Verify a Firebase ID token and create a Neon session |
| GET | `/api/amv2/session` | Read the current Jostycoon session |
| POST | `/api/amv2/logout` | Revoke the current server-side session |
| GET | `/api/amv2/subscription` | Read an entitlement recorded by a trusted verifier |

The legacy `POST /api/amv2/send` endpoint returns HTTP 410 and no longer sends Resend email. Email links are sent directly by Firebase Authentication.

## Audio and interface

- Original background and ambient audio assets are retained.
- Music attempts autoplay and loops; browser policies may require a user gesture.
- Speaker ON/OFF reflects actual playback.
- Midnight Navy Liquid Glass styling is retained.

## Local checks

Run `npm install`, `npm run check`, and `npm test` using Node.js 22 or later. Successful local or CI tests do not prove real email delivery. Test the email flow after Firebase is fully configured.

## Official subscription integration boundary

See `docs/SUBSCRIPTION-INTEGRATION.md`. Do not accept subscription state from browser input or an unsigned third-party request.
