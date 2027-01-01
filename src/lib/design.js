// Ratio — design « Plein Jour » (facultatif) : noir et blanc, Liquid Glass, couleurs par onglet.
// Ses réglages vivent dans prefs.pj et ne touchent jamais à ceux du design d'origine (accent, police, grain…).
import { usePrefs, getPrefs } from './prefs.js';
import { customInkOf, duoOf } from './colors.js';

/* ---------- Couleurs : OKLCH, contraste ---------- */
const hx = (h) => { const s = String(h || '').replace('#', ''); const f = s.length === 3 ? s.split('').map((c) => c + c).join('') : s; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) / 255); };
const toHex = (c) => '#' + c.map((v) => Math.round(Math.max(0, Math.min(1, v)) * 255).toString(16).padStart(2, '0')).join('');
const lin = (v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const enc = (x) => { x = Math.max(0, Math.min(1, x)); return x <= 0.0031308 ? 12.92 * x : 1.055 * x ** (1 / 2.4) - 0.055; };
const lum = (c) => { const [r, g, b] = c.map(lin); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
export const contrast = (a, b) => { const x = lum(typeof a === 'string' ? hx(a) : a), y = lum(typeof b === 'string' ? hx(b) : b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const mixc = (a, t, b) => a.map((v, i) => v * t + b[i] * (1 - t));
export function toOklch(h) {
  const [r, g, b] = hx(h).map(lin);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), ((Math.atan2(B, A) * 180) / Math.PI + 360) % 360];
}
function rgbOf(L, C, h) {
  const a = C * Math.cos((h * Math.PI) / 180), b = C * Math.sin((h * Math.PI) / 180);
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3, m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3, s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
}
/** Couleur OKLCH ramenée dans le gamut (on baisse l'intensité si besoin) */
function fit(L, C, h) {
  let c = C;
  while (c > 0) { const v = rgbOf(L, c, h); if (v.every((x) => x >= -0.001 && x <= 1.001)) break; c -= 0.005; }
  return rgbOf(L, Math.max(c, 0), h).map(enc);
}

/** Texte sur une couleur : même teinte, plus foncé si la couleur est claire, plus clair si elle est foncée (≥ 4.5:1) */
const INK_CACHE = new Map();
export function sameHueInk(hex) {
  const custom = customInkOf(hex);
  if (custom) return custom;
  const key = String(hex || '').toLowerCase();
  if (INK_CACHE.has(key)) return INK_CACHE.get(key);
  const v = sameHueInk0(hex); INK_CACHE.set(key, v); return v;
}
function sameHueInk0(hex) {
  try {
    const c = hx(hex); const [L, C, h] = toOklch(hex); const C2 = Math.min(C, 0.13) * 0.75;
    const go = (start, step) => {
      let best = null;
      for (let tl = start; tl > 0 && tl < 1; tl += step) {
        const t = fit(tl, C2, h);
        if (!best || contrast(t, c) > contrast(best, c)) best = t;
        if (contrast(t, c) >= 4.5) return t;
      }
      return best;
    };
    const dark = go(0.3, -0.02), light = go(0.94, 0.01);
    const [pref, other] = L > 0.64 ? [dark, light] : [light, dark];
    return toHex(contrast(pref, c) >= 4.5 ? pref : (contrast(pref, c) >= contrast(other, c) ? pref : other));
  } catch { return '#1A1214'; }
}

/** Thème d'un fond : la couleur choisie (exacte), texte auto de même teinte, verre adapté */
export function themeFrom(bg, inkOverride) {
  const c = hx(bg); const [L] = toOklch(bg); const light = L > 0.64;
  const ink = hx(inkOverride || sameHueInk(bg));
  const W = [1, 1, 1], K = [0, 0, 0];
  const ok = (x) => contrast(ink, x) >= 4.5;
  let a = 0.12; while (a > 0 && !ok(mixc(W, a, c))) a -= 0.02;
  let b = 0.22; while (b > 0 && !ok(mixc(K, b, c))) b -= 0.02;
  const glow = mixc(W, Math.max(a, 0), c), deep = mixc(K, Math.max(b, 0), c);
  let m = 0.3; while (m > 0 && Math.min(...[c, glow, deep].map((x) => contrast(mixc(c, m, ink), x))) < 4.5) m -= 0.03;
  const muted = mixc(c, Math.max(m, 0), ink);
  const inkRgb = ink.map((v) => Math.round(v * 255)).join(', ');
  return {
    bg: toHex(c), glow: toHex(glow), deep: toHex(deep), ink: toHex(ink), muted: toHex(muted), light,
    glass: light ? 'rgba(255, 255, 255, 0.42)' : 'rgba(255, 255, 255, 0.08)',
    glass2: light ? 'rgba(255, 255, 255, 0.62)' : 'rgba(255, 255, 255, 0.14)',
    stroke: light ? 'rgba(255, 255, 255, 0.7)' : 'rgba(255, 255, 255, 0.14)',
    shine: light ? 'rgba(255, 255, 255, 0.9)' : 'rgba(255, 255, 255, 0.22)',
    line: `rgba(${inkRgb}, 0.14)`,
  };
}
/** Halo d'une couleur sur fond sombre (version sombre et douce) */
export function haloOf(hex, light = false) { const [, C, h] = toOklch(hex); return toHex(fit(light ? 0.82 : 0.52, Math.min(C, 0.2) * (light ? 0.7 : 0.95), h)); }

/* ---------- Noms de couleurs ---------- */
const NOMS = [['Noir', '#111111'], ['Gris anthracite', '#3A3B3F'], ['Gris', '#8A8B8F'], ['Gris perle', '#C9CACD'], ['Blanc', '#F7F7F5'], ['Lin', '#E4DDD3'], ['Crème', '#F3E9DC'], ['Ivoire', '#F5F0E1'], ['Beige', '#E8D9BF'], ['Sable', '#D8C29B'], ['Taupe', '#8E7A6B'], ['Chocolat', '#5C3A24'], ['Brun', '#8B4513'], ['Caramel', '#C68A4E'], ['Moutarde', '#D4A72C'], ['Jaune', '#F6D13A'], ['Jaune pâle', '#F5EBA0'], ['Citron', '#E8F05A'], ['Ambre', '#E39B2D'], ['Orange', '#FF6A2B'], ['Abricot', '#F7B18A'], ['Pêche', '#FBC9AE'], ['Corail', '#F7786B'], ['Rouge', '#E02525'], ['Rouge vif', '#FF0000'], ['Bordeaux', '#702F3B'], ['Framboise', '#D33A6A'], ['Rose vif', '#FF00AA'], ['Rose', '#F59BB8'], ['Rose poudré', '#F2C9D4'], ['Prune', '#7B3B72'], ['Mauve', '#B48EC8'], ['Lavande', '#C3B2FF'], ['Violet', '#8B6CF0'], ['Indigo', '#4B47B0'], ['Bleu marine', '#1E2A55'], ['Bleu ardoise', '#363B6A'], ['Bleu nuit', '#1F3A5F'], ['Bleu', '#2D46E8'], ['Bleu ciel', '#7FC4F2'], ['Bleu glacier', '#CFE6F5'], ['Pétrole', '#1E5560'], ['Turquoise', '#2BB3A3'], ['Lagon', '#0CC3C3'], ['Menthe', '#7FD9B0'], ['Vert d’eau', '#BFE3D2'], ['Vert sauge', '#8DB051'], ['Vert pâle', '#DDEBDD'], ['Vert pomme', '#7DCB3A'], ['Vert fluo', '#00FF88'], ['Vert émeraude', '#109A6A'], ['Vert sapin', '#1F4D33'], ['Olive', '#7D7F2E'], ['Kaki', '#5F6B3A']];
const labOf = (h) => { const [L, C, hh] = toOklch(h); return [L, C * Math.cos((hh * Math.PI) / 180), C * Math.sin((hh * Math.PI) / 180)]; };
const NL = NOMS.map(([n, c]) => [n, labOf(c)]);
/** Nom courant de la couleur la plus proche (« Vert sauge », « Bleu nuit »…) */
export function colorLabel(hex) {
  if (!hex) return '';
  const a = labOf(hex);
  return NL.reduce((best, x) => { const d = x[1].reduce((s, v, i) => s + (v - a[i]) ** 2, 0); return d < best[1] ? [x[0], d] : best; }, ['', Infinity])[0];
}

/* ---------- Onglets et objets colorés ---------- */
export const PJ_TABS = [
  { id: 'accueil', label: 'Accueil' }, { id: 'agenda', label: 'Agenda' }, { id: 'listes', label: 'Listes' }, { id: 'comptes', label: 'Comptes' },
  { id: 'voyages', label: 'Voyages' }, { id: 'journee', label: 'Journée' }, { id: 'menus', label: 'Menus' }, { id: 'partage', label: 'Partage' },
  { id: 'menage', label: 'Ménage' }, { id: 'routines', label: 'Routines' }, { id: 'outils', label: 'Outils d’autiste' }, { id: 'reglages', label: 'Réglages' }, { id: 'plus', label: 'Plus' },
];
const ROUTE_TAB = {
  '': 'accueil', agenda: 'agenda', evenement: 'agenda', categories: 'agenda', calendriers: 'agenda',
  listes: 'listes', liste: 'listes', element: 'listes', comptes: 'comptes', compte: 'comptes', operation: 'comptes', beneficiaires: 'comptes',
  voyages: 'voyages', voyage: 'voyages', journee: 'journee', menus: 'menus', partage: 'partage', menage: 'menage', plus: 'plus',
  routines: 'routines', routine: 'routines', reglages: 'reglages', outils: 'outils', personne: 'outils',
};
export const tabOfRoute = (parts) => ROUTE_TAB[parts[0] || ''] || 'accueil';

/** Couleur de l'objet ouvert (liste, voyage, pièce, groupe, routine) : pour les modes Halo et Complet */
export function objectColor(parts, state, prefs) {
  const find = (t, id) => (state[t] || []).find((x) => x.id === id);
  if (parts[0] === 'liste' && parts[1]) { const l = find('lists', parts[1]); return l && (prefs?.listColors?.[l.id] || l.color); }
  if (parts[0] === 'element' && parts[1]) { const it = find('list_items', parts[1]); const l = it && find('lists', it.list_id); return l && (prefs?.listColors?.[l.id] || l.color); }
  if (parts[0] === 'voyage' && parts[1]) return find('trips', parts[1])?.color;
  if (parts[0] === 'routine' && parts[1]) return find('routines', parts[1])?.color;
  if (parts[0] === 'partage' && parts[1]) return find('split_groups', parts[1])?.color;
  if (parts[0] === 'menage' && parts[1] === 'piece' && parts[2]) return find('house_rooms', parts[2])?.color;
  return null;
}

export const PJ_DEFAULTS = { tabs: {}, listMode: 'halo', tabbar: 'flottante', font: null };
export const pjOf = (prefs) => ({ ...PJ_DEFAULTS, ...(prefs?.pj || {}) });
export const isPJ = (prefs) => prefs?.design === 'pleinjour';
export function useDesign() { const p = usePrefs(); return { pj: isPJ(p), settings: pjOf(p) }; }

const BASE = '#0B0B0E';
/** Applique (ou retire) le design Plein Jour sur la page */
export function applyPJ({ on, bg, ink, halo, button }) {
  const html = document.documentElement; const root = html.style;
  const KEYS = ['--bg', '--surface', '--surface-2', '--line', '--line-soft', '--text', '--muted', '--faint', '--pj-glow', '--pj-deep', '--pj-glass', '--pj-glass2', '--pj-stroke', '--pj-shine', '--pj-halo', '--pj-halo2', '--pj-ink'];
  if (!on) { delete html.dataset.design; delete html.dataset.pjLight; KEYS.forEach((k) => root.removeProperty(k)); return null; }
  html.dataset.design = 'pj';
  const t = bg ? themeFrom(bg, ink) : { bg: BASE, glow: '#141418', deep: '#060608', ink: ink || '#F5F5F5', muted: '#CFCFD4', light: false, glass: 'rgba(44, 44, 50, 0.42)', glass2: 'rgba(255, 255, 255, 0.12)', stroke: 'rgba(255, 255, 255, 0.18)', shine: 'rgba(255, 255, 255, 0.32)', line: 'rgba(255, 255, 255, 0.08)' };
  if (t.light) html.dataset.pjLight = '1'; else delete html.dataset.pjLight;
  const set = (k, v) => root.setProperty(k, v);
  set('--bg', t.bg); set('--pj-glow', t.glow); set('--pj-deep', t.deep);
  set('--surface', t.glass); set('--surface-2', t.glass2); set('--line', t.stroke); set('--line-soft', t.line);
  set('--text', t.ink); set('--pj-ink', t.ink); set('--muted', t.muted); set('--faint', t.muted);
  set('--pj-glass', t.glass); set('--pj-glass2', t.glass2); set('--pj-stroke', t.stroke); set('--pj-shine', t.shine);
  if (halo) { set('--pj-halo', haloOf(halo, t.light)); set('--pj-halo2', haloOf(duoOf(halo), t.light)); } else { root.removeProperty('--pj-halo'); root.removeProperty('--pj-halo2'); }
  // Bouton principal : la couleur de fond de l'onglet, ou blanc sur le noir et blanc
  const btn = button || (bg ? t.bg : '#F2F2F2');
  return { pink: btn, onPink: sameHueInk(btn), pinkText: t.ink, light: t.light };
}

/* Couleur de chaque rubrique (aurore du fond, onglet actif, bouton « + », bouton principal) ; modifiable par onglet */
export const RUB_ACCENT = {
  accueil: '#F59BB8', agenda: '#7AABFC', listes: '#8DBC58', comptes: '#F2B35B', voyages: '#7AABFC', journee: '#F2B35B',
  menus: '#F68675', partage: '#F59BB8', menage: '#4FD8D8', routines: '#9BD46A', outils: '#B995F6', reglages: '#B995F6', plus: '#B995F6',
};
/** Couleur proposée pour un nouvel objet : rose poudré (Original), rose vif (Plein Jour) */
export const newColor = () => (isPJ(getPrefs()) ? '#F59BB8' : '#FCCCDC');
