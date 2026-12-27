/* Ratio — transitions :
   • Onglet glissant : la pastille de l'option choisie glisse d'une option à l'autre (vues, onglets, barre d'onglets).
   • Menu qui sait d'où il vient : on retient le dernier endroit touché ; les feuilles en partent et y retournent. */

// --- Dernier point touché ---
export const lastPoint = { x: 0, y: 0, t: 0 };
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', (e) => { lastPoint.x = e.clientX; lastPoint.y = e.clientY; lastPoint.t = Date.now(); }, { capture: true, passive: true });
}

// --- Onglet glissant ---
const GROUPS = '.segmented, .tabbar';
const SELECTED = ':scope > [aria-selected="true"], :scope > [aria-checked="true"], :scope > a.on, :scope > button.on';
const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function place(group) {
  const sel = group.querySelector(SELECTED);
  const prev = group.querySelector(':scope > [data-ind-sel]');
  if (prev && prev !== sel) prev.removeAttribute('data-ind-sel');
  if (!sel || sel.offsetWidth === 0) { group.removeAttribute('data-ind'); return; }
  // Couleur de la pastille : celle que l'option choisie aurait sans l'effet
  if (!sel.hasAttribute('data-ind-sel') || !group.style.getPropertyValue('--ind-bg')) {
    sel.removeAttribute('data-ind-sel');
    const cs = getComputedStyle(sel);
    const bg = cs.backgroundImage !== 'none' ? `${cs.backgroundImage}, ${cs.backgroundColor}` : cs.backgroundColor;
    if (/rgba\(0, 0, 0, 0\)|transparent/.test(bg) && cs.backgroundImage === 'none') { group.removeAttribute('data-ind'); return; }
    group.style.setProperty('--ind-bg', bg);
    group.style.setProperty('--ind-shadow', cs.boxShadow);
    group.style.setProperty('--ind-r', cs.borderRadius);
  }
  sel.setAttribute('data-ind-sel', '');
  const first = !group.hasAttribute('data-ind');
  group.style.setProperty('--ind-x', sel.offsetLeft + 'px');
  group.style.setProperty('--ind-y', sel.offsetTop + 'px');
  group.style.setProperty('--ind-w', sel.offsetWidth + 'px');
  group.style.setProperty('--ind-h', sel.offsetHeight + 'px');
  if (first) { group.setAttribute('data-ind', 'still'); requestAnimationFrame(() => requestAnimationFrame(() => group.setAttribute('data-ind', reduce() ? 'still' : 'on'))); }
}
const pending = new Set();
let raf = 0;
function schedule(g) { pending.add(g); if (!raf) raf = requestAnimationFrame(() => { raf = 0; for (const x of pending) if (x.isConnected) place(x); pending.clear(); }); }

export function startSlidingTabs() {
  if (typeof document === 'undefined') return;
  const ro = new ResizeObserver((es) => es.forEach((e) => schedule(e.target)));
  const known = new WeakSet();
  const scan = (root) => {
    const list = root.matches?.(GROUPS) ? [root] : [];
    root.querySelectorAll?.(GROUPS).forEach((g) => list.push(g));
    for (const g of list) { if (!known.has(g)) { known.add(g); ro.observe(g); } schedule(g); }
  };
  const mo = new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'attributes') { const g = m.target.closest?.(GROUPS); if (g) schedule(g); }
      else m.addedNodes.forEach((n) => n.nodeType === 1 && scan(n));
      const g = m.target.closest?.(GROUPS); if (g && m.type === 'childList') schedule(g);
    }
  });
  mo.observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['aria-selected', 'aria-checked', 'class'] });
  scan(document.body);
  window.addEventListener('resize', () => document.querySelectorAll(GROUPS).forEach(schedule));
  document.fonts?.ready?.then(() => document.querySelectorAll(GROUPS).forEach(schedule));
}
