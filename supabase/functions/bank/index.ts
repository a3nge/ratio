// Ratio — comptes bancaires en lecture seule via Enable Banking (open banking européen, DSP2).
// Appelée par l'application (choix de la banque, retour d'autorisation, actualisation, déconnexion)
// et par la tâche planifiée (actualisation 4 fois par jour).
// Réglage Supabase : désactiver « Verify JWT » ; la fonction vérifie elle-même l'appelant
// et exige la double authentification (aal2).
// Secrets : ENABLEBANKING_APPLICATION_ID, ENABLEBANKING_PRIVATE_KEY (contenu du fichier .pem), CRON_SECRET.
import { createClient, SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { createSign } from 'node:crypto';

const API = 'https://api.enablebanking.com';
const HISTORY_DAYS = 365;     // historique demandé à la première synchronisation
const OVERLAP_DAYS = 10;      // marge de recouvrement aux synchronisations suivantes
const MAX_CONSENT_DAYS = 180;

function adminKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    return keys.default ?? (Object.values(keys)[0] as string);
  } catch {
    return '';
  }
}

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* ---------- Jeton signé pour l'API Enable Banking (RS256, 1 h) ---------- */
const b64url = (s: string | Uint8Array) =>
  (typeof s === 'string' ? btoa(unescape(encodeURIComponent(s))) : btoa(String.fromCharCode(...s)))
    .replace(/=+$/, '').replace(/\+/g, '-').replace(/\//g, '_');

function privateKey(): string {
  let k = (Deno.env.get('ENABLEBANKING_PRIVATE_KEY') || '').trim();
  if (k.includes('\\n')) k = k.replace(/\\n/g, '\n');
  // Clé collée sur une seule ligne : on remet les retours à la ligne du format PEM
  if (!k.includes('\n')) {
    const m = k.match(/^(-----BEGIN [A-Z ]+-----)(.+)(-----END [A-Z ]+-----)$/);
    if (m) k = `${m[1]}\n${m[2].replace(/\s+/g, '').match(/.{1,64}/g)!.join('\n')}\n${m[3]}`;
  }
  return k;
}

export function makeJwt(appId: string, key: string, now = Math.floor(Date.now() / 1000)) {
  const header = b64url(JSON.stringify({ typ: 'JWT', alg: 'RS256', kid: appId }));
  const payload = b64url(JSON.stringify({ iss: 'enablebanking.com', aud: 'api.enablebanking.com', iat: now, exp: now + 3600 }));
  const signer = createSign('RSA-SHA256');
  signer.update(`${header}.${payload}`);
  const sig = signer.sign(key);
  return `${header}.${payload}.${b64url(new Uint8Array(sig))}`;
}

class BankError extends Error {
  constructor(public status: number, message: string) { super(message); }
}

async function eb(path: string, init: RequestInit & { psu?: Record<string, string> } = {}) {
  const appId = Deno.env.get('ENABLEBANKING_APPLICATION_ID');
  const key = privateKey();
  if (!appId || !key) throw new BankError(500, 'Enable Banking n’est pas configuré (secrets ENABLEBANKING_APPLICATION_ID et ENABLEBANKING_PRIVATE_KEY).');
  const headers: Record<string, string> = {
    Authorization: `Bearer ${makeJwt(appId, key)}`,
    'Content-Type': 'application/json',
    ...(init.psu || {}),
  };
  const res = await fetch(API + path, { ...init, headers });
  const text = await res.text();
  let body: any = null;
  try { body = text ? JSON.parse(text) : null; } catch { body = { message: text }; }
  if (!res.ok) {
    const msg = body?.message || body?.detail || body?.error || `Erreur ${res.status}`;
    throw new BankError(res.status, typeof msg === 'string' ? msg : JSON.stringify(msg));
  }
  return body;
}

/* ---------- Données ---------- */
const BALANCE_ORDER = ['ITAV', 'CLAV', 'ITBD', 'XPCD', 'CLBD', 'ITBD', 'OPAV', 'PRCD', 'OTHR'];
function pickBalance(balances: any[]) {
  if (!balances?.length) return null;
  const sorted = [...balances].sort((a, b) => {
    const ia = BALANCE_ORDER.indexOf(a.balance_type), ib = BALANCE_ORDER.indexOf(b.balance_type);
    return (ia < 0 ? 99 : ia) - (ib < 0 ? 99 : ib);
  });
  const b = sorted[0];
  return { amount: Number(b.balance_amount?.amount), currency: b.balance_amount?.currency || 'EUR' };
}

async function hash(s: string) {
  const d = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s));
  return Array.from(new Uint8Array(d)).map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 32);
}

