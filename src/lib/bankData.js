/* Ratio — données bancaires partagées (accueil, comptes, plan du mois), sans les écrans eux-mêmes. */
import { useMemo } from 'react';
import { useStore } from './store.js';
import { inkFor } from './colors.js';
import { prepare, regularItems, ymdOf } from './bank.js';
import { planActuals, planAlerts, periodOf } from './monthPlan.js';

const ACCOUNT_COLORS = ['#FCCCDC', '#8DB051', '#E4DDD3', '#C76B86', '#C3D7A0', '#E8A3B8'];
/** Couleur d'un compte (choisie, sinon une couleur par défaut selon sa place) */
export const accountColor = (a) => a?.color || ACCOUNT_COLORS[(a?.position || 0) % ACCOUNT_COLORS.length];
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

/** Alertes du plan validé du mois en cours (résumé des comptes et accueil) */
export function useCurrentPlanAlerts(txs) {
  const all = useStore((s) => s.bank_month_plans);
  // Plan validé dont la période contient aujourd'hui
  const today = ymdOf(new Date());
  const plan = all.filter((p) => p.status === 'validated' && p.data?.blocks && (() => { const pr = periodOf(p); return today >= pr.start && today <= pr.end; })())
    .sort((a, b) => periodOf(a).start.localeCompare(periodOf(b).start))[0];
  return useMemo(() => {
    if (!plan) return null;
    const period = periodOf(plan);
    const actual = planActuals(plan.data, txs, period);
    return { ...planAlerts(plan.data, actual, new Date(), period), month: plan.month, period };
  }, [plan, txs]);
}
