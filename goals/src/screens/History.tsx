import { type Mark, addMonths, goalMet, isActive, mark, monthLabel, monthOf, activeGoals } from '../logic';
import { go } from '../route';
import { TabScreen } from '../Shell';
import { useData } from '../store';

const SYMBOL: Record<Mark, string> = { met: '✓', missed: '✗', open: '•', none: '' };
const LABEL: Record<Mark, string> = { met: 'met', missed: 'missed', open: 'in progress', none: 'not active' };

export default function History() {
  const d = useData();
  const now = new Date();
  const cur = monthOf(now);
  const first = d.goals.reduce((min, g) => (g.month < min ? g.month : min), cur);
  // Newest first, up to 12 months, not before the first goal started.
  const months = Array.from({ length: 12 }, (_, i) => addMonths(cur, -i)).filter((m) => m >= first);
  const goals = [...d.goals].filter((g) => months.some((m) => isActive(g, m))).sort((a, b) => a.order - b.order);

  return (
    <TabScreen tab="history" title="History">
      {goals.length === 0 ? <p className="empty">Nothing yet. Your goals show up here month by month.</p> : (
        <>
          <div className="history-wrap">
            <table className="history">
              <thead>
                <tr>
                  <th scope="col" className="goal-col">Goal</th>
                  {months.map((m) => (
                    <th scope="col" key={m}>
                      <button className="link" onClick={() => go(`/month?m=${m}`)}>{monthLabel(m, true)}{m.endsWith('-01') || m === cur ? <small>{m.slice(2, 4)}</small> : null}</button>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {goals.map((g) => (
                  <tr key={g.id}>
                    <th scope="row" className="goal-col">{g.title}</th>
                    {months.map((m) => {
                      const k = mark(d, g, m, now);
                      return <td key={m} className={k} title={`${monthLabel(m)}: ${LABEL[k]}`}><span aria-label={LABEL[k]}>{SYMBOL[k]}</span></td>;
                    })}
                  </tr>
                ))}
                <tr className="totals">
                  <th scope="row" className="goal-col">Met</th>
                  {months.map((m) => {
                    const a = activeGoals(d, m);
                    return <td key={m}>{a.length ? `${a.filter((g) => goalMet(d, g, m)).length}/${a.length}` : ''}</td>;
                  })}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="legend">✓ met · ✗ missed · • this month, still open. Tap a month to open it.</p>
        </>
      )}
    </TabScreen>
  );
}
