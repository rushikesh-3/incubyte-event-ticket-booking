# Task 5.0 – Implement Frontend Booking Flow

The backend Booking API is now implemented.

Implement the complete frontend booking journey using the existing React + Vite + JavaScript + Tailwind CSS architecture.

## First inspect

Review:

- Existing AuthContext and API client.
- EventsPage and EventDetailsPage.
- MyBookingsPage.
- ProtectedRoute and admin authorization.
- Backend booking routes, validators, response formats and error handling.
- Existing frontend tests and component conventions.

Do not assume response formats. Read the actual backend implementation and match it.

## Requirements

### 1. Event Details – Booking

Add a booking interface to the event details page.

- Display available seats and ticket price.
- Allow authenticated users to select ticket quantity.
- Quantity must be a positive integer.
- Do not allow quantity above currently available seats.
- Display the calculated total amount in INR.
- Add a Book Tickets button.
- Submit to `POST /api/bookings`.
- Send only the required event ID and quantity; never send user ID, total amount or booking status.
- Show loading and error states.
- Prevent duplicate submissions.
- On success, show confirmation and navigate to My Bookings or the booking details page.

Unauthenticated users should be redirected to login and returned to the event after successful login.

### 2. My Bookings page

Connect MyBookingsPage to `GET /api/bookings/my`.

Display:

- Event title.
- Event date and venue.
- Ticket quantity.
- Total amount.
- Booking status.
- Booking date.

Provide loading, error and empty states.

### 3. Booking cancellation

- Show Cancel Booking only for CONFIRMED bookings.
- Call `PATCH /api/bookings/:id/cancel`.
- Prevent repeated cancellation requests.
- Update the UI after successful cancellation.
- Display useful error messages.

### 4. Booking details

If appropriate to the existing routing structure, provide a booking details view using `GET /api/bookings/:id`.

Respect the backend's ownership and ADMIN authorization behavior.

### 5. UI quality

- Maintain consistent styling with the existing application.
- Make pages responsive.
- Format dates and INR amounts consistently.
- Provide accessible labels and button states.
- Do not introduce unnecessary UI libraries.

### 6. Tests – TDD

Write tests for:

- Quantity selection and total calculation.
- Successful booking.
- Unauthenticated booking redirect.
- Insufficient seats and backend errors.
- Loading and duplicate submission prevention.
- My Bookings loading, success, empty and error states.
- Successful cancellation.
- Cancellation errors and repeated-click prevention.

Mock API responses using the existing test conventions.

### 7. Documentation

Update `docs/test-report.md` and save the complete task prompt and execution record in `prompts/codex/`.

Do not claim live backend integration tests if only mocked frontend tests were executed.

### 8. Verification

Run:

- `npm test`
- `npm run typecheck`
- `npm run build`
- `git diff --check`

Do not push automatically. Do not amend previous commits. Report changed files, tests, known limitations and commits created.

Do not implement payment gateway functionality. Payment processing is outside this task.

---

## Codex execution record

### TDD evidence

- Red: `npm test --workspace frontend -- --run tests/bookings.test.jsx` failed as expected before implementation: the new tests could not find the quantity input, booking controls, or live booking list and cancellation UI. The original red run reported all 9 initial tests failing.
- Green: after implementation and refinement of the error-state test, the targeted run passed all 10 booking tests.
- The red tests were committed as `9635419 test: add frontend booking flow tests`.

### Implementation summary

Added quantity selection and INR total calculation to event details. Authenticated users submit only `{ eventId, quantity }` to `POST /api/bookings`; unauthenticated users are sent to login with the event route preserved by the existing protected-route/login behavior. Success navigates to My Bookings with a confirmation notice. My Bookings loads `{ bookings }`, displays event/date/venue/quantity/amount/status/booking date, and allows cancellation for confirmed bookings only. Cancellation updates the local status while preserving populated event data from the list response. Requests show loading and useful errors; submitting controls prevent duplicate requests. No booking detail page was added because the existing route structure does not need one for this flow.

### Verification results (2026-12-13)

- `npm test`: passed. Frontend: 39 tests across 4 files. Backend: 113 tests across 13 files passed; 3 replica-set integration tests skipped because `MONGODB_TEST_URI` was not configured.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `git diff --check`: passed (Git emitted line-ending conversion notices only).
- Frontend requests were verified with mocked fetch responses. No live backend or database integration test was run for Task 5.0.

### Conversation record scope

This file preserves the complete Task 5.0 request and the implementation/verification record. A raw chat-export facility was unavailable; this is the repository task record.
