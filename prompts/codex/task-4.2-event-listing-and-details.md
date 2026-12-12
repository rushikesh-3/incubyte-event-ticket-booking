# Task 4.2: Integrate Event Listing and Event Details

## User request

Connect the existing React Events and Event Details pages to the completed backend Event API.

### First inspect

Review the existing frontend pages, API client, authentication context, backend event routes, event model and actual API response structures.

Do not assume response formats. Match the existing backend implementation.

### Requirements

1. Events page:
   - Fetch events from GET `/api/events`.
   - Display title, description, date, venue, ticket price and available seats.
   - Show loading, error and empty states.
   - Add a View Details link for each event.
   - Do not use hardcoded or fabricated events.
2. Event Details page:
   - Read event ID from route parameters.
   - Fetch GET `/api/events/:id`.
   - Display complete event information.
   - Handle invalid IDs and unavailable events.
   - Show available seats clearly.
3. UI:
   - Maintain the existing responsive Tailwind design.
   - Use reusable components where appropriate.
   - Display prices in INR.
   - Format event dates clearly.
   - Do not implement booking functionality yet.
4. Testing:
   - Events load successfully.
   - Empty event list.
   - API error handling.
   - Event details load successfully.
   - Invalid or missing event.
   - Navigation between listing and details.
   - Loading states.
5. Verification:
   - `npm test`
   - `npm run typecheck`
   - `npm run build`

Update README if needed. Do not modify backend code or implement booking/payment functionality in this task.

## Codex final result

Implemented event listing and event details using the backend's actual `{ events }` and `{ event }` response formats. Both pages show loading and backend error states; the listing also shows an empty state. Event cards and details display date, venue, price in INR, and seat availability. “View details” navigates to the event ID route.

Added a reusable event card and formatting utilities. No backend files changed; booking and payment functionality remain out of scope. Frontend tests mock API responses and do not connect to a live backend.

Verification at completion: `npm test` passed (29 frontend tests and 78 backend tests), `npm run typecheck` passed, and `npm run build` passed.
