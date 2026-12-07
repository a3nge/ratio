/* Ratio — logique des comptes bancaires : libellés lisibles, catégories, virements internes,
   opérations récurrentes, reste à vivre, enveloppes et évolution du solde.
   Tout est calculé ici, dans l'application : le serveur ne stocke que les données brutes et tes corrections. */

/* ---------- Catégories de dépenses ---------- */
export const BANK_CATEGORIES = [
  { id: 'courses', label: 'Courses', icon: 'M5 7h14l-1.5 9h-11zM9 7V5a3 3 0 0 1 6 0v2' },
  { id: 'restaurants', label: 'Restaurants & cafés', icon: 'M7 3v8M5 3v4a2 2 0 0 0 4 0V3M7 11v10M16 3c-1.7 0-3 2-3 5s1.3 4 3 4v9' },
  { id: 'logement', label: 'Logement', icon: 'M4 11l8-7 8 7M6 10v10h12V10' },
  { id: 'factures', label: 'Énergie & télécom', icon: 'M13 3L5 14h6l-1 7 8-11h-6z' },
  { id: 'transport', label: 'Transport', icon: 'M6 17h12M7 17l1-9h8l1 9M9 20h.01M15 20h.01M8 12h8' },
  { id: 'voyages', label: 'Voyages', icon: 'M12 2.5c.8 0 1.5.7 1.5 1.5v5.5l7.5 4.5v2l-7.5-2.5V18l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5v-4.5L3 16v-2l7.5-4.5V4c0-.8.7-1.5 1.5-1.5z' },
  { id: 'shopping', label: 'Shopping', icon: 'M6 8h12l-1 12H7zM9 8a3 3 0 0 1 6 0' },
  { id: 'sante', label: 'Santé', icon: 'M12 5v14M5 12h14' },
  { id: 'loisirs', label: 'Loisirs & sorties', icon: 'M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4 6.8 19.1l1-5.8L3.5 9.2l5.9-.9z' },
  { id: 'abonnements', label: 'Abonnements', icon: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4' },
  { id: 'frais', label: 'Banque & frais', icon: 'M4 10h16M6 10v7M10 10v7M14 10v7M18 10v7M3 20h18M12 3l9 5H3z' },
  { id: 'impots', label: 'Impôts & taxes', icon: 'M6 3h9l4 4v14H6zM14 3v5h5M9 13h7M9 17h7' },
  { id: 'cadeaux', label: 'Cadeaux & dons', icon: 'M4 10h16v10H4zM12 10v10M3 7h18v3H3zM12 7c-2-4-6-3-4 0M12 7c2-4 6-3 4 0' },
  { id: 'especes', label: 'Retraits d’espèces', icon: 'M3 7h18v10H3zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z' },
  { id: 'autres', label: 'Autres dépenses', icon: 'M5 12h.01M12 12h.01M19 12h.01' },
  { id: 'revenus', label: 'Salaire & revenus', income: true, icon: 'M12 19V5M5 12l7-7 7 7' },
  { id: 'remboursements', label: 'Remboursements', income: true, icon: 'M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3' },
  { id: 'interne', label: 'Entre mes comptes', neutral: true, icon: 'M7 7h11l-3-3M17 17H6l3 3' },
  { id: 'epargne', label: 'Épargne', neutral: true, icon: 'M5 11a7 6 0 0 1 14 0v4H5zM8 15v4M16 15v4M12 5V3' },
];
export const bankCat = (id) => BANK_CATEGORIES.find((c) => c.id === id) || BANK_CATEGORIES.find((c) => c.id === 'autres');
export const SPENDING = BANK_CATEGORIES.filter((c) => !c.income && !c.neutral);

/* ---------- Libellés lisibles ---------- */
const NOISE = [
  /\b(PAIEMENT|ACHAT)\s+(PAR\s+)?(CB|CARTE)\b/gi, /\bCARTE\s+X?\d{3,}\b/gi, /\bCB\*?\s*\d{0,4}\b/gi, /\bX\d{4}\b/gi,
  /\bPRLV\s+SEPA\b/gi, /\bPRELEVEMENT(\s+SEPA)?\b/gi, /\bPRÉLÈVEMENT(\s+SEPA)?\b/gi,
  /\bVIR(EMENT)?(\s+SEPA)?(\s+(RECU|REÇU|EMIS|ÉMIS|INST(ANTANE)?|PERMANENT))?\b/gi,
  /\b(RETRAIT|RET)\s+(DAB|GAB)\b/gi, /\bDAB\b/gi,
  /\/(DE|POUR|MOTIF|REF|ID|NOTPROVIDED|EMETTEUR|BEN)\b.*$/i,
  /\bREF\s*:?\s*[A-Z0-9-]{6,}/gi, /\bECH\s*\d+/gi, /\bMDT\s*[A-Z0-9-]+/gi, /\bRUM\s*[A-Z0-9-]+/gi,
  /\b\d{2}[/.]\d{2}([/.]\d{2,4})?\b/g, /\b\d{2}H\d{2}\b/gi, /\b\d{6,}\b/g, /\*+/g,
  /\b(FR|SAS|SARL|SA|EURL|SASU)\b\.?$/i, /\bECH(EANCE)?\b/gi,
  /\b(JANVIER|FEVRIER|FÉVRIER|MARS|AVRIL|MAI|JUIN|JUILLET|AOUT|AOÛT|SEPTEMBRE|OCTOBRE|NOVEMBRE|DECEMBRE|DÉCEMBRE)\b(\s+\d{4})?/gi,
];
const KNOWN = {
  'AMAZON': 'Amazon', 'AMZN': 'Amazon', 'NETFLIX': 'Netflix', 'SPOTIFY': 'Spotify', 'DEEZER': 'Deezer', 'APPLE.COM': 'Apple', 'APPLE COM': 'Apple',
  'GOOGLE': 'Google', 'UBER': 'Uber', 'UBER EATS': 'Uber Eats', 'DELIVEROO': 'Deliveroo', 'SNCF': 'SNCF', 'RATP': 'RATP', 'NAVIGO': 'Navigo',
  'EDF': 'EDF', 'ENGIE': 'Engie', 'TOTALENERGIES': 'TotalEnergies', 'FREE MOBILE': 'Free Mobile', 'FREE': 'Free', 'ORANGE': 'Orange', 'SFR': 'SFR', 'BOUYGUES': 'Bouygues Telecom',
  'CARREFOUR': 'Carrefour', 'MONOPRIX': 'Monoprix', 'FRANPRIX': 'Franprix', 'LIDL': 'Lidl', 'AUCHAN': 'Auchan', 'LECLERC': 'E.Leclerc', 'INTERMARCHE': 'Intermarché', 'PICARD': 'Picard',
  'FNAC': 'Fnac', 'DECATHLON': 'Decathlon', 'IKEA': 'Ikea', 'ZARA': 'Zara', 'H&M': 'H&M', 'SEPHORA': 'Sephora', 'LEROY MERLIN': 'Leroy Merlin',
  'DOCTOLIB': 'Doctolib', 'PHARMACIE': 'Pharmacie', 'CPAM': 'Assurance maladie', 'AMELI': 'Assurance maladie', 'MUTUELLE': 'Mutuelle',
  'DGFIP': 'Impôts', 'IMPOTS': 'Impôts', 'URSSAF': 'Urssaf', 'CAF': 'CAF', 'AIRBNB': 'Airbnb', 'BOOKING': 'Booking.com', 'AIR FRANCE': 'Air France', 'EASYJET': 'easyJet', 'RYANAIR': 'Ryanair',
};
const title = (s) => s.toLowerCase().replace(/(^|[\s'’-])([a-zà-ÿ])/g, (m, p, c) => p + c.toUpperCase());

/** « CB CARREFOUR CITY 03/12 PARIS X1234 » → « Carrefour City Paris » */
export function cleanLabel(raw, counterparty) {
  const src = (raw || '').toUpperCase();
  for (const k of Object.keys(KNOWN).sort((a, b) => b.length - a.length)) {
    if (new RegExp(`(^|[^A-Z])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^A-Z]|$)`).test(src)) return KNOWN[k];
  }
  if (/\b(RETRAIT|DAB|GAB)\b/.test(src)) return 'Retrait d’espèces';
  if (counterparty && counterparty.trim().length > 1) return title(counterparty.trim().replace(/\s+/g, ' '));
  // Virement : le nom après /DE ou /POUR
  const who = (raw || '').match(/\/(?:DE|POUR|BEN)\s+([^/]+?)\s*(?:\/|$)/i);
  if (who && who[1].trim().length > 1) {
    const name = who[1].replace(/^(M\.|MME|MR|MLLE)\s+/i, '').trim();
    return (/\bRECU|REÇU\b/i.test(raw) ? 'Virement de ' : 'Virement à ') + title(name);
  }
  let s = raw || '';
  for (const re of NOISE) s = s.replace(re, ' ');
  s = s.replace(/[^\p{L}\p{N}&'’.\s-]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (!s) return /\bVIR/i.test(raw || '') ? (/RECU|REÇU/i.test(raw) ? 'Virement reçu' : 'Virement émis') : (raw || 'Opération').trim();
  return title(s.length > 40 ? s.slice(0, 40).trim() + '…' : s);
}

/** Clé de regroupement d'un marchand (pour les règles et les récurrences) */
export const merchantKey = (label) => (label || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z& ]/g, ' ').replace(/\s+/g, ' ').trim().split(' ').slice(0, 3).join(' ');

/* ---------- Catégorie automatique ---------- */
const WORDS = [
  ['courses', /carrefour|monoprix|franprix|lidl|auchan|leclerc|intermarche|casino|picard|aldi|super ?u|biocoop|naturalia|grand frais|marche|boulangerie|primeur|epicerie|g20|spar|netto|cora/],
  ['restaurants', /restaurant|resto|cafe|coffee|starbucks|mcdo|mcdonald|burger|kfc|sushi|pizza|uber eats|deliveroo|just eat|brasserie|bistro|bar |boulang/],
  ['logement', /loyer|syndic|foncia|nexity|habitation|assurance hab|copropriete/],
  ['factures', /edf|engie|totalenergies|eau |veolia|suez|free|orange|sfr|bouygues|sosh|red by|internet|electricite|gaz/],
  ['transport', /sncf|ratp|navigo|uber(?! eats)|bolt|heetch|taxi|g7|blablacar|essence|total |esso|shell|bp |station|parking|indigo|peage|vinci|velib|lime|tier|transdev|tcl|keolis/],
  ['voyages', /airbnb|booking|hotel|expedia|air france|easyjet|ryanair|transavia|vueling|lufthansa|klm|trainline|ouigo|abritel/],
  ['shopping', /amazon|fnac|darty|decathlon|ikea|zara|h&m|uniqlo|sephora|leroy merlin|castorama|boulanger|cdiscount|vinted|zalando|apple(?! music)|kiabi|primark/],
  ['sante', /pharmacie|doctolib|medecin|dentiste|kine|opticien|laboratoire|hopital|clinique|mutuelle/],
  ['loisirs', /cinema|ugc|pathe|mk2|fnac spectacle|ticketmaster|theatre|musee|concert|salle de sport|basic fit|fitness|club|steam|playstation|nintendo/],
  ['abonnements', /netflix|spotify|deezer|disney|canal|prime video|apple music|icloud|google one|youtube|abonnement|adobe|microsoft|chatgpt|openai|patreon/],
  ['frais', /frais|commission|cotisation carte|agios|interets debiteurs|tenue de compte|offre groupee/],
  ['impots', /dgfip|impot|tresor public|amende|urssaf|taxe/],
  ['cadeaux', /don |dons|cagnotte|leetchi|lydia|paypal pool|fondation|association/],
  ['especes', /retrait d.especes|retrait|dab|gab/],
];
const MCC = [
  ['courses', [5411, 5422, 5441, 5451, 5462, 5499]], ['restaurants', [5812, 5813, 5814]], ['transport', [4111, 4121, 4131, 4784, 5541, 5542, 7523]],
  ['voyages', [3000, 4511, 4722, 7011]], ['sante', [5912, 8011, 8021, 8043, 8062, 8099]], ['factures', [4814, 4900]], ['especes', [6010, 6011]],
  ['loisirs', [7832, 7922, 7941, 7997]], ['shopping', [5311, 5651, 5691, 5732, 5942, 5999]], ['abonnements', [5815, 5817, 5818]],
];

const norm = (x) => ' ' + (x || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '') + ' ';
export function guessCategory(label, raw, amount, mcc) {
  const text = ' ' + `${label} ${raw || ''}`.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '') + ' ';
  if (amount > 0) {
    if (/salaire|paie|traitement|remuneration|pole emploi|france travail|caf |allocation|pension|virement de .*sas/.test(text)) return 'revenus';
    if (/rembours|cpam|ameli|mutuelle|avoir|refund/.test(text)) return 'remboursements';
    if (/salaire/.test(text)) return 'revenus';
    return amount >= 600 ? 'revenus' : 'remboursements';
  }
  if (/livret|epargne|ldds|lep\b|pel\b|assurance vie/.test(text)) return 'epargne';
  const code = Number(mcc);
  if (code) for (const [c, list] of MCC) if (list.includes(code)) return c;
  // D'abord le libellé nettoyé (le marchand), puis le libellé brut complet
  for (const t of [norm(label), text]) for (const [c, re] of WORDS) if (re.test(t)) return c;
  return 'autres';
}

/* ---------- Vue d'une opération (libellé + catégorie + virement interne) ---------- */
/**
 * Prépare toutes les opérations : libellé, catégorie (correction > règle > automatique), virement interne.
 * Un virement interne = montant opposé sur un autre de mes comptes à 3 jours près.
 */
export function prepare(transactions, accounts, rules) {
  const ruleMap = new Map(rules.map((r) => [r.pattern, r]));
  const own = new Set(accounts.map((a) => a.id));
  const savings = new Set(accounts.filter((a) => isSavings(a)).map((a) => a.id));
  const byAmount = new Map();
  for (const t of transactions) {
    const k = Math.round(Math.abs(t.amount) * 100);
    if (!byAmount.has(k)) byAmount.set(k, []);
    byAmount.get(k).push(t);
  }
  return transactions.filter((t) => own.has(t.account_id)).map((t) => {
    const auto = cleanLabel(t.raw_label, t.counterparty);
    const key = merchantKey(auto);
    const rule = ruleMap.get(key);
    const label = t.custom_label || rule?.label || auto;
    const day = Date.parse(t.booking_date);
    const twin = (byAmount.get(Math.round(Math.abs(t.amount) * 100)) || []).find((o) => o.account_id !== t.account_id
      && Math.sign(o.amount) === -Math.sign(t.amount) && Math.abs(Date.parse(o.booking_date) - day) <= 3 * 86400000);
    let category = t.custom_category || rule?.category || null;
    if (!category && twin) category = savings.has(twin.account_id) || savings.has(t.account_id) ? 'epargne' : 'interne';
    if (!category) category = guessCategory(auto, t.raw_label, t.amount, t.mcc);
    return { ...t, label, autoLabel: auto, key, category, twin: twin?.id || null };
  });
}

export const isSavings = (a) => a.account_type === 'SVGS' || /livret|epargne|épargne|ldd|lep|pel|coffre|savings|vault/i.test(`${a.custom_name || ''} ${a.name || ''} ${a.product || ''}`);
export const accountName = (a) => a.custom_name || a.name || a.product || 'Compte';
export const isExpense = (t) => t.amount < 0 && !bankCat(t.category).neutral;
export const isIncome = (t) => t.amount > 0 && !bankCat(t.category).neutral;

/* ---------- Montants ---------- */
const fmt = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' });
const fmt0 = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 });
export const money = (n, cur = 'EUR', round = false) => {
  if (n == null || isNaN(n)) return '—';
  if (cur !== 'EUR') return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: cur }).format(n);
  return (round ? fmt0 : fmt).format(n);
};
export const signed = (n) => (n > 0 ? '+' : '') + money(n);

