import Accounts, { AccountEdit } from './screens/Accounts';
import GoalEdit from './screens/GoalEdit';
import Goals from './screens/Goals';
import History from './screens/History';
import Month from './screens/Month';
import Settings from './screens/Settings';
import { isMonth, monthOf } from './logic';
import { useRoute } from './route';

export default function App() {
  const { path, params } = useRoute();
  const m = params.get('m');
  const month = isMonth(m) ? m : monthOf(new Date());
  const goal = path.match(/^\/goal\/(new|\d+)$/)?.[1];
  if (goal) return <GoalEdit key={path} id={goal === 'new' ? null : Number(goal)} month={month} />;
  const account = path.match(/^\/account\/(new|\d+)$/)?.[1];
  if (account) return <AccountEdit key={path} id={account === 'new' ? null : Number(account)} />;
  if (path === '/history') return <History />;
  if (path === '/goals') return <Goals />;
  if (path === '/accounts') return <Accounts />;
  if (path === '/settings') return <Settings />;
  return <Month month={month} />;
}
