# Neon + Resend + Vercel Environment Setup

This branch replaces Supabase Auth with Neon PostgreSQL for account data and Resend for private email verification. The website remains on the existing Vercel project.

## 1. Vercel project

- Project: `project-generator-am-premium-1tahun`
- Production domain: https://generator-am-premium-1tahun.vercel.app
- Callback path: `/auth/callback.html`

Do not create another Vercel project.

## 2. Neon database

A new Neon project has been created and connected to the existing Vercel project. Vercel's Neon integration supplies `DATABASE_URL` (and related Postgres variables) to Preview and Production.

The following application tables have already been created on the connected Neon branch:
- `public.jostycoon_users`
- `public.jostycoon_magic_tokens`
- `public.jostycoon_sessions`

The reproducible SQL is in `database/auth-schema.sql`. It does not alter Neon Auth's managed `neon_auth` schema.

## 3. Resend email sender

Resend must be configured with a sender address on a domain verified in the Resend account. The sender must be authorized to send mail from that domain.

Create a Resend API key and add it directly to Vercel as a Sensitive environment variable. Do not paste the key into chat, GitHub, source code, or a public document. If the email provider requires an adult account holder, have a parent or guardian manage that provider account.

## 4. Vercel environment variables

Open Vercel → project-generator-am-premium-1tahun → Settings → Environment Variables.

| Name | Type | Value |
|---|---|---|
| DATABASE_URL | Sensitive | Already supplied by the Neon integration |
| RESEND_API_KEY | Sensitive | API key created in Resend |
| MAIL_FROM | Plain | Example: `Jostycoon <no-reply@your-verified-domain>` |
| APP_BASE_URL | Plain | Production: `https://generator-am-premium-1tahun.vercel.app` |
| AUTH_TOKEN_SECRET | Sensitive | A random secret of at least 32 characters; already provisioned for the branch environments |

Add `RESEND_API_KEY` and `MAIL_FROM` to both Production and Preview if both environments will be tested. Keep the API key secret. The app origin and token secret have already been provisioned separately for Production and Preview.

## 5. Authentication behavior

1. Visitor enters an email in the existing Jostycoon form.
2. Backend creates the account record in Neon if it does not exist.
3. Resend emails a magic link; the link is not displayed in the website.
4. Visitor opens the link from their inbox.
5. The callback verifies the token, marks the email verified, and sets an HttpOnly session cookie.

Magic links expire after 15 minutes and are single-use. The API applies a basic per-email/per-IP request limit. The send endpoint returns a generic message to reduce account enumeration.

## 6. Verify configuration

Open:

`/api/amv2/status`

Expected after all environment variables are configured:
- `status: true`
- `provider: "neon-resend"`
- `providerConfigured: true`
- `databaseConfigured: true`
- `emailConfigured: true`
- `appConfigured: true`
- `secretConfigured: true`

This endpoint checks configuration only. It does not prove email delivery. Complete an actual signup test with an email address you control.

## 7. Deployment

The implementation is currently on branch `auth-neon-resend-signup` and has a successful Vercel Preview deployment. Production has not been replaced by this branch.

After Resend's API key and verified sender are configured and the email flow is tested, merge the branch to `main` and deploy Production. Do not remove old Supabase environment variables from Production until the new flow has been accepted and the Production deployment is ready.

## 8. Security notes

- Never commit `.env`, Resend API keys, database URLs, or token secrets.
- Verification tokens are stored only as HMAC hashes.
- Verification links are single-use and expire after 15 minutes.
- Session tokens are stored as hashes in Neon; the browser receives an HttpOnly, Secure, SameSite=Lax cookie.
- Email verification confirms account identity only; it does not confirm or grant any third-party Premium entitlement.
