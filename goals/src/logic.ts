// Pure logic for the monthly goals app: data model, month arithmetic, derived progress.
// Nothing here touches the DOM or storage, so it is all unit-tested.

export type Account = { id: number; name: string; bank?: string; color?: string; archived?: boolean };

export type ConditionKind = 'count' | 'spend' | 'deposit' | 'check';

export type Condition = {
  id: number;
  kind: ConditionKind;
  accountId?: number; // required for count/spend/deposit, optional for check
  target?: number;    // count: payments; spend/deposit: Kč; check: unused
  label?: string;     // check: what to do
};

export type Goal = {
  id: number;
  title: string;
  benefit?: string;
  conditions: Condition[]; // all must be met
  recurring: boolean;
  month: string;           // one-off: its month; recurring: first month
  endMonth?: string;       // recurring: first month it is no longer active
  order: number;
};

export type Entry = { id: number; month: string; conditionId: number; value: number; date: string };

export type Data = { version: 1; accounts: Account[]; goals: Goal[]; entries: Entry[] };

export const EMPTY: Data = { version: 1, accounts: [], goals: [], entries: [] };

/** Days before the month ends (today included) when unmet goals count as "behind". */
export const BEHIND_DAYS = 5;

// ---------- months ('YYYY-MM') ----------

export const monthOf = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;

export function addMonths(m: string, n: number): string {
  const [y, mo] = m.split('-').map(Number);
  return monthOf(new Date(y!, mo! - 1 + n, 1));
}

export const isMonth = (s: string | null | undefined): s is string => !!s && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);

export function daysInMonth(m: string): number {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y!, mo!, 0).getDate();
}

/** Days left in the current month, today included (1 on the last day). */
export const daysLeft = (now: Date) => daysInMonth(monthOf(now)) - now.getDate() + 1;

export function monthLabel(m: string, short = false): string {
  const [y, mo] = m.split('-').map(Number);
  return new Date(y!, mo! - 1, 1).toLocaleDateString('en-GB', short ? { month: 'short' } : { month: 'long', year: 'numeric' });
}

// ---------- amounts ----------

export const formatKc = (n: number) => {
  const digits = Number.isInteger(n) ? 0 : 2;
  return n.toLocaleString('cs-CZ', { minimumFractionDigits: digits, maximumFractionDigits: digits }) + ' Kč';
};

// '1 250,50', '1250.5 Kč' -> 1250.5; null when it isn't a positive amount (max 2 decimals).
export function parseAmount(s: string): number | null {
  const t = s.replace(/\s|Kč|CZK/gi, '').replace(',', '.');
  if (!/^\d+(\.\d{1,2})?$/.test(t)) return null;
  const n = Number(t);
  return n > 0 ? n : null;
}

// ---------- goals and progress ----------

export function isActive(g: Goal, m: string): boolean {
  if (!g.recurring) return g.month === m;
  return g.month <= m && (!g.endMonth || m < g.endMonth);
}

export const activeGoals = (d: Data, m: string) =>
  d.goals.filter((g) => isActive(g, m)).sort((a, b) => a.order - b.order);

export const needsAccount = (k: ConditionKind) => k !== 'check';

/** How far a condition is in month `m`: `done` vs `target` (check: 0/1 of 1). */
export function progress(d: Data, c: Condition, m: string): { done: number; target: number; met: boolean } {
  const es = d.entries.filter((e) => e.conditionId === c.id && e.month === m);
  const done = c.kind === 'count' ? es.length : c.kind === 'check' ? (es.length ? 1 : 0) : es.reduce((s, e) => s + e.value, 0);
  const target = c.kind === 'check' ? 1 : (c.target ?? 0);
  return { done, target, met: done >= target };
}

export const goalMet = (d: Data, g: Goal, m: string) => g.conditions.every((c) => progress(d, c, m).met);

/** Behind = current month, inside the last BEHIND_DAYS days, and not met. */
export function behind(d: Data, m: string, now: Date): Goal[] {
  if (m !== monthOf(now) || daysLeft(now) > BEHIND_DAYS) return [];
  return activeGoals(d, m).filter((g) => !goalMet(d, g, m));
}

/** History cell: met, missed, or not active that month. */
export type Mark = 'met' | 'missed' | 'open' | 'none';
export function mark(d: Data, g: Goal, m: string, now: Date): Mark {
  if (!isActive(g, m)) return 'none';
  if (goalMet(d, g, m)) return 'met';
  return m >= monthOf(now) ? 'open' : 'missed';
}

export function conditionText(c: Condition, accounts: Account[]): string {
  const acc = accounts.find((a) => a.id === c.accountId)?.name ?? 'unknown account';
  switch (c.kind) {
    case 'count': return `${c.target} payments with ${acc}`;
    case 'spend': return `Spend ${formatKc(c.target ?? 0)} with ${acc}`;
    case 'deposit': return `Receive ${formatKc(c.target ?? 0)} to ${acc}`;
    case 'check': return c.label || 'Done';
  }
}

export function progressText(c: Condition, p: { done: number; target: number }): string {
  if (c.kind === 'check') return p.done ? 'Done' : 'Not done';
  if (c.kind === 'count') return `${p.done} / ${p.target}`;
  return `${formatKc(p.done)} / ${formatKc(p.target)}`;
}

/** Validation for the goal editor; null when the goal can be saved. */
export function goalError(g: Pick<Goal, 'title' | 'conditions'>): string | null {
  if (!g.title.trim()) return 'Give the goal a name.';
  if (!g.conditions.length) return 'Add at least one condition.';
  for (const c of g.conditions) {
    if (needsAccount(c.kind) && c.accountId == null) return 'Pick an account for each condition.';
    if (c.kind === 'check' && !c.label?.trim()) return 'Describe each checkbox.';
    if (c.kind !== 'check' && !(c.target! > 0)) return 'Each condition needs a target above 0.';
    if (c.kind === 'count' && !Number.isInteger(c.target)) return 'Number of payments must be a whole number.';
  }
  return null;
}

export const nextId = (xs: { id: number }[]) => Math.max(0, ...xs.map((x) => x.id)) + 1;

// ---------- backup ----------

/** Parses a backup; throws an Error with a user-facing message when it isn't one. */
export function parseBackup(text: string): Data {
  let d: unknown;
  try { d = JSON.parse(text); } catch { throw new Error("That file isn't a goals backup."); }
  const o = d as Partial<Data> | null;
  if (!o || o.version !== 1 || !Array.isArray(o.accounts) || !Array.isArray(o.goals) || !Array.isArray(o.entries)) {
    throw new Error("That file isn't a goals backup.");
  }
  return { version: 1, accounts: o.accounts, goals: o.goals, entries: o.entries };
}
