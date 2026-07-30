# FECA Mobile

FECA is a mobile product for discovering places, saving recommendations,
publishing reviews and diaries, and coordinating plans with friends.

This repository contains the Expo/React Native client. The production API lives
in the separate `feca-backend` repository.

## Status

The application is in pre-release hardening. TypeScript, lint, unit tests, Expo
Doctor, dependency policy, and iOS/Android production exports are automated.
Store release still requires the external checks documented in
[the production checklist](./docs/production-release-checklist.md).

## Stack

- Expo SDK 54 and React Native
- Expo Router
- TypeScript
- Native Google sign-in
- Expo Notifications
- Vitest and ESLint

## Requirements

- Node.js 22 or newer
- npm
- Xcode for local iOS builds
- Android Studio for local Android builds
- A reachable FECA backend

## Local setup

```bash
git clone https://github.com/gianlucafarias/feca-app.git
cd feca-app
npm ci
cp .env.example .env
npx expo start
```

Fill the required values described in [`.env.example`](./.env.example).
Never commit `.env`, signing credentials, service-account files, or native
provisioning profiles.

Google sign-in and push notifications require a native development build; they
do not provide a representative production test in Expo Go:

```bash
npx expo run:ios
# or
npx expo run:android
```

## Quality gates

```bash
npm run typecheck
npm run lint -- --max-warnings=0
npm test
npm run release:check
```

`release:check` runs the complete gate and creates production exports for both
mobile platforms.

## Project structure

```text
app/          Expo Router screens and navigation
components/   Reusable product and UI components
hooks/        Client-side flows and integrations
lib/          API clients, domain helpers, and storage
providers/    Authentication and application state
theme/        FECA design tokens
docs/         API contracts, architecture, and release runbooks
```

## Documentation

- [Design system](./DESIGN.md)
- [Production release checklist](./docs/production-release-checklist.md)
- [Backend API contract](./docs/backend-api-contract.md)
- [Places integration](./docs/places-backend.md)
- [Social/auth architecture](./docs/social-auth-architecture.md)
- [Expo push setup](./docs/expo-push-setup.md)

## Security

See [SECURITY.md](./SECURITY.md). Do not report vulnerabilities or leaked
credentials in a public issue.

## Contributing

See [CONTRIBUTING.md](./CONTRIBUTING.md).

## License

Copyright © 2026 Gianluca Palmier. All rights reserved. See
[LICENSE](./LICENSE). Public source visibility does not grant permission to
copy, redistribute, or create derivative works.
