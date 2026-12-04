import { useState } from 'react';
import Icon from '../Icon';
import { ask } from '../Dialog';
import { type Condition, type ConditionKind, type Goal, addMonths, goalError, monthLabel, monthOf, needsAccount, nextId } from '../logic';
import { go, leave } from '../route';
import { SubScreen } from '../Shell';
import { load, update, useData } from '../store';

const KINDS: { id: ConditionKind; label: string; hint: string }[] = [
  { id: 'count', label: 'Payments', hint: 'Number of card payments' },
  { id: 'spend', label: 'Spend', hint: 'Minimum spend in Kč' },
  { id: 'deposit', label: 'Deposit', hint: 'Minimum incoming amount in Kč' },
  { id: 'check', label: 'Checkbox', hint: 'Something to do once' },
];

// Condition ids are unique across all goals, since entries point at them.
const freshId = (draft: Condition[]) => nextId([...load().goals.flatMap((g) => g.conditions), ...draft]);

export default function GoalEdit({ id, month }: { id: number | null; month: string }) {
  const d = useData();
  const existing = id != null ? d.goals.find((g) => g.id === id) : undefined;
  const [g, setG] = useState<Goal>(() => existing ?? {
    id: 0, title: '', conditions: [{ id: freshId([]), kind: 'count', target: 5, accountId: d.accounts.find((a) => !a.archived)?.id }], recurring: true, month, order: 0,
  });
  const [targets, setTargets] = useState<Record<number, string>>(() =>
    Object.fromEntries(g.conditions.map((c) => [c.id, c.target != null ? String(c.target) : ''])));
  const [error, setError] = useState<string | null>(null);
  const now = monthOf(new Date());

  if (id != null && !existing) return <SubScreen title="Goal" back="/goals"><p className="empty">This goal no longer exists.</p></SubScreen>;

  const accounts = d.accounts.filter((a) => !a.archived || g.conditions.some((c) => c.accountId === a.id));
  const setCond = (cid: number, patch: Partial<Condition>) => setG({ ...g, conditions: g.conditions.map((c) => (c.id === cid ? { ...c, ...patch } : c)) });
  // A new kind gets a new id, so entries logged under the old meaning don't count towards it.
  const setKind = (c: Condition, kind: ConditionKind) => {
    if (kind === c.kind) return;
    const nid = freshId(g.conditions);
    setG({ ...g, conditions: g.conditions.map((x) => (x.id === c.id ? { id: nid, kind, accountId: needsAccount(kind) ? x.accountId : undefined, label: kind === 'check' ? x.label : undefined } : x)) });
    setTargets({ ...targets, [nid]: kind === 'count' ? '5' : '' });
  };
  const addCond = () => {
    const nid = freshId(g.conditions);
    setG({ ...g, conditions: [...g.conditions, { id: nid, kind: 'count', accountId: accounts[0]?.id }] });
    setTargets({ ...targets, [nid]: '5' });
  };

  const save = () => {
    const conditions = g.conditions.map((c) => {
      const t = (targets[c.id] ?? '').replace(/\s/g, '').replace(',', '.');
      return c.kind === 'check' ? { ...c, target: undefined, label: c.label?.trim() } : { ...c, target: t === '' ? undefined : Number(t), label: undefined };
    });
    const next = { ...g, title: g.title.trim(), benefit: g.benefit?.trim() || undefined, conditions };
    const err = goalError(next);
    if (err) return setError(err);
    update((x) => {
      const keep = new Set(x.goals.filter((y) => y.id !== next.id).flatMap((y) => y.conditions.map((c) => c.id)).concat(conditions.map((c) => c.id)));
      const entries = x.entries.filter((e) => keep.has(e.conditionId)); // drop entries of removed conditions
      if (existing) return { ...x, entries, goals: x.goals.map((y) => (y.id === next.id ? next : y)) };
      const order = Math.max(-1, ...x.goals.map((y) => y.order)) + 1;
      return { ...x, entries, goals: [...x.goals, { ...next, id: nextId(x.goals), order }] };
    });
    leave('/goals');
  };

  const remove = async () => {
    if (!(await ask(`Delete “${g.title}” and everything logged for it, in every month?`, 'Delete', true))) return;
    const ids = new Set(g.conditions.map((c) => c.id));
    update((x) => ({ ...x, goals: x.goals.filter((y) => y.id !== g.id), entries: x.entries.filter((e) => !ids.has(e.conditionId)) }));
    go('/goals');
  };
  const stopped = existing?.recurring && existing.endMonth != null;
  const stop = () => {
    update((x) => ({ ...x, goals: x.goals.map((y) => (y.id === g.id ? { ...y, endMonth: stopped ? undefined : addMonths(now, 1) } : y)) }));
    leave('/goals');
  };

  return (
    <SubScreen title={existing ? 'Edit goal' : 'New goal'} back="/goals" footer={<button className="primary" onClick={save}>Save</button>}>
      {accounts.length === 0 && (
        <div className="banner warn"><Icon name="alert" /><span>Add a card or account first, so conditions can point at it. <button className="link" onClick={() => go('/account/new')}>Add one</button></span></div>
      )}
      <label className="field">
        <span className="field-label">Name</span>
        <input className="input" value={g.title} placeholder="e.g. ČSOB: free account" onChange={(e) => setG({ ...g, title: e.target.value })} />
      </label>
      <label className="field">
        <span className="field-label">What it gets you (optional)</span>
        <input className="input" value={g.benefit ?? ''} placeholder="e.g. Account fee waived, 1 % cashback" onChange={(e) => setG({ ...g, benefit: e.target.value })} />
      </label>
      <div className="field">
        <span className="field-label">Repeats</span>
        <div className="segmented">
          <button aria-pressed={g.recurring} onClick={() => setG({ ...g, recurring: true })}>Every month</button>
          <button aria-pressed={!g.recurring} onClick={() => setG({ ...g, recurring: false, endMonth: undefined })}>Only {monthLabel(g.month)}</button>
        </div>
      </div>

      <h2 className="section-label">Conditions {g.conditions.length > 1 && '· all must be met'}</h2>
      {g.conditions.map((c, i) => (
        <div className="panel cond-edit" key={c.id}>
          <div className="cond-edit-head">
            <strong>Condition {i + 1}</strong>
            {g.conditions.length > 1 && (
              <button className="icon-btn small" aria-label={`Remove condition ${i + 1}`} onClick={() => setG({ ...g, conditions: g.conditions.filter((x) => x.id !== c.id) })}><Icon name="close" size={18} /></button>
            )}
          </div>
          <div className="pills" role="group" aria-label="Type">
            {KINDS.map((k) => <button key={k.id} aria-pressed={c.kind === k.id} title={k.hint} onClick={() => setKind(c, k.id)}>{k.label}</button>)}
          </div>
          {needsAccount(c.kind) && (
            <label className="field">
              <span className="field-label">{c.kind === 'deposit' ? 'Account' : 'Card'}</span>
              <select className="input" value={c.accountId ?? ''} onChange={(e) => setCond(c.id, { accountId: e.target.value ? Number(e.target.value) : undefined })}>
                <option value="">Choose…</option>
                {accounts.map((a) => <option key={a.id} value={a.id}>{a.name}{a.bank ? ` (${a.bank})` : ''}</option>)}
              </select>
            </label>
          )}
          {c.kind === 'check' ? (
            <label className="field">
              <span className="field-label">What to do</span>
              <input className="input" value={c.label ?? ''} placeholder="e.g. Pay the statement in full" onChange={(e) => setCond(c.id, { label: e.target.value })} />
            </label>
          ) : (
            <label className="field">
              <span className="field-label">{c.kind === 'count' ? 'Number of payments' : c.kind === 'spend' ? 'Spend at least (Kč)' : 'Receive at least (Kč)'}</span>
              <input className="input" inputMode={c.kind === 'count' ? 'numeric' : 'decimal'} value={targets[c.id] ?? ''} onChange={(e) => setTargets({ ...targets, [c.id]: e.target.value })} />
            </label>
          )}
        </div>
      ))}
      <button className="secondary" onClick={addCond}><Icon name="plus" />Add condition</button>
      {error && <p className="field-error" role="alert">{error}</p>}

      {existing && (
        <div className="panel">
          {existing.recurring && (
            <>
              <p>{stopped ? `Stopped after ${monthLabel(addMonths(existing.endMonth!, -1))}.` : 'Stop repeating: it stays in this month and in history, and won’t appear from next month.'}</p>
              <button className="secondary" onClick={stop}>{stopped ? 'Repeat again' : 'Stop after this month'}</button>
            </>
          )}
          <button className="secondary danger-text" onClick={remove}><Icon name="trash" />Delete goal</button>
        </div>
      )}
    </SubScreen>
  );
}
