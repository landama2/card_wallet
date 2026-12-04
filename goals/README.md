# Monthly Goals

A small installable web app (PWA) for monthly to-dos, mainly bank conditions such as
"5 payments with ČSOB Visa", "spend 3 000 Kč with Air Bank" or "receive 15 000 Kč salary".
Design: `docs/superpowers/specs/2026-11-28-monthly-goals-design.md`.

- `npm run dev`: local dev server
- `npm test`: unit tests for the logic in `src/logic.ts`
- `npm run build`: production build into `dist/`

Data stays in the browser's `localStorage` (key `goals.data`). Settings has JSON export/import.
Deployed with the wallet to GitHub Pages under `/goals/` (see `.github/workflows/deploy-pages.yml`).
