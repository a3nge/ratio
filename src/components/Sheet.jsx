import { useEffect, useLayoutEffect, useRef } from 'react';
import { lastPoint } from '../lib/motion.js';
import { createPortal } from 'react-dom';

let openSheets = 0;
/** Feuille qui monte du bas de l'écran (centrée sur ordinateur) */
export default function Sheet({ title, onClose, children, full = false }) {
  const overlay = useRef(null);
  const origin = useRef(null);
  // La feuille naît de l'endroit touché juste avant (bouton, ligne, case…)
  useLayoutEffect(() => {
    const sheet = overlay.current?.firstElementChild;
    if (!sheet || Date.now() - lastPoint.t > 900 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    sheet.style.animation = 'none';
    const r = sheet.getBoundingClientRect();
    sheet.style.animation = '';
    origin.current = { x: lastPoint.x, y: lastPoint.y };
    sheet.style.transformOrigin = `${Math.round(lastPoint.x - r.left)}px ${Math.round(lastPoint.y - r.top)}px`;
    sheet.classList.add('from-origin');
    // Filet de sécurité : si l'animation ne se joue pas (iPhone en arrière-plan, onglet caché…), la feuille
    // restait invisible sur un fond flou. Une fois l'animation finie, on retire la classe : la feuille est là.
    const t = setTimeout(() => { sheet.classList.remove('from-origin'); }, 700);
    return () => clearTimeout(t);
  }, []);
  // Fermer en repartant vers ce point (fond, Échap, croix « Fermer »)
  const closing = useRef(false);
  const close = () => {
    const el = overlay.current;
    if (closing.current) return;
    if (!el || !origin.current) { onClose(); return; }
    closing.current = true;
    el.classList.add('closing');
    setTimeout(() => onClose(), 240);
  };
  useEffect(() => {
    const el = overlay.current;
    if (!el) return undefined;
    const onX = (e) => {
      const b = e.target.closest?.('.q-x[aria-label="Fermer"]');
      if (!b || b.closest('.bottom-sheet') !== el.firstElementChild) return;
      e.stopPropagation(); e.preventDefault(); close();
    };
    el.addEventListener('click', onX, true);
    return () => el.removeEventListener('click', onX, true);
  }, [onClose]);
  useEffect(() => {
    // Plusieurs feuilles peuvent être ouvertes : la page ne redevient défilable qu'à la fermeture de la dernière
    openSheets += 1;
    document.body.style.overflow = 'hidden';
    // Clavier de l'iPhone : la feuille remonte au-dessus au lieu d'être recouverte
    const vv = window.visualViewport;
    const fit = () => {
      const el = overlay.current;
      if (!el || !vv) return;
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.paddingBottom = kb ? kb + 'px' : '';
      el.style.top = vv.offsetTop ? vv.offsetTop + 'px' : '';
      el.firstElementChild.style.maxHeight = kb ? `${vv.height - 16}px` : '';
      if (full) el.firstElementChild.style.height = kb ? `${vv.height - 16}px` : '';
    };
    // Le champ touché reste visible une fois le clavier ouvert (sans faire sauter la feuille)
    const onFocus = (e) => {
      const t = e.target;
      if (!t.matches?.('input, textarea, select') || t.closest('.picker-head')) return;
      setTimeout(() => t.scrollIntoView({ block: 'nearest', behavior: 'smooth' }), 320);
    };
    overlay.current?.addEventListener('focusin', onFocus);
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    return () => {
      openSheets = Math.max(0, openSheets - 1);
      if (!openSheets) document.body.style.overflow = '';
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
      overlay.current?.removeEventListener('focusin', onFocus);
    };
  }, []);
  // Rendue à la racine du document : une feuille ouverte depuis une autre reste plein écran
  return createPortal(
    <div ref={overlay} className="overlay" onClick={close} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); close(); } }}>
      <div className={'bottom-sheet' + (full ? ' full' : '')} role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="grabber" aria-hidden="true" />
        {children}
      </div>
    </div>,
    document.body,
  );
}

