/* Ratio — actions bancaires : liste des banques, connexion, retour de la banque, actualisation, déconnexion.
   En mode démo, tout est simulé avec des données fictives. */
import { isDemo, supabase } from './supabase.js';
import { getState, insertMany, removeWhere, reloadBank, toast } from './store.js';
import { go } from './router.js';
import { DEMO_BANKS, DEMO_BUDGETS, demoBank } from './bankDemo.js';

/** Appel de la fonction serveur « bank », avec un message d'erreur lisible */
async function call(body) {
  const { data, error } = await supabase.functions.invoke('bank', { body });
  if (error) {
    let msg = error.message;
    try { msg = (await error.context?.json?.())?.error || msg; } catch { /* corps illisible */ }
    if (/Failed to send|NetworkError|Load failed/i.test(msg)) msg = 'La fonction « bank » ne répond pas : est-elle bien déployée dans Supabase ?';
    throw new Error(msg);
  }
  if (data?.error) throw new Error(data.error);
  return data;
}

let banksCache = null;
export async function listBanks() {
  if (isDemo) return DEMO_BANKS;
  if (banksCache) return banksCache;
  const { banks } = await call({ action: 'banks', countries: ['FR', 'LT'] });
  // Revolut peut apparaître dans plusieurs pays : on garde une entrée par nom et pays
  banksCache = [...new Map(banks.map((b) => [b.name + b.country, b])).values()].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  return banksCache;
}

/** Adresse de retour après la banque : la page d'accueil du site (à déclarer telle quelle dans Enable Banking) */
export const redirectUrl = () => window.location.origin + window.location.pathname;

/** Lance l'autorisation : redirige vers la banque (ou simule en mode démo) */
export async function connectBank(bank, connection = null) {
  if (isDemo) {
    const uid = () => crypto.randomUUID();
    if (connection) {
      const { update } = await import('./store.js');
      await update('bank_connections', connection.id, { status: 'active', valid_until: new Date(Date.now() + 179 * 86400000).toISOString(), last_error: null });
      toast('Accès renouvelé pour 180 jours (démo).');
      return;
    }
    const d = demoBank(bank, uid);
    await insertMany('bank_connections', [d.connection]);
    await insertMany('bank_accounts', d.accounts);
    await insertMany('bank_transactions', d.transactions);
    if (!getState().bank_budgets.length) await insertMany('bank_budgets', DEMO_BUDGETS);
    if (!getState().bank_plans.length) {
      const d = new Date(); d.setDate(d.getDate() + 13);
      await insertMany('bank_plans', [{ label: 'Cadeaux de Noël', amount: -250, date: d.toISOString().slice(0, 10), active: true }]);
    }
    toast(`${bank.name} est relié (comptes fictifs de démonstration).`);
    go('/comptes');
    return;
  }
  const { url } = await call({
    action: 'start', name: bank.name, country: bank.country, logo: bank.logo || null,
    maximum_consent_validity: bank.maximum_consent_validity || null, redirect_url: redirectUrl(),
    connection_id: connection?.id || null,
  });
  window.location.href = url;
}

/** Au retour de la banque (?code=…&state=…), termine la connexion puis ouvre les comptes */
export async function completeFromUrl() {
  const q = new URLSearchParams(window.location.search);
  const code = q.get('code'), state = q.get('state'), err = q.get('error');
  if (!code && !err) return false;
  window.history.replaceState(null, '', window.location.pathname + '#/comptes');
  if (err) {
    toast(err === 'access_denied' ? 'Autorisation annulée.' : `La banque a refusé l’accès : ${q.get('error_description') || err}`);
    return true;
  }
  toast('Connexion à la banque…');
  try {
    const r = await call({ action: 'complete', code, state });
    await reloadBank();
    toast(r?.sync?.error ? `Banque reliée, mais la première synchronisation a échoué : ${r.sync.error}` : `Banque reliée : ${r.accounts} compte${r.accounts > 1 ? 's' : ''}.`);
  } catch (e) {
    toast(e.message);
  }
  go('/comptes');
  return true;
}

let syncing = null;
/** Actualise les comptes (toutes les banques ou une seule) */
export async function syncBanks(connectionId = null) {
  if (isDemo) {
    const { update } = await import('./store.js');
    for (const c of getState().bank_connections) await update('bank_connections', c.id, { last_sync_at: new Date().toISOString() });
    return { results: [] };
  }
  if (syncing) return syncing;
  syncing = call({ action: 'sync', connection_id: connectionId })
    .then(async (r) => {
      await reloadBank();
      const failed = (r.results || []).filter((x) => x.error);
      if (failed.length) toast(failed[0].error);
      return r;
    })
    .finally(() => { syncing = null; });
  return syncing;
}

/** Supprime l'accès à une banque et toutes ses données dans Ratio */
export async function disconnectBank(connection) {
  if (isDemo) {
    const accs = new Set(getState().bank_accounts.filter((a) => a.connection_id === connection.id).map((a) => a.id));
    await removeWhere('bank_transactions', (t) => accs.has(t.account_id));
    await removeWhere('bank_accounts', (a) => a.connection_id === connection.id);
    await removeWhere('bank_connections', (c) => c.id === connection.id);
    return;
  }
  await call({ action: 'disconnect', connection_id: connection.id });
  await reloadBank();
}
