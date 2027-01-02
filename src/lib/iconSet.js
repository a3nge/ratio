// Ratio — en Plein Jour, les icônes des catégories (banque, routines) deviennent des icônes de la bibliothèque, en verre et colorées ;
// dans l'Original, elles gardent leur tracé d'origine. Appelé à chaque rendu de l'application.
import { BANK_CATEGORIES } from './bank.js';
import { ROUTINE_KINDS } from './routines.js';

const BANK = { courses: 'ph:shopping-cart-fill@#8DBC58', restaurants: 'ph:fork-knife-fill@#F68675', logement: 'ph:house-fill@#B995F6', factures: 'ph:lightning-fill@#F2B35B',
  transport: 'ph:car-fill@#7AABFC', voyages: 'ph:airplane-fill@#4FD8D8', shopping: 'ph:bag-fill@#F59BB8', sante: 'ph:first-aid-fill@#F68675', loisirs: 'ph:star-fill@#F2B35B',
  abonnements: 'ph:receipt-fill@#B995F6', frais: 'ph:bank-fill@#A8A8B8', impots: 'ph:receipt-fill@#F6CF95', cadeaux: 'ph:gift-fill@#F59BB8', especes: 'ph:money-fill@#8DBC58',
  autres: 'ph:squares-four-fill@#A8A8B8', revenus: 'ph:hand-coins-fill@#8DBC58', remboursements: 'ph:hand-coins-fill@#7AABFC', interne: 'ph:credit-card-fill@#A8A8B8', epargne: 'ph:piggy-bank-fill@#4FD8D8' };
const ROUTINE = { soin: 'ph:drop-fill@#F59BB8', medicament: 'ph:pill-fill@#F68675', menage: 'ph:broom-fill@#4FD8D8', cheveux: 'ph:hair-dryer-fill@#B995F6', autre: 'ph:squares-four-fill@#A8A8B8' };
const ORIG = new WeakMap();
let last = null;
/** Icône et couleur par défaut d'une catégorie de banque (Plein Jour) */
export const bankCatDefault = (id) => { const [icon, color] = (BANK[id] || BANK.autres).split('@'); return { icon, color }; };
// custom : réglages de l'utilisateur { id: { icon, color, label } } (Plein Jour seulement)
function swap(list, map, pj, custom = {}) {
  for (const e of list) {
    if (!ORIG.has(e)) ORIG.set(e, { icon: e.icon, label: e.label });
    const o = ORIG.get(e);
    const c = (pj && custom[e.id]) || {};
    const [dIcon, dColor] = (map[e.id] || '').split('@');
    const color = c.color || dColor || null;
    const icon = c.icon || dIcon;
    e.icon = pj && icon ? (/^(ph|mdi):/.test(icon) ? `gg:${icon}@${color}` : /^[a-z0-9-]+:/i.test(icon) ? `gg:${dIcon}@${color}` : `em:${icon}@${color}`) : o.icon;
    e.color = pj ? color : null;
    e.label = (pj && c.label) || o.label;
  }
}
export function applyIconSet(pj, bankCats = null) {
  const key = pj + JSON.stringify(bankCats || {});
  if (last === key) return;
  last = key;
  swap(BANK_CATEGORIES, BANK, pj, bankCats || {});
  swap(ROUTINE_KINDS, ROUTINE, pj);
}
/* Tracés des listes intelligentes intégrées → icône en verre */
export const DATA_PATHS = {
  'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z': 'rebours',
  'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4': 'agenda',
  'M4 6h16M4 12h16M4 18h10': 'listes',
};
