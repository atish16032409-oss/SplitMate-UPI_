# SplitMate UPI

## Stage 1 — Understand
For students and flatmates sharing rent, groceries, Wi-Fi and bills. Log expenses, split equally or by exact amounts, calculate net balances and settle with optional UPI links. No accounts, backend, or payment processing. Data stays in the browser; backups are user-controlled.

Handle uneven splits by distributing leftover paise in member order. Reject nonpositive totals, negative shares, duplicate members and mismatched custom totals. A payer may be outside the selected participants. Removing a member with expense history is disallowed. Settlement suggestions use deterministic greedy matching; this reduces transfers but does not guarantee the global minimum for every input.

Non-goals include bank integration, payment confirmation, multi-device sync, authentication and financial advice.

## Stage 2 — Plan
React + TypeScript + Vite + Tailwind. Domain calculations live in src/domain.ts, persistence and backup validation in src/storage.ts, UI in src/App.tsx. Store amounts as integer paise. Group members have id, name and optional upiId. Expenses have id, description, category, date, payerId, total and member shares. Persist a versioned state in localStorage.

Keep UI accessible with labelled controls, visible focus and responsive layouts. Use strict TypeScript, small pure functions, descriptive names and no committed personal data or credentials. Work on a feature branch such as feature/expense-form; use concise imperative commits. Run npm install, npm run lint, npm run typecheck, npm test and npm run build before merging. Commit the generated package-lock.json when dependencies are installed.

## Lifecycle
1. Understand — requirements above.
2. Plan — architecture above.
3. Build — implement domain, persistence and dashboard.
4. Test — run unit and component tests.
5. Review — check behavior, validation, accessibility and error handling.
6. Document — maintain README.md.
7. Ship — verify production build and Vercel configuration.
8. Automate — run checks in GitHub Actions on pushes and pull requests.
