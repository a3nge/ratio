/* Squircles partout : coins « continus » à la manière d'iOS.
   Sur tous les navigateurs, on dessine le contour lissé (lissage 60 %, comme Figma et iOS) et on l'applique
     en clip-path à chaque élément arrondi. Le contour lissé reste à l'intérieur du coin rond d'origine,
     donc les bordures restent en place. Exceptions : pastilles (déjà rondes), anneaux de sélection,
     zones tactiles agrandies et éléments qui débordent volontairement. */
const SMOOTH = 0.6;
const rad = (d) => (d * Math.PI) / 180;

function corner(r, maxLen) {
  if (r <= 0) return { a: 0, b: 0, c: 0, d: 0, p: 0, arc: 0, r: 0 };
  r = Math.min(r, maxLen);
  let s = SMOOTH;
  let p = (1 + s) * r;
  if (p > maxLen) { s = Math.max(0, maxLen / r - 1); p = maxLen; }
  const arcMeasure = 90 * (1 - s);
  const arc = Math.sin(rad(arcMeasure / 2)) * r * Math.SQRT2;
  const alpha = (90 - arcMeasure) / 2;
  const p34 = r * Math.tan(rad(alpha / 2));
  const beta = 45 * s;
  const c = p34 * Math.cos(rad(beta));
  const d = c * Math.tan(rad(beta));
  const b = (p - arc - c - d) / 3;
  return { a: 2 * b, b, c, d, p, arc, r };
}
const f = (n) => Math.round(n * 100) / 100;

/** Contour lissé d'un rectangle w×h avec 4 rayons (haut-gauche, haut-droit, bas-droit, bas-gauche) */
export function squirclePath(w, h, [tl, tr, br, bl]) {
  const m = Math.min(w, h) / 2;
  const TL = corner(tl, m), TR = corner(tr, m), BR = corner(br, m), BL = corner(bl, m);
  return [
    `M${f(w - TR.p)} 0`,
    `c${f(TR.a)} 0 ${f(TR.a + TR.b)} 0 ${f(TR.a + TR.b + TR.c)} ${f(TR.d)}`,
    `a${f(TR.r)} ${f(TR.r)} 0 0 1 ${f(TR.arc)} ${f(TR.arc)}`,
    `c${f(TR.d)} ${f(TR.c)} ${f(TR.d)} ${f(TR.b + TR.c)} ${f(TR.d)} ${f(TR.a + TR.b + TR.c)}`,
    `L${f(w)} ${f(h - BR.p)}`,
    `c0 ${f(BR.a)} 0 ${f(BR.a + BR.b)} ${f(-BR.d)} ${f(BR.a + BR.b + BR.c)}`,
    `a${f(BR.r)} ${f(BR.r)} 0 0 1 ${f(-BR.arc)} ${f(BR.arc)}`,
    `c${f(-BR.c)} ${f(BR.d)} ${f(-(BR.b + BR.c))} ${f(BR.d)} ${f(-(BR.a + BR.b + BR.c))} ${f(BR.d)}`,
    `L${f(BL.p)} ${f(h)}`,
    `c${f(-BL.a)} 0 ${f(-(BL.a + BL.b))} 0 ${f(-(BL.a + BL.b + BL.c))} ${f(-BL.d)}`,
    `a${f(BL.r)} ${f(BL.r)} 0 0 1 ${f(-BL.arc)} ${f(-BL.arc)}`,
    `c${f(-BL.d)} ${f(-BL.c)} ${f(-BL.d)} ${f(-(BL.b + BL.c))} ${f(-BL.d)} ${f(-(BL.a + BL.b + BL.c))}`,
    `L0 ${f(TL.p)}`,
    `c0 ${f(-TL.a)} 0 ${f(-(TL.a + TL.b))} ${f(TL.d)} ${f(-(TL.a + TL.b + TL.c))}`,
    `a${f(TL.r)} ${f(TL.r)} 0 0 1 ${f(TL.arc)} ${f(-TL.arc)}`,
    `c${f(TL.c)} ${f(-TL.d)} ${f(TL.b + TL.c)} ${f(-TL.d)} ${f(TL.a + TL.b + TL.c)} ${f(-TL.d)}`,
    'Z',
  ].join('');
}

// corner-shape: squircle (Chrome) donne des coins plus carrés que ceux d'iOS au même rayon : on utilise le même contour partout.
const native = false;
const OURS = new WeakMap(); // élément -> dernier chemin posé
const SKIP_TAGS = new Set(['HTML', 'BODY', 'SCRIPT', 'STYLE', 'svg', 'path', 'circle', 'rect', 'g', 'line', 'polyline', 'polygon', 'BR', 'OPTION']);

