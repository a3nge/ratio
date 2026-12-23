/* Dépenses partagées : parts visées, soldes, objectifs par catégorie, remboursements pour équilibrer. */

const cents = (v) => Math.round((Number(v) || 0) * 100);

/** Parts visées en % pour une dépense : la sienne, sinon celle de sa catégorie, sinon celles du groupe */
export function sharesFor(members, category, expense) {
  const ids = members.map((m) => m.id);
  const pick = (obj) => {
    if (!obj || typeof obj !== 'object') return null;
    const vals = ids.map((id) => Math.max(0, Number(obj[id]) || 0));
    const sum = vals.reduce((a, b) => a + b, 0);
    return sum > 0 ? Object.fromEntries(ids.map((id, i) => [id, (vals[i] * 100) / sum])) : null;
  };
  return pick(expense?.split) || pick(category?.shares) || groupShares(members);
}

/** Parts du groupe : celles des membres, ramenées à 100 (à parts égales si rien n'est réglé) */
export function groupShares(members) {
  const sum = members.reduce((s, m) => s + Math.max(0, Number(m.share) || 0), 0);
  return Object.fromEntries(members.map((m) => [m.id, sum > 0 ? (Math.max(0, Number(m.share) || 0) * 100) / sum : 100 / (members.length || 1)]));
}

/** Répartit un montant en centimes selon des % (sans perte d'un centime) */
function splitCents(total, shares, ids) {
  const out = {};
  let given = 0;
  ids.forEach((id) => { out[id] = Math.floor((total * (shares[id] || 0)) / 100); given += out[id]; });
  const order = [...ids].sort((a, b) => (shares[b] || 0) - (shares[a] || 0));
  for (let i = 0; given < total && order.length; i++) { out[order[i % order.length]] += 1; given += 1; }
  return out;
}

/**
 * Soldes et objectifs.
 * - net : ce qu'un membre a payé − ce qu'il aurait dû payer selon les parts visées (> 0 : on lui doit)
 * - byCat : par catégorie, ce que chacun a payé, sa part réelle et sa part visée
 * Les remboursements entre membres comptent dans les soldes, pas dans les objectifs.
 */
export function splitSummary(members, categories, expenses) {
  const ids = members.map((m) => m.id);
  const catOf = new Map(categories.map((c) => [c.id, c]));
  const by = Object.fromEntries(ids.map((id) => [id, { paid: 0, due: 0, net: 0 }]));
  const cats = new Map();
  const total = { amount: 0, paid: Object.fromEntries(ids.map((id) => [id, 0])), due: Object.fromEntries(ids.map((id) => [id, 0])) };
  for (const e of expenses) {
    const a = cents(e.amount);
    if (!a || !ids.includes(e.paid_by)) continue;
    if (e.kind === 'remboursement') {
      if (!ids.includes(e.to_member)) continue;
      by[e.paid_by].paid += a;
      by[e.to_member].due += a;
      continue;
    }
    const cat = catOf.get(e.category_id) || null;
    const shares = sharesFor(members, cat, e);
    const parts = splitCents(a, shares, ids);
    by[e.paid_by].paid += a;
    ids.forEach((id) => { by[id].due += parts[id]; });
    const key = cat ? cat.id : '';
    if (!cats.has(key)) cats.set(key, { id: key, cat, amount: 0, count: 0, paid: Object.fromEntries(ids.map((id) => [id, 0])), due: Object.fromEntries(ids.map((id) => [id, 0])) });
    const c = cats.get(key);
    c.amount += a; c.count += 1; c.paid[e.paid_by] += a;
    ids.forEach((id) => { c.due[id] += parts[id]; });
    total.amount += a; total.paid[e.paid_by] += a;
    ids.forEach((id) => { total.due[id] += parts[id]; });
  }
  ids.forEach((id) => { by[id].net = by[id].paid - by[id].due; });
  // Remboursements les moins nombreux : la personne qui doit le plus verse à celle à qui l'on doit le plus
  const debt = ids.map((id) => ({ id, v: -by[id].net })).filter((x) => x.v > 0);
  const cred = ids.map((id) => ({ id, v: by[id].net })).filter((x) => x.v > 0);
  const moves = [];
  while (debt.length && cred.length) {
    debt.sort((x, y) => y.v - x.v); cred.sort((x, y) => y.v - x.v);
    const d = debt[0], c = cred[0], v = Math.min(d.v, c.v);
    if (v > 0) moves.push({ from: d.id, to: c.id, amount: v / 100 });
    d.v -= v; c.v -= v;
    if (d.v <= 0) debt.shift();
    if (c.v <= 0) cred.shift();
  }
  const goal = (g) => {
    const rows = ids.map((id) => {
      const real = g.amount ? (g.paid[id] * 100) / g.amount : 0;
      const target = g.amount ? (g.due[id] * 100) / g.amount : 0;
      return { id, paid: g.paid[id] / 100, due: g.due[id] / 100, gap: (g.paid[id] - g.due[id]) / 100, real, target };
    });
    const worst = rows.reduce((m, r) => Math.max(m, Math.abs(r.real - r.target)), 0);
    // Objectif atteint : à 2 points près, ou à moins de 5 € d'écart
    const reached = worst <= 2 || rows.every((r) => Math.abs(r.gap) < 5);
    return { rows, worst, reached };
  };
  const byCat = [...cats.values()].map((c) => ({ ...c, amount: c.amount / 100, ...goal(c) })).sort((x, y) => y.amount - x.amount);
  for (const id of ids) by[id] = { paid: by[id].paid / 100, due: by[id].due / 100, net: by[id].net / 100 };
  return { by, moves, byCat, total: { amount: total.amount / 100, ...goal(total) } };
}

export const SPLIT_PERIODS = [
  { id: 'tout', label: 'Depuis le début' },
  { id: 'mois', label: 'Ce mois' },
  { id: 'precedent', label: 'Mois dernier' },
  { id: 'annee', label: 'Cette année' },
];
export function inPeriod(e, period, now = new Date()) {
  if (period === 'tout') return true;
  const y = now.getFullYear(), m = now.getMonth();
  const ym = (yy, mm) => `${yy}-${String(mm + 1).padStart(2, '0')}`;
  if (period === 'mois') return e.spent_on.slice(0, 7) === ym(y, m);
  if (period === 'precedent') { const d = new Date(y, m - 1, 1); return e.spent_on.slice(0, 7) === ym(d.getFullYear(), d.getMonth()); }
  if (period === 'annee') return e.spent_on.slice(0, 4) === String(y);
  return true;
}
