export const KINDS = [
  { id: 'todo', label: 'À faire', plural: 'À faire', detail: 'Échéance ou note', section: 'Groupe' },
  { id: 'achats', label: 'Achats', plural: 'Achats', detail: 'Prix', section: 'Groupe' },
  { id: 'courses', label: 'Courses', plural: 'Courses', detail: 'Quantité', section: 'Rayon' },
  { id: 'chansons', label: 'Chansons', plural: 'Chansons', detail: 'Artiste', section: 'Groupe' },
  { id: 'autre', label: 'Autre', plural: 'Autres', detail: 'Détail', section: 'Groupe' },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[4];

/** Résumé affiché sur la carte d'une liste */
export function summary(kind, items) {
  const left = items.filter((i) => !i.done).length;
  const done = items.length - left;
  if (!items.length) return 'Liste vide';
  if (kind === 'todo') return `${done} sur ${items.length} faite${done > 1 ? 's' : ''}`;
  if (kind === 'chansons') return `${left} titre${left > 1 ? 's' : ''} à chanter`;
  if (kind === 'achats') { const t = priceTotal(items); return `${left} idée${left > 1 ? 's' : ''} en attente${t ? ' · ' + t : ''}`; }
  return `${left} article${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}`;
}

/* ---------- Prix en euros : exact, environ, ou fourchette ---------- */
const euro = (n) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';

export function formatPrice(item) {
  if (item.price_min == null && item.price_max == null) return '';
  const a = item.price_min ?? item.price_max, b = item.price_max ?? item.price_min;
  if (Number(a) !== Number(b)) return `${euro(a).replace(' €', '')} – ${euro(b)}`;
  return (item.price_approx ? '≈ ' : '') + euro(a);
}

/** Total des éléments non cochés : « 120 € », « ≈ 120 € » ou « 100 – 150 € » */
export function priceTotal(items) {
  const priced = items.filter((i) => !i.done && (i.price_min != null || i.price_max != null));
  if (!priced.length) return null;
  let lo = 0, hi = 0, approx = false;
  for (const i of priced) {
    const a = Number(i.price_min ?? i.price_max), b = Number(i.price_max ?? i.price_min);
    lo += a; hi += b;
    if (i.price_approx || a !== b) approx = true;
  }
  if (lo !== hi) return `${euro(lo).replace(' €', '')} – ${euro(hi)}`;
  return (approx ? '≈ ' : '') + euro(lo);
}

export const hasPrices = (kind) => kind === 'achats' || kind === 'autre';
