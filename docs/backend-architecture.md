# Backend architecture

This document describes the backend structure for the assessment project. The backend includes User registration and login, JWT authentication and role authorization, administrator-managed event CRUD with public event reads, and authenticated ticket booking and cancellation.

## Current backend snapshot

- `src/app.ts` assembles the Express app and mounts health, authentication, event, and booking routes; `src/server.ts` loads root environment settings, validates JWT configuration, connects to MongoDB, and starts the listener only after both validation and connection succeed.
- `src/middleware/authenticate.ts` verifies bearer tokens and attaches the verified subject to a typed optional Express request property. `src/middleware/authorize.ts` checks the user's current role from MongoDB for routes that require role restrictions.
- `src/models/user.model.ts`, `src/controllers/auth.controller.ts`, `src/services/auth.service.ts`, `src/routes/auth.routes.ts`, `src/validators/auth.validator.ts`, and `src/middleware/error-handler.ts` implement registration and login. Event model, validator, service, controller, and routes implement event management.
- `src/config/` contains database connection setup; `src/utils/` contains the API error type.
- `tests/` contains health, database connection, User and Booking schema, authentication, authorization, event, and booking tests. Booking transaction unit tests use mocked models and sessions; replica-set integration tests are opt-in through `MONGODB_TEST_URI`.
- Other future-use folders remain placeholders until their responsibilities are needed.
- `backend/package.json`, `tsconfig.json`, and `vitest.config.ts` provide the workspace scripts and TypeScript/test configuration.

## Request and response flow

For a normal API request, the intended flow is:

1. **Routes** map an HTTP method and path to the handlers for that endpoint.
2. **Middleware** runs shared request concerns, such as parsing JSON, attaching a request identifier, or checking authentication when a route requires it.
3. **Validation** checks that the request body, path parameters, and query parameters have the required shape and acceptable values.
4. **Controllers** read the validated request data, call the relevant service, and translate the result into an HTTP status and response body.
5. **Services** apply application and business rules and coordinate the required data operations.
6. **Models/database** represent persisted records and perform database operations through Mongoose.
7. The result returns through the controller as a JSON response. Errors are passed to centralized error middleware, which formats the response consistently.

Not every request needs every layer. For example, the health endpoint does not need validation, a service, or a database model.

## Folder responsibilities

| Folder | Responsibility |
| --- | --- |
| `config/` | Read and validate application configuration, including environment variables and later database settings. |
| `models/` | Define Mongoose schemas and models for persisted entities when database work begins. |
| `controllers/` | Handle HTTP-specific input and output: call services, choose status codes, and send response bodies. |
| `services/` | Implement application rules and coordinate data access. Keep Express request and response objects out of this layer. |
| `routes/` | Declare endpoint paths, methods, middleware order, and controller handlers. |
| `middleware/` | Implement request-wide or route-level cross-cutting behavior, such as authentication, authorization, not-found handling, and centralized error handling. |
| `validators/` | Define and run validation for request bodies, route parameters, and query parameters before controller logic runs. |
| `utils/` | Hold small, shared helpers that do not have a more appropriate domain or layer. Keep this folder small and avoid using it as a catch-all. |
| `tests/` | Hold backend tests, organized by the behavior or layer being tested. Tests should exercise the exported Express app without starting the HTTP listener. |

`app.ts` assembles and exports the Express application. `server.ts` loads configuration, connects to the database, and opens the HTTP listener only after connection succeeds.

## Separation of responsibilities

- **Routes and controllers:** routes describe which handler receives an HTTP request and in what middleware order. Controllers implement the HTTP boundary: they extract validated values and write the response. Routes should not contain business rules.
- **Controllers and services:** controllers know about Express and HTTP status codes. Services know about application rules and operations. Keeping services independent of Express makes the rules easier to reuse and test.
- **Services and models:** services decide what the application should do; models describe and persist data. Models should not decide API response formats or contain unrelated request handling.
- **Middleware and validators:** middleware handles shared request processing or policy checks, such as authentication and role authorization. Validators check whether endpoint input meets that endpoint's data requirements. A validator should not authenticate a user, and authorization middleware should not replace input validation.

