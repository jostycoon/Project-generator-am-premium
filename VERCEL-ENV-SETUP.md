# Supabase + Vercel Environment Setup

This project uses Supabase Auth for email magic-link authentication and Supabase Postgres for user data. Vercel continues to host the website and API routes.

## 1. Vercel project

Use the existing Vercel project:
- Project: project-generator-am-premium-1tahun
- Production domain: https://generator-am-premium-1tahun.vercel.app
- Callback path: /auth/callback.html

Do not create a second Vercel project for this integration.

## 2. Create a Supabase project

1. Open https://supabase.com/dashboard.
2. Create a project named jostycoon-am-generator.
3. Select a region close to Indonesia, such as Southeast Asia (Singapore), if available.
4. Wait for the project to finish provisioning.
5. Open Project Settings → API Keys.
6. Copy the Project URL and the Publishable key (sb_publishable_...). The legacy anon key is also supported by the code.

Never use the service_role key in the browser or put it in GitHub. This integration does not need a service_role key.

## 3. Configure Supabase Auth URLs

In Supabase, open Authentication → URL Configuration.

Set Site URL to:
https://generator-am-premium-1tahun.vercel.app

Add this exact Redirect URL:
https://generator-am-premium-1tahun.vercel.app/auth/callback.html

If you use a custom production domain later, add its callback URL separately. Preview deployments need their own allowed redirect URLs if you intend to test magic links on Preview.

Email provider and magic-link sign-in must be enabled in Authentication settings. The application is configured to sign in existing users only (create_user: false); it will not create new accounts automatically.

## 4. Add Vercel Environment Variables

Open Vercel → project-generator-am-premium-1tahun → Settings → Environment Variables.

Add these three variables to Production. Add to Preview/Development only if those environments will be used.

| Name | Value |
|---|---|
| SUPABASE_URL | Project URL from Supabase, e.g. https://your-project-ref.supabase.co |
| SUPABASE_PUBLISHABLE_KEY | Publishable key beginning sb_publishable_ (or legacy anon key) |
| SUPABASE_REDIRECT_URL | https://generator-am-premium-1tahun.vercel.app/auth/callback.html |

The Project URL and publishable key are intentionally returned by the same-origin /api/supabase/config endpoint to the browser. They are not service secrets. Database security must be enforced with Row Level Security.

Do not add SUPABASE_SERVICE_ROLE_KEY. Do not commit .env files.

## 5. Apply the database migration

The repository includes:
supabase/migrations/202612220001_profiles.sql

Open Supabase → SQL Editor, paste the migration file, and run it once. It creates public.profiles with Row Level Security so each signed-in user can access only their own profile row.

The migration is also suitable for applying with the Supabase CLI. It has not been applied by this repository commit alone.

## 6. Redeploy Vercel

After adding the three variables:
1. Save the variables.
2. Open Deployments.
3. Redeploy the newest Production deployment, or push a new commit to main.
4. Wait until the deployment is Ready.

## 7. Verify

Open:
https://generator-am-premium-1tahun.vercel.app/api/amv2/status

Expected when all three values are present and correctly formatted:
- status: true
- provider: supabase
- providerConfigured: true
- sendConfigured: true
- verifyConfigured: true

This is a configuration check, not a live login test.

Then test with an email account you control:
1. Enter the existing email address in Jostycoon.
2. Press Kirim link.
3. Open the message and click the magic link in the same browser.
4. The callback page should finish login and return to /#console.
5. Alternatively, paste a complete Supabase verification URL into the manual verification field.

Supabase may rate-limit repeated email requests. Its default hosted email service is intended for testing and has sending limits; configure a custom SMTP provider in Supabase for reliable production delivery.

## 8. Existing provider variables

The old AUTH_SEND_ENDPOINT, AUTH_SEND_API_KEY, AUTH_VERIFY_ENDPOINT, AUTH_VERIFY_API_KEY, and AUTH_ALLOWED_HOSTS variables are no longer read by the new Supabase authentication routes. Keep them until Supabase login is verified, then remove them from Vercel and revoke any old provider credentials you no longer use.

## 9. Important security notes

- The browser receives only the Supabase Project URL and publishable key.
- Do not use service_role or secret keys in frontend code.
- Enable and retain Row Level Security on user tables.
- Email authentication does not grant or verify any third-party Premium subscription.
- Premium entitlement, if your app has a lawful entitlement system, must be checked independently by an authorized source.
