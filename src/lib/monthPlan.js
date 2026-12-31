/* Ratio — plan du mois : un brouillon de revenus et de blocs de dépenses, sans effet sur les comptes.
   Une fois validé pour un mois, il sert de référence : réel contre prévu, et alertes de dépassement. */
import { bankCat, monthKey, ymdOf } from './bank.js';

/* Couleurs des blocs (palette vérifiée : distinctes, y compris pour les daltonismes, sur fond sombre).
   Ordre fixe : abonnements, charges fixes, ponctuelles, reste à vivre, puis deux blocs perso.
   Au-delà, les blocs perso sont regroupés en « Autres blocs » dans la barre. */
export const PLAN_COLORS = { abonnements: '#D9648A', charges: '#C08A2E', ponctuel: '#8A8FE0', reste: '#4FA772', epargne: '#6FA3F0', quotidien: '#3FB58A' };
const PERSO_COLORS = ['#E0704A', '#2FA6C4'];
export const OTHER_COLOR = '#8C8580';

export const THEMES = {
  abonnements: { title: 'Abonnements', categories: ['abonnements'] },
  charges: { title: 'Charges fixes', categories: ['logement', 'factures', 'impots', 'frais'] },
  ponctuel: { title: 'Dépenses ponctuelles', categories: [] },
  epargne: { title: 'Épargne', categories: ['epargne'] },
  quotidien: { title: 'Courses et maison', categories: ['courses'] },
  perso: { title: 'Nouvelle enveloppe', categories: [] },
};

/* Familles d'enveloppes : l'épargne d'abord, ce qui part tout seul, le quotidien, ce qu'on met de côté */
export const FAMILIES = [
  { id: 'epargne', label: 'Épargne · servie en premier', short: 'Épargne' },
  { id: 'fixe', label: 'Fixe · part tout seul', short: 'Fixe' },
  { id: 'quotidien', label: 'Au quotidien', short: 'Au quotidien' },
  { id: 'cote', label: 'À mettre de côté', short: 'À mettre de côté' },
];
/** Famille d'une enveloppe : choisie, sinon déduite de son thème (plans d'avant) */
export function familyOf(b) {
  if (b.family) return b.family;
  if (b.theme === 'epargne') return 'epargne';
  if (b.theme === 'abonnements' || b.theme === 'charges') return 'fixe';
  if (b.theme === 'ponctuel') return 'cote';
  return 'quotidien';
}
/** Enveloppes rangées par famille, dans l'ordre des familles puis dans leur ordre d'origine */
export const blocksByFamily = (blocks) => FAMILIES.map((f) => ({ ...f, blocks: blocks.filter((b) => familyOf(b) === f.id) }));
/** Dépense annuelle lissée : montant du mois */
export const monthlyOf = (annual) => Math.round((Number(annual) || 0) / 12 * 100) / 100;

const id = () => Math.random().toString(36).slice(2, 10);
export const keyOf = (ref) => (ref || '').replace(/[+-]$/, '');

/** Couleur de chaque bloc selon son thème et sa place parmi les blocs perso */
export function blockColors(blocks) {
  let n = 0;
  // Couleur choisie pour le bloc, sinon celle de son thème
  return Object.fromEntries(blocks.map((b) => { const auto = b.theme === 'perso' ? (PERSO_COLORS[n++] ?? OTHER_COLOR) : PLAN_COLORS[b.theme] || OTHER_COLOR; return [b.id, b.color || auto]; }));
}

export const newBlock = (theme, title, family = null) => ({ id: id(), theme, title: title || THEMES[theme].title, limit: null, categories: [...THEMES[theme].categories], items: [], ...(family ? { family } : {}) });
export const newItem = (label, amount, extra = {}) => ({ id: id(), label, amount: Math.abs(Number(amount) || 0), source: 'hypo', ref: null, category: null, ...extra });

/** Plan vide : les trois blocs de base */
export const emptyPlan = (account = null) => ({
  account, regul: { on: true, words: [...REGUL_DEFAULT] }, incomes: [],
  blocks: [newBlock('epargne'), newBlock('charges'), newBlock('abonnements'), newBlock('quotidien'), newBlock('ponctuel', 'Projets et grosses dépenses')],
});
const SAVING_WORDS = /livret|epargne|épargne|ldd|lep|\bpel\b|coffre|placement|assurance.vie/i;

