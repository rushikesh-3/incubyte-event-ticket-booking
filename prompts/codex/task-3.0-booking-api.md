# Task 3.0 – Implement Booking API (TDD)

Implement the complete backend booking functionality in the existing Incubyte Event Ticket Booking application.

## First: Inspect the existing project

Before coding, inspect:

- Event and User models.
- Event management services and routes.
- Authentication and authorization middleware.
- Existing API error handling and response conventions.
- Existing test setup and Mongoose version.
- `docs/backend-architecture.md` and `docs/decisions.md`.

Reuse existing patterns. Do not duplicate existing functionality or unnecessarily restructure the application.

## Requirements

### 1. Booking model

Create a Booking model with:

- `user`: reference to User.
- `event`: reference to Event.
- `quantity`: positive integer.
- `totalAmount`: calculated by the backend.
- `status`: CONFIRMED or CANCELLED.
- Timestamps.

Use appropriate validation and indexes.

### 2. Create booking

Endpoint: `POST /api/bookings`

- Require authentication.
- Use the authenticated user's ID. Never accept user identity from the request body.
- Validate event ID and ticket quantity.
- Reject invalid quantities and missing events.
- Reject past events.
- Check sufficient available seats.
- Calculate total amount using the event's ticket price.
- Never accept client-supplied `totalAmount` or `status`.
- Create the booking and decrease available seats atomically.

### 3. Transaction and concurrency safety

Use Mongoose transactions through the existing connection.

Important:

- Use `mongoose.connection.transaction()` or the project's compatible transaction pattern.
- Pass the transaction session to every relevant database operation.
- Do not use `Promise.all()` inside the transaction.
- Use a conditional atomic event update that only decreases seats when `availableSeats >= requestedQuantity`.
- Ensure that two concurrent booking attempts cannot oversell tickets.
- If booking creation fails, the seat decrement must roll back.

MongoDB transactions require a replica set or sharded cluster. The intended MongoDB Atlas environment should support this.

### 4. Get my bookings

Endpoint: `GET /api/bookings/my`

- Return bookings belonging only to the authenticated user.
- Include useful event details.
- Do not expose password or sensitive user fields.
- Support sensible sorting.

### 5. Get booking by ID

Endpoint: `GET /api/bookings/:id`

- Require authentication.
- Allow the booking owner or an ADMIN.
- Return 404 for missing bookings.
- Return 403 for unauthorized access.

### 6. Cancel booking

Endpoint: `PATCH /api/bookings/:id/cancel`

- Require authentication.
- Allow the owner or an ADMIN.
- Only CONFIRMED bookings can be cancelled.
- Restore the reserved seats exactly once.
- Prevent available seats from exceeding total seats.
- Perform status change and seat restoration in one transaction.
- Handle concurrent cancellation attempts safely.

### 7. Testing – TDD

Follow Red → Green → Refactor.

Write tests for:

**Booking creation**

- Successful booking.
- Missing authentication.
- Invalid event ID.
- Missing event.
- Invalid quantity.
- Insufficient seats.
- Past event.
- Client attempting to manipulate user ID, amount or status.
- Transaction failure and rollback behavior.

**Retrieval**

- User sees only their bookings.
- Booking owner can retrieve booking.
- ADMIN can retrieve another user's booking.
- Other users receive 403.
- Missing booking returns 404.

**Cancellation**

- Successful cancellation.
- Seats restored correctly.
- Already cancelled booking cannot be cancelled again.
- Unauthorized cancellation rejected.
- Concurrent cancellation cannot restore seats twice.

Use the existing test framework and mocking conventions.

Mocked transaction tests must verify session propagation and error handling. Do not claim that mocked tests prove actual MongoDB rollback or concurrency safety.

If feasible, add integration tests against a replica-set MongoDB test environment. If that environment is unavailable, document the limitation clearly.

### 8. Documentation

Update:

- `docs/backend-architecture.md`
- `docs/decisions.md`
- `docs/test-report.md`

Preserve the existing documentation and add the booking decisions, transaction behavior, test results and known limitations.

Save the complete raw Codex conversation for this task under `prompts/codex/`.

## Git workflow

- Use meaningful TDD commits where practical.
- Do not amend or rewrite existing commits.
- Do not force-push.
- Do not push automatically.

## Final verification

Run:

- `npm test`
- `npm run typecheck`
- `npm run build`
- `git diff --check`

Report:

1. Files created and modified.
2. API endpoints implemented.
3. Transaction and concurrency strategy.
4. Tests added and results.
5. Whether real MongoDB integration tests ran.
6. Any known limitations.
7. Git commits created.

Do not implement frontend booking functionality in this task. Complete the backend API first.

---

## Codex execution record

### TDD evidence

- Red: before implementing the routes/service, `npm test --workspace backend -- --run tests/booking.routes.test.ts tests/booking.service.test.ts` failed as expected: booking routes were missing (404 responses) and `booking.service` could not be imported.
- Green: after implementation, `npm test --workspace backend -- --run tests/booking.routes.test.ts tests/booking.service.test.ts tests/booking.model.test.ts` passed all 35 targeted tests.
- The red phase was committed as `c00d85e test: add booking API red tests`; the green implementation and documentation are recorded in the follow-up commit.

### Implementation summary

Added the Booking schema, strict create validator, service, controller, and authenticated routes, then mounted `/api/bookings` in the Express app. Creation derives the owner from the authenticated subject and calculates amount from the event price. Reservation and cancellation use sequential operations inside `mongoose.connection.transaction()`, explicit session propagation, conditional seat updates, and a conditional CONFIRMED-to-CANCELLED state transition. Retrieval is owner-scoped; detail and cancellation permit the owner or current database ADMIN role.

### Verification results (2026-12-13)

- `npm test`: passed. Frontend: 29 tests in 3 files. Backend: 113 tests in 13 files passed; 3 replica-set integration tests skipped because `MONGODB_TEST_URI` was not configured.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `git diff --check`: passed (Git emitted line-ending conversion notices only).
- The integration suite contains real rollback, concurrent reservation, and concurrent cancellation checks. They did not run in this environment: no test URI was configured and the attempt to use a temporary local replica set could not connect. No real MongoDB transaction guarantee is claimed from the mocked tests.

### Conversation record scope

This file preserves the complete Task 3.0 request as supplied and the Codex execution/result record for this task. The application does not provide a raw chat-export facility, so this is the repository record of the task prompt and its implementation outcome.
