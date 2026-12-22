# Generator AM Prem Jostycoon V1.12

## Midnight Navy Liquid Glass Edition

The original Jostycoon V1.12 visual design, background image, ambient audio, world clock, speaker control, and responsive layout are preserved. The website is hosted on Vercel. The current account runtime uses Neon PostgreSQL and Resend; Firebase Authentication has not yet been wired into this branch.

## Authentication flow

- A visitor enters an email address in the existing form.
- The backend creates the account record in Neon (or refreshes the existing account's sign-in request).
- Resend emails a private, one-time verification link. The link is never rendered in the website UI.
- Opening the email link verifies the email and creates a server-side session.
- Magic links expire after 15 minutes and can only be used once.
- Session cookies are HttpOnly, Secure, and SameSite=Lax.
- Email verification confirms account identity only; it does not confirm a third-party Premium subscription.

## Session management

- `GET /api/amv2/session` checks the HttpOnly session cookie against the Neon session record.
- `POST /api/amv2/logout` revokes the server-side session and clears the cookie.
- Session tokens are stored as HMAC hashes in the database, not as raw bearer tokens.
- Invalid, expired, and revoked sessions are rejected.

## Subscription status boundary

- `GET /api/amv2/subscription` reads the most recent entitlement for the authenticated Jostycoon account.
- An account without a trusted verification record receives `active: false` and `state: "not_verified"`.
- The browser cannot create or modify an entitlement.
- Only a future server-side adapter using an official provider API or an authorized partner API may write verified records.

The account login flow and subscription verification are deliberately separate. A Jostycoon email login is not proof of an Alight Motion Premium purchase.

## Database

The active Neon project is the new Jostycoon database project. Its tables are:
- `public.jostycoon_users`
- `public.jostycoon_magic_tokens`
- `public.jostycoon_sessions`
- `public.jostycoon_entitlements`

Authentication schema: `database/auth-schema.sql`.
Subscription schema: `database/subscription-entitlements.sql`.
Both schemas are applied to the connected Neon branch. Neon Auth's managed `neon_auth` schema is not modified by this application.

## Email delivery

Resend sends the verification email from a sender address on a verified domain. The API key must be stored as a Sensitive environment variable in Vercel and must never be committed to GitHub or pasted into chat.

## Android / Termux local setup

1. Extract the project ZIP.
2. Open the project folder in Acode.
3. Install Node.js 18 or later in Termux.
4. Install dependencies with `npm install`.
5. Configure the environment variables listed in `VERCEL-ENV-SETUP.md`.
6. Run `vercel dev --listen 0.0.0.0:3000`.
7. Open `http://localhost:3000`.

## Vercel API routes

| Endpoint | Method | Purpose |
|---|---|---|
| /api/amv2/send | POST | Create/find an email account and send a private Resend verification link |
| /api/amv2/verif | POST | Verify the one-time token and create a secure session cookie |
| /api/amv2/status | GET | Report whether Neon, Resend, app origin, and token secret are configured |
| /api/amv2/session | GET | Read the current authenticated Jostycoon session |
| /api/amv2/logout | POST | Revoke the current server-side session and clear its cookie |
| /api/amv2/subscription | GET | Read subscription state recorded by a trusted verifier |
| /api/page | GET/HEAD | Serve HTML with dynamic Open Graph metadata |

The status endpoint checks configuration only. It does not prove that Resend has accepted a message or that a mailbox received it. The subscription endpoint reads trusted records only; it does not activate a subscription.

## Environment variables

Required:
- `DATABASE_URL` (provided by the Vercel Neon integration)
- `RESEND_API_KEY`
- `MAIL_FROM` (must use a verified sender domain)
- `APP_BASE_URL`
- `AUTH_TOKEN_SECRET` (at least 32 characters)

Optional:
- `OG_ALLOWED_HOSTS`

See `.env.example` for placeholders. Do not commit real `.env` files, API keys, or private secrets.

## Audio and interface

- Original `assets/yuki-background.jpg` and `assets/yuki-ambient.mp3` are retained.
- Music continues to attempt autoplay and loop; browser policies may require a user gesture.
- Speaker ON/OFF reflects actual playback. OFF displays one diagonal slash.
- Midnight Navy Liquid Glass styling and responsive layout are retained.

## Tests

Run `npm run check` and `npm test`. The suite covers API route validation, magic-token parsing, session/logout behavior, subscription endpoint authentication, frontend wiring, and packaging. A successful build or configuration check does not prove real email delivery; test with an email address you control after Resend is configured.

## Official subscription integration boundary

See `docs/SUBSCRIPTION-INTEGRATION.md` before implementing any provider adapter. Do not accept subscription state from browser input or an unsigned third-party request.