/* ---------- Dates ---------- */
export const ymdOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
export const monthKey = (iso) => iso.slice(0, 7);
export const monthOf = (d = new Date()) => ymdOf(d).slice(0, 7);
export const shiftMonth = (key, k) => { const [y, m] = key.split('-').map(Number); return monthOf(new Date(y, m - 1 + k, 1)); };

/* ---------- Statistiques d'un mois ---------- */
export function monthStats(txs, month) {
  const list = txs.filter((t) => t.status === 'BOOK' && monthKey(t.booking_date) === month || t.status === 'PDNG' && month === monthOf());
  const spent = list.filter(isExpense).reduce((s, t) => s - t.amount, 0);
  const earned = list.filter(isIncome).reduce((s, t) => s + t.amount, 0);
  const byCat = new Map();
  for (const t of list.filter(isExpense)) byCat.set(t.category, (byCat.get(t.category) || 0) - t.amount);
  const cats = [...byCat.entries()].map(([id, total]) => ({ id, total })).sort((a, b) => b.total - a.total);
  return { list, spent, earned, cats };
}

/* ---------- Évolution du solde (reconstituée à partir du solde actuel) ---------- */
export function balanceSeries(balance, txs, days = 90, now = new Date()) {
  const out = [];
  const booked = txs.filter((t) => t.status === 'BOOK');
  let b = Number(balance) || 0;
  const byDay = new Map();
  for (const t of booked) byDay.set(t.booking_date, (byDay.get(t.booking_date) || 0) + Number(t.amount));
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  for (let i = 0; i <= days; i++) {
    const key = ymdOf(d);
    out.unshift({ date: key, value: Math.round(b * 100) / 100 });
    b -= byDay.get(key) || 0; // solde de la veille
    d.setDate(d.getDate() - 1);
  }
  return out;
}

