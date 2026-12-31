/* Ratio — combos fond + texte et palettes.
   Texte propre à un élément : l'élément reçoit une variante imperceptible de son fond (1 à 3 unités sur 255),
   unique, à laquelle on associe la couleur du texte. Tout le site lit déjà le texte via inkFor(fond) : aucun
   écran n'a besoin de savoir qu'un texte est personnalisé, et deux éléments au même fond restent indépendants. */
import { setPrefs, getPrefs } from './prefs.js';
import { customInkOf, autoInkFor, contrastOf } from './colors.js';

export const uid = () => Math.random().toString(36).slice(2, 10);
export const sameHex = (a, b) => String(a || '').toUpperCase() === String(b || '').toUpperCase();
const hx = (h) => String(h || '').replace('#', '').toUpperCase();
const toRgb = (h) => [0, 2, 4].map((i) => parseInt(hx(h).slice(i, i + 2), 16));
const toHex = (r, g, b) => '#' + [r, g, b].map((x) => Math.max(0, Math.min(255, x)).toString(16).padStart(2, '0')).join('').toUpperCase();

/** Palettes, dans leur forme actuelle (combos), y compris les anciennes palettes de couleurs simples */
export function palettesOf(prefs) {
  return (prefs.palettes || []).map((p) => ({
    id: p.id, name: p.name,
    combos: p.combos || (p.colors || []).map((c, i) => ({ id: `${p.id}-${i}`, bg: c, ink: null })),
  }));
}

/** Variante unique et imperceptible d'un fond, qui portera le texte d'un seul élément */
function uniqueVariant(bg, taken) {
  const [r, g, b] = toRgb(bg);
  const tries = [];
  for (let d = 1; d <= 3; d++) for (const [dr, dg, db] of [[0, 0, d], [0, 0, -d], [0, d, 0], [0, -d, 0], [d, 0, 0], [-d, 0, 0], [0, d, d], [0, -d, -d]]) tries.push(toHex(r + dr, g + dg, b + db));
  return tries.find((h) => !sameHex(h, bg) && !taken.has(h)) || toHex(r, g, b ^ 1);
}

/** Couleur de base d'un fond (sans la variante qui porte un texte personnalisé) */
export const baseOf = (hex) => {
  const p = (getPrefs().inkPairs || []).find((x) => sameHex(x.bg, hex));
  return p?.base || hex;
};
/** Texte personnalisé de cet élément (ou null s'il est automatique) */
export const elementInk = (hex) => customInkOf(hex);

/**
 * Applique fond + texte à UN élément. Renvoie la couleur à enregistrer sur l'élément.
 * ink = null : texte automatique.
 */
export function applyCombo(prevHex, bg, ink) {
  const prefs = getPrefs();
  let pairs = (prefs.inkPairs || []).filter((p) => !(p.el && sameHex(p.bg, prevHex)));
  let out = bg;
  if (ink) {
    const taken = new Set(pairs.map((p) => hx(p.bg)).map((h) => '#' + h));
    out = uniqueVariant(bg, taken);
    pairs = [...pairs, { bg: out, ink, base: bg, el: true }];
  }
  if (JSON.stringify(pairs) !== JSON.stringify(prefs.inkPairs || [])) setPrefs({ inkPairs: pairs });
  return out;
}

/** Trois propositions de texte lisible pour un fond */
export function inkSuggestions(bg) {
  const auto = autoInkFor(bg);
  const [r, g, b] = toRgb(bg);
  const light = toHex(Math.round(r + (255 - r) * 0.82), Math.round(g + (255 - g) * 0.82), Math.round(b + (255 - b) * 0.82));
  const dark = toHex(Math.round(r * 0.22), Math.round(g * 0.22), Math.round(b * 0.22));
  const bw = contrastOf(bg, '#FFFFFF') >= contrastOf(bg, '#1A1214') ? '#FFFFFF' : '#1A1214';
  const list = [
    { id: 'light', label: 'Variante claire', ink: light },
    { id: 'dark', label: 'Variante foncée', ink: dark },
    { id: 'bw', label: bw === '#FFFFFF' ? 'Blanc' : 'Noir', ink: bw },
  ];
  return { auto, list };
}

/** Niveau de lisibilité, pour le badge */
export function readability(bg, ink) {
  const r = contrastOf(bg, ink);
  return { ratio: r, ok: r >= 4.5, big: r >= 3, label: r >= 4.5 ? 'Lisible' : r >= 3 ? 'Gros texte seulement' : 'Peu lisible', text: r.toFixed(1).replace('.', ',') };
}

