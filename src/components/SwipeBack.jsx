import { useEffect, useRef } from 'react';
import { backWithoutTransition } from '../lib/router.js';

const standalone = typeof window !== 'undefined'
  && (window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true);

/**
 * Geste de retour iPhone : glisser depuis le bord gauche de l'écran.
 * Actif seulement dans l'app installée (dans Safari, le navigateur a déjà son propre geste).
 */
export default function SwipeBack({ enabled, children }) {
  const ref = useRef(null);

  useEffect(() => {
    if (!enabled || !standalone) return undefined;
    const el = ref.current;
    let startX = 0, startY = 0, dx = 0, t0 = 0, tracking = false, decided = false;
    const width = () => window.innerWidth;

    const reset = () => {
      el.classList.remove('swiping');
      el.style.transition = '';
      el.style.transform = '';
    };
    const onNavigated = () => {
      el.style.transition = 'none';
      reset();
    };

    function start(e) {
      const t = e.touches[0];
      if (e.touches.length > 1 || t.clientX > 24) return;
      tracking = true; decided = false; dx = 0;
      startX = t.clientX; startY = t.clientY; t0 = performance.now();
    }
    function move(e) {
      if (!tracking) return;
      const t = e.touches[0];
      const mx = t.clientX - startX, my = t.clientY - startY;
      if (!decided) {
        if (Math.abs(mx) < 6 && Math.abs(my) < 6) return;
        if (Math.abs(my) > Math.abs(mx) || mx < 0) { tracking = false; return; }
        decided = true;
        el.style.transition = 'none';
        el.classList.add('swiping');
      }
      e.preventDefault();
      dx = Math.max(0, mx);
      el.style.transform = `translate3d(${dx}px,0,0)`;
    }
    function end() {
      if (!tracking) return;
      tracking = false;
      if (!decided) return;
      const speed = dx / Math.max(1, performance.now() - t0);
      const done = dx > width() * 0.33 || speed > 0.55;
      el.style.transition = 'transform .34s cubic-bezier(.32,.72,0,1)';
      el.style.transform = done ? `translate3d(${width()}px,0,0)` : 'translate3d(0,0,0)';
      setTimeout(() => {
        if (done) {
          window.addEventListener('ratio:navigated', onNavigated, { once: true });
          backWithoutTransition();
        } else {
          reset();
        }
      }, 340);
    }

    document.addEventListener('touchstart', start, { passive: true });
    document.addEventListener('touchmove', move, { passive: false });
    document.addEventListener('touchend', end);
    document.addEventListener('touchcancel', end);
    return () => {
      document.removeEventListener('touchstart', start);
      document.removeEventListener('touchmove', move);
      document.removeEventListener('touchend', end);
      document.removeEventListener('touchcancel', end);
      window.removeEventListener('ratio:navigated', onNavigated);
      reset();
    };
  }, [enabled]);

  return <div ref={ref} className="swipe-page">{children}</div>;
}