/* ---------- Opérations récurrentes ---------- */
// Dépenses du quotidien, jamais traitées comme des prélèvements fixes
const NOT_RECURRING = new Set(['courses', 'restaurants', 'especes', 'shopping', 'voyages']);
/**
 * Repère salaire, loyer, abonnements… : un même marchand, au moins 2 mois différents parmi les 4 derniers,
 * montants proches (± 20 %) et jour du mois proche (± 5 jours).
 */
export function detectRecurring(txs, now = new Date()) {
  const since = new Date(now.getFullYear(), now.getMonth() - 4, 1);
  const groups = new Map();
  for (const t of txs) {
    if (t.status !== 'BOOK' || new Date(t.booking_date) < since || bankCat(t.category).neutral || NOT_RECURRING.has(t.category)) continue;
    const k = t.key + (t.amount < 0 ? '-' : '+');
    if (!groups.has(k)) groups.set(k, []);
    groups.get(k).push(t);
  }
  const out = [];
  for (const [k, list] of groups) {
    const months = new Set(list.map((t) => monthKey(t.booking_date)));
    if (months.size < 2) continue;
    const perMonth = [...months].map((m) => list.filter((t) => monthKey(t.booking_date) === m));
    if (perMonth.some((l) => l.length > 2)) continue; // trop fréquent : pas un prélèvement mensuel
    const amounts = list.map((t) => t.amount);
    const avg = amounts.reduce((a, b) => a + b, 0) / amounts.length;
    if (amounts.some((a) => Math.abs(a - avg) > Math.abs(avg) * 0.2 + 1)) continue;
    const days = list.map((t) => Number(t.booking_date.slice(8, 10)));
    const day = Math.round(days.reduce((a, b) => a + b, 0) / days.length);
    if (days.some((d) => Math.abs(d - day) > 5)) continue;
    const last = list.sort((a, b) => b.booking_date.localeCompare(a.booking_date))[0];
    const thisMonth = monthOf(now);
    const done = months.has(thisMonth);
    const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
    const next = done
      ? new Date(now.getFullYear(), now.getMonth() + 1, Math.min(day, new Date(now.getFullYear(), now.getMonth() + 2, 0).getDate()))
      : new Date(now.getFullYear(), now.getMonth(), Math.min(day, dim));
    out.push({ key: k, label: last.label, category: last.category, amount: Math.round(avg * 100) / 100, day, account_id: last.account_id, next: ymdOf(next), done, income: avg > 0 });
  }
  return out.sort((a, b) => a.next.localeCompare(b.next));
}

