# DeployGuard

**Assess Risk. Approve Changes. Track Deployments.**

DeployGuard is a full-stack MERN deployment risk assessment and approval platform for development, staging, and production releases. It provides explainable deterministic risk scoring, mandatory pre-deployment safety checks, a role-based reviewer approval workflow, and persistent deployment history. It tracks and governs release readiness and outcomes — it does **not** execute cloud or infrastructure commands directly.

## Links
- **GitHub Repository (Public):** https://github.com/MaheshKotkar/DeployGuard
- **Live Screenshots:** Embedded below in the [Screenshots & Demonstration](#screenshots--demonstration) section ([`screenshots/`](screenshots/))
- **Hosted Demo / Video:** Not yet publicly deployed (deployment config is ready in [`render.yaml`](render.yaml) and [`client/vercel.json`](client/vercel.json)). Add your live Vercel/Render or walkthrough video URL here once published.

## Features and Functionality

### Core Platform
- **Public Landing Website & Shared Navbar:** Responsive landing page (`/`, or `/welcome` when signed in) featuring a hero section with 3D-tilt preview card, interactive `deployguard-risk-v1` risk simulator, features grid, 4-step workflow, About section, dark navy CTA band, and 4-column footer — sharing `PublicNavbar` across Landing, Login, Reviewer Login, and Register pages.
- **Authentication & Role-Based Access Control (RBAC):** JWT authentication via HTTP-only cookies with bcrypt password hashing and separate `DEVELOPER` and `REVIEWER` roles. Public registration creates Developer accounts only; Reviewer accounts are provisioned via an operator-only script.
- **Deterministic Risk Scoring (`deployguard-risk-v1`):** Backend-authoritative risk engine (`shared/risk/riskEngine.js`), exposed to the frontend via `POST /api/v1/risk/preview` and capping scores at `100` across `LOW`, `MEDIUM`, and `HIGH` levels.
- **State Machine & Concurrency Safety:** Enforced lifecycle transitions (`DRAFT` → `PENDING_APPROVAL` → `APPROVED`/`REJECTED` → `IN_PROGRESS` → `SUCCESSFUL`/`FAILED` → `ROLLED_BACK`, plus `CANCELLED` and `REJECTED` → `DRAFT`) with conditional `findOneAndUpdate` checks to prevent conflicting reviewer decisions.
- **Role-Based Notifications & Audit Trail:** MongoDB persistence for users, applications, deployments, atomic ID counters, activity logs, and live in-app notifications (`APPROVAL_REQUEST`, `APPROVED`, `REJECTED`, `CANCELLED`, `STATUS_UPDATE`, `OUTCOME`, `ROLLED_BACK`) with an interactive Bell popover, unread badge, All/Unread tabs, `Mark all read`, and vertical/horizontal scrolling.
- **Analytics, Filtering & Export:** Server-side search, filtering, sorting, deployment/risk charts, and authorized CSV export.
- **Responsive UI & Interactive Polish:** Light/dark theme toggle, global cursor spotlight and pointer ring (`CursorEffects`, auto-disabled on touch devices and reduced-motion), Framer Motion transitions, accessible dialogs, and mobile-friendly navigation.

### Developer Workflow
- Manage owned applications and environment version history.
- Create deployment requests with a live interactive risk preview and mandatory readiness checklist.
- Submit drafts for review, reopen rejected requests, cancel pending requests, record execution start/completion, and log rollbacks.

### Reviewer Workflow
- Dedicated reviewer sign-in flow (`/reviewer-login`).
- Workspace-wide visibility across applications, deployments, analytics, and activity logs.
- Approval Center queue with required remarks dialogs for approving or rejecting `PENDING_APPROVAL` requests.

## Technologies Used

| Layer | Technologies |
|---|---|
| **Frontend** | React 19, Vite 8, Tailwind CSS 3, React Router 7, TanStack Query 5, Axios, React Hook Form, Zod, Recharts 3, Framer Motion, Lucide React, Sonner |
| **Backend** | Node.js 20+, Express 5, Mongoose 9, Zod, JWT (`jsonwebtoken`), `bcryptjs`, `cookie-parser`, `cors`, `helmet`, `express-rate-limit`, `dotenv` |
| **Database** | MongoDB 6+ / MongoDB Atlas |
| **Testing & Tooling** | Jest 30, Babel Jest, Supertest, MongoDB Memory Server, Vitest 5, Testing Library, jsdom, Concurrently, Nodemon |
| **Deployment Config** | Vercel (`client/vercel.json` SPA rewrites), Render (`render.yaml` API blueprint) |

## Application Architecture

DeployGuard separates the React frontend (`client/`), Express REST API (`server/`), and shared deterministic risk module (`shared/`). Route modules handle HTTP validation and authorization, services manage state transitions and scoring, and Mongoose models enforce schema persistence.

### System Architecture

```mermaid
flowchart TB
  subgraph Users["Users"]
    Dev["Developer"]
    Rev["Reviewer"]
  end

  subgraph Client["Frontend - React 19 + Vite (client/)"]
    UI["Pages and Recharts UI"]
    AuthCtx["React Router + AuthContext"]
    ApiClient["Axios Client + TanStack Query"]
    UI --> AuthCtx
    UI --> ApiClient
  end

  subgraph Server["Backend API - Express 5 (server/)"]
    Sec["Security Layer (Helmet, CORS, Cookies, Rate Limit)"]
    AuthRoutes["Auth Routes (/api/v1/auth)"]
    Guard["JWT Cookie Auth + RBAC + Ownership"]
    ApiRoutes["API Routes (/api/v1/*)"]
    Err["Error Handler (Zod 422, Duplicate 409)"]
    Sec --> AuthRoutes
    Sec --> Guard
    Guard --> ApiRoutes
    AuthRoutes --> Err
    ApiRoutes --> Err
  end

  subgraph Domain["Domain Logic"]
    Risk["Risk Engine (shared/risk/riskEngine.js)"]
    State["State Service (stateService.js)"]
    Audit["Activity Helper (activity.js)"]
  end

  subgraph DB["MongoDB / Atlas (Mongoose 9)"]
    MUsers[("Users")]
    MApps[("Applications")]
    MDeps[("Deployments + Risk Snapshots")]
    MCount[("Counters")]
    MLogs[("ActivityLogs")]
    MNotif[("Notifications")]
  end

  Dev --> UI
  Rev --> UI
  ApiClient -->|"HTTPS / JSON + HTTP-only Cookie"| Sec

  ApiRoutes --> Risk
  ApiRoutes --> State
  ApiRoutes --> Audit

  AuthRoutes --> MUsers
  ApiRoutes --> MApps
  ApiRoutes --> MDeps
  ApiRoutes --> MCount
  ApiRoutes --> MNotif
  Audit --> MLogs

  classDef actor fill:#e0e7ff,stroke:#4f46e5,color:#1e1b4b,stroke-width:1.5px;
  classDef frontend fill:#ede9fe,stroke:#6d28d9,color:#2e1065,stroke-width:1.5px;
  classDef backend fill:#dbeafe,stroke:#2563eb,color:#172554,stroke-width:1.5px;
  classDef domain fill:#fef3c7,stroke:#d97706,color:#451a03,stroke-width:1.5px;
  classDef storage fill:#dcfce7,stroke:#16a34a,color:#052e16,stroke-width:1.5px;

  class Dev,Rev actor;
  class UI,AuthCtx,ApiClient frontend;
  class Sec,AuthRoutes,Guard,ApiRoutes,Err backend;
  class Risk,State,Audit domain;
  class MUsers,MApps,MDeps,MCount,MLogs,MNotif storage;
```

### Deployment Lifecycle State Machine

```mermaid
stateDiagram-v2
  [*] --> DRAFT : Developer creates draft

  DRAFT --> PENDING_APPROVAL : Submit (revalidates risk)
  DRAFT --> CANCELLED : Cancel

  PENDING_APPROVAL --> APPROVED : Reviewer approves (remarks)
  PENDING_APPROVAL --> REJECTED : Reviewer rejects (remarks)
  PENDING_APPROVAL --> CANCELLED : Cancel

  REJECTED --> DRAFT : Reopen and revise

  APPROVED --> IN_PROGRESS : Start execution
  APPROVED --> CANCELLED : Cancel

  IN_PROGRESS --> SUCCESSFUL : Record success
  IN_PROGRESS --> FAILED : Record failure

  FAILED --> ROLLED_BACK : Record rollback

  SUCCESSFUL --> [*]
  ROLLED_BACK --> [*]
  CANCELLED --> [*]

  note right of PENDING_APPROVAL
    Conditional findOneAndUpdate
    prevents conflicting decisions
  end note

  note right of IN_PROGRESS
    Only one active deployment
    per app and environment
  end note
```

### Project Structure

```text
DeployGuard/
├── client/                  # React 19 + Vite frontend
│   ├── src/components/      # PublicNavbar, NotificationBell, CursorEffects, ReviewRemarksDialog
│   ├── src/context/         # AuthContext (session & role management)
│   ├── src/pages/           # Landing, Login, Register, Dashboard, Deployments, Approvals, Analytics, etc.
│   ├── src/services/        # Axios API client
│   ├── src/tests/           # Vitest + Testing Library frontend tests
│   ├── src/utils/           # Deployment form validation & helpers
│   └── vercel.json          # SPA rewrite configuration for Vercel
├── server/                  # Express 5 + Mongoose backend
│   ├── src/middleware/      # JWT auth & role guards
│   ├── src/models/          # User, Application, Deployment, Counter, ActivityLog, Notification
│   ├── src/routes/          # Auth and API route handlers
│   ├── src/scripts/         # checkDatabase, seedReviewer, demo seed
│   ├── src/services/        # Deployment state transition service
│   ├── src/tests/           # Jest + Supertest + risk/state unit tests
│   └── src/utils/           # Activity logging helper
├── shared/risk/             # Shared deterministic riskEngine.js
├── docs/                    # Architecture, API, testing, Code0 & interview docs
├── screenshots/             # Captured application screenshots
├── render.yaml              # Render deployment blueprint for API
└── package.json             # Root scripts for dev, build, test, and seed
```

See [docs/architecture.md](docs/architecture.md) for database relationships, security design, and concurrency details.

## Risk Scoring Algorithm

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

Scores are capped at `100`: **LOW** (`0–30`), **MEDIUM** (`31–60`), and **HIGH** (`61–100`). These weights are application-defined heuristics, not statistically validated production failure predictions.

*Example:* production (`25`) + database changes (`20`) + missing backup (`15`) + missing rollback (`15`) = **75 (HIGH)**.

## Setup and Installation

### Prerequisites
- Node.js 20+
- npm
- MongoDB 6+ (local instance) **or** a MongoDB Atlas cluster

### Installation Steps
1. **Clone the repository**
   ```bash
   git clone https://github.com/MaheshKotkar/DeployGuard.git
   cd DeployGuard
   ```

2. **Install dependencies** (root, client, and server)
   ```bash
   npm install
   npm run install:all
   ```

3. **Configure environment variables**
   ```bash
   cp server/.env.example server/.env
   cp client/.env.example client/.env
   ```
   *(On Windows PowerShell, use `Copy-Item server/.env.example server/.env` and `Copy-Item client/.env.example client/.env`.)*

   Update `server/.env` with:
   - `MONGODB_URI` — local MongoDB URI or your MongoDB Atlas connection string (URL-encode special characters in the password).
   - `JWT_SECRET` — a long random secret.
   - `REVIEWER_NAME`, `REVIEWER_EMAIL`, and `REVIEWER_PASSWORD` (12–72 characters).
   - `DEMO_USER_PASSWORD` (12+ characters) if you plan to run the demo seed script.

   Never commit `.env` files. They are ignored by `.gitignore`.

4. **Verify database connectivity and seed accounts/data**
   ```bash
   npm run check-db --prefix server
   npm run seed:reviewer --prefix server
   npm run seed
   ```
   - `seed:reviewer` is operator-only and creates/rotates the configured Reviewer account.
   - `seed` requires an existing Reviewer and is disabled when `NODE_ENV=production`.

## Running the Application

Start both the backend API and frontend dev server concurrently:

```bash
npm run dev
```

- **Frontend:** http://localhost:5173
- **Reviewer Sign-In:** http://localhost:5173/reviewer-login
- **Backend API:** http://localhost:5000
- **Health Check:** http://localhost:5000/api/v1/health

### Demo Accounts
- **Developer 1:** `developer1@deployguard.demo`
- **Developer 2:** `developer2@deployguard.demo`
- **Reviewer:** `reviewer@deployguard.demo` (or your configured `REVIEWER_EMAIL`)
- Passwords are configured locally via `DEMO_USER_PASSWORD` and `REVIEWER_PASSWORD` in `server/.env` — no default shared passwords are hardcoded in the repository.

### Useful Commands
```bash
npm run dev                     # Run frontend + backend concurrently
npm run check-db --prefix server # Verify MongoDB connection and ping
npm run seed:reviewer --prefix server # Create or rotate Reviewer account
npm run seed                    # Seed demo applications and deployments
npm run build                   # Production Vite build (client/dist)
npm test                        # Run backend Jest unit & integration tests
npm test --prefix client        # Run frontend Vitest tests
```

## Screenshots & Demonstration

The screenshots below were captured from the live running DeployGuard application connected to MongoDB Atlas (using seeded workspace data).

### Public Landing Website
![DeployGuard landing page with navbar, hero section, 3D preview card, and metrics ribbon](screenshots/00-landing.png)

### Sign-In & Reviewer Access
| Developer Sign-In | Reviewer Sign-In |
|---|---|
| ![Developer sign-in screen with shared navbar](screenshots/01-login.png) | ![Reviewer sign-in screen with shared navbar](screenshots/02-reviewer-login.png) |

### Release Operations Dashboard
![DeployGuard dashboard with KPI cards, deployment activity chart, risk distribution donut chart, and recent deployments](screenshots/03-dashboard.png)

### In-App Notifications
![Interactive notification bell popover with unread badge, All and Unread tabs, and Mark all read](screenshots/08-notifications.png)

### Deployments Management
![Deployments list with search, environment, status, and risk level filters](screenshots/04-deployments.png)

### New Deployment Request (with Live Risk Preview)
![New deployment workflow form with step indicator and live risk assessment sidebar](screenshots/05-new-deployment.png)

### Approval Center
![Reviewer approval center queue](screenshots/06-approval-center.png)

### Analytics & CSV Reporting
![Analytics page with 30-day deployment trend chart, risk distribution, and CSV export button](screenshots/07-analytics.png)

## AI Development Experience (Code0)

We used **Code0 (CodeZero) by Frigga** inside VS Code (`OpenRouter · Auto (free)`, `asks first` mode) to perform a read-only architectural review of DeployGuard across frontend components, Express routes, services, middleware, Mongoose schemas, and the shared risk engine.

### Specific Tasks Completed with Code0
1. **Database schema & index review (`server/src/models/Deployment.js`):** Audited indexes and relationships; verified `requestedBy` already had `index: true` and added a compound `{ requestedBy: 1, createdAt: -1 }` index for sorted developer listings.
2. **Risk engine verification (`shared/risk/riskEngine.js`, `server/src/tests/risk.test.js`):** Confirmed `monitoringReady` and `codeReviewCompleted` are intentionally mandatory `422` readiness gates rather than score weights, and replaced a placeholder boundary test with real `MEDIUM` (`60`) and `HIGH` (`65`) assertions.
3. **Authorization, rate limiting & state transitions (`server/src/app.js`, `server/src/routes/api.routes.js`):** Verified `assertTransition` and atomic conditional `findOneAndUpdate` usage, added a general `/api/v1` rate limiter (`600` req / 15 min), fixed missing-application null checks, and wrapped `/reopen` in `try/catch`.
4. **Error handling & CSV export hardening (`server/src/app.js`, `server/src/routes/api.routes.js`):** Hardened duplicate-key `409` responses (`slug`, `email`, generic fallback) and expanded CSV formula-injection escaping to include `\t` and `\r`.
5. **Independent verification & testing:** Filtered out false positives reported by CodeZero (such as claimed N+1 reviewer queries and missing CSV quoting) using actual source inspection, then ran `npm test --prefix server` (**17/17 passed**) and `npm test --prefix client` (**13/13 passed**).

### Code0 Session Evidence
| Prompt Given to CodeZero | Summary of Recommendations |
|---|---|
| ![Genuine prompt sent to CodeZero](screenshots/code0-prompt.png) | ![Genuine CodeZero findings table](screenshots/code0-findings.png) |

Full verbatim prompt, per-finding disposition table, and test results are recorded in [docs/code0-usage.md](docs/code0-usage.md).

## Notifications Matrix

| Event | Recipients | Type |
|---|---|---|
| Deployment submitted (`DRAFT` → `PENDING_APPROVAL`) | All Reviewers | `APPROVAL_REQUEST` |
| Deployment approved | Requesting Developer | `APPROVED` |
| Deployment rejected | Requesting Developer | `REJECTED` |
| Pending or Approved deployment cancelled | All Reviewers | `CANCELLED` |
| Deployment execution started (`IN_PROGRESS`) | All Reviewers | `STATUS_UPDATE` |
| Deployment completed (`SUCCESSFUL` / `FAILED`) | Requesting Developer + all Reviewers | `OUTCOME` |
| Rollback recorded (`ROLLED_BACK`) | Requesting Developer + all Reviewers | `ROLLED_BACK` |

## API Summary
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`, `POST /api/v1/auth/logout`, `GET /api/v1/auth/me`
- Application CRUD and archive endpoints
- Deployment CRUD, `submit`, `approve`, `reject`, `reopen`, `cancel`, `start`, `complete`, and `rollback` endpoints
- `POST /api/v1/risk/preview`
- `GET /api/v1/notifications`, `PATCH /api/v1/notifications/:id/read`, `PATCH /api/v1/notifications/read-all`
- Dashboard summary, risk distribution, activity logs, and CSV export (`/api/v1/reports/deployments/csv`)

See [docs/api-documentation.md](docs/api-documentation.md) for response shapes and endpoint details.

## Testing
Backend unit tests cover risk scoring and state transitions; integration tests use Supertest and MongoDB Memory Server. Frontend tests use Vitest and Testing Library to cover role-specific login, application validation, deployment form checks, reviewer remarks dialogs, and Approval Center behavior.

Recorded execution results are documented in [docs/testing.md](docs/testing.md).

## Deployment
For **Vercel (frontend)** + **Render (backend)**:
- **Vercel:** Set root directory to `client`, build command `npm run build`, output directory `dist`, and `VITE_API_URL` to your Render API URL ending in `/api/v1`. SPA rewrites are configured in [`client/vercel.json`](client/vercel.json).
- **Render:** Use repository root (so the server can import `shared/risk/riskEngine.js`), build command `npm ci --prefix server`, start command `npm start --prefix server`, and health check `/api/v1/health`. Blueprint provided in [`render.yaml`](render.yaml).
- **Environment:** Set `NODE_ENV=production`, `MONGODB_URI`, a strong `JWT_SECRET`, and `CLIENT_ORIGIN` to the exact HTTPS Vercel origin. Provision production reviewers via `seed:reviewer` and do not run the demo seed script in production.
- **Cookies/CORS:** Production auth uses secure cross-origin cookies. Use exact credentialed CORS origins (a shared parent custom domain is recommended to avoid third-party cookie restrictions).

## Author
**Mahesh Ravindra Kotkar**
- GitHub: [@MaheshKotkar](https://github.com/MaheshKotkar)

## Documentation
- [Architecture](docs/architecture.md)
- [API documentation](docs/api-documentation.md)
- [Testing](docs/testing.md)
- [Code0 usage evidence template](docs/code0-usage.md)
- [Code0 prompt guide](docs/code0-prompts.md)
- [Known limitations](docs/known-limitations.md)
- [Interview guide](docs/interview-guide.md)
