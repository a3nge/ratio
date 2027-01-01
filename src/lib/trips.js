import { getState, insert, update, remove } from './store.js';
import { parseYmd, addDays, ymd } from './dates.js';

const LEGACY = [
  { id: 'vol', label: 'Vol', cat: 'transport', legacy: true, icon: 'M12 2.5c.8 0 1.5.7 1.5 1.5v5.5l7.5 4.5v2l-7.5-2.5V18l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5v-4.5L3 16v-2l7.5-4.5V4c0-.8.7-1.5 1.5-1.5z' },
  { id: 'train', label: 'Train', cat: 'transport', legacy: true, icon: 'M8 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM6 10h12M9 13h.01M15 13h.01M9 16l-2.5 5M15 16l2.5 5' },
  { id: 'bus', label: 'Bus / car', cat: 'transport', legacy: true, icon: 'M7 3h10a2 2 0 0 1 2 2v12H5V5a2 2 0 0 1 2-2zM5 11h14M8 17v3M16 17v3M8.5 14h.01M15.5 14h.01' },
];
/** Types proposés à la création. Un « Transport » se découpe en trajet aller / retour et en étapes, comme dans l'agenda. */
export const BOOKING_KINDS = [
  { id: 'transport', label: 'Transport', cat: 'transport', legs: true, icon: 'M8 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM6 10h12M9 13h.01M15 13h.01M9 16l-2.5 5M15 16l2.5 5' },
  { id: 'hebergement', label: 'Logement', cat: 'logement', address: true, icon: 'M3 19V8M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6M7 10a2 2 0 1 1 0 4 2 2 0 0 1 0-4z' },
  { id: 'location', label: 'Location de voiture', cat: 'transport', address: true, icon: 'M4 16v-4l2.2-5h11.6l2.2 5v4zM4 12h16M7.5 16v2.5M16.5 16v2.5' },
  { id: 'activite', label: 'Activité', cat: 'activites', address: true, icon: 'M4 9a2 2 0 0 0 0 4v5h16v-5a2 2 0 0 0 0-4V6H4zM14 6v12' },
  { id: 'autre', label: 'Autre', cat: 'divers', address: true, icon: 'M12 5v14M5 12h14' },
];
export const kindOf = (id) => BOOKING_KINDS.find((k) => k.id === id) || LEGACY.find((k) => k.id === id) || BOOKING_KINDS[4];
/** Une réservation à étapes (nouveau « Transport » ou ancien vol / train / bus) */
export const isTransportBooking = (b) => b.kind === 'transport' || Array.isArray(b.legs) && b.legs.length > 0 || ['vol', 'train', 'bus'].includes(b.kind);

export const EXPENSE_CATS = [
  { id: 'transport', label: 'Transport', color: '#FCCCDC' },
  { id: 'logement', label: 'Logement', color: '#E4DDD3' },
  { id: 'repas', label: 'Repas', color: '#8DB051' },
  { id: 'activites', label: 'Activités', color: '#C76B86' },
  { id: 'divers', label: 'Divers', color: '#9C8B76' },
];
export const catOf = (id) => EXPENSE_CATS.find((c) => c.id === id) || EXPENSE_CATS[4];

export const PACKING_TEMPLATES = [
  { id: 'essentiels', label: 'Essentiels', items: [['Carte d’identité ou passeport', 'Documents'], ['Billets et réservations', 'Documents'], ['Carte bancaire', 'Documents'], ['Chargeur de téléphone', 'Divers'], ['Batterie externe', 'Divers'], ['Trousse de toilette', 'Toilette'], ['Médicaments', 'Toilette']] },
  { id: 'hiver', label: 'Ville en hiver', items: [['Manteau chaud', 'Vêtements'], ['Écharpe et bonnet', 'Vêtements'], ['Gants', 'Vêtements'], ['Pulls', 'Vêtements'], ['Chaussures de marche imperméables', 'Vêtements'], ['Parapluie pliable', 'Divers'], ['Baume à lèvres', 'Toilette']] },
  { id: 'plage', label: 'Plage', items: [['Maillot de bain', 'Vêtements'], ['Serviette de plage', 'Divers'], ['Crème solaire', 'Toilette'], ['Lunettes de soleil', 'Divers'], ['Chapeau', 'Vêtements'], ['Sandales', 'Vêtements'], ['Après-soleil', 'Toilette']] },
  { id: 'weekend', label: 'Week-end', items: [['Tenues pour 2 jours', 'Vêtements'], ['Pyjama', 'Vêtements'], ['Chargeur de téléphone', 'Divers'], ['Trousse de toilette', 'Toilette']] },
  { id: 'rando', label: 'Randonnée', items: [['Chaussures de randonnée', 'Vêtements'], ['Veste de pluie', 'Vêtements'], ['Gourde', 'Divers'], ['Sac à dos', 'Divers'], ['Trousse de secours', 'Divers'], ['Lampe frontale', 'Divers'], ['Carte ou appli hors ligne', 'Divers']] },
];