/** Anciens « ensembles » globaux : rangés dans une palette « Mes combos », puis retirés (une seule fois) */
export function migrateOldPairs(prefs) {
  const old = (prefs.inkPairs || []).filter((p) => !p.el);
  if (!old.length) return;
  const pals = palettesOf(prefs);
  pals.push({ id: uid(), name: 'Mes combos', combos: old.map((p) => ({ id: uid(), bg: p.bg, ink: p.ink })) });
  setPrefs({ palettes: pals, inkPairs: (prefs.inkPairs || []).filter((p) => p.el) });
}

/* ---------- Générateur de palette à partir d'une seule couleur ---------- */
export function hexToHsl(hex) {
  const [r, g, b] = toRgb(hex).map((x) => x / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
export function hslToHex(h, s, l) {
  h = ((h % 360) + 360) % 360; s = Math.max(0, Math.min(100, s)) / 100; l = Math.max(0, Math.min(100, l)) / 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex(Math.round(f(0) * 255), Math.round(f(8) * 255), Math.round(f(4) * 255));
}
const HUES = [[12, 'Rouge'], [40, 'Orange'], [65, 'Jaune'], [160, 'Vert'], [195, 'Turquoise'], [250, 'Bleu'], [285, 'Violet'], [352, 'Rose'], [360, 'Rouge']];
export function colorWord(hex) {
  const [h, s, l] = hexToHsl(hex);
  let base = s < 12 ? (l > 80 ? 'Blanc cassé' : l < 22 ? 'Noir' : 'Gris') : HUES.find(([lim]) => h <= lim)[1];
  if (s >= 12 && l >= 78) base += ' pâle';
  else if (s >= 12 && l <= 38) base += ' profond';
  return base;
}
/** Texte de la même teinte, lisible (4,5:1 si possible) */
export function sameHueInkOf(bg) {
  const [h, s, l] = hexToHsl(bg);
  const dark = l > 55;
  for (let step = 0; step <= 12; step++) {
    const ink = hslToHex(h, Math.min(s, 70), dark ? 26 - step * 2 : 88 + step);
    if (contrastOf(bg, ink) >= 4.5) return ink;
  }
  return dark ? '#1A1214' : '#FFFFFF';
}
export const GENERATORS = [
  { id: 'nuances', label: 'Nuances', desc: 'La même couleur, du plus clair au plus foncé' },
  { id: 'voisines', label: 'Couleurs voisines', desc: 'Des teintes proches, harmonieuses' },
  { id: 'opposee', label: 'Couleur opposée', desc: 'Ta couleur et son contraire, pour faire ressortir' },
  { id: 'triade', label: 'Trio', desc: 'Trois couleurs bien réparties' },
  { id: 'douces', label: 'Tons doux', desc: 'Des pastels autour de ta couleur' },
];
/* Branché par taste.js (évite une dépendance circulaire) */
let tasteFn = null;
export const setTasteFn = (f) => { tasteFn = f; };
/** Combos générés depuis une couleur ; text = 'auto' | 'meme' | 'gout' */
export function generatePalette(hex, kind, text = 'meme') {
  const [h, s0, l0] = hexToHsl(hex);
  const s = Math.max(s0, 18);
  let cols = [];
  if (kind === 'nuances') {
    const names = ['Très clair', 'Clair', 'Moyen', 'Soutenu', 'Foncé', 'Très foncé'];
    cols = [90, 78, 64, 50, 36, 22].map((l, i) => ({ bg: hslToHex(h, l > 80 ? s * 0.7 : s, l), name: names[i] }));
  } else if (kind === 'voisines') {
    cols = [-50, -25, 0, 25, 50].map((d) => hslToHex(h + d, s, l0)).map((bg) => ({ bg }));
    cols.push({ bg: hslToHex(h, s * 0.5, 90) });
  } else if (kind === 'opposee') {
    cols = [hslToHex(h, s, l0), hslToHex(h, s * 0.7, 88), hslToHex(h, s, Math.max(18, l0 - 28)),
      hslToHex(h + 180, s, l0), hslToHex(h + 180, s * 0.7, 88), hslToHex(h + 180, s, Math.max(18, l0 - 28))].map((bg) => ({ bg }));
  } else if (kind === 'triade') {
    cols = [0, 120, 240].flatMap((d) => [hslToHex(h + d, s, l0), hslToHex(h + d, s * 0.6, 88)]).map((bg) => ({ bg }));
  } else {
    cols = [0, 30, 60, 180, 210, 300].map((d) => hslToHex(h + d, 45, 82)).map((bg) => ({ bg }));
  }
  const seen = new Set();
  return cols.filter((c) => { const k = c.bg; if (seen.has(k)) return false; seen.add(k); return true; })
    .map((c, i) => ({ id: uid() + i, bg: c.bg, ink: text === 'gout' ? (tasteFn?.(c.bg) || sameHueInkOf(c.bg)) : text === 'meme' ? sameHueInkOf(c.bg) : null, name: c.name || colorWord(c.bg) }));
}