/** Opération Enable Banking → ligne Ratio */
export async function toRow(t: any, account: { id: string; user_id: string }) {
  const debit = t.credit_debit_indicator === 'DBIT';
  const amount = Math.abs(Number(t.transaction_amount?.amount || 0)) * (debit ? -1 : 1);
  const date = t.booking_date || t.value_date || t.transaction_date;
  const label = (Array.isArray(t.remittance_information) ? t.remittance_information.join(' ') : t.remittance_information || '').trim();
  const counterparty = (debit ? t.creditor?.name : t.debtor?.name) || null;
  const status = t.status === 'PDNG' ? 'PDNG' : 'BOOK';
  const ext = t.entry_reference || t.transaction_id
    || 'h' + await hash([status, date, amount, label, counterparty].join('|'));
  return {
    user_id: account.user_id, account_id: account.id, ext_id: String(ext), status,
    booking_date: date, value_date: t.value_date || null, amount, currency: t.transaction_amount?.currency || 'EUR',
    raw_label: label || counterparty || null, counterparty, mcc: t.merchant_category_code || null,
  };
}

/** Relie chaque ancienne opération à venir modifiée par la personne à l'opération qui la remplace :
    même identifiant de banque, sinon même montant, même libellé (ou contrepartie) et date à moins de 6 jours. */
export function matchPending(old: any[], rows: any[]): Map<string, any> {
  const out = new Map<string, any>();
  const norm = (s: string | null) => (s || '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const similar = (r: any, o: any) => {
    const [a, b] = [norm(r.raw_label), norm(o.raw_label)];
    if (a && b && (a === b || a.includes(b) || b.includes(a))) return true;
    const [c, d] = [norm(r.counterparty), norm(o.counterparty)];
    return !!(c && d && c === d);
  };
  const touched = old.filter((o) => o.custom_label || o.custom_category || o.note);
  for (const o of touched) {
    let best = rows.find((r) => r.ext_id === o.ext_id && !out.has(r.ext_id));
    if (!best) {
      const day = Date.parse(o.booking_date);
      const cands = rows.filter((r) => !out.has(r.ext_id)
        && Math.abs(Number(r.amount) - Number(o.amount)) < 0.005
        && Math.abs(Date.parse(r.booking_date) - day) <= 6 * 86400000
        && similar(r, o));
      // la plus proche en date, en préférant une opération comptabilisée
      cands.sort((a, b) => (a.status === 'BOOK' ? 0 : 1) - (b.status === 'BOOK' ? 0 : 1)
        || Math.abs(Date.parse(a.booking_date) - day) - Math.abs(Date.parse(b.booking_date) - day));
      best = cands[0];
    }
    if (best) out.set(best.ext_id, o);
  }
  return out;
}

