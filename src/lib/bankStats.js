/* Ratio — statistiques bancaires avancées et prévisions fondées sur l'historique.
 * Tout est calculé ici, sur l'appareil, à partir des opérations comptabilisées. */
import { isExpense, isIncome, isSavings, monthKey, monthOf, shiftMonth, ymdOf, bankCat, SPENDING, BANK_CATEGORIES } from './bank.js';

const sum = (a) => a.reduce((s, x) => s + x, 0);
const mean = (a) => (a.length ? sum(a) / a.length : 0);
export function quantile(a, q) {
  if (!a.length) return 0;
  const s = [...a].sort((x, y) => x - y);
  const p = (s.length - 1) * q, lo = Math.floor(p), hi = Math.ceil(p);
  return s[lo] + (s[hi] - s[lo]) * (p - lo);
}
const median = (a) => quantile(a, 0.5);
const stdev = (a) => { if (a.length < 2) return 0; const m = mean(a); return Math.sqrt(sum(a.map((x) => (x - m) ** 2)) / (a.length - 1)); };
/** Pente d'une droite des moindres carrés (par pas de x) */
function slope(ys) {
  const n = ys.length;
  if (n < 2) return 0;
  const xs = ys.map((_, i) => i), mx = mean(xs), my = mean(ys);
  const den = sum(xs.map((x) => (x - mx) ** 2));
  return den ? sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / den : 0;
}
const dim = (key) => { const [y, m] = key.split('-').map(Number); return new Date(y, m, 0).getDate(); };

/**
 * Tout le tableau de bord, sur les `months` derniers mois complets (le mois en cours à part).
 * accounts : comptes visibles ; items : charges et revenus réguliers (regularItems) ; txs : opérations préparées.
 */
