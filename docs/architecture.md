# DeployGuard Architecture

DeployGuard uses a separate React frontend and Express backend with MongoDB. Controllers are HTTP-facing route modules; risk and state behavior is isolated in shared and backend service modules. Mongoose models own persistence validation.

## Database relationships
- User 1 -> many Applications (owner)
- User 1 -> many Deployments (requestedBy)
- Application 1 -> many Deployments
- Deployment contains immutable risk snapshots and mutable status history
- Activity logs reference actors, applications and deployments
- Notifications reference a recipient and optional deployment

Atomic deployment identifiers use the `Counter` collection.

## Security
Passwords are bcrypt hashed. JWTs are stored in HTTP-only cookies. Public registration always creates a Developer. Reviewer accounts are provisioned only by seed or controlled provisioning. Protected routes authenticate and authorize server-side. Resource ownership is checked for developer operations.

## Concurrency
Review decisions use conditional `findOneAndUpdate` with `status: PENDING_APPROVAL`, preventing simultaneous reviewers from overwriting each other. Deployment execution checks prevent multiple in-progress deployments for one application/environment.
