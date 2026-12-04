import type { ReactNode } from 'react';
import Icon, { type IconName } from './Icon';
import { go, leave } from './route';

export type Tab = 'month' | 'history' | 'goals' | 'accounts';
const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: 'month', label: 'Month', icon: 'calendar' },
  { id: 'history', label: 'History', icon: 'history' },
  { id: 'goals', label: 'Goals', icon: 'target' },
  { id: 'accounts', label: 'Accounts', icon: 'card' },
];

/** A top-level screen: big title, optional actions on the right, content, and the tab bar. */
export function TabScreen({ tab, title, actions, children }: { tab: Tab; title: ReactNode; actions?: ReactNode; children: ReactNode }) {
  return (
    <div className="screen">
      <header className="topbar">
        <h1>{title}</h1>
        <div className="top-actions">
          {actions}
          <button className="icon-btn" aria-label="Settings" onClick={() => go('/settings')}><Icon name="settings" /></button>
        </div>
      </header>
      <main className="content">{children}</main>
      <nav className="tabbar">
        {TABS.map((t) => (
          <button key={t.id} className={'tab' + (t.id === tab ? ' on' : '')} aria-current={t.id === tab ? 'page' : undefined} onClick={() => go(`/${t.id}`)}>
            <Icon name={t.icon} /><span>{t.label}</span>
          </button>
        ))}
      </nav>
    </div>
  );
}

/** A sub-screen (editor, settings): back arrow and a smaller title. */
export function SubScreen({ title, back, children, footer }: { title: string; back: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <div className="screen">
      <header className="subbar">
        <button className="icon-btn" aria-label="Back" onClick={() => leave(back)}><Icon name="back" /></button>
        <h1>{title}</h1>
      </header>
      <main className="content sub">{children}</main>
      {footer && <div className="bottom-bar">{footer}</div>}
    </div>
  );
}

export const COLORS = ['#1f4fd1', '#0f8a5f', '#c2410c', '#b42318', '#7c3aed', '#0e7490', '#a16207', '#475467'];
export const accountColor = (c?: string) => c ?? COLORS[7]!;
