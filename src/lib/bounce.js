/* Rebond en fin de liste : quand on continue de faire défiler au bout d'une page, d'une feuille ou d'une rangée
   de pastilles, le contenu s'étire un peu puis revient avec un léger rebond.
   Sur iPhone et iPad (Safari) et sur Android (Chrome), le système fait déjà ce rebond au doigt : on ne le double pas. */
const IOS = typeof navigator !== 'undefined' && (/iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1));
const MAX = 90;      // étirement maximal (px)
const RES = 0.32;    // résistance
const SPRING = 'transform .55s cubic-bezier(.2, 1.6, .4, 1)';

const scrollable = (el, axis) => {
  const cs = getComputedStyle(el);
  const ov = axis === 'y' ? cs.overflowY : cs.overflowX;
  return /(auto|scroll)/.test(ov) && (axis === 'y' ? el.scrollHeight > el.clientHeight + 1 : el.scrollWidth > el.clientWidth + 1);
};
function scrollerFor(target, axis) {
  for (let el = target; el && el !== document.body && el !== document.documentElement; el = el.parentElement) {
    if (el.nodeType === 1 && scrollable(el, axis)) return el;
  }
  return axis === 'y' ? document.scrollingElement : null;
}
const atEdge = (sc, axis, delta) => {
  const pos = axis === 'y' ? sc.scrollTop : sc.scrollLeft;
  const max = axis === 'y' ? sc.scrollHeight - sc.clientHeight : sc.scrollWidth - sc.clientWidth;
  return delta < 0 ? pos <= 0.5 : pos >= max - 0.5;
};
// Ce qu'on déplace : les enfants directs (sauf les éléments fixes, qui doivent rester en place)
function movers(sc) {
  const root = sc === document.scrollingElement ? document.querySelector('main.screen') : sc;
  if (!root) return [];
  return [...root.children].filter((c) => { const p = getComputedStyle(c).position; return p !== 'fixed' && p !== 'sticky'; });
}

const state = new Map(); // scroller -> { off, axis, els, timer }
function setOff(sc, axis, off, animate) {
  let st = state.get(sc);
  if (!st) { st = { off: 0, axis, els: movers(sc) }; state.set(sc, st); }
  st.off = off;
  const t = axis === 'y' ? `translate3d(0, ${off}px, 0)` : `translate3d(${off}px, 0, 0)`;
  for (const el of st.els) { el.style.transition = animate ? SPRING : 'none'; el.style.transform = off ? t : ''; }
  if (!off) {
    setTimeout(() => {
      const s = state.get(sc);
      if (s && !s.off) { s.els.forEach((el) => { el.style.transition = ''; el.style.transform = ''; }); state.delete(sc); }
    }, 600);
  }
}
const rubber = (raw) => Math.sign(raw) * MAX * (1 - Math.exp(-Math.abs(raw) * RES / MAX));

export function startBounce() {
  if (IOS || typeof window === 'undefined' || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  // Molette et pavé tactile
  const acc = new Map();
  window.addEventListener('wheel', (e) => {
    if (e.ctrlKey || document.querySelector('.swiping')) return;
    const axis = Math.abs(e.deltaY) >= Math.abs(e.deltaX) ? 'y' : 'x';
    const delta = axis === 'y' ? e.deltaY : e.deltaX;
    if (!delta) return;
    const sc = scrollerFor(e.target, axis);
    if (!sc || !atEdge(sc, axis, delta)) return;
    const a = (acc.get(sc) || 0) - delta;
    acc.set(sc, a);
    setOff(sc, axis, rubber(a), false);
    clearTimeout(sc.__bounceT);
    sc.__bounceT = setTimeout(() => { acc.delete(sc); setOff(sc, axis, 0, true); }, 90);
  }, { passive: true });
  // Doigt (écrans tactiles d'ordinateur ; Android a déjà son propre effet)
  if (/Android/.test(navigator.userAgent)) return;
  let tStart = null;
  window.addEventListener('touchstart', (e) => {
    if (e.touches.length !== 1) { tStart = null; return; }
    const t = e.touches[0];
    tStart = { x: t.clientX, y: t.clientY, target: e.target, sc: null, axis: null, base: 0 };
  }, { passive: true });
  window.addEventListener('touchmove', (e) => {
    if (!tStart || document.querySelector('.swiping')) return;
    const t = e.touches[0];
    const dx = t.clientX - tStart.x, dy = t.clientY - tStart.y;
    if (!tStart.axis) {
      if (Math.abs(dx) < 6 && Math.abs(dy) < 6) return;
      tStart.axis = Math.abs(dy) >= Math.abs(dx) ? 'y' : 'x';
      tStart.sc = scrollerFor(tStart.target, tStart.axis);
    }
    const { sc, axis } = tStart;
    if (!sc) return;
    const d = axis === 'y' ? dy : dx;
    if (tStart.base === 0 && !atEdge(sc, axis, -d)) { tStart.x = t.clientX; tStart.y = t.clientY; return; }
    tStart.base = 1;
    setOff(sc, axis, rubber(d), false);
  }, { passive: true });
  const end = () => { if (tStart?.sc && tStart.base) setOff(tStart.sc, tStart.axis, 0, true); tStart = null; };
  window.addEventListener('touchend', end, { passive: true });
  window.addEventListener('touchcancel', end, { passive: true });
}
