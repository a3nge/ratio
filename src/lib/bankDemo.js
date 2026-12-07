/* Ratio — banques et opérations fictives pour le mode démo (aucune donnée réelle). */
import { ymdOf } from './bank.js';

export const DEMO_BANKS = [
  { name: 'Crédit Agricole Île-de-France', country: 'FR', key: 'ca' },
  { name: 'Crédit Agricole Alpes Provence', country: 'FR', key: 'ca' },
  { name: 'Crédit Agricole Aquitaine', country: 'FR', key: 'ca' },
  { name: 'Revolut', country: 'FR', key: 'revolut' },
  { name: 'BNP Paribas', country: 'FR', key: 'ca' },
  { name: 'Boursorama', country: 'FR', key: 'ca' },
];

const MOIS = ['JANVIER', 'FEVRIER', 'MARS', 'AVRIL', 'MAI', 'JUIN', 'JUILLET', 'AOUT', 'SEPTEMBRE', 'OCTOBRE', 'NOVEMBRE', 'DECEMBRE'];

/** Générateur pseudo-aléatoire reproductible */
function rng(seed) {
  let x = seed;
  return () => { x = (x * 1664525 + 1013904223) % 4294967296; return x / 4294967296; };
}
const pick = (r, list) => list[Math.floor(r() * list.length)];
const amt = (r, min, max) => Math.round((min + r() * (max - min)) * 100) / 100;

/**
 * Données fictives d'une banque : connexion, comptes et 4 mois d'opérations jusqu'à aujourd'hui.
 * `uuid` crée les identifiants, `now` fixe la date du jour.
 */
