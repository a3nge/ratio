/* Recherche tolérante : sans accents ni majuscules, mots dans n'importe quel ordre, début de mot,
   et fautes de frappe (une lettre en trop, en moins, changée ou inversée ; deux pour les mots longs). */
export const fold = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae').replace(/[’'`\-_.,;:/()«»"!?]/g, ' ').replace(/\s+/g, ' ').trim();

/** Distance de Damerau-Levenshtein (variante OSA), arrêtée dès qu'elle dépasse max */
export function distance(a, b, max = 2) {
  if (Math.abs(a.length - b.length) > max) return max + 1;
  const m = a.length, n = b.length;
  let p2 = null, p = Array.from({ length: n + 1 }, (_, j) => j);
  for (let i = 1; i <= m; i++) {
    const c = [i];
    let best = i;
    for (let j = 1; j <= n; j++) {
      let v = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (p2 && i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) v = Math.min(v, p2[j - 2] + 1);
      c[j] = v; if (v < best) best = v;
    }
    if (best > max) return max + 1;
    p2 = p; p = c;
  }
  return p[n];
}
const tol = (w) => (w.length >= 8 ? 2 : w.length >= 4 ? 1 : 0);

/** Score d'un mot cherché dans une liste de mots : 0 début de mot, 1 au milieu, 2 avec faute, -1 absent */
function wordScore(w, words, joined) {
  if (words.some((t) => t.startsWith(w))) return 0;
  if (w.length >= 3 && joined.includes(w)) return 1;
  const k = tol(w);
  if (!k) return -1;
  for (const t of words) {
    if (t.length < 3) continue;
    if (distance(w, t, k) <= k) return 2;
    // Faute dans un début de mot (« valsie » → « valise… »)
    for (const len of [w.length - 1, w.length, w.length + 1]) if (len >= 3 && len < t.length && distance(w, t.slice(0, len), k) <= k) return 2;
  }
  return -1;
}

/** Score d'un texte pour une recherche : plus petit = meilleur, Infinity = ne correspond pas */
export function fuzzyScore(query, text) {
  const q = fold(query);
  if (!q) return 0;
  const hay = fold(text);
  if (!hay) return Infinity;
  if (hay === q) return 0;
  if (hay.startsWith(q)) return 0.5;
  const words = hay.split(' ');
  let total = 1;
  for (const w of q.split(' ')) {
    if (/^\d/.test(w)) { if (!hay.replace(/ /g, '').includes(w.replace(',', '.')) && !hay.includes(w)) return Infinity; continue; }
    const s = wordScore(w, words, hay);
    if (s < 0) return Infinity;
    total += s;
  }
  return total;
}
export const fuzzyMatch = (query, text) => fuzzyScore(query, text) < Infinity;
/** Trie une liste par pertinence (texte donné par get) et garde ce qui correspond */
export function fuzzyFilter(list, query, get = (x) => x) {
  if (!fold(query)) return list;
  return list.map((x, i) => [fuzzyScore(query, get(x)), i, x]).filter(([s]) => s < Infinity).sort((a, b) => a[0] - b[0] || a[1] - b[1]).map(([, , x]) => x);
}
