# DeployGuard Interview Guide

## 60-second introduction
DeployGuard is a MERN release management platform that assesses deployment risk, validates readiness and moves requests through an accountable approval workflow. It supports Developers and Reviewers, stores MongoDB audit history and gives teams a dashboard of deployment health.

## Two-minute explanation
The React frontend uses protected routes and TanStack Query. The Express API authenticates an HTTP-only JWT cookie, authorizes roles and ownership, and validates Zod request bodies. Mongoose owns schemas and indexes. A shared deterministic engine calculates a risk snapshot. Safety readiness is separate from the score. Deployment transitions are centralized and review decisions use conditional atomic updates.

## Important design answers
- **Why MongoDB?** It supports the document shape and embedded snapshot/history requirements while remaining straightforward for the assessment.
- **Why not calculate risk only in the frontend?** The backend independently recalculates it, so submitted and stored scores cannot be trusted from the client.
- **Why separate risk and readiness?** Low risk never replaces mandatory approval and safety checks.
- **How are concurrent approvals handled?** A conditional update matches both deployment ID and `PENDING_APPROVAL`; one reviewer wins and the loser receives 409 Conflict.
- **How are versions protected?** Successful deployments update only the matching environment version, preserving the deployment's previous version field.
- **How are CSV formulas protected?** Values beginning with `=`, `+`, `-` or `@` are prefixed with a quote apostrophe.
- **How are passwords protected?** bcrypt hashes are stored, excluded from normal queries and never returned by auth responses.

## Technical questions
1. What is MERN? MongoDB, Express, React and Node.js.
2. What is the main state machine? DRAFT through approval/execution/outcome states.
3. Why HTTP-only cookies? They reduce JavaScript access to authentication tokens.
4. Why Zod? It validates API input and protects route operations.
5. What is a risk snapshot? Stored engine output that preserves historical explanation.
6. What is a safety failure? A mandatory readiness rule that blocks submission.
7. How can low risk be rejected? Every deployment still requires reviewer approval.
8. What prevents duplicate active requests? Application, environment, target version and active statuses are checked.
9. What prevents two concurrent executions? A database existence check for another IN_PROGRESS deployment.
10. How do Reviewers approve? Server-side role authorization plus conditional status update.
11. How do Developers resubmit? Reopen rejected request to DRAFT, correct and submit.
12. What is the deployment identifier? A counter-generated readable DEP-xxxx value.
13. Why use counters? Avoid count-plus-one collisions.
14. What are indexes for? Fast lookups by status, application, environment, risk and date.
15. What is success rate? Successful completed deployments divided by successful plus failed completed attempts.
16. Why populate small fields? It avoids returning unnecessary user and application data.
17. How is invalid ObjectId handled? Zod route validation produces 422 or a structured error.
18. How is CORS configured? Explicit frontend origin allowlist with credentials.
19. How is rate limiting used? Authentication routes are rate limited.
20. Why React Context for auth? It centralizes current-user state and protected routing.
21. Why TanStack Query? It handles server state, caching and loading/error states.
22. How are charts handled? Recharts consumes MongoDB aggregation output.
23. What is React Hook Form used for? Structured client-side form state and validation patterns.
24. What is aggregation used for? Grouping trends and risk distributions.
25. What is the risk engine time complexity? O(k), where k is the fixed rule count.
26. What is the state transition complexity? O(1) from a fixed transition table.
27. How are activity logs secured? Ordinary routes do not update or delete them.
28. What is a known limitation? The application manually records outcomes instead of executing real deployments.
