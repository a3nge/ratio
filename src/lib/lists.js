export const KINDS = [
  { id: 'todo', label: 'À faire', plural: 'À faire', detail: 'Note', section: 'Groupe' },
  { id: 'achats', label: 'Achats', plural: 'Achats', detail: 'Prix', section: 'Groupe' },
  { id: 'courses', label: 'Courses', plural: 'Courses', detail: 'Quantité', section: 'Rayon' },
  { id: 'chansons', label: 'Chansons', plural: 'Chansons', detail: 'Artiste', section: 'Groupe' },
  { id: 'autre', label: 'Autre', plural: 'Autres', detail: 'Détail', section: 'Groupe' },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[4];

/** Résumé affiché sur la carte d'une liste */
export function summary(kind, all) {
  const items = all.filter((i) => !i.parent_id); // les sous-tâches comptent dans leur tâche
  const left = items.filter((i) => !i.done).length;
  const done = items.length - left;
  if (!items.length) return 'Liste vide';
  if (kind === 'todo') {
    const t = durationTotal(all);
    const late = items.filter((i) => !i.done && dueInfo(i.due_date)?.tone === 'late').length;
    return [`${done} sur ${items.length} faite${done > 1 ? 's' : ''}`, t && `≈ ${t}`, late && `${late} en retard`].filter(Boolean).join(' · ');
  }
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

/* ---------- Tâches : temps d'exécution et date limite ---------- */
export const hasTasks = (kind) => kind === 'todo' || kind === 'autre';

export function durationLabel(min) {
  if (min == null || min <= 0) return '';
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}` : `${m} min`;
}
export const childrenOf = (items, id) => items.filter((i) => i.parent_id === id).sort((a, b) => a.position - b.position);

/** Durée d'une tâche : la somme de ses sous-tâches si elle en a (seulement celles restantes si remaining), sinon la sienne */
export function taskMinutes(item, items, remaining = false) {
  const kids = childrenOf(items, item.id);
  if (!kids.length) return item.duration_minutes > 0 ? item.duration_minutes : 0;
  return kids.filter((k) => !remaining || !k.done).reduce((n, k) => n + (k.duration_minutes > 0 ? k.duration_minutes : 0), 0);
}
/** Temps restant de la liste : tâches non cochées, sous-tâches comprises */
export function durationTotal(items) {
  const t = items.filter((i) => !i.parent_id && !i.done).reduce((n, i) => n + taskMinutes(i, items, true), 0);
  return t ? durationLabel(t) : '';
}

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const ymdOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Date limite lisible : { text, tone } avec tone = late | today | soon | '' */
export function dueInfo(due, now = new Date()) {
  if (!due) return null;
  const today = ymdOf(now);
  const [y, m, d] = due.split('-').map(Number);
  const days = Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
  const date = `${d} ${MOIS[m - 1]}${y !== now.getFullYear() ? ' ' + y : ''}`;
  if (due < today) return { text: days === -1 ? 'En retard · hier' : `En retard · ${date}`, tone: 'late', days };
  if (days === 0) return { text: 'Aujourd’hui', tone: 'today', days };
  if (days === 1) return { text: 'Demain', tone: 'soon', days };
  if (days < 7) return { text: `Dans ${days} jours`, tone: 'soon', days };
  return { text: `Avant le ${date}`, tone: '', days };
}
export { ymdOf };

/* ---------- Lien d'un élément : site web ou adresse e-mail ---------- */
const EMAIL = /^[^\s@<>()]+@[^\s@<>()]+\.[^\s@<>()]{2,}$/;
/** Texte saisi → lien utilisable (https://… ou mailto:…), null si vide, false si invalide */
export function normalizeLink(raw) {
  const v = (raw || '').trim();
  if (!v) return null;
  if (/^mailto:/i.test(v)) return EMAIL.test(v.slice(7)) ? v : false;
  if (EMAIL.test(v)) return 'mailto:' + v;
  const withScheme = /^[a-z][a-z0-9+.-]*:\/\//i.test(v) ? v : 'https://' + v;
  try {
    const u = new URL(withScheme);
    if (!/^https?:$/.test(u.protocol) || !u.hostname.includes('.')) return false;
    return u.href;
  } catch { return false; }
}
/** Lien → { href, label, mail } pour l'affichage */
export function linkInfo(link) {
  if (!link) return null;
  if (/^mailto:/i.test(link)) return { href: link, label: link.slice(7), mail: true };
  try {
    const u = new URL(link);
    const path = u.pathname === '/' ? '' : u.pathname.replace(/\/$/, '');
    const label = u.hostname.replace(/^www\./, '') + (path.length > 24 ? path.slice(0, 22) + '…' : path);
    return { href: u.href, label, mail: false };
  } catch { return { href: link, label: link, mail: false }; }
}
/** Pour remplir le champ : on retire mailto: */
export const linkInput = (link) => (link ? link.replace(/^mailto:/i, '') : '');