export async function syncAccount(admin: SupabaseClient, acc: any, psu: Record<string, string>) {
  const bal = pickBalance((await eb(`/accounts/${acc.uid}/balances`, { psu }))?.balances);

  const { data: last } = await admin.from('bank_transactions').select('booking_date')
    .eq('account_id', acc.id).eq('status', 'BOOK').order('booking_date', { ascending: false }).limit(1).maybeSingle();
  const from = new Date(last ? new Date(last.booking_date).getTime() - OVERLAP_DAYS * 86400000 : Date.now() - HISTORY_DAYS * 86400000);
  const dateFrom = from.toISOString().slice(0, 10);

  const rows: any[] = [];
  let key: string | null = null;
  for (let page = 0; page < 60; page++) {
    const q = new URLSearchParams({ date_from: dateFrom });
    if (key) q.set('continuation_key', key);
    const r = await eb(`/accounts/${acc.uid}/transactions?${q}`, { psu });
    for (const t of r?.transactions || []) rows.push(await toRow(t, acc));
    key = r?.continuation_key || null;
    if (!key) break;
  }

  const unique = [...new Map(rows.map((r) => [r.ext_id, r])).values()];

  // Les opérations « à venir » sont remplacées à chaque fois (elles deviennent comptabilisées sous un autre identifiant).
  // Ce que la personne y a changé (libellé, catégorie, note) et leur identifiant (rattachement au plan du mois)
  // passent à l'opération qui les remplace, pour que rien ne revienne en arrière après une synchronisation.
  const { data: oldPending } = await admin.from('bank_transactions')
    .select('id, ext_id, booking_date, amount, raw_label, counterparty, custom_label, custom_category, note')
    .eq('account_id', acc.id).eq('status', 'PDNG');
  const carry = matchPending(oldPending || [], unique);
  const existing = new Set<string>();
  const carriedExt = [...carry.keys()];
  for (let i = 0; i < carriedExt.length; i += 200) {
    const { data } = await admin.from('bank_transactions').select('ext_id')
      .eq('account_id', acc.id).eq('status', 'BOOK').in('ext_id', carriedExt.slice(i, i + 200));
    (data || []).forEach((r: any) => existing.add(r.ext_id));
  }
  await admin.from('bank_transactions').delete().eq('account_id', acc.id).eq('status', 'PDNG');

  // 1. Opérations ordinaires (les champs modifiés par la personne ne sont pas envoyés : ils restent tels quels)
  const plain = unique.filter((r) => !carry.has(r.ext_id) || existing.has(r.ext_id));
  for (let i = 0; i < plain.length; i += 500) {
    const { error } = await admin.from('bank_transactions')
      .upsert(plain.slice(i, i + 500), { onConflict: 'account_id,ext_id', ignoreDuplicates: false });
    if (error) throw new BankError(500, error.message);
  }
  // 2. Remplaçantes nouvelles : même identifiant que l'opération à venir, avec ses modifications
  const fresh = unique.filter((r) => carry.has(r.ext_id) && !existing.has(r.ext_id)).map((r) => {
    const o = carry.get(r.ext_id);
    return { ...r, id: o.id, custom_label: o.custom_label, custom_category: o.custom_category, note: o.note };
  });
  if (fresh.length) {
    const { error } = await admin.from('bank_transactions').upsert(fresh, { onConflict: 'account_id,ext_id', ignoreDuplicates: false });
    if (error) throw new BankError(500, error.message);
  }
  // 3. Remplaçantes déjà connues : on reporte seulement ce qui n'y est pas déjà renseigné
  for (const ext of carriedExt.filter((e) => existing.has(e))) {
    const o = carry.get(ext);
    const { data: cur } = await admin.from('bank_transactions').select('id, custom_label, custom_category, note')
      .eq('account_id', acc.id).eq('ext_id', ext).maybeSingle();
    if (!cur) continue;
    const patch: Record<string, unknown> = {};
    if (!cur.custom_label && o.custom_label) patch.custom_label = o.custom_label;
    if (!cur.custom_category && o.custom_category) patch.custom_category = o.custom_category;
    if (!cur.note && o.note) patch.note = o.note;
    if (Object.keys(patch).length) await admin.from('bank_transactions').update(patch).eq('id', cur.id);
  }
  if (bal) await admin.from('bank_accounts').update({ balance: bal.amount, currency: bal.currency, balance_at: new Date().toISOString() }).eq('id', acc.id);
  return unique.length;
}

