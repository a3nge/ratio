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
function swap(list, map, pj) {
  for (const e of list) {
    if (!ORIG.has(e)) ORIG.set(e, e.icon);
    e.icon = pj && map[e.id] ? `gg:${map[e.id]}` : ORIG.get(e);
  }
}
export function applyIconSet(pj) {
  if (last === pj) return;
  last = pj;
  swap(BANK_CATEGORIES, BANK, pj);
  swap(ROUTINE_KINDS, ROUTINE, pj);
}
/* Tracés des listes intelligentes intégrées → icône en verre */
export const DATA_PATHS = {
  'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z': 'rebours',
  'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4': 'agenda',
  'M4 6h16M4 12h16M4 18h10': 'listes',
};
