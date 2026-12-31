/* Ratio — apprendre les goûts de texte sur fond.
   Chaque fois que tu choisis toi-même la couleur d'un texte (combo d'une palette, élément personnalisé), Ratio garde
   le couple fond / texte. Il en retient la relation (teinte gardée ou décalée, plus clair ou plus foncé, vif ou doux),
   puis, pour un nouveau fond, il s'inspire des fonds qui lui ressemblent le plus pour proposer un texte à ton goût,
   toujours lisible (contraste d'au moins 4,5:1). */
import { getPrefs, setPrefs } from './prefs.js';
import { contrastOf } from './colors.js';
import { hexToHsl, hslToHex, palettesOf, sameHex, setTasteFn, sameHueInkOf, colorWord } from './combos.js';

export const MIN_SAMPLES = 2;
const MAX_SAMPLES = 80;

const wrap = (d) => ((((d + 180) % 360) + 360) % 360) - 180;
const hueDist = (a, b) => Math.abs(wrap(a - b));

/** Les exemples appris (avec, au premier usage, ceux déjà présents dans tes palettes et tes éléments) */
export function tasteSamples(prefs = getPrefs()) {
  if (Array.isArray(prefs.inkTaste)) return prefs.inkTaste;
  const seed = [];
  // Les textes laissés tels que le générateur les a proposés ne comptent pas comme des choix
  for (const p of palettesOf(prefs)) for (const c of p.combos) if (c.ink && (c.hand || !sameHex(c.ink, sameHueInkOf(c.bg)))) seed.push({ bg: c.bg, ink: c.ink });
  for (const p of prefs.inkPairs || []) if (p.el && p.base && p.ink) seed.push({ bg: p.base, ink: p.ink });
  return dedupe(seed);
}
function dedupe(list) {
  const out = [];
  for (const s of list) if (!out.some((x) => sameHex(x.bg, s.bg) && sameHex(x.ink, s.ink))) out.push(s);
  return out.slice(-MAX_SAMPLES);
}

/** Retenir un choix (appelé quand un combo est enregistré ou quand une fiche couleur est validée) */
export function learnInk(pairs) {
  const list = (Array.isArray(pairs) ? pairs : [pairs]).filter((p) => p?.bg && p?.ink);
  if (!list.length) return;
  const cur = tasteSamples();
  // Un même fond rechoisi : le dernier choix remplace l'ancien
  const kept = cur.filter((s) => !list.some((p) => sameHex(p.bg, s.bg)));
  const next = dedupe([...kept, ...list.map((p) => ({ bg: p.bg, ink: p.ink, at: Date.now() }))]);
  if (JSON.stringify(next) !== JSON.stringify(cur)) setPrefs({ inkTaste: next });
}
export const forgetTaste = () => setPrefs({ inkTaste: [] });

/** Relation fond → texte d'un exemple */
function relationOf({ bg, ink }) {
  const [bh, bs, bl] = hexToHsl(bg);
  const [ih, is, il] = hexToHsl(ink);
  return { bh, bs, bl, gray: is < 10, ih, dh: wrap(ih - bh), is, il, dl: il - bl };
}

