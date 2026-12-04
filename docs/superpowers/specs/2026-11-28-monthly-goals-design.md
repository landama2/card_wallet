# Monthly Goals: Design Spec

Date: 2026-11-28
Status: approved 2026-12-03; implemented in `goals/`.

## Goal
A small standalone PWA for tracking monthly to-dos, mainly the conditions banks set for benefits
("make 5 card payments", "spend 3 000 Kč", "receive 20 000 Kč salary") plus ordinary checkbox tasks.
Each month starts fresh; past months stay as history.

## Decisions (from the user)
- **Standalone app**, in the new folder `goals/` of this repo. Same stack as `web/`: Vite + React + TypeScript + vite-plugin-pwa.
- **English UI**, amounts in **Kč** (CZK, formatted `5 000 Kč`).
- **Managed list of bank cards/accounts**, defined once and reused by goals.
- **Goal types:** count of payments, minimum spend, minimum deposit, checkbox.
- **Combined goals:** one goal can hold several conditions; it is met only when **all** are met.
- **Extras:** history of past months, end-of-month reminder (in-app banner only), one-off tasks, a benefit note on each goal.

## Data model
Stored in `localStorage` as one JSON document (key `goals.data`), following the `web/` pattern.

```ts
type Account = {
  id: number;
  name: string;            // "ČSOB Visa", "Air Bank account"
  bank?: string;           // "ČSOB"
  color?: string;          // tile/chip colour
  archived?: boolean;      // hidden from pickers, kept for history
};

type ConditionKind = 'count' | 'spend' | 'deposit' | 'check';

type Condition = {
  id: number;
  kind: ConditionKind;
  accountId?: number;      // required for count/spend/deposit, optional for check
  target?: number;         // count: number of payments; spend/deposit: amount in Kč; check: none
  label?: string;          // check: "Pay credit card bill in full"
};

type Goal = {
  id: number;
  title: string;           // "ČSOB: free account fee"
  benefit?: string;        // "Account fee waived (99 Kč)"
  conditions: Condition[]; // 1..n, all must be met
  recurring: boolean;      // false = one-off, only for `month`
  month?: string;          // one-off: 'YYYY-MM'; recurring: month it started
  endMonth?: string;       // recurring goal stopped (kept for history)
  order: number;
};

// One entry per logged event, so the user can see and undo what they logged.
type Entry = {
  id: number;
  month: string;           // 'YYYY-MM'
  conditionId: number;
  value: number;           // count: 1; spend/deposit: amount; check: 1 = done
  date: string;            // 'YYYY-MM-DD', local; a past month's entry gets its last day
};

type Data = { version: 1; accounts: Account[]; goals: Goal[]; entries: Entry[] };
```

Progress is always **derived** from entries, never stored:
- `count`: number of entries in the month, compared with the target
- `spend` / `deposit`: sum of the month's amounts, compared with the target
- `check`: whether any entry exists

A goal is *active in month M* if it is recurring with `month ≤ M` and (no `endMonth` or `M < endMonth`),
or it is one-off with `month == M`. Editing a recurring goal changes it for every month, past ones
included. That is acceptable for v1; history only shows met / not met.

## Screens (hash routes)
- **`#/month` (home): the current month.**
  - Header: "November 2026 · 3 days left", plus overall progress "4 / 6 goals met".
  - One card per goal: title, benefit note, and one row per condition with a progress bar
    ("3 / 5 payments · ČSOB Visa", "2 400 / 3 000 Kč").
  - Quick actions on each condition: **+1** (count), **+ amount** (a small numeric dialog) for spend/deposit, and a **checkbox** for check.
  - Tapping a condition opens its entries for the month, where each one can be deleted to undo it.
  - Arrows ‹ › to move between months. Past months can be edited, for late logging.
- **End-of-month banner:** in the last 5 days of the month, if any goal is not met:
  "3 days left: 2 goals behind" at the top, with those goals listed first. The app icon badge (Badging API, where the browser supports it) shows the number of goals behind.
- **`#/goals`: manage goals.** Add/edit/delete; type of goal (recurring or one-off for this month); conditions editor (add a condition: pick the type, the account and the target); benefit note; drag or arrows to reorder.
- **`#/accounts`: manage bank cards/accounts.** Name, bank, colour, archive.
- **`#/history`:** a grid with goals as rows and the last 12 months as columns, showing ✓ / ✗ / – (not active). Tap a cell to open that month.
- **`#/settings`:** JSON export, and import that **replaces** everything after a confirmation (no merge in v1).

Bottom tab bar: **Month · History · Goals · Accounts** (Settings sits behind a gear icon in the header).

## Examples it must handle
| Goal | Conditions | Benefit |
|---|---|---|
| ČSOB account free | count 5 × ČSOB Visa **and** deposit 15 000 Kč → ČSOB account | Fee waived |
| Air Bank cashback | spend 3 000 Kč × Air Bank debit | Higher cashback |
| Credit card | check "Pay statement in full" (Revolut CC) | No interest |
| One-off (Nov only) | check "Cancel unused card" | – |

## Deployment
GitHub Pages currently serves `web/dist`. The goals app builds with `base: './'` into `goals/dist`,
and the workflow copies that to `web/dist/goals/` before uploading. Its URL is `<pages-url>/goals/`.
It has its own manifest and service worker scope (`./`), so the user can install it as a separate app.
The workflow's `paths` filter adds `goals/**`.

## Out of scope (v1)
Push notifications, sync between devices, automatic import of bank transactions, linking to the wallet app,
and per-month snapshots of goal definitions.

## Testing
Unit tests (`tsx --test`, as in `web/`) for the pure logic: active goals per month, progress per condition type,
whether a combined goal is met, the end-of-month "behind" rule, and month arithmetic. Manual check in a desktop browser.

## Answers to the open questions (2026-12-03)
1. The "behind" window is the last **5 days** of the month, today included.
2. **No** minimum amount per payment: every logged payment counts.
3. **Calendar month** is enough for now.

## Notes from implementation
- Changing a condition's type gives it a new id, so entries logged under the old type no longer count. Removing a condition, or deleting a goal, deletes its entries.
- A recurring goal can be stopped after the current month (`endMonth` = next month) and resumed later; stopped and past one-off goals are listed under "Finished".
- History shows at most 12 months, never earlier than the first goal's start month.
- The app shares its origin with the wallet (same Pages site), so its `localStorage` keys are prefixed `goals.`; the wallet's backup does not include goals.
