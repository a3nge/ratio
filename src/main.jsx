import { createRoot } from 'react-dom/client';
import './styles.css';
import './pleinjour.css';
import './verre.css';
import { startSlidingTabs } from './lib/motion.js';
import { startSquircles } from './lib/squircle.js';
import { startBounce } from './lib/bounce.js';
import App from './App.jsx';
import './lib/day.js';
import { reloadOnce } from './components/ErrorBoundary.jsx';
import { initAuth } from './lib/store.js';
import { initRouter } from './lib/router.js';
import { initHaptics } from './lib/haptics.js';

initRouter();
initHaptics();
initAuth();
// Active les styles :active (effet d'appui) sur iPhone
document.addEventListener('touchstart', () => {}, { passive: true });
// Fichier d'un écran introuvable après une mise à jour du site : on recharge la nouvelle version
window.addEventListener('vite:preloadError', (e) => { if (reloadOnce()) e.preventDefault(); });

createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}

startSlidingTabs();
startSquircles();
startBounce();
