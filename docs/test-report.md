# Test report

This file records results from commands actually run against the project.

## Latest run

- Date: 2026-12-13
- Frontend tests: `npm test` passed — 29 tests across 3 files.
- Backend tests: `npm test` passed — 113 tests across 13 files; 3 replica-set integration tests were skipped because `MONGODB_TEST_URI` was not configured.
- Backend type check: `npm run typecheck` passed.
- Frontend production build: `npm run build` passed.
- Whitespace validation: `git diff --check` passed.
- Booking integration limitation: the tests for real transaction rollback, concurrent seat reservation, and concurrent cancellation require an isolated replica-set URI. They were not run, so the mocked tests do not establish real MongoDB rollback or concurrency behavior. The local execution environment could not connect to a temporary replica set.
- Notes: Frontend tests use mocked fetch responses. No live application backend or database was used in the frontend tests.
