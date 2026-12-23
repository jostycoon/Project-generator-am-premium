# Firebase Authentication + Neon + Vercel Setup

## 1. Firebase project

1. Open https://console.firebase.google.com/ and create or select the Jostycoon Firebase project.
2. Add a Web app and copy its public Web configuration.
3. In Authentication → Sign-in method, enable **Email/Password** and the **Email link (passwordless sign-in)** option.
4. In Authentication → Settings → Authorized domains, add the production host:
   `generator-am-premium-1tahun.vercel.app`.
5. After the Firebase Preview deployment is ready, add its exact Vercel branch alias to Authorized domains as well.

Firebase creates the user account automatically on first successful email-link sign-in when the provider is enabled. The app uses the default sender identity associated with the Jostycoon Firebase project. It must not impersonate another organization's sender domain.

## 2. Firebase Admin service account

Create a service account credential for the same Firebase project from Google Cloud/Firebase project settings. The JSON credential is private and must not be committed to GitHub, sent in chat, or included in a ZIP.

Add the full credential JSON directly to Vercel as a **Sensitive** environment variable named `FIREBASE_SERVICE_ACCOUNT_JSON`. Ensure the `project_id` in that credential matches `FIREBASE_PROJECT_ID`.

## 3. Neon database

The existing Neon project remains the storage layer for Jostycoon accounts, sessions, and verified subscription records. Apply:
- `database/firebase-auth-migration.sql` when upgrading an existing account table.
- `database/subscription-entitlements.sql` if the entitlement table has not already been created.

The Firebase migration is additive: it adds a Firebase UID column and unique index. It does not delete existing accounts or sessions.

## 4. Vercel environment variables

Open Vercel → project `project-generator-am-premium-1tahun` → Settings → Environment Variables.

| Name | Classification | Description |
|---|---|---|
| `DATABASE_URL` | Sensitive | Supplied by Neon integration |
| `APP_BASE_URL` | Plain | Exact public URL for the target environment |
| `AUTH_TOKEN_SECRET` | Sensitive | Random value of at least 32 characters |
| `FIREBASE_API_KEY` | Plain | From Firebase Web app config |
| `FIREBASE_AUTH_DOMAIN` | Plain | From Firebase Web app config |
| `FIREBASE_PROJECT_ID` | Plain | Firebase project ID |
| `FIREBASE_APP_ID` | Plain | From Firebase Web app config |
| `FIREBASE_SERVICE_ACCOUNT_JSON` | Sensitive | Full Firebase Admin service-account JSON |

Do not paste the service-account credential into chat or place it in GitHub. The Firebase Web configuration is intended for browser use; the Admin credential is not.

For Preview, configure the environment variables in the Preview scope and set `APP_BASE_URL` to the exact branch Preview URL. Production variables remain unchanged while testing Preview.

## 5. Authentication behavior

1. The user enters an email in the existing Jostycoon form.
2. Firebase sends a private Email Link to that email address.
3. The user opens the email link. Firebase completes email-link sign-in in the browser.
4. The browser sends the Firebase ID token to the backend.
5. Firebase Admin verifies the token and email status.
6. Neon links the Firebase UID to a Jostycoon account and creates a server-side session cookie.

The website does not render the magic link. The callback can ask the user to re-enter the email if the link is opened in another browser or device.

## 6. Check configuration

Open `/api/amv2/status` on the Preview URL. When configured, the response should report:
- `provider: "firebase-neon"`
- `providerConfigured: true`
- `databaseConfigured: true`
- `firebaseWebConfigured: true`
- `firebaseAdminConfigured: true`

These flags only indicate that configuration values are present. They do not prove that a test email was delivered or that the user's mailbox received it.

## 7. Deployment safety

- Keep this migration on the `firebase-email-link-migration` branch until Preview testing and real email-link sign-in both pass.
- Do not merge to `main` or deploy Production as part of this setup step.
- Do not remove old Production environment variables until the new login flow has been accepted and Production migration is explicitly planned.

## 8. Runtime

Firebase Admin SDK 14.x dependencies require Node.js 24.x in this deployment. Vercel supports Node.js 24.x for builds and Functions. The project sets its Node.js engine requirement accordingly.
