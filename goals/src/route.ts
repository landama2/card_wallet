import { useEffect, useState } from 'react';

export function useRoute() {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const onChange = () => setHash(location.hash);
    addEventListener('hashchange', onChange);
    return () => removeEventListener('hashchange', onChange);
  }, []);
  const [path, query = ''] = hash.replace(/^#/, '').split('?');
  return { path: path || '/month', params: new URLSearchParams(query) };
}

let inApp = false; // true once this page has navigated itself, so Back stays inside the app
export const go = (to: string) => { inApp = true; location.hash = to; };
/** Leave a sub-screen: Back when we came from inside the app, else replace with `fallback`. */
export const leave = (fallback: string) => { if (inApp) history.back(); else location.replace(`#${fallback}`); };