export function demoBank(bank, uuid, now = new Date()) {
  const r = rng(bank.key === 'revolut' ? 7 : 3);
  const conn = { id: uuid(), aspsp_name: bank.name, aspsp_country: bank.country, status: 'active', valid_until: new Date(now.getTime() + 179 * 86400000).toISOString(), last_sync_at: now.toISOString(), created_at: now.toISOString() };
  const acc = (name, type, balance, position) => ({ id: uuid(), connection_id: conn.id, ident: uuid(), bank_name: bank.name, name, account_type: type, currency: 'EUR', balance, balance_at: now.toISOString(), hidden: false, position, created_at: now.toISOString() });
  const tx = [];
  const add = (a, date, amount, raw_label, extra = {}) => {
    if (date > now) return;
    tx.push({ id: uuid(), account_id: a.id, ext_id: uuid(), status: 'BOOK', booking_date: ymdOf(date), amount, currency: 'EUR', raw_label, counterparty: null, mcc: null, created_at: now.toISOString(), ...extra });
  };
  const start = new Date(now.getFullYear(), now.getMonth() - 4, 1);
  const day = (y, m, d) => new Date(y, m, Math.min(d, new Date(y, m + 1, 0).getDate()));

  if (bank.key === 'revolut') {
    const main = acc('Compte principal', 'CACC', 312.4, 0);
    const vault = acc('Coffre Voyage', 'SVGS', 640, 1);
    for (let m = 0; m <= 4; m++) {
      const y = start.getFullYear(), mo = start.getMonth() + m;
      add(main, day(y, mo, 28), 300, 'Top-up by *4821', { counterparty: null });
      add(main, day(y, mo, 12), -13.49, 'Netflix');
      add(main, day(y, mo, 20), -11.12, 'Spotify');
      add(main, day(y, mo, 29), -50, 'To Coffre Voyage');
      add(vault, day(y, mo, 29), 50, 'From Compte principal');
      for (let w = 0; w < 5; w++) {
        const d = day(y, mo, 2 + w * 6 + Math.floor(r() * 4));
        add(main, d, -amt(r, 9, 46), pick(r, ['Le Petit Bistrot', 'Starbucks', 'Uber Eats', 'Sushi Shop', 'Café Oberkampf', 'Pizza Popolare']));
        if (r() < 0.45) add(main, day(y, mo, d.getDate() + 1), -amt(r, 6, 22), pick(r, ['Uber', 'Bolt', 'Lime']));
        if (r() < 0.3) add(main, day(y, mo, d.getDate() + 2), -amt(r, 12, 70), pick(r, ['Amazon', 'Fnac', 'Zara', 'Uniqlo', 'Sephora']));
        if (r() < 0.2) add(main, day(y, mo, d.getDate() + 3), -amt(r, 9, 25), pick(r, ['UGC Ciné Cité', 'Basic Fit', 'Steam']));
      }
    }
    tx.push({ id: uuid(), account_id: main.id, ext_id: uuid(), status: 'PDNG', booking_date: ymdOf(now), amount: -18.9, currency: 'EUR', raw_label: 'Le Petit Bistrot', created_at: now.toISOString() });
    tx.push({ id: uuid(), account_id: main.id, ext_id: uuid(), status: 'PDNG', booking_date: ymdOf(now), amount: -7.4, currency: 'EUR', raw_label: 'Lime', created_at: now.toISOString() });
    return { connection: conn, accounts: [main, vault], transactions: tx };
  }

  const cur = acc('Compte de dépôt', 'CACC', 1482.35, 0);
  const livret = acc('Livret A', 'SVGS', 6230, 1);
  for (let m = 0; m <= 4; m++) {
    const y = start.getFullYear(), mo = start.getMonth() + m;
    const moisN = MOIS[((mo % 12) + 12) % 12];
    add(cur, day(y, mo, 27), 2150, `VIR SEPA RECU /DE ACME CONSEIL /MOTIF SALAIRE ${moisN} /REF ${100000 + m}`, { counterparty: 'ACME CONSEIL' });
    add(cur, day(y, mo, 5), -870, `PRLV SEPA FONCIA LOYER ECH ${moisN}`);
    add(cur, day(y, mo, 2), -88.8, 'PRLV SEPA NAVIGO ANNUEL COMUTITRES');
    add(cur, day(y, mo, 8), -15.99, 'PRLV SEPA FREE MOBILE');
    add(cur, day(y, mo, 8), -29.99, 'PRLV SEPA FREE TELECOM FREEBOX');
    add(cur, day(y, mo, 10), -amt(r, 52, 71), 'PRLV SEPA EDF CLIENTS PARTICULIERS');
    add(cur, day(y, mo, 15), -18.4, 'PRLV SEPA PACIFICA ASSURANCE HABITATION');
    add(cur, day(y, mo, 3), -2.5, 'COTISATION CARTE GLOBE TROTTER');
    add(cur, day(y, mo, 28), -300, 'VIR SEPA EMIS /POUR REVOLUT /MOTIF ARGENT DE POCHE');
    add(cur, day(y, mo, 28), -150, 'VIR SEPA EMIS /POUR M. DUPONT LIVRET A');
    add(livret, day(y, mo, 28), 150, 'VIR SEPA RECU /DE M. DUPONT');
    add(cur, day(y, mo, 14), -pick(r, [40, 60]), `RETRAIT DAB ${String(14).padStart(2, '0')}/${String((mo % 12) + 1).padStart(2, '0')} PARIS 11`);
    for (let w = 0; w < 9; w++) {
      const d = day(y, mo, 1 + Math.floor(w * 3.3 + r() * 3));
      const shop = pick(r, ['CARREFOUR CITY', 'MONOPRIX', 'LIDL', 'FRANPRIX', 'PICARD', 'BOULANGERIE DUPONT', 'NATURALIA']);
      add(cur, d, -amt(r, 7, 68), `CB ${shop} ${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')} PARIS X4821`);
    }
    if (r() < 0.8) add(cur, day(y, mo, 18), -amt(r, 8, 32), 'CB PHARMACIE DE LA REPUBLIQUE X4821');
    if (r() < 0.6) add(cur, day(y, mo, 23), amt(r, 12, 40), 'VIR CPAM PARIS REMBOURSEMENT SOINS');
    if (r() < 0.5) add(cur, day(y, mo, 21), -amt(r, 35, 120), 'CB SNCF INTERNET X4821');
  }
  tx.push({ id: uuid(), account_id: cur.id, ext_id: uuid(), status: 'PDNG', booking_date: ymdOf(now), amount: -23.6, currency: 'EUR', raw_label: 'CB MONOPRIX PARIS X4821', created_at: now.toISOString() });
  return { connection: conn, accounts: [cur, livret], transactions: tx };
}

export const DEMO_BUDGETS = [
  { category: 'courses', amount: 380 },
  { category: 'restaurants', amount: 160 },
  { category: 'shopping', amount: 120 },
  { category: 'transport', amount: 80 },
  { category: 'loisirs', amount: 60 },
];