export function eur(n) {
  return Number(n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: Number(n) % 1 ? 2 : 0 });
}

export function tripDays(trip) {
  const out = [];
  for (let d = parseYmd(trip.start_date); ymd(d) <= trip.end_date; d = addDays(d, 1)) out.push(d);
  return out;
}

export const isSpanEvent = (e, trip) => e.external_uid === 'trip:' + trip.id;

/** Événement « journée entière » qui représente le voyage dans l'agenda (compte à rebours compris) */
export async function syncTripEvent(trip, categoryId) {
  const st = getState();
  const ev = st.events.find((e) => e.external_uid === 'trip:' + trip.id);
  // Dates à fixer : le voyage n'apparaît pas encore dans l'agenda
  if (trip.dates_tbd) { if (ev) await remove('events', ev.id); return null; }
  const row = { title: trip.name, all_day: true, start_date: trip.start_date, end_date: trip.end_date, starts_at: null, ends_at: null, trip_id: trip.id, location: trip.destination || null };
  if (trip.destination_lat != null || ev?.location_lat != null) { row.location_lat = trip.destination_lat ?? null; row.location_lon = trip.destination_lon ?? null; }
  // Catégorie dans l'agenda (undefined : on ne change rien ; null : la couleur du voyage)
  if (categoryId !== undefined) row.category_id = categoryId;
  if (ev) return update('events', ev.id, row);
  return insert('events', { category_id: null, ...row, countdown: true, external_uid: 'trip:' + trip.id });
}

/** Lignes du budget : dépenses saisies + réservations qui ont un montant */
/**
 * Budget : une vue d'ensemble, calculée à partir des trajets, des réservations, des éléments du programme
 * (activités, repas, courses… avec un montant) et des anciennes dépenses. Les idées de l'esquisse sont comptées à part.
 */
export function budgetLines(trip, bookings, expenses, items = []) {
  const fromBookings = bookings
    .filter((b) => b.trip_id === trip.id && b.amount != null)
    .map((b) => ({ id: b.id, label: b.title, category: kindOf(b.kind).cat, amount: Number(b.amount), paid: b.paid, booking: true, trajet: isTransportBooking(b), paid_by: b.paid_by, split: b.split }));
  // Les remboursements entre voyageurs ne sont pas des dépenses du voyage (ils comptent seulement dans « qui doit quoi »)
  const own = expenses.filter((x) => x.trip_id === trip.id && !x.is_transfer).map((x) => ({ ...x, amount: Number(x.amount), booking: false }));
  const fromItems = items.filter((x) => x.trip_id === trip.id && x.amount != null && x.amount !== '')
    .map((x) => ({ id: x.id, label: x.title, category: x.category || itemKindOf(x.kind).cat, amount: Number(x.amount), paid: x.paid, item: true, idea: x.status === 'idee', day: x.day, paid_by: x.paid_by, split: x.split }));
  const all = [...fromBookings, ...fromItems, ...own];
  const lines = all.filter((l) => !l.idea);
  const ideas = all.filter((l) => l.idea);
  const planned = lines.reduce((s, l) => s + l.amount, 0);
  const ideasTotal = ideas.reduce((s, l) => s + l.amount, 0);
  const paid = lines.filter((l) => l.paid).reduce((s, l) => s + l.amount, 0);
  const byCat = EXPENSE_CATS.map((c) => ({ ...c, total: lines.filter((l) => l.category === c.id).reduce((s, l) => s + l.amount, 0) })).filter((c) => c.total > 0);
  return { lines, ideas, planned, ideasTotal, paid, byCat };
}

