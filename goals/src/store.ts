import { useSyncExternalStore } from 'react';
import { type Data, EMPTY, behind, monthOf } from './logic';

// The whole data set is one JSON document in localStorage; small enough to rewrite on every change.
const KEY = 'goals.data';
const LAST = 'goals.lastExport';

let cache: Data | null = null;
const listeners = new Set<() => void>();

export function load(): Data {
  if (cache) return cache;
  try {
    const raw = localStorage.getItem(KEY);
    cache = raw ? { ...EMPTY, ...JSON.parse(raw) } : EMPTY;
  } catch { cache = EMPTY; }
  return cache!;
}

export function save(next: Data) {
  cache = next;
  localStorage.setItem(KEY, JSON.stringify(next));
  listeners.forEach((l) => l());
  updateBadge();
}

/** Apply a change to the current data. */
export const update = (fn: (d: Data) => Data) => save(fn(load()));

export const useData = () => useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, load);

// Another tab (or the installed app beside the browser) changed the data.
addEventListener('storage', (e) => { if (e.key === KEY) { cache = null; listeners.forEach((l) => l()); updateBadge(); } });

/** App icon badge with the number of goals behind (Badging API, installed app only on most browsers). */
export function updateBadge() {
  const n = behind(load(), monthOf(new Date()), new Date()).length;
  const nav = navigator as Navigator & { setAppBadge?: (n: number) => Promise<void>; clearAppBadge?: () => Promise<void> };
  (n ? nav.setAppBadge?.(n) : nav.clearAppBadge?.())?.catch(() => {});
}

export const lastExport = (): number | null => Number(localStorage.getItem(LAST)) || null;

/** Share sheet where available, else a download. Resolves false when the share sheet was closed. */
export async function exportBackup(): Promise<boolean> {
  const file = new File([JSON.stringify(load(), null, 1)], `goals-backup-${new Date().toISOString().slice(0, 10)}.json`, { type: 'application/json' });
  const done = () => { localStorage.setItem(LAST, String(Date.now())); return true; };
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file] }); return done(); }
    catch (e) { if ((e as Error).name === 'AbortError') return false; }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(file);
  a.download = file.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  return done();
}
