# Architecture decisions

## Initial technology stack

- React and Vite provide the JavaScript frontend and development server.
- Tailwind CSS 3 provides utility styling with its PostCSS integration.
- Vitest and React Testing Library test the frontend in a jsdom environment.
- Node.js, Express, and TypeScript provide the backend API.
- Supertest exercises the Express app without opening a network port.
- MongoDB and Mongoose provide persistence; the backend connects before opening its HTTP listener.

## Initial architecture

- Frontend and backend are separate npm workspaces under one root package.
- The Express app is exported from `backend/src/app.ts`; only `server.ts` starts the listener. This keeps route tests isolated from the server lifecycle.
- The first API route is a lightweight health check and has no database dependency.
- Each workspace owns its test and coverage configuration so its tests can run independently.

## Registration decisions

- Use `bcryptjs` with work factor 12 for password hashing. Its pure JavaScript implementation avoids native addon build requirements in the Node.js and Windows development setup.
- Keep password hashes excluded from ordinary Mongoose queries and return only a safe user DTO from the registration service.
- Enforce email uniqueness with a MongoDB unique index. The service's existence check improves the common duplicate response, while handling duplicate-key errors from the index prevents concurrent requests from creating duplicate accounts.
- Public registration always assigns `USER`; role input from the request is discarded.
- Use `jsonwebtoken` to issue login tokens. `JWT_SECRET` and `JWT_EXPIRES_IN` are supplied through environment configuration; tokens use the user ID as `sub` and the configured expiration.
- Validate JWT configuration at startup: the secret must be at least 32 characters, and expiration must be a positive integer followed by `m`, `h`, or `d` (converted to numeric seconds for `jsonwebtoken`). Document generating the secret with a cryptographically secure random generator, but keep its value out of the repository.
- Verify access tokens statelessly in authentication middleware and use the verified JWT `sub` as the request identity without a MongoDB lookup. A deleted user's token remains usable until expiration; revocation and account-status checks are not included in this task.
- Fetch the current user role from MongoDB in role authorization middleware instead of trusting a role claim from the request or token. This adds a query to role-protected requests but makes database role changes effective immediately; a missing account is unauthorized.
- Keep event reads public and restrict event create, update, and delete operations to ADMIN using the existing authentication-then-authorization middleware order.
- Initialize `availableSeats` from `totalSeats` in the backend on event creation and reject client attempts to set it. Event updates accept only supplied editable fields. Booking now reserves seats with a conditional transaction update.
- Store bookings with User and Event references, a positive integer quantity, backend-calculated total, and `CONFIRMED`/`CANCELLED` status. Index booking history by `{ user, createdAt }` and event/status queries by `{ event, status }`; do not make user/event unique because a user may make multiple bookings.
- Derive booking ownership only from the authenticated JWT subject. Read ADMIN authorization from the current User record when a requester is not the booking owner.
- Use `mongoose.connection.transaction()` for booking creation and cancellation, explicitly passing the session to every query and write. Keep operations sequential. Seat reservation uses a conditional `$gte` decrement; cancellation conditionally transitions only CONFIRMED bookings and restores seats only if the total-capacity `$expr` remains satisfied.
- Mocked transaction tests verify session use, conditional filters, and error propagation, but do not represent successful MongoDB commits. Replica-set integration tests are opt-in with `MONGODB_TEST_URI`; run them only against an isolated test replica set. The current execution environment could not connect to its temporary local replica set, so no real rollback or concurrent-write result is claimed.
