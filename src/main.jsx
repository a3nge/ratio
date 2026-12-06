import { createRoot } from 'react-dom/client';
import 'leaflet/dist/leaflet.css';
import './styles.css';
import App from './App.jsx';
import { initAuth } from './lib/store.js';
import { initRouter } from './lib/router.js';
import { initHaptics } from './lib/haptics.js';

initRouter();
initHaptics();
initAuth();
// Active les styles :active (effet d'appui) sur iPhone
document.addEventListener('touchstart', () => {}, { passive: true });
createRoot(document.getElementById('root')).render(<App />);

if ('serviceWorker' in navigator && import.meta.env.PROD) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register(`${import.meta.env.BASE_URL}sw.js`).catch(() => {});
  });
}
