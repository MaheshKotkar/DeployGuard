# DeployGuard

**Assess Risk. Approve Changes. Track Deployments.**

DeployGuard is a full-stack MERN deployment risk assessment and approval platform for development, staging and production releases. It provides deterministic risk scoring, mandatory pre-deployment checks, a reviewer approval workflow and persistent deployment history. It does not execute infrastructure or cloud commands.

## Key Features
- JWT cookie authentication with Developer and Reviewer roles
- Application and environment version management
- Explainable deterministic deployment risk scoring
- Interactive risk preview and mandatory safety checks
- Draft, approval, execution, failure and rollback state machine
- MongoDB persistence, activity logs and in-app notifications
- Server-side search, filtering, sorting and CSV export
- React dashboard with deployment and risk charts
- Responsive light/dark interface

## Tech Stack
React 19, Vite, Tailwind CSS, React Router, TanStack Query, Recharts, Framer Motion-ready component structure, Node.js, Express, MongoDB, Mongoose, Zod, Jest, Vitest and Supertest.

## Architecture

```mermaid
flowchart LR
  Browser[React UI] --> API[Express REST API]
  API --> Auth[JWT and Role Authorization]
  API --> Services[Risk and State Services]
  API --> Mongo[(MongoDB)]
  Services --> Mongo
```

```mermaid
stateDiagram-v2
  [*] --> DRAFT
  DRAFT --> PENDING_APPROVAL
  DRAFT --> CANCELLED
  PENDING_APPROVAL --> APPROVED
  PENDING_APPROVAL --> REJECTED
  PENDING_APPROVAL --> CANCELLED
  APPROVED --> IN_PROGRESS
  APPROVED --> CANCELLED
  IN_PROGRESS --> SUCCESSFUL
  IN_PROGRESS --> FAILED
  FAILED --> ROLLED_BACK
  REJECTED --> DRAFT
```

## Risk Algorithm

The backend is authoritative. The rule version is `deployguard-risk-v1`.

| Factor | Points |
|---|---:|
| Development | 0 |
| Staging | 10 |
| Production | 25 |
| Database schema changes | 20 |
| Automated testing incomplete | 20 |
| Database changes without backup | 15 |
| Rollback plan unavailable | 15 |
| Major semantic version upgrade | 5 |

Scores are capped at 100. LOW is 0-30, MEDIUM is 31-60 and HIGH is 61-100. These weights are application-defined heuristics, not scientifically validated production risk predictions.

Example: production (25) + database changes (20) + missing backup (15) + missing rollback (15) = 75, classified HIGH.

## Setup

Prerequisites: Node.js 20+, npm and MongoDB 6+ or MongoDB Atlas.

```bash
npm install
npm install --prefix client
npm install --prefix server
cp server/.env.example server/.env
cp client/.env.example client/.env
npm run seed:reviewer --prefix server
npm run seed
npm run dev
```

- Frontend: http://localhost:5173
- Backend: http://localhost:5000
- Health: http://localhost:5000/api/v1/health

Set `REVIEWER_NAME`, `REVIEWER_EMAIL` and a unique `REVIEWER_PASSWORD` (12-72 characters) in `server/.env`, then run `npm run seed:reviewer --prefix server` to create or rotate the configured Reviewer account. Set `DEMO_USER_PASSWORD` before running the demo seed against a fresh database. This is an operator-only seed command; public registration creates Developer accounts only. The demo seed script requires an existing Reviewer and is disabled when `NODE_ENV=production`.

Use MongoDB locally or set `MONGODB_URI` in `server/.env` to an Atlas connection string. URL-encode special characters in the database password. Create a database user restricted to the `deployguard` database and allowlist only trusted egress addresses in Atlas Network Access. Keep secrets in the ignored `.env` files; never commit them.

## Demo Accounts
- Developer: `developer1@deployguard.demo`
- Developer: `developer2@deployguard.demo`
- Reviewer: `reviewer@deployguard.demo`
- Passwords are configured locally; the seed scripts do not provide a shared default password.
- Reviewer sign-in: http://localhost:5173/reviewer-login

The reviewer account is provisioned by an administrator. There is no public reviewer-registration option.

## Commands
```bash
npm run dev
npm run check-db --prefix server
npm run seed
npm run build
npm test
npm test --prefix client
npm run lint --prefix server
```

## API Summary
- `POST /api/v1/auth/register|login|logout`
- `GET /api/v1/auth/me`
- Application CRUD and archive endpoints
- Deployment CRUD, submit, approve, reject, reopen, cancel, start, complete and rollback endpoints
- `POST /api/v1/risk/preview`
- Dashboard, activity, notification and CSV report endpoints

## Testing
Backend unit tests cover the risk engine and state transitions. Integration tests use MongoDB Memory Server where supported. Frontend tests cover login rendering and validation behavior.

Actual test results must be recorded after execution in [docs/testing.md](docs/testing.md).

## Deployment
For Vercel + Render:
- Vercel root directory: `client`; build command: `npm run build`; output directory: `dist`; set `VITE_API_URL` to the Render API URL ending in `/api/v1`.
- Render root directory: repository root, because the server imports the shared risk engine from `shared/`; build command: `npm ci --prefix server`; start command: `npm start --prefix server`; health check: `/api/v1/health`.
- Set Render `NODE_ENV=production`, `MONGODB_URI`, a unique strong `JWT_SECRET`, and `CLIENT_ORIGIN` to the exact HTTPS Vercel origin. Configure Vercel's SPA fallback for React Router deep links.
- Use trusted Atlas network access rules, and do not run the demo seed script in production. Provision a production Reviewer account through the operator-only reviewer seed command.
- Auth uses secure cross-origin cookies in production. Configure exact credentialed CORS origins; custom frontend/API domains under the same parent domain are recommended to avoid browser third-party-cookie restrictions.

## Author
Mahesh Ravindra Kotkar

## Documentation
- [Architecture](docs/architecture.md)
- [API documentation](docs/api-documentation.md)
- [Testing](docs/testing.md)
- [Code0 usage evidence template](docs/code0-usage.md)
- [Code0 prompt guide](docs/code0-prompts.md)
- [Known limitations](docs/known-limitations.md)
- [Interview guide](docs/interview-guide.md)
