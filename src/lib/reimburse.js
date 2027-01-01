/* Remboursements attendus : reste à recevoir, retard, et virements reçus qui y ressemblent. */

export const REIMB_KINDS = [
  { id: 'sante', label: 'Santé', icon: 'M12 5v14M5 12h14', color: '#A6C888' },
  { id: 'frais', label: 'Note de frais', icon: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7', color: '#E4DDD3' },
  { id: 'pret', label: 'Argent prêté', icon: 'M7 7h11l-3-3M17 17H6l3 3', color: '#FCCCDC' },
  { id: 'achat', label: 'Retour d’achat', icon: 'M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0', color: '#F5CF8B' },
  { id: 'autre', label: 'Autre', icon: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3', color: '#C9B8E8' },
];
export const kindOf = (id) => REIMB_KINDS.find((k) => k.id === id) || REIMB_KINDS[REIMB_KINDS.length - 1];

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]+/g, ' ');
// Mots qui désignent souvent l'organisme sur le relevé
const ALIASES = { secu: ['cpam', 'ameli', 'assurance maladie', 'secu'], 'securite sociale': ['cpam', 'ameli', 'assurance maladie'], cpam: ['cpam', 'ameli', 'assurance maladie'], ameli: ['cpam', 'ameli'], mutuelle: ['mutuelle', 'mut ', 'harmonie', 'mgen', 'alan', 'malakoff', 'axa', 'ag2r', 'swiss life', 'generali', 'mnh', 'apgis'] };

export const receivedOf = (r) => (r.received || []).reduce((s, x) => s + (Number(x.amount) || 0), 0);
export const leftOf = (r) => Math.max(0, Math.round((Number(r.amount) - receivedOf(r)) * 100) / 100);

/** État : reçu, partiel, en retard, en attente */
export function stateOf(r, today) {
  const got = receivedOf(r);
  if (r.done || got >= Number(r.amount) - 0.005) return 'recu';
  if (r.expected_on && r.expected_on < today) return 'retard';
  if (got > 0) return 'partiel';
  return 'attente';
}

function words(r) {
  const src = norm(r.source).trim();
  const out = new Set(src.split(' ').filter((w) => w.length >= 3));
  for (const [k, list] of Object.entries(ALIASES)) if (src.includes(k)) list.forEach((w) => out.add(w.trim()));
  return [...out];
}

/**
 * Virements reçus qui pourraient être ce remboursement : montant égal (ou partiel), libellé qui cite
 * l'organisme ou la personne, catégorie « Remboursements », après la dépense. Les mieux notés d'abord.
 */
export function candidatesFor(r, txs, taken = new Set()) {
  const left = leftOf(r);
  if (left <= 0) return [];
  const from = r.spent_on || (r.created_at ? r.created_at.slice(0, 10) : '0000');
  const ws = words(r);
  const out = [];
  for (const t of txs) {
    const a = Number(t.amount);
    if (!(a > 0) || taken.has(t.id) || t.booking_date < from || a > left + 0.01) continue;
    const label = norm(`${t.label} ${t.raw_label || ''}`);
    let score = 0;
    if (Math.abs(a - left) < 0.01) score += 3;
    else if (Math.abs(a - Number(r.amount)) < 0.01) score += 2;
    if (ws.some((w) => label.includes(w))) score += 3;
    if (t.category === 'remboursements') score += 1;
    if (score >= 3) out.push({ t, score });
  }
  return out.sort((x, y) => y.score - x.score || y.t.booking_date.localeCompare(x.t.booking_date)).map((x) => x.t);
}

/** Virements déjà rattachés à un remboursement (pour ne pas les proposer deux fois) */
export function takenTxs(list) {
  const s = new Set();
  for (const r of list) for (const x of r.received || []) if (x.tx) s.add(x.tx);
  return s;
}