async function syncConnection(admin: SupabaseClient, conn: any, psu: Record<string, string>) {
  if (conn.valid_until && new Date(conn.valid_until) < new Date()) {
    await admin.from('bank_connections').update({ status: 'expired' }).eq('id', conn.id);
    return { id: conn.id, error: 'Accès expiré : renouvelle-le depuis Ratio.' };
  }
  const { data: accounts } = await admin.from('bank_accounts').select('*').eq('connection_id', conn.id);
  let count = 0;
  try {
    for (const acc of accounts ?? []) if (acc.uid) count += await syncAccount(admin, acc, psu);
    await admin.from('bank_connections').update({ last_sync_at: new Date().toISOString(), last_error: null, status: 'active' }).eq('id', conn.id);
    return { id: conn.id, transactions: count };
  } catch (e) {
    const err = e as BankError;
    const expired = err.status === 401 || err.status === 403 || /expired|EXPIRED|revoked|invalid session/i.test(err.message);
    await admin.from('bank_connections').update({ last_error: err.message.slice(0, 300), status: expired ? 'expired' : conn.status }).eq('id', conn.id);
    return { id: conn.id, error: err.message };
  }
}

/* ---------- Requêtes ---------- */
Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey());
  const body = await req.json().catch(() => ({}));
  const cronSecret = Deno.env.get('CRON_SECRET');
  const isCron = !!cronSecret && req.headers.get('x-cron-secret') === cronSecret;

  try {
    // Synchronisation planifiée : toutes les connexions actives, sans en-têtes « utilisateur présent »
    if (isCron) {
      const { data: conns } = await admin.from('bank_connections').select('*').eq('status', 'active');
      const results = [];
      for (const c of conns ?? []) results.push(await syncConnection(admin, c, {}));
      return json({ results });
    }

    // Appel depuis l'application : utilisateur connecté ET double authentification validée
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data: who, error: authErr } = await admin.auth.getUser(jwt);
    if (authErr || !who.user) return json({ error: 'Non autorisé' }, 401);
    let aal = '';
    try { aal = JSON.parse(atob(jwt.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).aal; } catch { /* jeton illisible */ }
    if (aal !== 'aal2') return json({ error: 'Double authentification requise' }, 403);
    const userId = who.user.id;
    // L'utilisateur est présent : la banque n'applique pas la limite de 4 accès par jour
    const psu: Record<string, string> = {
      'Psu-Ip-Address': (req.headers.get('x-forwarded-for') || '').split(',')[0].trim() || '0.0.0.0',
      'Psu-User-Agent': req.headers.get('user-agent') || 'Ratio',
    };

    switch (body.action) {
      case 'banks': {
        // Banques disponibles (France + Lituanie, où Revolut est agréé)
        const countries = Array.isArray(body.countries) && body.countries.length ? body.countries.slice(0, 4) : ['FR', 'LT'];
        const lists = await Promise.all(countries.map((c: string) => eb(`/aspsps?country=${encodeURIComponent(c)}&psu_type=personal`).catch(() => ({ aspsps: [] }))));
        const banks = lists.flatMap((l: any) => l?.aspsps || [])
          .filter((a: any) => !a.psu_types || a.psu_types.includes('personal'))
          .map((a: any) => ({ name: a.name, country: a.country, logo: a.logo || null, maximum_consent_validity: a.maximum_consent_validity || null, beta: !!a.beta }));
        return json({ banks });
      }

      case 'start': {
        const { name, country, redirect_url, logo } = body;
        if (!name || !country || !redirect_url) return json({ error: 'Banque ou adresse de retour manquante' }, 400);
        const maxSec = Number(body.maximum_consent_validity) || MAX_CONSENT_DAYS * 86400;
        const days = Math.min(MAX_CONSENT_DAYS, Math.floor(maxSec / 86400));
        const validUntil = new Date(Date.now() + days * 86400000 - 3600000).toISOString();
        const state = crypto.randomUUID();
        const auth = await eb('/auth', {
          method: 'POST', psu,
          body: JSON.stringify({ access: { valid_until: validUntil }, aspsp: { name, country }, state, redirect_url, psu_type: 'personal' }),
        });
        // Renouvellement : on réutilise la connexion existante pour garder les comptes et l'historique
        if (body.connection_id) {
          const { error } = await admin.from('bank_connections').update({ state, valid_until: validUntil })
            .eq('id', body.connection_id).eq('user_id', userId);
          if (error) throw new BankError(500, error.message);
        } else {
          const { error } = await admin.from('bank_connections').insert({ user_id: userId, aspsp_name: name, aspsp_country: country, logo: logo || null, state, status: 'pending', valid_until: validUntil });
          if (error) throw new BankError(500, error.message);
        }
        return json({ url: auth.url });
      }

      case 'complete': {
        const { code, state } = body;
        if (!code || !state) return json({ error: 'Retour de la banque incomplet' }, 400);
        const { data: conn } = await admin.from('bank_connections').select('*').eq('state', state).eq('user_id', userId).maybeSingle();
        if (!conn) return json({ error: 'Autorisation inconnue ou déjà utilisée' }, 404);
        const session = await eb('/sessions', { method: 'POST', psu, body: JSON.stringify({ code }) });
        await admin.from('bank_connections').update({
          session_id: session.session_id, status: 'active', state: null, last_error: null,
          valid_until: session.access?.valid_until || conn.valid_until,
        }).eq('id', conn.id);

        const { data: existing } = await admin.from('bank_accounts').select('id').eq('user_id', userId);
        let position = existing?.length || 0;
        for (const a of session.accounts || []) {
          const ident = a.identification_hash || a.account_id?.iban || a.uid;
          const row = {
            user_id: userId, connection_id: conn.id, ident, uid: a.uid, bank_name: conn.aspsp_name,
            name: a.name || a.product || a.details || 'Compte', iban: a.account_id?.iban || null,
            product: a.product || null, account_type: a.cash_account_type || null, currency: a.currency || 'EUR',
          };
          const { data: found } = await admin.from('bank_accounts').select('id').eq('user_id', userId).eq('ident', ident).maybeSingle();
          if (found) await admin.from('bank_accounts').update(row).eq('id', found.id);
          else await admin.from('bank_accounts').insert({ ...row, position: position++ });
        }
        const { data: fresh } = await admin.from('bank_connections').select('*').eq('id', conn.id).single();
        const result = await syncConnection(admin, fresh, psu);
        return json({ ok: true, accounts: (session.accounts || []).length, sync: result });
      }

      case 'sync': {
        let q = admin.from('bank_connections').select('*').eq('user_id', userId).in('status', ['active', 'error']);
        if (body.connection_id) q = q.eq('id', body.connection_id);
        const { data: conns } = await q;
        const results = [];
        for (const c of conns ?? []) results.push(await syncConnection(admin, c, psu));
        return json({ results });
      }

      case 'disconnect': {
        const { data: conn } = await admin.from('bank_connections').select('*').eq('id', body.connection_id).eq('user_id', userId).maybeSingle();
        if (!conn) return json({ error: 'Connexion introuvable' }, 404);
        if (conn.session_id) await eb(`/sessions/${conn.session_id}`, { method: 'DELETE', psu }).catch(() => null);
        await admin.from('bank_connections').delete().eq('id', conn.id);
        return json({ ok: true });
      }

      default:
        return json({ error: 'Action inconnue' }, 400);
    }
  } catch (e) {
    const err = e as BankError;
    return json({ error: err.message || String(e) }, err.status && err.status < 600 ? (err.status >= 500 ? 502 : err.status) : 500);
  }
});