/* ---------- Éléments du programme (esquisse ou prévus) ---------- */
export const ITEM_KINDS = [
  { id: 'activite', label: 'Activité', cat: 'activites', icon: 'M4 9a2 2 0 0 0 0 4v5h16v-5a2 2 0 0 0 0-4V6H4zM14 6v12', ph: 'Plage, randonnée, spectacle…' },
  { id: 'visite', label: 'Visite', cat: 'activites', icon: 'M3 21h18M5 21V10l7-6 7 6v11M9 21v-6h6v6', ph: 'Musée, château, quartier…' },
  { id: 'repas', label: 'Repas', cat: 'repas', icon: 'M7 3v8a2 2 0 0 0 2 2h0a2 2 0 0 0 2-2V3M9 13v8M17 3c-2 0-3 2-3 5s1 4 3 4v9', ph: 'Restaurant, pique-nique…' },
  { id: 'depense', label: 'Dépense', cat: 'divers', icon: 'M6 6h15l-1.5 8.5H7.5zM6 6 5 3H2M9 20a1 1 0 1 0 0-.01zM18 20a1 1 0 1 0 0-.01z', ph: 'Courses, souvenirs, taxi…' },
  { id: 'autre', label: 'Autre', cat: 'divers', icon: 'M12 5v14M5 12h14', ph: 'Note, rendez-vous…' },
];
export const itemKindOf = (id) => ITEM_KINDS.find((k) => k.id === id) || ITEM_KINDS[0];
export const MOMENTS = [
  { id: 'matin', label: 'Matin', at: '09:00' },
  { id: 'midi', label: 'Midi', at: '12:30' },
  { id: 'apres_midi', label: 'Après-midi', at: '15:00' },
  { id: 'soir', label: 'Soir', at: '19:30' },
];
export const momentOf = (id) => MOMENTS.find((m) => m.id === id) || null;
/** Clé de tri dans une journée : l'heure, sinon le moment, sinon la fin de journée */
export const itemSortKey = (x) => x.time || momentOf(x.moment)?.at || (x.all_day === false && x.starts_at ? x.starts_at.slice(11, 16) : '99:99');

/* ---------- Valise : groupe deviné à partir du nom de l'objet ---------- */
const PACKING_GUESS = [
  ['Documents', ['passeport', 'carte d’identité', "carte d'identité", 'identité', 'billet', 'réservation', 'visa', 'permis', 'carte bancaire', 'assurance', 'carte vitale', 'espèces', 'argent', 'portefeuille', 'ticket']],
  ['Vêtements', ['pull', 'pantalon', 'jean', 'robe', 'jupe', 't-shirt', 'tee-shirt', 'chemise', 'short', 'manteau', 'veste', 'imperméable', 'chaussette', 'culotte', 'slip', 'caleçon', 'soutien', 'pyjama', 'maillot', 'chaussure', 'basket', 'sandale', 'tong', 'botte', 'écharpe', 'bonnet', 'gant', 'chapeau', 'casquette', 'ceinture', 'sweat', 'gilet', 'legging', 'collant']],
  ['Toilette', ['brosse', 'dentifrice', 'shampo', 'gel douche', 'savon', 'déodorant', 'crème', 'solaire', 'rasoir', 'maquillage', 'mascara', 'parfum', 'médicament', 'doliprane', 'pansement', 'trousse', 'coton', 'lentille', 'peigne', 'baume', 'serviette hygiénique', 'tampon', 'cup menstruelle', 'après-soleil', 'démaquillant']],
  ['Électronique', ['chargeur', 'câble', 'cable', 'batterie', 'adaptateur', 'écouteur', 'casque', 'téléphone', 'ordinateur', 'tablette', 'kindle', 'liseuse', 'appareil photo', 'prise', 'airpods', 'montre']],
];
const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/’/g, "'");
export function guessPackingGroup(text) {
  const t = ' ' + norm(text) + ' ';
  if (t.trim().length < 2) return null;
  for (const [group, words] of PACKING_GUESS) if (words.some((w) => t.includes(norm(w)))) return group;
  return null;
}


