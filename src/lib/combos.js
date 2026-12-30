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
