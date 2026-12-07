import { useEffect, useRef } from 'react';

/** Feuille qui monte du bas de l'écran (centrée sur ordinateur) */
export default function Sheet({ title, onClose, children }) {
  const overlay = useRef(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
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
    };
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    return () => {
      document.body.style.overflow = prev;
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
    };
  }, []);
  return (
    <div ref={overlay} className="overlay" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="bottom-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="grabber" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

