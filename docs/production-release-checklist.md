# FECA mobile production release

Run the automated gate from the repository root:

```bash
npm ci
npm run release:check
```

This gate requires zero TypeScript/ESLint warnings, passing tests, Expo Doctor
18/18, an explicit dependency-advisory policy, and successful iOS and Android
production exports.

## Dependency security policy

Expo SDK 54 remains in its critical-fix support window, but npm reports five
upstream advisories through Expo/Metro/configuration build tooling. The release
gate permits only those exact advisory IDs and fails if npm reports a new
advisory or any critical vulnerability.

Do not use `npm audit fix --force`: npm resolves the current report by applying
breaking Expo/React Native versions. An isolated SDK 57 evaluation passed
TypeScript, Expo Doctor and native exports, but requires Xcode 26 and exposed 65
new React hook/compiler lint failures. Migrate SDK 54 → 55 → 56 → 57 in a
dedicated change after those hook findings are corrected and native flows can
be revalidated.

## EAS production environment

Configure every variable in the EAS `production` environment before requesting
a store build:

```env
EXPO_PUBLIC_API_BASE_URL=https://api.feca.cc
EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID=...
EXPO_PUBLIC_GOOGLE_IOS_CLIENT_ID=...
EXPO_PUBLIC_GOOGLE_PLACES_API_KEY=...
EXPO_PUBLIC_TERMS_URL=https://...
EXPO_PUBLIC_PRIVACY_URL=https://...
```

`app.config.ts` rejects a production build if one is missing or if the API,
terms, or privacy URL is not valid HTTPS.

The Google Places key is embedded in the app by design. Restrict it in Google
Cloud to the iOS bundle ID `com.feca.app`, Android package
`com.feca.app`/signing certificate, and only the required APIs.

## External release gates

- `GET https://api.feca.cc/health/ready` returns 200 from the deployed release.
- Terms and Privacy URLs are public, final, and reviewed for the real legal
  owner/contact.
- Google OAuth production consent screen and iOS/Android credentials are live.
- APNs/FCM credentials are configured in EAS and a physical-device push test
  succeeds.
- Account creation, login, token refresh, logout, and in-app account deletion
  pass on physical iOS and Android devices.
- Store privacy declarations match the data the app actually collects:
  account identity, approximate/precise location, user content, social graph,
  saved places, reviews, and push tokens.
- A production build is promoted only after a preview build passes the main
  onboarding, Home, Search, Plans, review, Profile, offline, timeout, 401, 403,
  429, and 5xx scenarios.

## Build and submit

```bash
npx eas-cli build --profile production --platform all
npx eas-cli submit --profile production --platform ios
npx eas-cli submit --profile production --platform android
```

Do not build from a local `.env` that points to a temporary tunnel. EAS
environment variables are the release source of truth.
