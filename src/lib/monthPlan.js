/* Ratio — plan du mois : un brouillon de revenus et de blocs de dépenses, sans effet sur les comptes.
   Une fois validé pour un mois, il sert de référence : réel contre prévu, et alertes de dépassement. */
import { isExpense, isIncome, monthKey, ymdOf } from './bank.js';

/* Couleurs des blocs (palette vérifiée : distinctes, y compris pour les daltonismes, sur fond sombre).
   Ordre fixe : abonnements, charges fixes, ponctuelles, reste à vivre, puis deux blocs perso.
   Au-delà, les blocs perso sont regroupés en « Autres blocs » dans la barre. */
export const PLAN_COLORS = { abonnements: '#D9648A', charges: '#C08A2E', ponctuel: '#8A8FE0', reste: '#4FA772' };
const PERSO_COLORS = ['#E0704A', '#2FA6C4'];
export const OTHER_COLOR = '#8C8580';

export const THEMES = {
  abonnements: { title: 'Abonnements', categories: ['abonnements'] },
  charges: { title: 'Charges fixes', categories: ['logement', 'factures', 'impots', 'frais'] },
  ponctuel: { title: 'Dépenses ponctuelles', categories: [] },
  perso: { title: 'Nouveau bloc', categories: [] },
};

const id = () => Math.random().toString(36).slice(2, 10);
const keyOf = (ref) => (ref || '').replace(/[+-]$/, '');

/** Couleur de chaque bloc selon son thème et sa place parmi les blocs perso */
export function blockColors(blocks) {
  let n = 0;
  return Object.fromEntries(blocks.map((b) => [b.id, b.theme === 'perso' ? (PERSO_COLORS[n++] ?? OTHER_COLOR) : PLAN_COLORS[b.theme] || OTHER_COLOR]));
}

export const newBlock = (theme, title) => ({ id: id(), theme, title: title || THEMES[theme].title, limit: null, categories: [...THEMES[theme].categories], items: [] });
export const newItem = (label, amount, extra = {}) => ({ id: id(), label, amount: Math.abs(Number(amount) || 0), source: 'hypo', ref: null, category: null, ...extra });

/** Plan vide : les trois blocs de base */
export const emptyPlan = () => ({ incomes: [], blocks: [newBlock('abonnements'), newBlock('charges'), newBlock('ponctuel')] });

/** Plan prérempli avec les revenus et charges habituels, et les dépenses prévues de ce mois */
export function prefilledPlan(regular, plans, month) {
  const data = emptyPlan();
  const [ab, ch, po] = data.blocks;
  for (const r of regular) {
    const it = newItem(r.label, r.amount, { source: 'reel', ref: r.key });
    if (r.kind === 'revenu') data.incomes.push(it);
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
    incomes: data.incomes.map((i) => ({ ...i, id: id() })),
    blocks: data.blocks.map((b) => ({ ...b, id: id(), items: b.items.map((i) => ({ ...i, id: id() })) })),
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
 * Réel du mois : chaque dépense va dans le bloc dont une ligne correspond au même marchand,
 * sinon dans le bloc qui suit sa catégorie ; le reste est de la « vie courante », prise sur le reste à vivre.
 */
export function planActuals(data, txs, period, now = new Date()) {
  const today = ymdOf(now);
  const live = today >= period.start && today <= period.end;
  const inMonth = txs.filter((t) => (t.status === 'BOOK' && t.booking_date >= period.start && t.booking_date <= period.end) || (t.status === 'PDNG' && live));
  const byKey = new Map();
  const byCat = new Map();
  for (const b of data.blocks) {
    for (const it of b.items) {
      if (it.ref && !byKey.has(keyOf(it.ref))) byKey.set(keyOf(it.ref), b.id);
      if (it.category && !byCat.has(it.category)) byCat.set(it.category, b.id);
    }
  }
  for (const b of data.blocks) for (const c of b.categories || []) if (!byCat.has(c)) byCat.set(c, b.id);

  const blocks = Object.fromEntries(data.blocks.map((b) => [b.id, { spent: 0, txs: [] }]));
  const vie = { spent: 0, txs: [] };
  const items = {};
  for (const t of inMonth.filter(isExpense)) {
    const target = byKey.get(t.key) || byCat.get(t.category);
    const slot = target ? blocks[target] : vie;
    slot.spent -= t.amount;
    slot.txs.push(t);
    items[t.key] = (items[t.key] || 0) - t.amount;
  }
  const incomeKeys = new Set(data.incomes.filter((i) => i.ref).map((i) => keyOf(i.ref)));
  let received = 0, other = 0;
  const incomeItems = {};
  for (const t of inMonth.filter(isIncome)) {
    received += t.amount;
    if (incomeKeys.has(t.key)) incomeItems[t.key] = (incomeItems[t.key] || 0) + t.amount;
    else other += t.amount;
  }
  return { blocks, vie, items, received, other, incomeItems };
}

/** Montant réel d'une ligne (marchand reconnu), sinon null */
export const itemActual = (it, actual, income = false) => (it.ref ? (income ? actual.incomeItems : actual.items)[keyOf(it.ref)] ?? 0 : null);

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
    const slot = actual.blocks[b.id] || { spent: 0, txs: [] };
    const spent = slot.spent;
    // Encore attendu : lignes réelles pas encore passées + lignes hypothétiques pas encore couvertes
    const refKeys = new Set(b.items.filter((i) => i.ref).map((i) => keyOf(i.ref)));
    const pendingRef = b.items.filter((i) => i.ref && !(actual.items[keyOf(i.ref)] > 0)).reduce((s2, i) => s2 + Number(i.amount), 0);
    const spentOther = slot.txs.filter((tx) => !refKeys.has(tx.key)).reduce((s2, tx) => s2 - tx.amount, 0);
    const pendingHypo = Math.max(0, sum(b.items.filter((i) => !i.ref)) - spentOther);
    const expected = pendingRef + pendingHypo;
    return {
      id: b.id, title: b.title, budget: t.budget, spent, expected,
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