/* ---------- Reste à vivre ---------- */
/**
 * Solde des comptes courants − prélèvements récurrents encore attendus avant le prochain revenu.
 * Renvoie aussi le nombre de jours jusque-là et le montant par jour.
 */
export function leftToLive(accounts, recurring, now = new Date()) {
  const current = accounts.filter((a) => !a.hidden && !isSavings(a));
  const balance = current.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const ids = new Set(current.map((a) => a.id));
  const today = ymdOf(now);
  const nextIncome = recurring.filter((r) => r.income && r.category === 'revenus' && r.next >= today && ids.has(r.account_id)).sort((a, b) => a.next.localeCompare(b.next))[0];
  const until = nextIncome ? nextIncome.next : ymdOf(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const upcoming = recurring.filter((r) => !r.income && r.next >= today && r.next <= until && ids.has(r.account_id));
  const due = upcoming.reduce((s, r) => s - r.amount, 0);
  const left = balance - due;
  const days = Math.max(1, Math.round((Date.parse(until) - Date.parse(today)) / 86400000));
  return { balance, due, left, until, days, perDay: left / days, upcoming, nextIncome };
}

/* ---------- Enveloppes ---------- */
export function envelopes(budgets, stats, now = new Date()) {
  const dim = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  const elapsed = now.getDate() / dim;
  return budgets.filter((b) => Number(b.amount) > 0).map((b) => {
    const spent = stats.cats.find((c) => c.id === b.category)?.total || 0;
    const ratio = spent / Number(b.amount);
    // Au rythme du mois : en avance si on a dépensé plus que la part du mois écoulée (+10 %)
    const tone = ratio > 1 ? 'over' : ratio > elapsed + 0.1 ? 'fast' : 'ok';
    return { ...b, amount: Number(b.amount), spent, left: Number(b.amount) - spent, ratio, tone };
  }).sort((a, b) => b.ratio - a.ratio);
}
