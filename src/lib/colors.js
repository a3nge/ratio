// Palette de Ratio : 4 couleurs « pop » + nuances harmonisées
export const POP = [
  { c: '#FCCCDC', name: 'Rose poudré' },
  { c: '#702F3B', name: 'Bordeaux' },
  { c: '#E4DDD3', name: 'Lin' },
  { c: '#8DB051', name: 'Pousse' },
];
export const HARMO = [
  { c: '#E8A3B8', name: 'Rose' },
  { c: '#C76B86', name: 'Framboise' },
  { c: '#A24A5B', name: 'Vin' },
  { c: '#4A1F28', name: 'Grenat' },
  { c: '#C9BBA8', name: 'Grège' },
  { c: '#9C8B76', name: 'Taupe' },
  { c: '#C3D7A0', name: 'Sauge' },
  { c: '#5E7D35', name: 'Olive' },
];
/* Plein Jour : palette vive */
export const POP_PJ = [
  { c: '#F59BB8', name: 'Rose' },
  { c: '#7AABFC', name: 'Bleu ciel' },
  { c: '#8DBC58', name: 'Vert pousse' },
  { c: '#F2B35B', name: 'Ambre' },
];
export const HARMO_PJ = [
  { c: '#F68675', name: 'Corail' },
  { c: '#B995F6', name: 'Lavande' },
  { c: '#4FD8D8', name: 'Lagon' },
  { c: '#F6CF95', name: 'Sable' },
  { c: '#E23E74', name: 'Framboise' },
  { c: '#2F63F0', name: 'Bleu vif' },
  { c: '#3FA34A', name: 'Vert' },
  { c: '#8E8E9A', name: 'Gris' },
];
export const ALL_COLORS = [...POP, ...HARMO];
export const DEFAULT_COLOR = '#FCCCDC';