function radii(cs, w, h) {
  const px = (v, ref) => (v.endsWith('%') ? (parseFloat(v) / 100) * ref : parseFloat(v) || 0);
  return [cs.borderTopLeftRadius, cs.borderTopRightRadius, cs.borderBottomRightRadius, cs.borderBottomLeftRadius]
    .map((v) => px(v.split(' ')[0], w));
}
// Anneau dessiné par une ombre (pastille de couleur choisie, etc.) : il serait coupé
function hasRing(shadow) {
  if (!shadow || shadow === 'none') return false;
  return shadow.split(/,(?![^(]*\))/).some((s) => {
    if (/inset/.test(s)) return false;
    const n = (s.replace(/rgba?\([^)]*\)|#[0-9a-f]+|[a-z-]+\([^)]*\)/gi, '').match(/-?[\d.]+px|\b0\b/g) || []).map(parseFloat);
    const [, , blur = 0, spread = 0] = n;
    return spread > 0 && blur <= 1;
  });
}
function pseudoOutside(el) {
  for (const p of ['::before', '::after']) {
    const s = getComputedStyle(el, p);
    if (s.content === 'none' || s.content === 'normal') continue;
    if ((s.position === 'absolute' || s.position === 'fixed') && [s.top, s.left, s.right, s.bottom].some((v) => parseFloat(v) < -1)) return true;
  }
  return false;
}
function childOutside(el, r) {
  for (const c of el.children) {
    const p = getComputedStyle(c).position;
    if (p !== 'absolute' && p !== 'fixed') continue;
    const q = c.getBoundingClientRect();
    if (q.width && (q.left < r.left - 1 || q.top < r.top - 1 || q.right > r.right + 1 || q.bottom > r.bottom + 1)) return true;
  }
  return false;
}

function apply(el) {
  if (!el.isConnected || SKIP_TAGS.has(el.tagName)) return;
  const cs = getComputedStyle(el);
  const w = el.offsetWidth, h = el.offsetHeight;
  const clear = () => { if (OURS.has(el)) { el.style.clipPath = ''; OURS.delete(el); } };
  if (!w || !h || cs.display === 'inline') return clear();
  const rs = radii(cs, w, h);
  const maxR = Math.max(...rs);
  if (maxR < 6) return clear();
  if (rs.every((x) => x >= Math.min(w, h) / 2 - 1)) return clear(); // pastille : déjà ronde
  const own = cs.clipPath !== 'none' && !OURS.has(el);
  if (own || hasRing(cs.boxShadow) || pseudoOutside(el)) return clear();
  if (childOutside(el, el.getBoundingClientRect())) return clear();
  const d = squirclePath(w, h, rs);
  if (OURS.get(el) !== d) { el.style.clipPath = `path('${d}')`; OURS.set(el, d); }
}

export function startSquircles() {
  if (native || typeof document === 'undefined' || !window.ResizeObserver) return;
  const ro = new ResizeObserver((es) => es.forEach((e) => apply(e.target)));
  const watched = new WeakSet();
  const queue = new Set();
  let scheduled = false;
  const flush = () => {
    scheduled = false;
    for (const el of queue) {
      if (!el.isConnected) continue;
      const cs = getComputedStyle(el);
      if (parseFloat(cs.borderTopLeftRadius) >= 6 || parseFloat(cs.borderTopRightRadius) >= 6 || parseFloat(cs.borderBottomLeftRadius) >= 6 || OURS.has(el)) {
        if (!watched.has(el)) { watched.add(el); ro.observe(el); }
        apply(el);
      }
    }
    queue.clear();
  };
  const add = (n) => {
    if (n.nodeType !== 1) return;
    queue.add(n);
    n.querySelectorAll?.('*').forEach((x) => queue.add(x));
    if (!scheduled) { scheduled = true; requestAnimationFrame(flush); }
  };
  new MutationObserver((ms) => {
    for (const m of ms) {
      if (m.type === 'childList') m.addedNodes.forEach(add);
      else if (m.target.nodeType === 1 && !SKIP_TAGS.has(m.target.tagName)) { queue.add(m.target); if (!scheduled) { scheduled = true; requestAnimationFrame(flush); } }
    }
  }).observe(document.body, { subtree: true, childList: true, attributes: true, attributeFilter: ['class', 'aria-checked', 'aria-selected', 'aria-pressed', 'data-design'] });
  new MutationObserver(() => add(document.body)).observe(document.documentElement, { attributes: true, attributeFilter: ['data-design', 'style'] });
  add(document.body);
}
