# Task 7.0 — Admin Event Management Frontend

Implement the Admin Event Management UI using the existing project architecture and conventions.

## First inspect

- Existing AdminDashboard and frontend routing.
- AuthContext and ProtectedRoute.
- Backend event routes, validators, controllers, and API response formats.
- Existing frontend API utilities, components, and tests.

Do not assume response formats. Verify them from the code.

## Requirements

1. **Admin event listing**
   - Display events with title, date, venue, ticket price, total seats, and available seats.
   - Include loading, error, and empty states.
2. **Create event**
   - Provide a form for title, description, venue, event date, ticket price, and total seats.
   - Validate inputs.
   - Send the request to the existing backend API.
   - Do not allow the frontend to set available seats.
3. **Edit event**
   - Populate the form with existing event details.
   - Submit updates through the existing PATCH endpoint.
   - Handle validation and API errors.
4. **Delete event**
   - Ask for confirmation before deletion.
   - Use the existing DELETE endpoint.
   - Refresh the event list after successful deletion.
5. **Authorization**
   - Keep the dashboard ADMIN-only.
   - Rely on backend authorization as the final security boundary.
6. **UI and testing**
   - Use the existing Tailwind styling.
   - Keep the interface responsive.
   - Add tests for listing, create, edit, delete, loading, errors and unauthorized access.
   - Use mocked API responses according to existing test conventions.
7. **Documentation**
   - Update README.md if the implemented functionality changes its feature list.
   - Update docs/test-report.md with actual test results.
   - Save the task prompt and execution summary in prompts/codex/task-7.0-admin-event-management.md.
8. **Verification**
   - Run npm test, npm run typecheck, npm run build, and git diff --check.
   - Report exact results and any limitations.

## Constraints

- Do not modify backend functionality unless an actual incompatibility makes it necessary.
- Do not implement payment functionality.
- Do not claim live database or end-to-end verification.
- Do not create commits, push, or amend existing commits.
- Do not overwrite unrelated changes.
- Keep the implementation consistent with existing code and UI conventions.

---

## Execution summary

### Implementation

Replaced the admin dashboard placeholder with event listing, a shared create/edit form, and confirmed deletion. The list uses `GET /api/events` and the backend `{ events }` shape. Create sends `POST /api/events`; edit sends `PATCH /api/events/:id`; both consume the existing `{ event }` response. Delete calls `DELETE /api/events/:id` and refreshes the list. Form payloads contain only title, description, venue, eventDate, ticketPrice, and totalSeats; `availableSeats` remains backend-controlled. Existing `ProtectedRoute` remains ADMIN-only. A 401 clears the session and returns the user to login with the intended route preserved; other API errors are shown in the page.

### TDD and tests

- Red: initial `npm test --workspace frontend -- --run tests/admin.test.jsx` had 9 failing tests and one passing role redirect case while the page was still the placeholder.
- Green: targeted `npm test --workspace frontend -- --run tests/admin.test.jsx` passed 11 tests covering list, form validation, successful create/edit/delete, delete cancellation, loading/empty/API errors, role guard, and expired-session redirection.
- All frontend API tests use mocked fetch responses. No live database or backend integration was claimed.

### Final verification

Final full-suite, typecheck, build, and whitespace-check results:

- `npm test`: passed. Frontend: 50 tests across 5 files. Backend: 113 tests across 13 files passed; 3 MongoDB replica-set integration tests skipped because `MONGODB_TEST_URI` was not configured.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `git diff --check`: passed (Git printed line-ending conversion notices only).
- Live backend/database integration was not run. This task's frontend tests used mocked fetch responses.

### Changes and commits

README feature description and `docs/test-report.md` were updated. No backend code changed. No commit was created and nothing was pushed, as required.