/** Texte proposé pour un fond, d'après tes exemples ; null s'il n'y en a pas assez */
export function tasteInkFor(bg, prefs = getPrefs()) {
  const samples = tasteSamples(prefs);
  if (samples.length < MIN_SAMPLES || !bg) return null;
  const [h, s, l] = hexToHsl(bg);
  const rels = samples.map(relationOf).map((r) => {
    const hd = (hueDist(r.bh, h) / 180) * Math.min(1, (Math.min(r.bs, s) + 10) / 60);
    const dist = hd + (Math.abs(r.bl - l) / 100) * 1.6 + (Math.abs(r.bs - s) / 100) * 0.5;
    return { ...r, w: 1 / (0.05 + dist) ** 2 };
  }).sort((a, b) => b.w - a.w).slice(0, 6);
  const W = rels.reduce((a, r) => a + r.w, 0);
  // Plus clair ou plus foncé que le fond ?
  const up = rels.reduce((a, r) => a + (r.dl > 0 ? r.w : 0), 0) >= W / 2;
  const side = rels.filter((r) => (r.dl > 0) === up);
  const SW = side.reduce((a, r) => a + r.w, 0) || 1;
  const gray = side.reduce((a, r) => a + (r.gray ? r.w : 0), 0) > SW / 2;
  // Teinte : soit tu gardes une relation avec le fond (même teinte, opposée…), soit tu reprends la même couleur
  // quel que soit le fond (ex. toujours un doré). On garde la lecture la plus régulière dans tes exemples.
  const circ = (key) => {
    const x = side.reduce((a, r) => a + Math.cos((r[key] * Math.PI) / 180) * r.w, 0);
    const y = side.reduce((a, r) => a + Math.sin((r[key] * Math.PI) / 180) * r.w, 0);
    return { mean: (Math.atan2(y, x) * 180) / Math.PI, R: Math.hypot(x, y) / SW };
  };
  const rel = circ('dh'), abs = circ('ih');
  const hueOut = abs.R > rel.R + 0.05 ? abs.mean : h + rel.mean;
  const is = side.reduce((a, r) => a + r.is * r.w, 0) / SW;
  // Clarté : écart avec le fond, ou clarté fixe, selon ce qui varie le moins
  const mean = (k) => side.reduce((a, r) => a + r[k] * r.w, 0) / SW;
  const sd = (k) => Math.sqrt(side.reduce((a, r) => a + (r[k] - mean(k)) ** 2 * r.w, 0) / SW);
  const dl = side.reduce((a, r) => a + Math.abs(r.dl) * r.w, 0) / SW;
  let il = sd('il') < sd('dl') ? mean('il') : Math.max(2, Math.min(98, l + (up ? dl : -dl)));
  const make = (L) => hslToHex(hueOut, gray ? Math.min(is, 6) : is, L);
  let ink = make(il);
  // Toujours lisible : on éloigne la clarté dans le même sens, sinon dans l'autre
  for (let k = 0; k < 40 && contrastOf(bg, ink) < 4.5; k++) { il = Math.max(0, Math.min(100, il + (up ? 2 : -2))); ink = make(il); }
  if (contrastOf(bg, ink) < 4.5) {
    il = l + (up ? -dl : dl);
    for (let k = 0; k < 50 && contrastOf(bg, make(il)) < 4.5; k++) il = Math.max(0, Math.min(100, il + (up ? -2 : 2)));
    ink = make(il);
  }
  return ink;
}

/** Ce que Ratio a compris, en mots */
export function describeTaste(prefs = getPrefs()) {
  const samples = tasteSamples(prefs);
  if (samples.length < MIN_SAMPLES) return null;
  const rels = samples.map(relationOf);
  const colored = rels.filter((r) => !r.gray);
  const median = (a) => { const v = [...a].sort((p, q) => p - q); return v.length ? v[Math.floor(v.length / 2)] : 0; };
  const R = (vals) => Math.hypot(vals.reduce((a, v) => a + Math.cos((v * Math.PI) / 180), 0), vals.reduce((a, v) => a + Math.sin((v * Math.PI) / 180), 0)) / (vals.length || 1);
  const absHue = colored.length >= 2 && R(colored.map((r) => r.ih)) > R(colored.map((r) => r.dh)) + 0.05;
  const meanHue = (Math.atan2(colored.reduce((a, r) => a + Math.sin((r.ih * Math.PI) / 180), 0), colored.reduce((a, r) => a + Math.cos((r.ih * Math.PI) / 180), 0)) * 180) / Math.PI;
  const hue = colored.length < rels.length / 2 ? 'plutôt neutre (gris, noir ou blanc)'
    : absHue ? `ABS:${colorWord(hslToHex(meanHue, 70, 55)).toLowerCase()}`
    : median(colored.map((r) => Math.abs(r.dh))) < 20 ? 'de la même teinte que le fond'
      : median(colored.map((r) => Math.abs(r.dh))) < 70 ? 'd’une teinte voisine du fond' : 'd’une teinte qui contraste avec le fond';
  const sat = median(colored.map((r) => r.is));
  const adj = !colored.length ? '' : sat > 60 ? 'vif' : sat > 25 ? 'doux' : 'peu coloré';
  const dir = (list) => {
    if (!list.length) return null;
    const ups = list.filter((r) => r.dl > 0).length;
    return ups > list.length / 2 ? 'plus clair' : 'plus foncé';
  };
  const darkBg = dir(rels.filter((r) => r.bl < 50));
  const lightBg = dir(rels.filter((r) => r.bl >= 50));
  const bits = [hue.startsWith('ABS:') ? `Un texte ${hue.slice(4)}${adj ? ' ' + adj : ''}, quel que soit le fond.` : `Un texte ${hue}${adj ? ', ' + adj : ''}.`];
  if (darkBg) bits.push(`Sur fond foncé : ${darkBg}.`);
  if (lightBg) bits.push(`Sur fond clair : ${lightBg}.`);
  return { count: samples.length, text: bits.join(' ') };
}
setTasteFn((bg) => tasteInkFor(bg));