/* ---------- Répartition des dépenses entre voyageurs ---------- */
const cents = (n) => Math.round(n * 100);
/** Voyageurs : la personne qui a créé le voyage, les personnes invitées, puis les voyageurs sans compte */
export function tripPeople(trip, shares = [], me) {
  const owner = trip.user_id || me || 'moi';
  return [
    { id: owner, email: shares[0]?.owner_email },
    ...shares.filter((x) => x.kind === 'trip' && x.trip_id === trip.id).map((x) => ({ id: x.user_id, email: x.email })),
    ...(trip.travelers || []).map((t) => ({ id: t.id, name: t.name, color: t.color, guest: true })),
  ].filter((p, i, a) => a.findIndex((q) => q.id === p.id) === i);
}
/** Part de chacun dans une dépense : { id: montant } (au centime près, le reste va aux premiers) */
export function shareOf(line, ids) {
  const sp = line.split || {};
  const who = (sp.ids?.length ? sp.ids.filter((id) => ids.includes(id)) : ids);
  if (!who.length) return {};
  const total = cents(Number(line.amount) || 0);
  const out = {};
  if (sp.mode === 'montants') {
    who.forEach((id) => { out[id] = cents(Number(sp.values?.[id]) || 0); });
  } else {
    const w = who.map((id) => (sp.mode === 'parts' ? Math.max(0, Number(sp.values?.[id]) || 0) : 1));
    const sum = w.reduce((a, b) => a + b, 0) || who.length;
    let given = 0;
    who.forEach((id, i) => { out[id] = Math.floor((total * (w[i] || (sum === who.length ? 1 : 0))) / sum); given += out[id]; });
    for (let i = 0; given < total && i < who.length * 2; i++) { const id = who[i % who.length]; if ((w[i % who.length] || 0) > 0 || sp.mode !== 'parts') { out[id] += 1; given += 1; } }
  }
  return Object.fromEntries(Object.entries(out).map(([k, v]) => [k, v / 100]));
}
/**
 * Qui a payé quoi, qui a consommé quoi, et les remboursements les moins nombreux pour être quittes.
 * Seules les dépenses déjà payées comptent ; sans « payé par », c'est la personne qui a créé le voyage.
 */
export function settle(lines, transfers, people) {
  const ids = people.map((p) => p.id);
  // paid / owed : tout compris (remboursements inclus) pour l'équilibre ; spent / share : seulement les dépenses du voyage
  const by = Object.fromEntries(ids.map((id) => [id, { paid: 0, owed: 0, spent: 0, share: 0, net: 0, byCat: {} }]));
  for (const l of [...lines, ...transfers]) {
    if (!l.paid && !l.is_transfer) continue;
    const payer = ids.includes(l.paid_by) ? l.paid_by : ids[0];
    by[payer].paid += cents(Number(l.amount) || 0);
    if (!l.is_transfer) by[payer].spent += cents(Number(l.amount) || 0);
    for (const [id, v] of Object.entries(shareOf(l, ids))) {
      by[id].owed += cents(v);
      if (!l.is_transfer) { by[id].share += cents(v); by[id].byCat[l.category] = (by[id].byCat[l.category] || 0) + v; }
    }
  }
  ids.forEach((id) => { by[id].net = by[id].paid - by[id].owed; });
  // Remboursements : à chaque fois, la personne qui doit le plus rembourse celle à qui l'on doit le plus
  const debt = ids.map((id) => ({ id, v: -by[id].net })).filter((x) => x.v > 0);
  const cred = ids.map((id) => ({ id, v: by[id].net })).filter((x) => x.v > 0);
  const moves = [];
  while (debt.length && cred.length) {
    debt.sort((a, b) => b.v - a.v); cred.sort((a, b) => b.v - a.v);
    const d = debt[0], c = cred[0], v = Math.min(d.v, c.v);
    if (v > 0) moves.push({ from: d.id, to: c.id, amount: v / 100 });
    d.v -= v; c.v -= v;
    if (d.v <= 0) debt.shift();
    if (c.v <= 0) cred.shift();
  }
  for (const id of ids) { const x = by[id]; by[id] = { paid: x.paid / 100, owed: x.owed / 100, spent: x.spent / 100, share: x.share / 100, net: x.net / 100, byCat: x.byCat }; }
  return { by, moves };
}