/** Plan prérempli avec les revenus et charges habituels, et les dépenses prévues de ce mois */
export function prefilledPlan(regular, plans, month, account = null) {
  const data = emptyPlan(account);
  const [ep, ch, ab, , po] = data.blocks;
  for (const r of regular) {
    if (matchesRegul(data, r)) continue; // la régularisation reste hors plan
    const it = newItem(r.label, r.amount, { source: 'reel', ref: r.key });
    if (r.kind === 'revenu') data.incomes.push(it);
    else if (SAVING_WORDS.test(r.label || '')) ep.items.push(it); // virement habituel vers l'épargne
    else if (r.kind === 'abonnement') ab.items.push(it);
    else ch.items.push(it);
  }
  for (const p of plans.filter((x) => monthKey(x.date) === month)) {
    const it = newItem(p.label, p.amount, { source: 'hypo' });
    if (Number(p.amount) > 0) data.incomes.push(it); else po.items.push(it);
  }
  return data;
}

/** Copie d'un plan (nouveaux identifiants) */
export function copyPlan(data) {
  return {
    account: data.account || null,
    regul: data.regul || null,
    incomes: data.incomes.map((i) => ({ ...i, id: id() })),
    blocks: data.blocks.map((b) => ({ ...b, id: id(), items: b.items.map((i) => ({ ...i, id: id() })) })),
    ...(data.leftover ? { leftover: data.leftover } : {}),
    ...(data.autoSort ? { autoSort: true } : {}),
  };
}

/* ---------- Période couverte par un plan ---------- */
/** Fin d'une période d'un mois qui commence à `start` (veille du même jour le mois suivant) */
export function periodEnd(start) {
  const [y, m, d] = start.split('-').map(Number);
  const dim = new Date(y, m + 1, 0).getDate(); // jours du mois suivant
  return ymdOf(new Date(y, m, Math.min(d, dim) - 1));
}
/** Période d'un plan : du 1er du mois par défaut, ou à partir de la date choisie à la validation */
export function periodOf(plan) {
  const start = plan?.data?.period?.start || `${plan.month}-01`;
  return { start, end: periodEnd(start), custom: !!plan?.data?.period?.start && !plan.data.period.start.endsWith('-01') };
}

const sum = (list) => list.reduce((s, i) => s + (Number(i.amount) || 0), 0);

/**
 * Totaux du brouillon. Le budget d'un bloc est son plafond s'il en a un (et qu'il couvre ses dépenses),
 * sinon la somme de ses dépenses. Reste à vivre = revenus − budgets des blocs.
 */
export function planTotals(data) {
  const income = sum(data.incomes);
  const blocks = data.blocks.map((b) => {
    const items = sum(b.items);
    const limit = b.limit != null && b.limit !== '' ? Number(b.limit) : null;
    return { id: b.id, items, limit, budget: limit != null ? Math.max(limit, items) : items, overLimit: limit != null && items > limit ? items - limit : 0 };
  });
  const spend = blocks.reduce((s, b) => s + b.budget, 0);
  return { income, blocks, spend, left: income - spend };
}

/**
 * Ce qui compte pour un plan. Plan d'un compte précis : seules ses opérations, et les virements
 * vers tes autres comptes (ou depuis eux) sont des dépenses (ou des revenus) comme les autres.
 * Plan de tous les comptes : les virements internes restent neutres.
 */
export const planAccount = (data) => data?.account || null;
export function planOut(data, t) {
  if (planAccount(data) && t.account_id !== data.account) return false;
  return t.amount < 0 && (!bankCat(t.category).neutral || !!planAccount(data));
}
export function planIn(data, t) {
  if (planAccount(data) && t.account_id !== data.account) return false;
  return t.amount > 0 && (!bankCat(t.category).neutral || !!planAccount(data));
}

/**
 * Régularisation : à l'arrivée du salaire, le reste du mois précédent est redistribué vers d'autres comptes.
 * Ces mouvements sont hors plan : ni dépense, ni revenu, ni vie courante.
 * Reconnus par des mots du libellé (« Régularisation » par défaut) ou attribués à la main.
 */
