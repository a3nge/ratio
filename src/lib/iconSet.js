// Ratio — en Plein Jour, les icônes des catégories (banque, routines) deviennent des icônes en verre ;
// dans l'Original, elles gardent leur tracé d'origine. Appelé à chaque rendu de l'application.
import { BANK_CATEGORIES } from './bank.js';
import { ROUTINE_KINDS } from './routines.js';

const BANK = { courses: 'courses', restaurants: 'repas', logement: 'accueil', factures: 'actions', transport: 'voiture', voyages: 'avion', shopping: 'achats', sante: 'medicament',
  loisirs: 'etoile', abonnements: 'film', frais: 'comptes', impots: 'note', cadeaux: 'achats', especes: 'argent', autres: 'plus', revenus: 'argent', remboursements: 'partage', interne: 'comptes', epargne: 'argent' };
const ROUTINE = { soin: 'routines', medicament: 'medicament', menage: 'menage', cheveux: 'douche', autre: 'plus' };
const ORIG = new WeakMap();
let last = null;
function swap(list, map, pj) {
  for (const e of list) {
    if (!ORIG.has(e)) ORIG.set(e, e.icon);
    e.icon = pj && map[e.id] ? `glass:${map[e.id]}` : ORIG.get(e);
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
