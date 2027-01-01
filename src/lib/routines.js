/* Ratio — routines : soins, médicaments, ménage… Des étapes dans l'ordre, cochées chaque jour. */

export const ROUTINE_KINDS = [
  { id: 'soin', label: 'Soins', one: 'Soin', icon: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z', color: '#F59BB8',
    how: '1 pression, visage et cou', product: 'Sérum, crème, nettoyant…' },
  { id: 'medicament', label: 'Médicaments', one: 'Médicament', icon: 'M10.5 20.5a5 5 0 0 1-7-7l7-7a5 5 0 0 1 7 7zM7 10l7 7', color: '#8DB051',
    how: '1 comprimé, pendant le repas', product: 'Nom du médicament' },
  { id: 'menage', label: 'Ménage', one: 'Ménage', icon: 'M8 3h5l1 4H7zM6 7h10l1 14H5zM10 11v6M13 11v6', color: '#E4DDD3',
    how: 'Vaporiser, laisser agir 5 min, rincer', product: 'Spray, éponge…' },
  { id: 'cheveux', label: 'Cheveux', one: 'Cheveux', icon: 'M7 21c0-6 1-12 5-15M12 21c0-6 1-11 5-14M17 21c0-5 .5-8 2-10', color: '#C76B86',
    how: 'Sur longueurs, laisser poser 3 min', product: 'Shampooing, masque…' },
  { id: 'autre', label: 'Autres', one: 'Autre', icon: 'M5 12h.01M12 12h.01M19 12h.01', color: '#A24A5B',
    how: 'Comment, combien, où…', product: 'Produit ou outil' },
];
export const kindOf = (id) => ROUTINE_KINDS.find((k) => k.id === id) || ROUTINE_KINDS[ROUTINE_KINDS.length - 1];

