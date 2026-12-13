# Event Ticket Booking System

An apprenticeship project for an event ticket booking system. The React frontend connects registration, login, event browsing, event details, ticket booking, booking history, and cancellation to the Express API. ADMIN users can list, create, edit, and delete events from the admin dashboard. Payment processing is not implemented.

## Requirements

- Node.js 20 or newer
- npm 10 or newer

## Setup

From the repository root, install workspace dependencies:

```sh
npm install
```

Start either application in a separate terminal:

```sh
npm run dev:frontend
npm run dev:backend
```

Run checks:

```sh
npm test
npm run test:coverage
npm run typecheck
npm run build
```

The backend health endpoint is available at `GET /api/health` on port 3000 by default. Set `PORT` to use another port.

During local development, the Vite frontend proxies `/api` requests to `http://localhost:3000`. Set `VITE_API_BASE_URL` in `frontend/.env` to use a different backend URL. For production, configure it to the deployed API base URL (including `/api`).

## Promote an existing user to ADMIN

Register the account normally through the application first. Public registration always assigns the `USER` role. Configure `MONGODB_URI` in the private root `.env` file, then run this command from the repository root with that account's email:

```sh
npm run promote-admin --workspace backend -- admin@example.com
```

The CLI normalizes the email and updates only the role of an existing account. It does not create users or run during server startup. After promotion, log out and log back in so the frontend session receives the updated role. Keep `.env` private and never commit database credentials.