export const REGUL_DEFAULT = ['Régularisation'];
const fold = (x) => (x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
export const regulOn = (data) => !!data?.regul?.on;
export const regulWords = (data) => (data?.regul?.words?.length ? data.regul.words : REGUL_DEFAULT);
export function matchesRegul(data, t) {
  if (!regulOn(data)) return false;
  const text = fold(`${t.label || ''} ${t.raw_label || ''} ${t.autoLabel || ''}`);
  return regulWords(data).some((w) => w.trim() && text.includes(fold(w.trim())));
}
/** Lignes du plan qui ressemblent à de la régularisation (à retirer des blocs) */
export const regulLines = (data) => (regulOn(data) ? [...data.incomes, ...data.blocks.flatMap((b) => b.items)].filter((it) => matchesRegul(data, { label: it.label })) : []);

/** Plan validé dont la période contient une date (le plus ancien d'abord s'ils se chevauchent) */
export function planForDate(all, date) {
  return all.filter((p) => p.status === 'validated' && p.data?.blocks && (() => { const pr = periodOf(p); return date >= pr.start && date <= pr.end; })())
    .sort((a, b) => periodOf(a).start.localeCompare(periodOf(b).start))[0] || null;
}

/** Toutes les lignes de dépenses du plan, avec leur bloc */
export const planLines = (data) => data.blocks.flatMap((b) => b.items.map((it) => ({ ...it, blockId: b.id, blockTitle: b.title })));

/**
 * Attributions manuelles : { idOpération: { to, key, amount, date } }, `to` = id d'une ligne, « block:<id> » ou « vie ».
 * Une opération « à venir » change d'identifiant quand la banque la comptabilise : on la retrouve alors
 * par marchand, montant et date proche.
 */
function resolveAssign(data, txs) {
  const assign = data.assign || {};
  const out = new Map();
  const byId = new Map(txs.map((t) => [t.id, t]));
  const taken = new Set();
  for (const [txId, a] of Object.entries(assign)) if (byId.has(txId)) { out.set(txId, a.to); taken.add(txId); }
  for (const [txId, a] of Object.entries(assign)) {
    if (byId.has(txId)) continue;
    const near = txs.find((t) => !taken.has(t.id) && t.key === a.key && Math.abs(Number(t.amount) - Number(a.amount)) < 0.01
      && Math.abs(Date.parse(t.booking_date) - Date.parse(a.date)) <= 6 * 86400000);
    if (near) { out.set(near.id, a.to); taken.add(near.id); }
  }
  return out;
}

/**
 * Réel de la période. Ordre de rangement d'une dépense : attribution manuelle, puis ligne du même marchand,
 * puis bloc qui suit sa catégorie ; sinon « vie courante », prise sur le reste à vivre.
 */
export function planActuals(data, txs, period, now = new Date()) {
  const today = ymdOf(now);
  const live = today >= period.start && today <= period.end;
  const inMonth = txs.filter((t) => (t.status === 'BOOK' && t.booking_date >= period.start && t.booking_date <= period.end) || (t.status === 'PDNG' && live));
  const lineBlock = new Map();
  const byKey = new Map();
  const byCat = new Map();
  for (const b of data.blocks) {
    for (const it of b.items) {
      lineBlock.set(it.id, b.id);
      if (it.ref && !byKey.has(keyOf(it.ref))) byKey.set(keyOf(it.ref), { block: b.id, item: it.id });
      if (it.category && !byCat.has(it.category)) byCat.set(it.category, b.id);
    }
  }
  for (const b of data.blocks) for (const c of b.categories || []) if (!byCat.has(c)) byCat.set(c, b.id);
  const manual = resolveAssign(data, inMonth);

  const blocks = Object.fromEntries(data.blocks.map((b) => [b.id, { spent: 0, txs: [], loose: 0 }]));
  const vie = { spent: 0, txs: [] };
  const items = {};        // par marchand (compatibilité)
  const byItem = {};       // par ligne du plan
  const itemTxs = {};
  const where = {};        // idOpération → { block, item, how }
  // Régularisation (hors plan) : attribuée à la main, ou reconnue par son libellé
  const regul = { out: 0, in: 0, txs: [] };
  const isRegul = (t) => { const m = manual.get(t.id); return m === 'regul' || (!m && matchesRegul(data, t)); };
  for (const t of inMonth.filter((x) => (planOut(data, x) || planIn(data, x)) && isRegul(x))) {
    if (t.amount < 0) regul.out -= t.amount; else regul.in += t.amount;
    regul.txs.push(t);
    where[t.id] = { block: null, item: null, how: 'regul' };
  }
  const isOut = (t) => planOut(data, t) && where[t.id]?.how !== 'regul';
  const isIn = (t) => planIn(data, t) && where[t.id]?.how !== 'regul';
  for (const t of inMonth.filter(isOut)) {
    const spent = -t.amount;
    let block = null, item = null, how = 'auto';
    const m = manual.get(t.id);
    if (m === 'vie') how = 'vie';
    else if (m && m.startsWith('block:') && blocks[m.slice(6)]) { block = m.slice(6); how = 'manual'; }
    else if (m && lineBlock.has(m)) { item = m; block = lineBlock.get(m); how = 'manual'; }
    else if (byKey.has(t.key)) { ({ block, item } = byKey.get(t.key)); how = 'ref'; }
    else if (byCat.has(t.category)) { block = byCat.get(t.category); how = 'cat'; }
    const slot = block ? blocks[block] : vie;
    slot.spent += spent;
    slot.txs.push(t);
    if (item) { byItem[item] = (byItem[item] || 0) + spent; (itemTxs[item] ||= []).push(t); } else if (block) blocks[block].loose += spent;
    items[t.key] = (items[t.key] || 0) + spent;
    where[t.id] = { block, item, how };
  }
  const incomeKeys = new Set(data.incomes.filter((i) => i.ref).map((i) => keyOf(i.ref)));
  let received = 0, other = 0;
  const incomeItems = {};
  for (const t of inMonth.filter(isIn)) {
    received += t.amount;
    if (incomeKeys.has(t.key)) incomeItems[t.key] = (incomeItems[t.key] || 0) + t.amount;
    else other += t.amount;
  }
  // À trier : dépenses ni attribuées à la main, ni reconnues par leur marchand
  const toSort = inMonth.filter((t) => isOut(t) && (where[t.id].how === 'auto' || where[t.id].how === 'cat'));
  return { blocks, vie, items, byItem, itemTxs, where, toSort, received, other, incomeItems, regul, expenses: inMonth.filter(isOut) };
}

/** Montant réel d'une ligne (dépenses attribuées ou marchand reconnu) ; revenus : marchand reconnu, sinon null */
export const itemActual = (it, actual, income = false) => (income ? (it.ref ? actual.incomeItems[keyOf(it.ref)] ?? 0 : null) : actual.byItem?.[it.id] ?? 0);

/** État d'une ligne : payée, en partie, à venir, dépassée, ou close à la main */
export function lineStatus(it, actual) {
  const got = actual.byItem?.[it.id] || 0;
  const amount = Number(it.amount) || 0;
  if (got > amount + 0.5) return { got, state: 'over', left: 0 };
  if (it.done) return { got, state: 'done', left: 0 };
  if (got >= amount - 0.5 && got > 0) return { got, state: 'paid', left: 0 };
  if (got > 0) return { got, state: 'partial', left: amount - got };
  return { got, state: 'todo', left: amount };
}

/**
 * Alertes d'un plan validé : blocs qui dépassent leur budget, et où faire la concession
 * pour garder le reste à vivre prévu (marges des autres blocs, puis vie courante).
 */
export function planAlerts(data, actual, now = new Date(), period) {
  const totals = planTotals(data);
  // Part de la période écoulée (aujourd'hui compris)
  const day = 86400000, t0 = Date.parse(period.start + 'T00:00:00'), t1 = Date.parse(period.end + 'T00:00:00') + day;
  const elapsed = Math.min(1, Math.max(0, (Date.parse(ymdOf(now) + 'T00:00:00') + day - t0) / (t1 - t0)));
  const rows = data.blocks.map((b) => {
    const t = totals.blocks.find((x) => x.id === b.id);
    const slot = actual.blocks[b.id] || { spent: 0, txs: [], loose: 0 };
    const spent = slot.spent;
    // Encore attendu : ce qui reste de chaque ligne ; les lignes hypothétiques sans dépense attribuée
    // peuvent être couvertes par les dépenses du bloc rangées par catégorie
    const lines = b.items.map((it) => ({ ...it, ...lineStatus(it, actual) }));
    const pendingRef = lines.filter((l) => l.ref || l.got > 0).reduce((s2, l) => s2 + l.left, 0);
    const pendingHypo = Math.max(0, lines.filter((l) => !l.ref && !l.got && !l.done).reduce((s2, l) => s2 + Number(l.amount), 0) - (slot.loose || 0));
    const expected = pendingRef + pendingHypo;
    return {
      id: b.id, title: b.title, budget: t.budget, spent, expected, lines, loose: slot.loose || 0,
      over: Math.max(0, spent - t.budget), margin: Math.max(0, t.budget - spent - expected),
      ratio: t.budget ? spent / t.budget : spent > 0 ? 2 : 0,
    };
  });
  const over = rows.filter((r) => r.over > 0.5);
  const overTotal = over.reduce((s, r) => s + r.over, 0);
  const lifeLeft = totals.left - actual.vie.spent;               // reste à vivre encore disponible
  const lifePace = totals.left * elapsed;                        // ce qui « devrait » être dépensé à ce stade
  const lifeTone = actual.vie.spent > totals.left ? 'over' : actual.vie.spent > lifePace * 1.1 + 5 ? 'fast' : 'ok';
  // Concessions possibles : marges des blocs non dépassés (les plus grandes d'abord)
  const options = rows.filter((r) => r.margin > 1 && !over.includes(r)).sort((a, b) => b.margin - a.margin);
  let need = overTotal;
  const concessions = [];
  for (const o of options) {
    if (need <= 0) break;
    const take = Math.min(o.margin, need);
    concessions.push({ title: o.title, amount: take });
    need -= take;
  }
  if (need > 0.5) concessions.push({ title: 'Reste à vivre', amount: need, fromLife: true });
  return {
    rows, over, overTotal, concessions, elapsed,
    life: { planned: totals.left, spent: actual.vie.spent, left: lifeLeft, pace: lifePace, tone: lifeTone },
    leftAfter: totals.left - overTotal,
    income: { planned: totals.income, received: actual.received },
  };
}

/**
 * Budget du jour (vie courante) : ce qu'on peut dépenser aujourd'hui pour tenir le plan, le rythme, la projection.
 * Le reste à vivre disponible tient compte des dépassements de blocs qu'il faudra absorber.
 */
export function dayBudget(alerts, actual, period, now = new Date()) {
  const DAY = 86400000;
  const today = ymdOf(now);
  const t0 = Date.parse(period.start + 'T12:00:00');
  const N = Math.round((Date.parse(period.end + 'T12:00:00') - t0) / DAY) + 1;
  const idx = Math.min(N - 1, Math.max(0, Math.round((Date.parse(today + 'T12:00:00') - t0) / DAY)));
  const D = N - idx;                                              // jours restants, aujourd'hui compris
  const planned = Math.max(0, alerts.life.planned);
  const fromLife = alerts.concessions.find((c) => c.fromLife)?.amount || 0;
  const available = alerts.life.left - fromLife;                  // ce qui reste vraiment pour la vie courante
  const dayOf = (t) => (t.status === 'PDNG' ? today : t.booking_date);
  const spentToday = actual.vie.txs.filter((t) => dayOf(t) === today).reduce((s, t) => s - Number(t.amount), 0);
  const spentBefore = alerts.life.spent - spentToday;
  const base = planned / N;                                       // ce que prévoyait le plan par jour
  const startOfDay = available + spentToday;
  const perDay = Math.max(0, startOfDay) / D;                     // budget par jour à partir d'aujourd'hui
  const todayLeft = perDay - spentToday;
  const expectedBefore = base * idx;
  const ahead = expectedBefore - spentBefore;                     // > 0 : en avance (moins dépensé que prévu)
  const elapsedDays = idx + 1;
  const projected = (alerts.life.spent / elapsedDays) * N;        // à ce rythme, total de la période
  const endLeft = planned - fromLife - projected;
  const level = available <= 0 ? 'stop' : todayLeft <= 0.5 ? 'spent' : perDay < base * 0.75 ? 'careful' : 'ok';
  // Cumul jour après jour (pour le graphique)
  const byDay = new Array(N).fill(0);
  for (const t of actual.vie.txs) {
    const i = Math.round((Date.parse(dayOf(t) + 'T12:00:00') - t0) / DAY);
    if (i >= 0 && i < N) byDay[i] -= Number(t.amount);
  }
  const cumul = [];
  byDay.reduce((acc, v, i) => { const x = acc + v; if (i <= idx) cumul.push(Math.round(x * 100) / 100); return x; }, 0);
  return { N, idx, D, planned, fromLife, available, spentToday, spentBefore, base, perDay, todayLeft, ahead, projected, endLeft, level, cumul };
}

