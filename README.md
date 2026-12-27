# SplitMate UPI

Shared expenses for students and flatmates. SplitMate records who paid, calculates each person's net balance and suggests transfers with optional UPI payment links. Everything runs in the browser.

## Features

- Create a group and add or remove members, with optional UPI IDs.
- Record dated expenses by category, using equal or exact-amount splits.
- Calculate balances in integer paise and simplify transfers with greedy matching.
- Open a recipient's UPI payment link or copy a settlement summary for WhatsApp.
- Switch between light and dark themes and export or import a JSON backup.
- Run unit and component tests with Vitest and React Testing Library.

## Architecture

| Path | Purpose |
| --- | --- |
| src/domain.ts | Money parsing, validation, balances and settlement calculations |
| src/storage.ts | Versioned backup validation and localStorage persistence |
| src/App.tsx | Dashboard, navigation and forms |
| src/style.css | Responsive styles and Tailwind utilities |
| src/*.test.ts and src/*.test.tsx | Unit and component tests |
| .github/workflows/ci.yml | Automated checks |

Amounts are stored as integer paise. Equal splits distribute remaining paise in participant order. Greedy matching settles the largest outstanding balances first. It reduces the number of transfers but does not guarantee a globally minimal count for every possible group.

## Local setup

Install Node.js 24 and npm, then run:

~~~sh
npm install
npm run dev
~~~

Open the local URL printed by Vite. Add members, then add an expense. The overview also offers an example group for exploring the interface.

## Checks

~~~sh
npm run lint
npm run typecheck
npm test
npm run build
npm run preview
~~~

The production files are written to `dist/`. GitHub Actions runs installation, lint, type checking, tests and the production build on pushes and pull requests.

## Deploy to Vercel

1. Push the project to a GitHub repository.
2. In Vercel, import the repository as a new project.
3. Select Vite, use `npm run build` as the build command and `dist` as the output directory.
4. Deploy and open the URL supplied by Vercel. The included `vercel.json` provides these build settings.

No environment variables or API keys are required. Deployment has not been performed from this workspace.

## Data and limitations

Data is stored in the current browser's localStorage. Clearing browser data removes it. Export a backup before switching devices or browsers. Backups contain group names, optional UPI IDs and expenses, so share them deliberately. Import replaces the current group after confirmation.

Payment links open a compatible UPI app when available. Verify the recipient and amount in that app before paying. SplitMate cannot confirm payments or synchronize between devices. To remove a member with expense history, first delete the related expenses.
