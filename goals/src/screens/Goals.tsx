import Icon from '../Icon';
import { type Goal, conditionText, monthLabel, monthOf } from '../logic';
import { go } from '../route';
import { TabScreen } from '../Shell';
import { update, useData } from '../store';

const repeatText = (g: Goal) => {
  if (!g.recurring) return `Only ${monthLabel(g.month)}`;
  if (g.endMonth && g.endMonth <= monthOf(new Date())) return 'Stopped';
  return 'Every month';
};

export default function Goals() {
  const d = useData();
  const goals = [...d.goals].sort((a, b) => a.order - b.order);
  const now = monthOf(new Date());
  // Finished one-offs and stopped goals are kept (history) but listed apart.
  const done = (g: Goal) => (g.recurring ? !!g.endMonth && g.endMonth <= now : g.month < now);
  const current = goals.filter((g) => !done(g));
  const past = goals.filter(done);

  // Swap order with the neighbour in the visible list.
  const move = (g: Goal, dir: -1 | 1) => {
    const other = current[current.indexOf(g) + dir];
    if (!other) return;
    update((x) => ({ ...x, goals: x.goals.map((y) => (y.id === g.id ? { ...y, order: other.order } : y.id === other.id ? { ...y, order: g.order } : y)) }));
  };

  const row = (g: Goal, i: number | null) => (
    <div className="row-card" key={g.id}>
      <button className="text" onClick={() => go(`/goal/${g.id}`)}>
        <span className="name">{g.title}</span>
        <span className="sub">{g.conditions.map((c) => conditionText(c, d.accounts)).join(' + ')}</span>
        <span className="sub">{repeatText(g)}{g.benefit ? ` · ${g.benefit}` : ''}</span>
      </button>
      {i != null && (
        <span className="order">
          <button className="icon-btn small" aria-label={`Move ${g.title} up`} disabled={i === 0} onClick={() => move(g, -1)}><Icon name="up" size={18} /></button>
          <button className="icon-btn small" aria-label={`Move ${g.title} down`} disabled={i === current.length - 1} onClick={() => move(g, 1)}><Icon name="down" size={18} /></button>
        </span>
      )}
    </div>
  );

  return (
    <TabScreen tab="goals" title="Goals">
      {goals.length === 0 && <p className="empty">No goals yet. Tap + to add one.</p>}
      {current.map((g, i) => row(g, i))}
      {past.length > 0 && <h2 className="section-label">Finished</h2>}
      {past.map((g) => row(g, null))}
      <button className="fab" aria-label="Add a goal" onClick={() => go('/goal/new')}><Icon name="plus" size={28} /></button>
    </TabScreen>
  );
}