## JWT authentication middleware

Routes that require a signed-in user can add `authenticate` before their controller. It accepts a Bearer token, verifies its signature and expiration with the validated JWT secret, requires a non-empty string `sub`, and attaches that verified value as `request.authenticatedUser.id`. Authentication failures use the standard 401 error response; JWT library errors and token values are not exposed or logged.

Verification is stateless and does not query MongoDB. This keeps middleware fast and avoids coupling authorization identity to a database round trip. A deleted user may continue to use an already-issued token until it expires; revocation or account-status checks would require a later explicit design, such as token revocation or an account lookup. Registration and login remain public.

## Role-based authorization middleware

Routes that need role restrictions run `authenticate` first, then `authorizeRoles(...roles)`. The authorization middleware uses only `request.authenticatedUser.id` from the verified token context and queries `User.findById(id).select('role')` for the current database role. A missing request identity or deleted user returns 401; a role outside the allowed set returns 403. Database errors pass to the centralized error handler. The middleware does not trust role values in client input or JWT claims.

This adds one database lookup to each role-protected request, but role changes take effect immediately and authorization does not depend on stale role claims in an access token.

## Error handling

Errors will use one public response shape:

```json
{
  "error": {
    "code": "SOME_ERROR_CODE",
    "message": "Human-readable message"
  }
}
```

Controllers and services will report expected failures through typed or otherwise clearly identifiable application errors, such as a validation failure or a missing resource. Route handlers will pass unexpected errors to Express's `next(error)` mechanism. A final centralized error-handling middleware, registered after the routes in `app.ts`, will map known errors to appropriate HTTP statuses and the JSON shape above. Unknown errors will receive a generic 500 response; implementation details and stack traces will be logged server-side, not returned to clients. A not-found handler will return a consistent 404 response for unmatched routes.

Error codes will be stable identifiers for clients; messages are for people and should not expose secrets, database details, or stack traces. The exact error class and logging mechanism can stay simple until implementation requires them.

## Configuration and environment variables

Configuration comes from environment variables. The server loads the root `.env` file before validation; the database connector checks `MONGODB_URI`, while the authentication configuration validates `JWT_SECRET` and `JWT_EXPIRES_IN` before the server opens its listener. `PORT` configures the HTTP listener.

A root `.env.example` lists `MONGODB_URI`, `PORT`, `JWT_SECRET`, and `JWT_EXPIRES_IN`. The JWT secret must be at least 32 characters and generated with a cryptographically secure random generator; the example leaves its value blank. Expiration accepts only a positive integer followed by `m`, `h`, or `d`, such as `15m`, `1h`, or `1d`. Local `.env` files remain ignored by Git. Production secrets must be supplied through the deployment environment, never committed to the repository.

## Testing strategy

- **Controllers:** unit-test HTTP behavior with services replaced by small test doubles. Check status codes, response shape, and error forwarding without a database.
- **Services:** unit-test business rules and failure cases. Persistence integration tests should use a separate test database rather than production data.
- **API endpoints:** use Supertest against the exported Express `app`, as the health test already does. This verifies routing, middleware, validation, controllers, and response formatting without binding a port. Authentication and authorization tests use small test-only protected apps; public registration and login remain mounted without authentication middleware.
- **Database-dependent behavior:** use an isolated test database with a test-only connection string, reset or clean the relevant collections between tests, and avoid production data and production credentials. Tests should not require MongoDB Atlas. Registration currently uses an isolated model fake that simulates MongoDB's duplicate-key rejection for concurrency tests; login tests use an isolated user-query fake and verify JWTs with the test secret. These tests do not verify a live database connection or index build. A real database integration test remains future work.