export const MOMENTS = [
  { id: 'matin', label: 'Matin', icon: 'M12 3v2M5.6 5.6l1.4 1.4M3 12h2M19 12h2M17 7l1.4-1.4M7 16a5 5 0 1 1 10 0M3 20h18' },
  { id: 'midi', label: 'Midi', icon: 'M12 7a5 5 0 1 1 0 10 5 5 0 0 1 0-10zM12 1v2M12 21v2M4.2 4.2l1.4 1.4M18.4 18.4l1.4 1.4M1 12h2M21 12h2M4.2 19.8l1.4-1.4M18.4 5.6l1.4-1.4' },
  { id: 'soir', label: 'Soir', icon: 'M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11z' },
  { id: 'nuit', label: 'Nuit', icon: 'M20 15A8 8 0 0 1 9 4a8 8 0 1 0 11 11zM17 3v4M15 5h4' },
  { id: 'libre', label: 'Quand je veux', icon: 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z' },
];
export const momentOf = (id) => MOMENTS.find((m) => m.id === id) || MOMENTS[0];

export const DAYS = [
  { n: 1, short: 'L', label: 'lundi' }, { n: 2, short: 'M', label: 'mardi' }, { n: 3, short: 'M', label: 'mercredi' },
  { n: 4, short: 'J', label: 'jeudi' }, { n: 5, short: 'V', label: 'vendredi' }, { n: 6, short: 'S', label: 'samedi' }, { n: 7, short: 'D', label: 'dimanche' },
];
/** Jour de la semaine, 1 = lundi … 7 = dimanche */
export const isoDay = (d = new Date()) => ((d.getDay() + 6) % 7) + 1;
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** « Tous les jours », « En semaine », « Lun, mer, ven »… */
export function daysLabel(days) {
  const set = [...new Set(days || [])].sort();
  if (set.length === 7 || !set.length) return 'Tous les jours';
  if (set.join() === '1,2,3,4,5') return 'En semaine';
  if (set.join() === '6,7') return 'Le week-end';
  return set.map((n) => DAYS[n - 1].label.slice(0, 3)).join(', ');
}
export const isPlannedOn = (routine, d = new Date()) => !routine.days?.length || routine.days.includes(isoDay(d));

/** Étapes de la routine prévues ce jour-là (une étape peut avoir ses propres jours, ex. gommage le dimanche) */
export const stepsOn = (routine, d = new Date()) => (routine.steps || []).filter((s) => !s.days?.length || s.days.includes(isoDay(d)));

export function progress(routine, log, d = new Date()) {
  const steps = stepsOn(routine, d);
  const done = steps.filter((s) => log?.done?.includes(s.id)).length;
  return { done, total: steps.length, complete: steps.length > 0 && done === steps.length };
}

/** Jours d'affilée où la routine (prévue) a été faite en entier */
export function streak(routine, logs, now = new Date()) {
  const byDate = new Map(logs.filter((l) => l.routine_id === routine.id).map((l) => [l.date, l]));
  let n = 0;
  const d = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  // Aujourd'hui ne casse pas la série s'il n'est pas encore fait
  if (!progress(routine, byDate.get(ymd(d)), d).complete) d.setDate(d.getDate() - 1);
  for (let i = 0; i < 366; i++) {
    if (isPlannedOn(routine, d) && stepsOn(routine, d).length) {
      if (!progress(routine, byDate.get(ymd(d)), d).complete) break;
      n++;
    }
    d.setDate(d.getDate() - 1);
  }
  return n;
}

/** Date limite d'utilisation d'un produit : « Périmé », « Expire dans 12 j »… */
export function expiryInfo(p, now = new Date()) {
  if (!p?.expires_on) return null;
  const days = Math.round((Date.parse(p.expires_on + 'T00:00:00') - Date.parse(ymd(now) + 'T00:00:00')) / 86400000);
  if (days < 0) return { text: 'Périmé', tone: 'late', days };
  if (days <= 30) return { text: days === 0 ? 'Expire aujourd’hui' : `Expire dans ${days} j`, tone: 'soon', days };
  return { text: `Jusqu’au ${new Date(p.expires_on + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })}`, tone: '', days };
}

/** Prix en euros : « 12,90 € », « 8 € » */
export const euro = (n) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
/** « 12,9 » ou « 12.90 € » → 12.9 ; vide → null */
export function parsePrice(v) {
  const s = String(v ?? '').replace(/\s|€/g, '').replace(',', '.');
  if (!s) return null;
  const n = Number(s);
  return Number.isFinite(n) && n >= 0 ? Math.round(n * 100) / 100 : null;
}
const hasPrice = (p) => p?.price != null && p.price !== '';
/** Total des prix d'une liste de produits, et combien n'ont pas de prix */
export function priceTotal(products) {
  return { total: products.filter(hasPrice).reduce((a, p) => a + Number(p.price), 0), missing: products.filter((p) => !hasPrice(p)).length, count: products.length };
}
const ymdOf = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** Date de rachat atteinte (ou dans les 7 jours) */
export const restockDue = (p, now = new Date()) => { if (!p.restock_on) return false; const d = new Date(now); d.setDate(d.getDate() + 7); return p.restock_on <= ymdOf(d); };
/** Libellé de la date de rachat : « à racheter le 12 janv. », « à racheter depuis le… » */
export function restockLabel(p, now = new Date()) {
  if (!p.restock_on) return null;
  const t = ymdOf(now);
  const d = new Date(p.restock_on + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
  if (p.restock_on < t) return `À racheter depuis le ${d}`;
  if (p.restock_on === t) return 'À racheter aujourd’hui';
  return `À racheter le ${d}`;
}
/** Produits à racheter : marqués « à racheter », date de rachat proche, périmés ou qui expirent dans le mois */
export const toRestock = (products, now = new Date()) => products.filter((p) => p.restock || restockDue(p, now) || expiryInfo(p, now)?.tone);
/** Produits utilisés par une routine (une seule fois chacun) */
export function routineProducts(routine, products) {
  const ids = [...new Set((routine.steps || []).map((s) => s.product_id).filter(Boolean))];
  return ids.map((id) => products.find((p) => p.id === id)).filter(Boolean);
}

/** Étapes simples, sans produit, proposées selon le type de routine */
export const SIMPLE_STEPS = {
  soin: ['Rinçage', 'Sécher en tamponnant', 'Masser', 'Laisser pénétrer', 'Se laver les mains'],
  cheveux: ['Rinçage', 'Essorer', 'Démêler', 'Sécher', 'Laisser poser'],
  medicament: ['Boire un grand verre d’eau', 'Manger avant', 'Attendre', 'Noter la prise'],
  menage: ['Aérer', 'Rinçage', 'Essuyer', 'Laisser sécher', 'Ranger'],
  autre: ['Rinçage', 'Attendre', 'Se laver les mains', 'Ranger'],
};
export const SIMPLE_ICON = 'M3 10c2-2 4-2 6 0s4 2 6 0 4-2 6 0M3 15c2-2 4-2 6 0s4 2 6 0 4-2 6 0';

export const newStepId = () => 's' + Math.random().toString(36).slice(2, 9);

/** Modèles de départ */
export const TEMPLATES = [
  { name: 'Soin du matin', kind: 'soin', moment: 'matin', steps: [
    { title: 'Nettoyant doux', how: 'Masser 30 s sur peau humide' },
    { title: 'Rinçage', how: 'À l’eau tiède, sécher en tamponnant', simple: true },
    { title: 'Sérum', how: '2 à 3 gouttes, tapoter sur visage et cou' },
    { title: 'Crème hydratante', how: 'Une noisette, du centre vers l’extérieur' },
    { title: 'Protection solaire', how: 'Deux doigts de produit, 15 min avant de sortir', wait: 15 },
  ] },
  { name: 'Soin du soir', kind: 'soin', moment: 'soir', steps: [
    { title: 'Démaquillant', how: 'Huile ou baume sur peau sèche, émulsionner, rincer' },
    { title: 'Nettoyant', how: 'Masser 30 s' },
    { title: 'Rinçage', how: 'À l’eau tiède', simple: true },
    { title: 'Traitement', how: 'Une petite quantité sur les zones concernées', wait: 10 },
    { title: 'Crème de nuit', how: 'Une noisette sur visage et cou' },
  ] },
  { name: 'Médicaments du matin', kind: 'medicament', moment: 'matin', steps: [
    { title: 'Médicament', how: '1 comprimé avec un grand verre d’eau, pendant le petit-déjeuner' },
  ] },
  { name: 'Salle de bain', kind: 'menage', moment: 'libre', days: [6], steps: [
    { title: 'Aérer et ranger', how: 'Ouvrir la fenêtre, vider les surfaces', simple: true },
    { title: 'Anticalcaire', how: 'Vaporiser douche et robinets, laisser agir', wait: 10 },
    { title: 'Rinçage', how: 'À l’eau chaude, puis essuyer', simple: true },
    { title: 'Lavabo et miroir', how: 'Microfibre humide puis sèche' },
    { title: 'Toilettes', how: 'Gel dans la cuvette, brosser, laisser agir', wait: 5 },
    { title: 'Sol', how: 'Aspirer puis serpillière' },
  ] },
];
