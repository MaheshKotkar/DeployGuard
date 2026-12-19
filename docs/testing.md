# Testing

## Automated coverage
- Unit tests: risk points, semver major upgrades, boundaries and state transitions
- Integration tests: registration, login, duplicate email, protected route access
- Frontend tests: role-specific login, application validation, deployment submission form, reviewer remarks dialog, and Approval Center behavior

## Commands
```bash
npm test --prefix server
npm test --prefix client
npm run build --prefix client
```

## Previous baseline results
Executed on 2026-12-19, before the UI redesign:
- Backend: 3 suites passed, 17 tests passed.
- Frontend: 5 test files passed, 10 tests passed.
- Frontend production build: passed; Vite completed successfully.
- Vite reports a bundle-size advisory for the unoptimized 880 KB JavaScript bundle.
- Seed script: passed against local MongoDB; 30 demo deployment patterns and 5 applications were created or retained.
- Backend health endpoint: passed with HTTP 200.
- Demo login: passed with `developer1@deployguard.demo`.
- Authenticated dashboard summary: passed and returned seeded MongoDB metrics.
- Frontend Vite server: passed with HTTP 200 on http://localhost:5173.
- Application API integration workflow: passed create (201), duplicate slug (409 with field message), blank name (422), invalid repository URL (422), no-result search (0 results), edit (200), and re-fetch persistence.
- Live Atlas workflow: database ping passed; seeding completed; the application QA record was archived after verification. Reviewer search returned `Payment Gateway Service`. Developer application results remain owner-scoped by design.
- Frontend application tests: duplicate-slug feedback, empty-name validation, and invalid-URL feedback are covered.
- Deployment submission tests: production readiness failures are returned as actionable messages; the frontend displays backend errors and validates required checks before sending.
- Planned deployment dates from `datetime-local` inputs are converted to ISO timestamps before API submission.
- Approval remarks and rejection reasons use styled in-app dialogs; approvals are persisted in review history and displayed on deployment details. Both dialog and approval API tests pass.
- Approval Center rejection success is covered to ensure it closes the dialog and does not also trigger an error notification.

## UI redesign verification
Executed on 2026-12-19:
- Frontend: 5 test files passed, 10 tests passed.
- Frontend production build: passed.
- Browser smoke check: the frontend loaded and the redesigned login form rendered with accessible Email and Password labels.
- Backend regression attempt: 2 suites passed; the API integration suite's `beforeAll` timed out while `mongodb-memory-server` was downloading its first MongoDB 8.3.16 binary (about 882 MB). No backend files were changed for the redesign; rerun the suite after the binary is available locally.
- Build advisory: Vite reports a JavaScript bundle above 500 KB; this redesign did not add dependencies or change bundle-splitting behavior.

## Reviewer access verification
Executed on 2026-12-19:
- Frontend: 6 test files passed, 13 tests passed, including reviewer-role routing and role-mismatch session cleanup.
- Backend risk/state tests: 2 suites passed, 11 tests passed.
- Frontend production build: passed.
- MongoDB connection and ping: passed.
- Reviewer provisioning: the configured reviewer account was updated by the operator-only seed command and successfully signed in at `/reviewer-login`.
- Public registration continues to create Developer accounts only; there is no Reviewer registration form.