Booking service unit tests mock models and the Mongoose transaction wrapper. They verify session propagation, conditional update predicates, and failure propagation; they do not prove that MongoDB rolled back a transaction or protected against actual concurrent writes. `booking.integration.test.ts` runs real rollback and concurrency checks only when `MONGODB_TEST_URI` points at an isolated replica set. Standalone MongoDB does not support multi-document transactions.

Test setup and teardown will own database connections when database tests are introduced; `server.ts` will not be imported by endpoint tests.

## Registration implementation and future authentication

The public registration flow is implemented as follows:

1. A registration route applies request validation and then calls its controller.
2. The controller passes the validated email and password to an authentication service.
3. The service normalizes the email, checks for an existing account, hashes the password with bcryptjs, and asks the user model to save the account with role `USER`.
4. The controller returns a success status and a safe user representation. Passwords and password hashes are never returned.

Login validates the email and password, explicitly selects the hidden password hash for the credential query, and compares the submitted password with bcryptjs. On success, it issues a signed JWT whose `sub` is the user ID and whose expiration comes from the validated `JWT_EXPIRES_IN`; the signing key comes from validated `JWT_SECRET`. The server validates both settings after loading dotenv and before connecting to MongoDB or opening the listener. Neither setting contains a committed production secret. Token refresh remains future work.

Protected routes use authentication middleware to verify the bearer token and attach the verified identity to the request context. Role-based authorization checks the user's current database role before the controller runs. Authentication and role checks do not replace request validation.

Before extending authentication, the project should settle token refresh and client storage behavior. Password recovery and email verification remain separate future features.

## Event management flow

Event listing and detail routes are public. Creating, updating, and deleting events run `authenticate`, then `authorizeRoles(ADMIN)`, then request validation, and finally the controller. The event service owns CRUD operations, rejects malformed MongoDB ObjectIds, and maps missing records to a consistent 404. The model validates persisted values and timestamps each record. On creation the service sets `availableSeats` from `totalSeats`; the validator rejects that field in client input. Event updates accept only supplied editable fields.

Event APIs return `{ events: [...] }` for listing and `{ event: ... }` for single-resource operations. Creation returns 201, updates return 200, and deletion returns 204. Expected input, ID, and missing-resource errors use the common API error response; unexpected persistence failures flow to centralized error handling.

## Booking API and transaction flow

Booking routes require `authenticate`; the user ID always comes from `request.authenticatedUser.id`. The create validator accepts only `eventId` and a positive integer `quantity`, so client-supplied user identity, amount, or status is rejected. The service calculates `totalAmount` from the event's current price and stores new bookings as `CONFIRMED`.

`POST /api/bookings` runs sequentially inside `mongoose.connection.transaction()`: it reads the event with the transaction session, rejects missing or past events, conditionally decrements seats only when `availableSeats >= quantity`, then creates the booking with the same session. A failed booking insert throws out of the callback so the transaction wrapper aborts the seat update. Session options are passed explicitly on each database operation; transaction parallelism is not used.

`GET /api/bookings/my` filters by the authenticated user ID, populates only useful event fields, and sorts newest first. `GET /api/bookings/:id` and `PATCH /api/bookings/:id/cancel` allow the owner or the user's current database role `ADMIN`; the role check uses the User model rather than a role supplied in the token or request. Password fields are not populated.

Cancellation reads and changes the booking inside one transaction. The status update filters for `CONFIRMED`; only after it succeeds does a conditional Event update restore the quantity. Its `$expr` predicate prevents `availableSeats` from exceeding `totalSeats`. If either step fails, the callback throws and the transaction aborts. The status predicate plus transaction retry behavior prevents a second concurrent cancellation from restoring the same seats again.

The booking endpoints return `{ booking }` for create, detail, and cancel operations, and `{ bookings }` for the current user's list. Create returns 201; reads and cancellation return 200. Insufficient seats and cancellation conflicts use 409 API errors. Real rollback and concurrency guarantees still require verification against a replica-set or sharded MongoDB deployment; mocked tests alone cannot establish those guarantees.
