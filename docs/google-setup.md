# Google setup

How the site is connected to Firebase and Google Drive. Nothing here is needed to use PsychDesk as a guest.

## Google setup

Public Firebase configuration is in firebase-config.js. Enable Google Authentication, authorize **sid964.github.io**, and publish firestore.rules in project **psystudy-e4854**.

Drive permission is separate from Firebase login:
1. Enable Google Drive API in the OAuth client's project.
2. Configure a Web application OAuth client and consent-screen/test-user settings.
3. Add **https://sid964.github.io** under **Authorized JavaScript origins**, without a path or trailing slash.
4. PsychDesk's public Drive OAuth Client ID is preconfigured centrally. Google sign-in requests the limited Drive permission; if the token expires, use **Reconnect Google Drive** in Settings.

An origin_mismatch error requires correcting that exact client in Google Cloud. Firebase's authorized-domain list is separate. The app requests only **drive.file** permission. Public Client IDs persist locally and follow account sync. No Drive access token or upload URL is saved in localStorage, Firestore or study backups. Verified short-lived tokens may stay in sessionStorage within the same browser tab until expiry; closing a tab, signing out, changing accounts, or token expiry can require a fresh Google authorization. Firebase SDK manages its separate persisted sign-in.

Gemini, Firebase AI Logic and reCAPTCHA App Check integration are removed from the website. Previously saved notes remain ordinary notes. Google Cloud products and billing settings are unchanged.

## Persistent Google Drive sign-in — optional Firebase backend

**Status:** The backend source is included, but is **disabled until deployed and configured**. Until then, existing short-lived Google Drive sign-in continues to work normally. Never commit a client secret or refresh token to this public GitHub repository.

### How it works

Google's browser-only access tokens expire and cannot renew without a user gesture. PsychDesk's optional Firebase Cloud Function uses Google's authorization-code flow and holds an encrypted refresh token for each verified Google-signed-in Firebase account. After Google grants offline access, the browser can request a new short-lived Drive token using its automatically renewed Firebase ID token. No cross-site cookies or frontend refresh tokens are necessary. The backend checks Firebase Google authentication, verified account email, exact allowed website origin and matching Google Drive identity before storing a grant. Refresh tokens are encrypted with AES-256-GCM, held separately from study data in Firestore, and never exposed to the browser. Disconnect deletes and revokes the server grant.

### Owner deployment checklist (required for persistent sign-in)

1. Confirm your Firebase project **psystudy-e4854** allows Cloud Functions deployments (Blaze billing may be required). The backend uses Node 22 and region **asia-south1**.
2. In Google Cloud, locate the OAuth Web Client ID already published in firebase-config.js. Confirm the same Google Cloud project, add **https://sid964.github.io** to Authorized JavaScript origins and enable the Google Drive API. Obtain its client **secret** privately.
3. Install Firebase CLI, sign in as the project owner, and select the project. From the repo root run:
   - npm install -g firebase-tools
   - firebase login
   - firebase use psystudy-e4854
4. Set two private Secret Manager values via CLI, without writing them to source code:
   - firebase functions:secrets:set GOOGLE_DRIVE_CLIENT_SECRET
   - firebase functions:secrets:set DRIVE_TOKEN_KEY
   Generate the second as a random 32-byte key encoded in base64 (for example, use a trusted local execution of openssl rand -base64 32). Do **not** paste either secret into ChatGPT, GitHub, or frontend JavaScript. Rotating the encryption key without re-encrypting stored grants requires users to reconnect. Disconnecting still removes a stored grant that the new key cannot open, but Google cannot be told: such a person can end the access under third-party connections in their Google Account.
5. **Deny browser/client reads and writes to Firestore collection psychdeskDriveGrants in your existing Firestore security rules.** Only the Firebase Admin server code should access these documents. Do not overwrite your existing study data rules.
6. Run: firebase deploy --only functions:drive-auth
7. After the function is deployed, in firebase-config.js set the exact public URL:
   window.PSYCHDESK_DRIVE_BACKEND_URL = 'https://asia-south1-psystudy-e4854.cloudfunctions.net/psychdeskDriveAuth';
   Then publish the updated GitHub Pages site. The URL itself is public configuration, not a credential. The client refuses to send Firebase ID tokens to any other backend address.
8. Sign in to PsychDesk and click **Connect Google Drive** once to authorize server-side Drive access. Refresh, close and reopen the site, and test Drive books and backups. The Google consent screen may still be needed if grants are revoked or expired.

**Important Google rule:** OAuth consent screens in External **Testing** mode generally issue seven-day refresh tokens for Google Drive scopes. Move the app to **In production** once Google requirements are met for long-lived authorization. Google's policies can still expire or revoke grants; truly permanent authorization cannot be guaranteed.

The existing hosted GitHub Pages app remains operational without backend setup. Firebase account sync, books, notes, backups and AMOLED styling remain unchanged. No private credentials should enter the public repository. This solution is deliberately staged for secure deployment by the owning Google/Firebase account.

### Tests

- Backend implementation: functions/index.js and functions/lib/oauth.js; tests: functions/tests/oauth.test.cjs.
- Browser bridge: drive-persistence.js; tests: tests/drive-persistence.test.cjs.
- Run node --test functions/tests/oauth.test.cjs tests/drive-persistence.test.cjs for targeted checks, and node --test tests/*.test.mjs for existing persistence checks.
