import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { registerSW } from 'virtual:pwa-register';
import App from './App';
import { DialogHost } from './Dialog';
import { updateBadge } from './store';
import './style.css';

registerSW({ immediate: true });
navigator.storage?.persist?.();
updateBadge();
// The month can roll over while the app sits in the background.
document.addEventListener('visibilitychange', () => { if (!document.hidden) updateBadge(); });

createRoot(document.getElementById('root')!).render(<StrictMode><App /><DialogHost /></StrictMode>);
