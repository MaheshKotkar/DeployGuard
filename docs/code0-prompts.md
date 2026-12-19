# Code0 Prompt Guide

1. `Review server/src/models/*.js for required fields, indexes and relationship correctness. Do not change credentials or expose secrets.`
2. `Review shared/risk/riskEngine.js against all scoring weights and direct boundary-test requirements. Explain every suggested change.`
3. `Inspect the deployment authorization and state transition routes. Check role authorization, ownership and conditional concurrency updates.`
4. `Debug the most recent failing application test or build error from the actual terminal output. Propose the smallest verified fix.`
5. `Review critical tests and refactor only repeated setup or unclear assertions. Preserve behavior and run the relevant test command.`
