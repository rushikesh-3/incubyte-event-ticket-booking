# Task 6.0 – End-to-End Integration and Application Verification

The core Event Ticket Booking application is implemented.

Before adding optional features, verify the complete application using the actual backend and MongoDB Atlas.

## Step 1: Inspect the project

Inspect:

- README and environment examples.
- Backend startup and MongoDB connection.
- Authentication and authorization.
- Event management APIs.
- Booking APIs and transactions.
- Frontend API configuration.
- Existing test reports and documentation.

Do not expose or print secrets from `.env`.

## Step 2: Verify MongoDB configuration

Check whether a valid MongoDB replica-set connection is configured.

The application requires transaction support for booking creation and cancellation.

If `MONGODB_TEST_URI` is not configured:

- Do not invent one.
- Do not print database credentials.
- Document the exact configuration required.
- Do not claim replica-set integration tests passed.

## Step 3: Run the application

Verify that:

- Backend starts successfully.
- Frontend starts successfully.
- Database connection succeeds.
- Frontend can reach the backend.
- Authentication works against the real backend.

## Step 4: Test the complete user journey

Using a test user and test data:

1. Register a user.
2. Log in.
3. Browse available events.
4. Open event details.
5. Book tickets.
6. Verify the booking appears in My Bookings.
7. Verify available seats decrease correctly.
8. Cancel the booking.
9. Verify status changes to CANCELLED.
10. Verify seats are restored exactly once.

Also test:

- Insufficient available seats.
- Unauthenticated booking attempts.
- Access to another user's booking.
- Repeated cancellation.
- ADMIN authorization.

## Step 5: Verify concurrency and transactions

If a replica-set test database is available, run the existing integration tests for:

- Transaction rollback.
- Concurrent booking attempts.
- Concurrent cancellation attempts.
- No overselling.
- No duplicate seat restoration.

Do not claim success if these tests cannot execute.

## Step 6: Inspect admin functionality

Determine whether the existing frontend provides:

- Admin event listing.
- Event creation.
- Event editing.
- Event deletion.

If missing, report it separately. Do not silently expand this task.

## Step 7: Final verification and documentation

Run:

- `npm test`
- `npm run typecheck`
- `npm run build`
- `git diff --check`

Update `docs/test-report.md` with actual results and any skipped tests.

Save the complete task prompt and execution record under `prompts/codex/`.

Do not modify unrelated code, add payment functionality, push commits, or rewrite Git history.

Report the exact tests and manual flows executed, what passed, what failed, and what could not be verified.

---

## Codex execution record

### Configuration and startup

- Inspected README, `.env.example`, backend server/database and JWT configuration, frontend API base URL and Vite proxy, authentication/event/booking routes, booking transaction service, test report, and admin page.
- Confirmed that root `.env` does not exist and process-level `MONGODB_URI`, `MONGODB_TEST_URI`, `PORT`, and `VITE_API_BASE_URL` are unset. No database URI or secret value was printed.
- `npm run start --workspace backend` failed safely with `JWT_SECRET is required.` A second probe used an ephemeral process-only test key and then failed with `MONGODB_URI is required`. The listener did not start; no Atlas connection was made.
- The frontend Vite server reported ready at `http://localhost:5173/`. An HTTP probe to localhost timed out in this execution environment. The `/api` proxy is configured for `http://localhost:3000`, but no backend was running, so frontend-to-backend reachability was not verified.

### Tests and manual flow

- `npm test`: passed; frontend 39 tests across 4 files, backend 113 tests across 13 files, and 3 replica-set integration tests skipped because `MONGODB_TEST_URI` was not configured.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `git diff --check`: passed.
- No live registration/login or end-to-end booking flow was run. No actual database connection, seat decrement/restoration, or live authorization behavior was tested. Frontend tests use mocked fetch, and backend transaction tests requiring MongoDB were skipped.
- Inspected the frontend admin dashboard: it is a placeholder; admin event listing/create/edit/delete controls are absent. Backend ADMIN-protected event CRUD routes exist.

### Required local configuration and scope

Use a private root `.env` with `MONGODB_URI` pointing to an Atlas replica-set or sharded transaction-capable cluster, `MONGODB_TEST_URI` pointing to a separate isolated replica-set test database, a cryptographically generated `JWT_SECRET` of at least 32 characters, `JWT_EXPIRES_IN` (for example `1h`), and optional `PORT=3000`. Default local Vite proxy expects port 3000. For a remote backend, configure `VITE_API_BASE_URL` in `frontend/.env` ending in `/api`. Keep all real credentials private. The provided `.env.example` uses standalone localhost MongoDB, which is not sufficient for transactions.

README's stale note claiming event browsing and bookings were not connected was corrected. No application code or database data changed, and no commits or pushes were made.

### Conversation record scope

This file preserves the complete Task 6.0 request and its execution record. A raw chat-export facility was not available.
