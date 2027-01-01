import { isPJ } from './design.js';
import { getPrefs } from './prefs.js';
/* Ratio — données bancaires partagées (accueil, comptes, plan du mois), sans les écrans eux-mêmes. */
import { useMemo } from 'react';
import { useStore, update } from './store.js';
import { inkFor } from './colors.js';
import { prepare, regularItems, ymdOf } from './bank.js';
export { regularItems };
import { planActuals, planAlerts, periodOf, planForDate, blockColors } from './monthPlan.js';

const ACCOUNT_COLORS = ['#FCCCDC', '#8DB051', '#E4DDD3', '#C76B86', '#C3D7A0', '#E8A3B8'];
const ACCOUNT_COLORS_PJ = ['#F68675', '#7FD6C8', '#F2B35B', '#B995F6', '#7AABFC', '#F59BB8'];
/** Couleur d'un compte (choisie, sinon une couleur par défaut selon sa place) */
export const accountColor = (a) => a?.color || (isPJ(getPrefs()) ? ACCOUNT_COLORS_PJ : ACCOUNT_COLORS)[(a?.position || 0) % ACCOUNT_COLORS.length];
/** Couleur lisible sur fond sombre pour les tracés (les couleurs foncées passent au rose) */
export const strokeOf = (c) => (inkFor(c) === '#1A1214' ? c : '#FCCCDC');
export const WALLET = 'M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h14V9H5a2 2 0 0 1-2-2zM16 14h.01';

/** Il y a combien de temps */
export function ago(iso) {
  if (!iso) return 'jamais';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 2) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return `il y a ${d} jour${d > 1 ? 's' : ''}`;
}

/** Données bancaires préparées (libellés, catégories, virements internes) */
export function useBank() {
  const connections = useStore((s) => s.bank_connections);
  const accounts = useStore((s) => s.bank_accounts);
  const transactions = useStore((s) => s.bank_transactions);
  const rules = useStore((s) => s.bank_rules);
  const budgets = useStore((s) => s.bank_budgets);
  const available = useStore((s) => s.bankAvailable);
  const overrides = useStore((s) => s.bank_recurring);
  const plans = useStore((s) => s.bank_plans);
  const txs = useMemo(() => prepare(transactions, accounts, rules)
    .sort((a, b) => b.booking_date.localeCompare(a.booking_date) || (a.status === 'PDNG' ? -1 : 1)), [transactions, accounts, rules]);
  const sortedAccounts = useMemo(() => [...accounts].sort((a, b) => a.position - b.position), [accounts]);
  // Charges et revenus réguliers des comptes suivis (non masqués)
  const regular = useMemo(() => {
    const ids = new Set(sortedAccounts.filter((a) => !a.hidden).map((a) => a.id));
    return regularItems(txs.filter((t) => ids.has(t.account_id)), overrides);
  }, [txs, sortedAccounts, overrides]);
  return { connections, accounts: sortedAccounts, txs, rules, budgets, available, overrides, plans, regular };
}

/** Plan validé en cours (sa période contient aujourd'hui) et son suivi : réel, alertes, couleurs des blocs */
/** `txs` : opérations des comptes suivis ; `allTxs` : toutes (plan d'un compte précis, même masqué) */
export function useCurrentPlan(txs, allTxs = txs) {
  const all = useStore((s) => s.bank_month_plans);
  const plan = planForDate(all, ymdOf(new Date()));
  return useMemo(() => {
    if (!plan) return null;
    const period = periodOf(plan);
    const actual = planActuals(plan.data, plan.data.account ? allTxs : txs, period);
    return { plan, period, actual, alerts: planAlerts(plan.data, actual, new Date(), period), colors: blockColors(plan.data.blocks) };
  }, [plan, txs, allTxs]);
}

/** Alertes du plan validé du mois en cours (accueil) */
export function useCurrentPlanAlerts(txs, allTxs = txs) {
  const cur = useCurrentPlan(txs, allTxs);
  return cur ? { ...cur.alerts, month: cur.plan.month, period: cur.period } : null;
}

/**
 * Attribue une dépense à une ligne du plan (id), à un bloc (« block:<id> »), à la vie courante (« vie »),
 * ou la rend au rangement automatique (null).
 */
export function assignTx(plan, t, to) {
  const assign = { ...(plan.data.assign || {}) };
  if (to) assign[t.id] = { to, key: t.key, amount: Number(t.amount), date: t.booking_date };
  else delete assign[t.id];
  return update('bank_month_plans', plan.id, { data: { ...plan.data, assign } });
}

/** Clôt (ou rouvre) une ligne : plus rien n'est attendu dessus */
export function setLineDone(plan, itemId, done) {
  const data = structuredClone(plan.data);
  for (const b of data.blocks) for (const it of b.items) if (it.id === itemId) { if (done) it.done = true; else delete it.done; }
  return update('bank_month_plans', plan.id, { data });
}
