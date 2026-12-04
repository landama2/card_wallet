import { useState } from 'react';
import Icon from '../Icon';
import { askNumber, notify, toast } from '../Dialog';
import { type Condition, type Data, type Goal, BEHIND_DAYS, activeGoals, addMonths, behind, conditionText, daysInMonth, daysLeft, formatKc, goalMet, monthLabel, monthOf, nextId, parseAmount, progress, progressText } from '../logic';
import { go } from '../route';
import { accountColor, TabScreen } from '../Shell';
import { update, useData } from '../store';

// Local date; logged into a past or future month, it is dated on that month's last day.
const entryDate = (m: string) => {
  const now = new Date();
  return m === monthOf(now) ? `${m}-${String(now.getDate()).padStart(2, '0')}` : `${m}-${daysInMonth(m)}`;
};

function addEntry(m: string, c: Condition, value: number) {
  let id = 0;
  update((d) => { id = nextId(d.entries); return { ...d, entries: [...d.entries, { id, month: m, conditionId: c.id, value, date: entryDate(m) }] }; });
  return id;
}
const removeEntries = (pred: (e: Data['entries'][number]) => boolean) => update((d) => ({ ...d, entries: d.entries.filter((e) => !pred(e)) }));

function ConditionRow({ d, c, m }: { d: Data; c: Condition; m: string }) {
  const [open, setOpen] = useState(false);
  const p = progress(d, c, m);
  const acc = d.accounts.find((a) => a.id === c.accountId);
  const entries = d.entries.filter((e) => e.conditionId === c.id && e.month === m);
  const pct = Math.min(100, p.target ? (p.done / p.target) * 100 : 0);

  const plusOne = () => {
    const id = addEntry(m, c, 1);
    toast(`Payment ${p.done + 1} of ${p.target} logged`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const addAmount = async () => {
    const s = await askNumber(c.kind === 'spend' ? `Amount spent with ${acc?.name ?? 'card'} (Kč)` : `Amount received to ${acc?.name ?? 'account'} (Kč)`);
    if (s == null) return;
    const n = parseAmount(s);
    if (n == null) return notify('Enter an amount in Kč, e.g. 1 250 or 99,90.');
    const id = addEntry(m, c, n);
    toast(`${formatKc(n)} added`, 'Undo', () => removeEntries((e) => e.id === id));
  };
  const toggle = () => (p.done ? removeEntries((e) => e.conditionId === c.id && e.month === m) : addEntry(m, c, 1));

  return (
    <div className={'cond' + (p.met ? ' met' : '')}>
      <div className="cond-main">
        {c.kind === 'check' ? (
          <button className={'checkbox' + (p.done ? ' on' : '')} role="checkbox" aria-checked={!!p.done} onClick={toggle}>
            {p.done ? <Icon name="check" size={18} /> : null}
            <span className="sr-only">{conditionText(c, d.accounts)}</span>
          </button>
        ) : null}
        <button className="cond-text" aria-expanded={c.kind === 'check' ? undefined : open} onClick={() => (c.kind === 'check' ? toggle() : setOpen(!open))}>
          <span className="cond-label">
            {acc && <span className="dot" style={{ background: accountColor(acc.color) }} />}
            {conditionText(c, d.accounts)}
          </span>
          {c.kind !== 'check' && <span className="cond-progress">{progressText(c, p)}{p.met ? ' ✓' : ''}</span>}
        </button>
        {c.kind === 'count' && <button className="quick" onClick={plusOne} aria-label={`Log a payment with ${acc?.name}`}>+1</button>}
        {(c.kind === 'spend' || c.kind === 'deposit') && <button className="quick" onClick={addAmount} aria-label={`Add an amount for ${acc?.name}`}>+ Kč</button>}
      </div>
      {c.kind !== 'check' && <div className="bar" aria-hidden><span style={{ width: `${pct}%` }} /></div>}
      {open && (
        <ul className="entries">
          {entries.length === 0 && <li className="muted">Nothing logged this month.</li>}
          {entries.map((e) => (
            <li key={e.id}>
              <span>{Number(e.date.slice(8))} {monthLabel(e.month, true)}</span>
              <span>{c.kind === 'count' ? '1 payment' : formatKc(e.value)}</span>
              <button className="icon-btn small" aria-label="Delete entry" onClick={() => removeEntries((x) => x.id === e.id)}><Icon name="trash" size={18} /></button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function GoalCard({ d, g, m, late }: { d: Data; g: Goal; m: string; late: boolean }) {
  const met = goalMet(d, g, m);
  const n = g.conditions.filter((c) => progress(d, c, m).met).length;
  return (
    <article className={'goal' + (met ? ' met' : late ? ' late' : '')}>
      <header>
        <div className="goal-title">
          <h2>{g.title}</h2>
          {g.benefit && <p className="benefit">{g.benefit}</p>}
        </div>
        <span className={'chip ' + (met ? 'ok' : late ? 'soon' : 'neutral')}>
          {met ? 'Met' : g.conditions.length > 1 ? `${n} of ${g.conditions.length}` : late ? 'Behind' : 'Open'}
        </span>
      </header>
      {g.conditions.map((c) => <ConditionRow key={c.id} d={d} c={c} m={m} />)}
      {!g.recurring && <p className="tag">Only this month</p>}
    </article>
  );
}

export default function Month({ month }: { month: string }) {
  const d = useData();
  const now = new Date();
  const current = monthOf(now);
  const goals = activeGoals(d, month);
  const late = behind(d, month, now);
  const lateIds = new Set(late.map((g) => g.id));
  // In the reminder window, the goals that are behind come first.
  const sorted = late.length ? [...goals].sort((a, b) => Number(lateIds.has(b.id)) - Number(lateIds.has(a.id))) : goals;
  const met = goals.filter((g) => goalMet(d, g, month)).length;
  const left = daysLeft(now);
  const nav = (n: number) => go(`/month?m=${addMonths(month, n)}`);

  return (
    <TabScreen
      tab="month"
      title={
        <span className="month-nav">
          <button className="icon-btn small" aria-label="Previous month" onClick={() => nav(-1)}><Icon name="back" /></button>
          <span>{monthLabel(month)}</span>
          <button className="icon-btn small" aria-label="Next month" onClick={() => nav(1)}><Icon name="next" /></button>
        </span>
      }
    >
      <p className="summary">
        {goals.length ? `${met} of ${goals.length} goals met` : 'No goals this month'}
        {month === current && ` · ${left === 1 ? 'last day' : `${left} days left`}`}
        {month !== current && <> · <button className="link" onClick={() => go('/month')}>Back to this month</button></>}
      </p>

      {late.length > 0 && (
        <div className="banner warn" role="status">
          <Icon name="alert" />
          <span><strong>{left === 1 ? 'Last day' : `${left} days left`}:</strong> {late.length === 1 ? '1 goal is' : `${late.length} goals are`} behind.</span>
        </div>
      )}

      {d.accounts.length === 0 && d.goals.length === 0 && (
        <div className="panel intro">
          <h2>Start here</h2>
          <p>1. Add the bank cards and accounts your goals are about.</p>
          <p>2. Add goals, e.g. “5 payments with ČSOB Visa” or “Receive 15 000 Kč to the Air Bank account”.</p>
          <p>3. Log each payment here with +1. In the last {BEHIND_DAYS} days of the month, goals that are behind are flagged.</p>
          <button className="primary" onClick={() => go('/account/new')}>Add a card or account</button>
        </div>
      )}
      {d.accounts.length > 0 && goals.length === 0 && (
        <div className="empty">
          <p>No goals for {monthLabel(month)}.</p>
          <button className="secondary" onClick={() => go(`/goal/new?m=${month}`)}><Icon name="plus" />Add a goal</button>
        </div>
      )}

      {sorted.map((g) => <GoalCard key={g.id} d={d} g={g} m={month} late={lateIds.has(g.id)} />)}

      {goals.length > 0 && (
        <button className="secondary add-more" onClick={() => go(`/goal/new?m=${month}`)}><Icon name="plus" />Add a goal</button>
      )}
    </TabScreen>
  );
}
