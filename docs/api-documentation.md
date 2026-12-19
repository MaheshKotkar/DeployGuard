# DeployGuard API

All API routes use `/api/v1` and return:

```json
{ "success": true, "message": "Example", "data": {} }
```

Errors use:

```json
{ "success": false, "message": "Validation failed", "errors": [] }
```

Authentication is an HTTP-only cookie or optional Bearer token for supported API clients.

## Core endpoints
| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/auth/register` | Public Developer registration |
| POST | `/auth/login` | Login |
| POST | `/auth/logout` | Logout |
| GET | `/auth/me` | Current user |
| POST | `/applications` | Create application |
| GET | `/applications` | List authorized applications |
| POST | `/deployments` | Create draft |
| POST | `/deployments/:id/submit` | Submit/revalidate |
| POST | `/deployments/:id/approve` | Reviewer approval |
| POST | `/deployments/:id/reject` | Reviewer rejection |
| POST | `/deployments/:id/start` | Record execution start |
| POST | `/deployments/:id/complete` | Record success/failure |
| POST | `/deployments/:id/rollback` | Record rollback |
| POST | `/risk/preview` | Stateless risk preview |
| GET | `/dashboard/summary` | Dashboard metrics |
| GET | `/activity-logs` | Activity timeline |
| GET | `/reports/deployments/csv` | Authorized CSV export |
