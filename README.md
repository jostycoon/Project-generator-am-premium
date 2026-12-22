# Generator AM Prem Jostycoon V1.12

## Midnight Navy Liquid Glass Edition

The original Jostycoon V1.12 visual design, background image, ambient audio, world clock, speaker control, and responsive layout are preserved. The website is hosted on Vercel. Authentication now uses Neon PostgreSQL and Resend; the runtime no longer depends on Supabase.

## Authentication flow

- A visitor enters an email address in the existing form.
- The backend creates the account record in Neon (or refreshes the existing account's sign-in request).
- Resend emails a private, one-time verification link. The link is never rendered in the website UI.
- Opening the email link verifies the email and creates a server-side session.
- Magic links expire after 15 minutes and can only be used once.
- Session cookies are HttpOnly, Secure, and SameSite=Lax.
- Email verification confirms account identity only; it does not confirm a third-party Premium subscription.

## Database

The active Neon project is the new Jostycoon database project. Its authentication tables are:
- `public.jostycoon_users`
- `public.jostycoon_magic_tokens`
- `public.jostycoon_sessions`

The schema is documented in `database/auth-schema.sql`. The same schema has been applied to the connected Neon branch. Neon Auth's managed `neon_auth` schema is not modified by this application.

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
| /api/amv2/send | POST | Create or find the email account and send a private Resend verification link |
| /api/amv2/verif | POST | Verify the one-time token and create a secure session cookie |
| /api/amv2/status | GET | Report whether Neon, Resend, app origin, and token secret are configured |
| /api/page | GET/HEAD | Serve HTML with dynamic Open Graph metadata |

The status endpoint checks configuration only. It does not prove that Resend has accepted a message or that a mailbox received it.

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

Run `npm test` and `npm run check`. These checks cover route validation, magic-token parsing, frontend wiring, and packaging. A successful build or configuration check does not prove real email delivery; test with an email address you control after Resend is configured.
