# Known Limitations
- No real cloud deployment execution; all outcomes are manually recorded.
- Transactions require MongoDB replica-set infrastructure in production; the current workflow uses conditional updates where a transaction is not available.
- WebSockets and external email providers are not integrated.
- No public Vercel/Render hosting URL or walkthrough video is linked yet; live application and Code0 evidence screenshots are committed in `screenshots/`.
- Seed data is demonstration-only and requires a locally configured `DEMO_USER_PASSWORD` (12+ characters) in the ignored `server/.env`.
- MongoDB Memory Server may need a network or cached binary available for backend integration tests.
- Code0 per-task runs stopped at OpenRouter's free-tier daily quota (`51/50`); findings from the completed architecture analysis were independently verified and tested directly (see `docs/code0-usage.md`).
