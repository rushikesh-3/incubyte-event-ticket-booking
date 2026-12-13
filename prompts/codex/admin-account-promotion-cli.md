# Admin Account Promotion CLI Task

We need to improve admin account setup in our Incubyte Event Ticket Booking application.

Current problem:
- Public registration creates users with the USER role.
- There is no convenient way to promote a registered user to ADMIN.
- Currently, we have to manually edit the role in MongoDB Atlas.
- We should not need to do this manually every time.

Implement a secure, one-time admin promotion mechanism.

Requirements:

1. Create a backend CLI script to promote an existing registered user to ADMIN using their email address.
2. The script must:
   - Connect to MongoDB using the existing database configuration.
   - Accept an email address as an argument.
   - Normalize the email (trim and lowercase).
   - Find the existing user.
   - Update only the role field to ADMIN.
   - Show a clear success or error message.
   - Close the MongoDB connection properly.
   - Never print passwords, JWT secrets, or MongoDB credentials.
3. Add a convenient npm script to run this command.
4. Security:
   - Do not allow public registration to assign ADMIN.
   - Do not add an unauthenticated admin registration endpoint.
   - Do not automatically promote the first registered user.
   - Do not change existing authentication or authorization behavior.
   - Do not automatically promote users during normal server startup.
5. Documentation:
   - Explain how to register an account and promote it to ADMIN.
   - Document the exact command to execute.
6. Testing:
   - Add tests for successful promotion, nonexistent email, invalid email input, and database errors where practical.
   - Follow our existing Vitest conventions.
7. Follow our assessment workflow:
   - TDD: Red → Green → Refactor.
   - Update relevant documentation and test report.
   - Preserve existing functionality.
   - Do not modify unrelated files.

Before implementation:
- Inspect the existing User model, database connection utility, package scripts, and test conventions.
- Explain your implementation plan.
- Then implement the task and report changed files, tests, and commands.

Do not create a new admin account automatically.

---

## Execution record

### Inspection and plan

The existing `User` model defaults roles to `USER` and supports `ADMIN`. The registration service explicitly writes `USER`; that behavior was preserved. `connectDatabase()` reads `MONGODB_URI` and avoids including URI contents in its errors. Backend tests use Vitest. I planned a small exported promotion function for testability and a CLI entry point guarded from normal server startup. The CLI loads the root `.env`, calls the existing connection helper, updates only the role field, and disconnects in a `finally` block. The npm script is scoped to the backend workspace.

### TDD evidence

- Red: `npm test --workspace backend -- --run tests/promote-admin.test.ts` failed because the promotion script module did not yet exist.
- Green: the same targeted command passed all 5 tests after implementation.

### Implementation

Added `backend/src/scripts/promote-admin.ts` and the backend `promote-admin` npm script. The CLI accepts an existing account email, trims and lowercases it, validates its shape, and uses `User.updateOne()` with a filter by normalized email and a `$set` containing only `role: ADMIN`. A zero `matchedCount` produces a clear not-found error. It always attempts to disconnect after database work, including when connecting or updating fails. CLI output allowlists safe validation/configuration messages and replaces unknown database errors with a generic message, preventing credentials or internal errors from being printed. It does not run during server startup and does not create users.

The exact command from the repository root is:

```sh
npm run promote-admin --workspace backend -- existing-user@example.com
```

After promotion, the user should log out and back in to refresh the role in the frontend session.

### Verification

Final verification:

- `npm test`: passed — frontend 50 tests; backend 118 passed and 3 replica-set integration tests skipped because `MONGODB_TEST_URI` was not configured.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `git diff --check`: passed (line-ending conversion notices only).
- One full test run concurrent with typecheck/build had a registration-test timeout; the standalone `npm test` rerun passed all suites. Typecheck initially caught a mock typing mismatch, which was fixed before the final passing run.
- `npm run promote-admin --workspace backend` without an email displayed usage and returned exit code 1 as expected.
- `npm run promote-admin --workspace backend -- not-an-email` returned exit code 1 with a safe validation message before attempting a database connection.

No real account was promoted; promotion tests mock the database utility and User model. No live database connection or account mutation was performed.
