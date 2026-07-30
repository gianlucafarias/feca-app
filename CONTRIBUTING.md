# Contributing

FECA is currently maintained as a focused product repository. Bug reports and
small, scoped pull requests are welcome. Discuss substantial product or
architecture changes before implementing them.

## Development workflow

1. Use Node.js 22 or newer.
2. Install the lockfile exactly with `npm ci`.
3. Copy `.env.example` to `.env` and use development credentials.
4. Keep secrets, native signing files, and personal data out of commits.
5. Add or update tests for behavior changes.
6. Run `npm run release:check` before opening a pull request.

Pull requests should explain the user impact, implementation boundary,
verification performed, and any release or migration considerations.