function luminance(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Couleur de texte lisible sur un fond donné */
/** Une couleur assez claire pour se lire sur un fond sombre (icône d'une tâche à venir, par exemple) */
export function readableOnDark(hex, bg = '#2A2526', min = 3) {
  try {
    const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    let c = hex;
    for (let t = 0.2; t <= 1 && ratio(c, bg) < min; t += 0.15) {
      const mix = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const [a, w] = [mix(hex), [255, 255, 255]];
      c = '#' + a.map((v, i) => Math.round(v + (w[i] - v) * t).toString(16).padStart(2, '0')).join('');
    }
    return c;
  } catch { return hex; }
}

// Design Plein Jour : le texte sur une couleur garde sa teinte (plus foncé ou plus clair)
let sameHue = null;
export const setSameHueInk = (fn) => { sameHue = fn; };
/* Ensembles fond / texte choisis par l'utilisateur : la couleur du texte (et de l'icône) posée sur un fond donné */
let pairs = {};
let bases = {};
let pairsKey = '';
export function setInkPairs(list) {
  const key = JSON.stringify(list || []);
  if (key === pairsKey) return;
  pairsKey = key;
  pairs = Object.fromEntries((list || []).filter((p) => p?.bg && p?.ink).map((p) => [String(p.bg).toUpperCase(), p.ink]));
  bases = Object.fromEntries((list || []).filter((p) => p?.bg && p?.base).map((p) => [String(p.bg).toUpperCase(), String(p.base).toUpperCase()]));
}
export const customInkOf = (hex) => (hex ? pairs[String(hex).toUpperCase()] || null : null);
/** Rapport de contraste WCAG entre deux couleurs */
export function contrastOf(a, b) {
  try {
    const x = luminance(a), y = luminance(b);
    return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
  } catch { return 21; }
}
/** Couleur de texte par défaut (sans ensemble personnalisé) */
export function autoInkFor(hex) {
  if (sameHue && hex) return sameHue(hex);
  try {
    if (hex.toUpperCase() === '#702F3B' || hex.toUpperCase() === '#4A1F28') return '#FCCCDC';
    return luminance(hex) > 0.22 ? '#1A1214' : '#FFFFFF';
  } catch { return '#1A1214'; }
}
export function inkFor(hex) {
  const custom = customInkOf(hex);
  if (custom) return custom;
  if (sameHue && hex) return sameHue(hex);
  try {
    if (hex.toUpperCase() === '#702F3B' || hex.toUpperCase() === '#4A1F28') return '#FCCCDC';
    return luminance(hex) > 0.22 ? '#1A1214' : '#FFFFFF';
  } catch {
    return '#1A1214';
  }
}

export function colorName(hex) {
  return ALL_COLORS.find((x) => x.c.toUpperCase() === (hex || '').toUpperCase())?.name || hex;
}

/** Mélange deux couleurs (t = 0 → a, t = 1 → b) */
export function mix(a, b, t) {
  const p = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** Nuance n° i d'une couleur, pour les sous-catégories : alternativement plus claire et plus foncée */
export function shadeOf(hex, i) {
  const step = 0.22 + Math.floor(i / 2) * 0.14;
  return i % 2 === 0 ? mix(hex, '#FFFFFF', Math.min(step, 0.7)) : mix(hex, '#1A1214', Math.min(step, 0.6));
}

/* ---------- OKLCH : pour trouver la teinte « entre deux » sur le cercle chromatique ---------- */
const s2l = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const l2s = (c) => (c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055);
export function toOklch(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => s2l(parseInt(hex.slice(i, i + 2), 16) / 255));
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [L, Math.hypot(A, B), Math.atan2(B, A)];
}
export function fromOklch(L, C, H) {
  for (let k = 0; k < 40; k++) {
    const A = C * Math.cos(H), B = C * Math.sin(H);
    const l = (L + 0.3963377774 * A + 0.2158037573 * B) ** 3;
    const m = (L - 0.1055613458 * A - 0.0638541728 * B) ** 3;
    const s = (L - 0.0894841775 * A - 1.291485548 * B) ** 3;
    const rgb = [4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s, -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s, -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s];
    if (rgb.every((x) => x >= -0.001 && x <= 1.001) || C < 0.002) {
      return '#' + rgb.map((x) => Math.round(Math.max(0, Math.min(1, l2s(Math.max(0, x)))) * 255).toString(16).padStart(2, '0')).join('').toUpperCase();
    }
    C *= 0.95; // hors de l'écran : on désature un peu
  }
  return '#808080';
}
/** Couleur intermédiaire : même distance des deux teintes sur le cercle chromatique (par le plus court chemin),
    clarté moyenne, et saturation gardée au niveau de la plus vive pour éviter le gris du milieu. */
export function hueMid(a, b) {
  try {
    const [L1, C1, H1] = toOklch(a), [L2, C2, H2] = toOklch(b);
    if (C1 < 0.03 && C2 < 0.03) return null;           // deux gris : rien à corriger
    let H;
    if (C1 < 0.03) H = H2; else if (C2 < 0.03) H = H1;
    else { let d = H2 - H1; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; H = H1 + d / 2; }
    return fromOklch((L1 + L2) / 2, Math.max(C1, C2) * 0.92, H);
  } catch { return null; }
}

/* ---------- Duos de couleurs : chaque couleur a une partenaire, automatique ou choisie ----------
   Les dégradés (cartes floues, icônes en verre, halos) vont de la couleur à sa partenaire.
   prefs.duos = { '#COULEUR': '#PARTENAIRE' } pour celles que l'utilisateur a choisies lui-même. */
let duos = {};
let duosKey = '';
export function setDuos(map) {
  const key = JSON.stringify(map || {});
  if (key === duosKey) return;
  duosKey = key;
  duos = Object.fromEntries(Object.entries(map || {}).filter(([a, b]) => a && b).map(([a, b]) => [String(a).toUpperCase(), b]));
}
export const customDuoOf = (hex) => { if (!hex) return null; const k = String(hex).toUpperCase(); return duos[k] || (bases[k] && duos[bases[k]]) || null; };
const DUO_CACHE = new Map();
/** Partenaire automatique : teinte voisine (+24°), un peu plus soutenue, clarté légèrement décalée */
export function autoDuo(hex) {
  const k = String(hex || '').toUpperCase();
  if (DUO_CACHE.has(k)) return DUO_CACHE.get(k);
  let out = hex;
  try {
    if (/^#[0-9A-F]{6}$/.test(k)) {
      const [L, C, H] = toOklch(k);
      const L2 = L > 0.62 ? L - 0.04 : L + 0.05;
      const C2 = C < 0.025 ? C : Math.min(Math.max(C * 1.3, 0.1), 0.32);
      out = fromOklch(Math.max(0.15, Math.min(0.95, L2)), C2, H + (38 * Math.PI) / 180);
    }
  } catch { out = hex; }
  DUO_CACHE.set(k, out);
  return out;
}
export const duoOf = (hex) => (hex ? customDuoOf(hex) || autoDuo(hex) : hex);
/** Variables CSS d'un objet coloré : --tile et sa partenaire --tile2 */
/** Espace de dégradé : OKLCH (teintes vives, pas de gris au milieu), Oklab si l'une des deux couleurs est grise */
export function gradSpace(a, b) {
  try { return toOklch(a)[1] < 0.03 || toOklch(b)[1] < 0.03 ? 'oklab' : 'oklch'; } catch { return 'oklab'; }
}
/** Plein Jour : trois teintes proches d'une couleur (un peu plus claire et décalée, plus vive, plus profonde),
 *  mélangées en flou dans le bloc pour lui donner texture et profondeur */
const NEAR_CACHE = new Map();
export function nearShades(hex) {
  const k = String(hex || '').toUpperCase();
  if (NEAR_CACHE.has(k)) return NEAR_CACHE.get(k);
  let out = [hex, hex, hex];
  try {
    if (/^#[0-9A-F]{6}$/.test(k)) {
      const [L, C, H] = toOklch(k);
      const d = Math.PI / 180;
      const grey = C < 0.03;
      const mk = (dl, dc, dh) => fromOklch(Math.max(0.12, Math.min(0.97, L + dl)), grey ? C : Math.min(0.32, Math.max(0.02, C * dc)), H + (grey ? 0 : dh * d));
      // Nuances bien distinctes (clarté, saturation et teinte) : le fondu se voit, sans changer de couleur
      out = [mk(0.11, 0.78, -24), mk(-0.02, 1.32, 22), mk(-0.14, 1.12, 9)];
    }
  } catch { /* couleur illisible : teinte unie */ }
  NEAR_CACHE.set(k, out);
  return out;
}
/** Même dégradé pour le texte posé sur le bloc : trois nuances de la teinte du bloc, bien distinctes,
 *  chacune lisible (au moins 4,5:1, visé 7:1) sur toutes les nuances du bloc */
function nearInks(hex) {
  const ink = inkFor(hex);
  try {
    const bgs = [hex, ...nearShades(hex)];
    const worst = (x) => Math.min(...bgs.map((b) => contrastOf(x, b)));
    const [, C, H] = toOklch(String(hex).toUpperCase());
    const d = Math.PI / 180;
    const dark = contrastOf(ink, '#000000') < contrastOf(ink, '#FFFFFF');
    const grey = C < 0.03;
    const make = (L, c, dh) => {
      // On assombrit (ou éclaircit) jusqu'à 7:1, et au pire on garde l'encre de base
      for (let i = 0; i < 14; i++) {
        const x = fromOklch(L, grey ? 0 : c, H + dh * d);
        if (worst(x) >= 7) return x;
        L += dark ? -0.02 : 0.015;
        if (L < 0.08 || L > 0.99) break;
      }
      return worst(ink) >= 4.5 ? ink : ink;
    };
    // Couleur de texte choisie dans un ensemble texte/fond : elle est gardée,
    // le dégradé n'en prend que des nuances proches, chacune lisible sur le bloc
    if (customInkOf(hex)) {
      const [iL, iC, iH] = toOklch(String(ink).toUpperCase());
      const near = (dl, dc, dh) => {
        const x = fromOklch(Math.max(0.04, Math.min(0.99, iL + dl)), iC < 0.03 ? iC : Math.min(0.3, iC * dc), iH + (iC < 0.03 ? 0 : dh * d));
        return worst(x) >= 4.5 ? x : ink;
      };
      const up = dark ? -1 : 1;   // vers plus de contraste
      return [near(0.05 * up, 1.1, -14), ink, near(-0.06 * up, 1.25, 16)];
    }
    return dark
      ? [make(0.26, 0.13, -18), make(0.34, 0.17, 20), make(0.2, 0.09, 0)]
      : [make(0.97, 0.03, -18), make(0.9, 0.09, 20), make(0.95, 0.05, 0)];
  } catch { return [ink, ink, ink]; }
}
/** Texte d'un bloc fondu : clair ou foncé (dans la teinte du bloc), celui qui se lit le mieux sur TOUTES ses nuances.
 *  Une couleur de texte choisie (ensemble texte/fond) est gardée. */
export function blockInk(hex) {
  const custom = customInkOf(hex);
  if (custom) return custom;
  try {
    const up = String(hex).toUpperCase();
    const [, C, H] = toOklch(up);
    const bgs = [up, ...nearShades(up)];
    const worst = (x) => Math.min(...bgs.map((b) => contrastOf(x, b)));
    const dark = fromOklch(0.22, Math.min(0.08, C * 0.6), H);
    const light = fromOklch(0.98, Math.min(0.03, C * 0.25), H);
    return worst(dark) >= worst(light) ? dark : light;
  } catch { return inkFor(hex); }
}

export const tileVars = (hex) => {
  if (!hex) return {};
  const [t1, t2, t3] = nearShades(hex);
  const [i1, i2, i3] = nearInks(hex);
  return { '--tile': hex, '--t1': t1, '--t2': t2, '--t3': t3, '--tile2': t2, '--i1': i1, '--i2': i2, '--i3': i3 };
};

/* ---------- Ancienne palette → nouvelle (pour « Passer mes couleurs à la nouvelle palette ») ---------- */
export const OLD_TO_NEW = {
  '#FCCCDC': '#F59BB8', '#702F3B': '#E23E74', '#E4DDD3': '#F6CF95', '#8DB051': '#8DBC58',
  '#E8A3B8': '#F59BB8', '#C76B86': '#E23E74', '#A24A5B': '#E23E74', '#4A1F28': '#B4456A',
  '#C9BBA8': '#F6CF95', '#9C8B76': '#8E8E9A', '#C3D7A0': '#8DBC58', '#5E7D35': '#3FA34A',
};
export const newerColor = (hex) => (hex ? OLD_TO_NEW[String(hex).toUpperCase()] || null : null);
