# Generator AM Prem Jostycoon V1.12

## Midnight Navy Liquid Glass Edition

The original Jostycoon V1.12 project structure, visual design, background image, ambient audio, world clock, and speaker control are preserved. Authentication is being moved to Supabase Auth. Vercel continues to host the site and serverless API routes.

## Authentication flow

- Existing-user email magic-link sign-in is handled by Supabase Auth.
- Vercel API routes send and verify Supabase Auth requests.
- The callback page stores the returned session with the Supabase JavaScript client.
- The frontend receives only the Supabase Project URL and publishable key.
- No service_role key is used by the frontend or required by this integration.
- Email verification confirms account identity only; it does not confirm a third-party Premium subscription.

## Android / Termux local setup

1. Extract the project ZIP.
2. Open the project folder in Acode.
3. Install Node.js 18 or later in Termux.
4. Install Vercel CLI: npm install -g vercel
5. Add the three Supabase environment variables listed in VERCEL-ENV-SETUP.md to the local shell or Vercel environment.
6. Run vercel dev --listen 0.0.0.0:3000.
7. Open http://localhost:3000.

## Supabase setup

Provisioned project: `jostycoon-am-generator` (ref `zoeofianujiplvhegqzv`, region `ap-southeast-1`). The `public.profiles` table and its Row Level Security policies have been applied to this project.

The three Production environment variables are already installed in the connected Vercel project. Before testing email sign-in, configure Supabase Authentication → URL Configuration with the Production Site URL and the exact `/auth/callback.html` redirect shown in `VERCEL-ENV-SETUP.md`, and ensure the email provider is enabled. Then redeploy Production and test using an email account you control.

Detailed steps: VERCEL-ENV-SETUP.md.

## Vercel API routes

| Endpoint | Method | Purpose |
|---|---|---|
| /api/amv2/send | POST | Request a Supabase email magic link for an existing account |
| /api/amv2/verif | POST | Verify a pasted Supabase token link and return a session |
| /api/amv2/status | GET | Check presence and format of Supabase configuration |
| /api/supabase/config | GET | Return the public Project URL and publishable key to the same-origin frontend |
| /api/page | GET/HEAD | Serve HTML with dynamic Open Graph metadata |

The status endpoint does not perform a live authentication request. A successful status response is not proof that email delivery or SMTP is working.

## Environment variables

Required:
- SUPABASE_URL
- SUPABASE_PUBLISHABLE_KEY
- SUPABASE_REDIRECT_URL

Optional:
- OG_ALLOWED_HOSTS

See .env.example for placeholder values. Do not commit real .env files or private keys.

## Database security

The included profiles migration enables Row Level Security. The policies restrict each authenticated user to their own profile row. Apply the migration in the Supabase project before building profile features.

## Audio and interface

- Original assets/yuki-background.jpg and assets/yuki-ambient.mp3 are retained.
- Music continues to attempt autoplay and loop; browser policies may require a user gesture.
- Speaker ON/OFF reflects actual playback. OFF displays one diagonal slash.
- Midnight Navy Liquid Glass styling and responsive layout are retained.

## Tests

Run npm test and npm run check. Tests use mocked Supabase responses and do not prove that a real Supabase project, email delivery, SMTP provider, or production login is working. Real authentication must be tested after project creation and environment configuration.