export function analyze(txs, accounts, items, { months = 6, now = new Date() } = {}) {
  const current = monthOf(now);
  const keys = Array.from({ length: months }, (_, i) => shiftMonth(current, i - months));
  const visible = new Set(accounts.filter((a) => !a.hidden).map((a) => a.id));
  const booked = txs.filter((t) => t.status === 'BOOK' && visible.has(t.account_id));
  const fixedKeys = new Set(items.map((i) => i.key.replace(/[+-]$/, '')));
  const inRange = booked.filter((t) => keys.includes(monthKey(t.booking_date)));

  /* ---------- Mois par mois ---------- */
  const monthly = keys.map((k) => {
    const list = inRange.filter((t) => monthKey(t.booking_date) === k);
    const income = sum(list.filter(isIncome).map((t) => t.amount));
    const expense = -sum(list.filter(isExpense).map((t) => t.amount));
    const fixed = -sum(list.filter((t) => isExpense(t) && fixedKeys.has(t.key)).map((t) => t.amount));
    return { key: k, income, expense, fixed, variable: expense - fixed, net: income - expense, rate: income > 0 ? (income - expense) / income : null };
  });
  const active = monthly.filter((m) => m.income || m.expense);
  // Les mois sans aucune opération (avant la connexion de la banque) ne comptent pas
  const activeKeys = active.map((m) => m.key);
  const exp = active.map((m) => m.expense), inc = active.map((m) => m.income);
  const kpi = {
    months: active.length,
    income: mean(inc), expense: mean(exp), net: mean(active.map((m) => m.net)),
    rate: mean(inc) > 0 ? (mean(inc) - mean(exp)) / mean(inc) : null,
    volatility: mean(exp) ? stdev(exp) / mean(exp) : 0,               // coefficient de variation des dépenses
    fixedShare: mean(exp) ? mean(active.map((m) => m.fixed)) / mean(exp) : 0,
    perDay: mean(active.map((m) => m.variable / dim(m.key))),          // dépenses courantes par jour
    trend: mean(exp) ? slope(exp) / mean(exp) : 0,                     // évolution des dépenses par mois, en part de la moyenne
  };

  /* ---------- Catégories : moyenne, dernier mois, tendance ---------- */
  const cats = SPENDING.map((c) => {
    const series = activeKeys.map((k) => -sum(inRange.filter((t) => isExpense(t) && t.category === c.id && monthKey(t.booking_date) === k).map((t) => t.amount)));
    const avg = mean(series);
    return { id: c.id, label: c.label, series, avg, last: series[series.length - 1], med: median(series), trend: avg ? slope(series) / avg : 0, share: kpi.expense ? avg / kpi.expense : 0 };
  }).filter((c) => c.avg > 0.5).sort((a, b) => b.avg - a.avg);

  /* ---------- Jour de la semaine (dépenses courantes, hors charges fixes) ---------- */
  const variableTx = inRange.filter((t) => isExpense(t) && !fixedKeys.has(t.key));
  const weeks = Math.max(1, (Math.max(1, activeKeys.length) * 30.4) / 7);
  const weekday = [1, 2, 3, 4, 5, 6, 0].map((d) => ({ day: d, total: -sum(variableTx.filter((t) => new Date(t.booking_date + 'T12:00:00').getDay() === d).map((t) => t.amount)) / weeks }));

  /* ---------- Courbe cumulée au fil du mois (médiane des mois passés) ---------- */
  const perMonthDaily = active.map((m) => {
    const days = Array(31).fill(0);
    for (const t of variableTx.filter((x) => monthKey(x.booking_date) === m.key)) days[Number(t.booking_date.slice(8, 10)) - 1] += -t.amount;
    let c = 0;
    return days.map((v) => (c += v));
  });
  const cumul = Array.from({ length: 31 }, (_, d) => ({ day: d + 1, med: median(perMonthDaily.map((m) => m[d])), lo: quantile(perMonthDaily.map((m) => m[d]), 0.2), hi: quantile(perMonthDaily.map((m) => m[d]), 0.8) }));
  const today = now.getDate();
  const thisMonthVar = booked.filter((t) => monthKey(t.booking_date) === current && isExpense(t) && !fixedKeys.has(t.key));
  let cc = 0;
  const curDaily = Array(31).fill(0);
  for (const t of thisMonthVar) curDaily[Number(t.booking_date.slice(8, 10)) - 1] += -t.amount;
  const currentCumul = curDaily.slice(0, today).map((v) => (cc += v));

  /* ---------- Opérations inhabituelles (au-delà de médiane + 3 écarts absolus médians de leur catégorie) ---------- */
  const since = ymdOf(new Date(now.getFullYear(), now.getMonth(), now.getDate() - 60));
  const anomalies = [];
  for (const c of SPENDING) {
    const amounts = booked.filter((t) => isExpense(t) && t.category === c.id).map((t) => -t.amount);
    if (amounts.length < 6) continue;
    const med = median(amounts), mad = median(amounts.map((a) => Math.abs(a - med))) || med * 0.25;
    const limit = med + 3 * 1.4826 * mad;
    for (const t of booked.filter((x) => isExpense(x) && x.category === c.id && x.booking_date >= since && -x.amount > limit && -x.amount > 20)) {
      anomalies.push({ ...t, typical: med, factor: -t.amount / med });
    }
  }
  anomalies.sort((a, b) => b.factor - a.factor);

  /* ---------- Prévision du mois en cours ---------- */
  const curAcc = accounts.filter((a) => !a.hidden && !isSavings(a));
  const balance = sum(curAcc.map((a) => Number(a.balance) || 0));
  const curIds = new Set(curAcc.map((a) => a.id));
  const monthEnd = dim(current);
  const due = items.filter((i) => !i.done && i.next.slice(0, 7) === current && (!i.account_id || curIds.has(i.account_id) || i.manual));
  const dueIn = sum(due.filter((i) => i.amount > 0).map((i) => i.amount));
  const dueOut = -sum(due.filter((i) => i.amount < 0).map((i) => i.amount));
  // Ce qui reste à dépenser d'ici la fin du mois, selon chacun des mois passés (même période du mois)
  const restByMonth = perMonthDaily.map((m) => Math.max(0, m[Math.min(30, monthEnd - 1)] - (today > 0 ? m[today - 1] : 0)));
  const rest = { p10: quantile(restByMonth, 0.1), p50: median(restByMonth), p90: quantile(restByMonth, 0.9) };
  const endOfMonth = {
    balance, dueIn, dueOut, rest,
    p50: balance + dueIn - dueOut - rest.p50,
    best: balance + dueIn - dueOut - rest.p10,
    worst: balance + dueIn - dueOut - rest.p90,
    pace: currentCumul.length && cumul[today - 1]?.med ? currentCumul[currentCumul.length - 1] / cumul[today - 1].med : null,
  };

  /* ---------- Prévision sur 3 mois : réguliers + dépenses courantes, avec une fourchette qui s'élargit ---------- */
  const recurNet = sum(items.map((i) => i.amount));
  const varMed = median(active.map((m) => m.variable)), varSd = stdev(active.map((m) => m.variable));
  const ahead = [1, 2, 3].map((k) => {
    const key = shiftMonth(current, k);
    const mid = endOfMonth.p50 + k * (recurNet - varMed);
    const spread = 1.28 * varSd * Math.sqrt(k);   // ≈ 80 % des cas
    return { key, mid, lo: mid - spread, hi: mid + spread };
  });

  return { keys: activeKeys, monthly: active, kpi, cats, weekday, cumul, currentCumul, anomalies: anomalies.slice(0, 8), endOfMonth, ahead, recurNet, varMed, monthEnd, today };
}

export const catColor = (id) => {
  const own = BANK_CATEGORIES.find((c) => c.id === id)?.color;
  if (own) return own;
  const palette = ['#8EC3EC', '#FAD490', '#A6C888', '#EF98C0', '#D0B5ED', '#FF7C7D', '#D2B99B', '#86A1BC'];
  const i = SPENDING.findIndex((c) => c.id === id);
  return palette[(i < 0 ? 0 : i) % palette.length];
};
export { bankCat };
