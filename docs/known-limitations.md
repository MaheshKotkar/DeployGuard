# Known Limitations
- No real cloud deployment execution; all outcomes are manually recorded.
- Transactions require MongoDB replica-set infrastructure in production; the current workflow uses conditional updates where a transaction is not available.
- WebSockets and external email providers are not integrated.
- No public deployment hosting or screenshot evidence is included until verified.
- Seed data is demonstration-only and uses a fixed fictional password.
- MongoDB Memory Server may need a network or cached binary available for backend integration tests.
- Atlas connection was not verified from this workspace; configure a rotated credential in the ignored `server/.env` and run the seed script locally.
