import test from 'node:test';
import assert from 'node:assert/strict';
import { type Data, type Goal, activeGoals, addMonths, behind, daysInMonth, daysLeft, formatKc, goalError, goalMet, isActive, isMonth, mark, monthOf, parseAmount, parseBackup, progress, conditionText } from './logic';

const goal = (o: Partial<Goal>): Goal => ({ id: 1, title: 'G', conditions: [], recurring: true, month: '2026-01', order: 0, ...o });

const data: Data = {
  version: 1,
  accounts: [{ id: 1, name: 'ČSOB Visa' }, { id: 2, name: 'ČSOB account' }],
  goals: [
    goal({ id: 1, title: 'ČSOB free', conditions: [{ id: 1, kind: 'count', accountId: 1, target: 3 }, { id: 2, kind: 'deposit', accountId: 2, target: 15000 }] }),
    goal({ id: 2, title: 'Pay bill', order: 1, conditions: [{ id: 3, kind: 'check', label: 'Pay statement' }] }),
    goal({ id: 3, title: 'One-off', recurring: false, month: '2026-11', order: 2, conditions: [{ id: 4, kind: 'check', label: 'Cancel card' }] }),
    goal({ id: 4, title: 'Stopped', month: '2026-01', endMonth: '2026-11', order: 3, conditions: [{ id: 5, kind: 'check', label: 'x' }] }),
  ],
  entries: [
    { id: 1, month: '2026-11', conditionId: 1, value: 1, date: '2026-11-02' },
    { id: 2, month: '2026-11', conditionId: 1, value: 1, date: '2026-11-03' },
    { id: 3, month: '2026-11', conditionId: 1, value: 1, date: '2026-11-04' },
    { id: 4, month: '2026-11', conditionId: 2, value: 10000, date: '2026-11-10' },
    { id: 5, month: '2026-11', conditionId: 2, value: 5000.5, date: '2026-11-20' },
    { id: 6, month: '2026-10', conditionId: 1, value: 1, date: '2026-10-02' },
    { id: 7, month: '2026-10', conditionId: 3, value: 1, date: '2026-10-02' },
  ],
};

test('month arithmetic', () => {
  assert.equal(monthOf(new Date(2026, 0, 31)), '2026-01');
  assert.equal(addMonths('2026-11', 2), '2027-01');
  assert.equal(addMonths('2026-01', -1), '2025-12');
  assert.equal(daysInMonth('2028-02'), 29);
  assert.equal(daysLeft(new Date(2026, 10, 30)), 1);
  assert.equal(daysLeft(new Date(2026, 10, 26)), 5);
  assert.ok(isMonth('2026-12'));
  assert.ok(!isMonth('2026-13'));
});

test('amounts', () => {
  assert.equal(parseAmount('1 250,50'), 1250.5);
  assert.equal(parseAmount('300 Kč'), 300);
  assert.equal(parseAmount('0'), null);
  assert.equal(parseAmount('abc'), null);
  assert.equal(formatKc(15000).replace(/\s/g, ' '), '15 000 Kč');
});

test('active goals: recurring, one-off and stopped', () => {
  assert.deepEqual(activeGoals(data, '2026-11').map((g) => g.id), [1, 2, 3]);
  assert.deepEqual(activeGoals(data, '2026-10').map((g) => g.id), [1, 2, 4]);
  assert.deepEqual(activeGoals(data, '2025-12').map((g) => g.id), []);
  assert.ok(!isActive(data.goals[3]!, '2026-11'));
});

test('progress per condition kind', () => {
  const [g1, g2] = data.goals;
  assert.deepEqual(progress(data, g1!.conditions[0]!, '2026-11'), { done: 3, target: 3, met: true });
  assert.deepEqual(progress(data, g1!.conditions[1]!, '2026-11'), { done: 15000.5, target: 15000, met: true });
  assert.deepEqual(progress(data, g1!.conditions[0]!, '2026-10'), { done: 1, target: 3, met: false });
  assert.deepEqual(progress(data, g2!.conditions[0]!, '2026-11'), { done: 0, target: 1, met: false });
  assert.deepEqual(progress(data, g2!.conditions[0]!, '2026-10'), { done: 1, target: 1, met: true });
});

test('combined goal is met only when all conditions are', () => {
  assert.ok(goalMet(data, data.goals[0]!, '2026-11'));
  assert.ok(!goalMet(data, data.goals[0]!, '2026-10'));
});

test('behind only in the last 5 days of the current month', () => {
  assert.deepEqual(behind(data, '2026-11', new Date(2026, 10, 25)), []);
  assert.deepEqual(behind(data, '2026-11', new Date(2026, 10, 26)).map((g) => g.id), [2, 3]);
  assert.deepEqual(behind(data, '2026-10', new Date(2026, 10, 28)), []);
});

test('history marks', () => {
  const now = new Date(2026, 10, 15);
  assert.equal(mark(data, data.goals[0]!, '2026-10', now), 'missed');
  assert.equal(mark(data, data.goals[1]!, '2026-10', now), 'met');
  assert.equal(mark(data, data.goals[1]!, '2026-11', now), 'open');
  assert.equal(mark(data, data.goals[2]!, '2026-10', now), 'none');
});

test('goal validation', () => {
  assert.equal(goalError({ title: ' ', conditions: [] }), 'Give the goal a name.');
  assert.equal(goalError({ title: 'A', conditions: [] }), 'Add at least one condition.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'count', target: 3 }] }), 'Pick an account for each condition.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'count', accountId: 1, target: 2.5 }] }), 'Number of payments must be a whole number.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'spend', accountId: 1, target: 0 }] }), 'Each condition needs a target above 0.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'check', label: '' }] }), 'Describe each checkbox.');
  assert.equal(goalError({ title: 'A', conditions: [{ id: 1, kind: 'check', label: 'x' }] }), null);
});

test('condition text', () => {
  assert.equal(conditionText({ id: 1, kind: 'count', accountId: 1, target: 5 }, data.accounts), '5 payments with ČSOB Visa');
});

test('backup round trip and rejection', () => {
  assert.deepEqual(parseBackup(JSON.stringify(data)), data);
  assert.throws(() => parseBackup('{"version":2}'), /isn't a goals backup/);
  assert.throws(() => parseBackup('nope'), /isn't a goals backup/);
});
