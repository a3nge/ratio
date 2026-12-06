export const KINDS = [
  { id: 'todo', label: 'À faire', plural: 'À faire', detail: 'Échéance ou note', section: 'Groupe' },
  { id: 'achats', label: 'Achats', plural: 'Achats', detail: 'Prix', section: 'Groupe' },
  { id: 'courses', label: 'Courses', plural: 'Courses', detail: 'Quantité', section: 'Rayon' },
  { id: 'chansons', label: 'Chansons', plural: 'Chansons', detail: 'Artiste', section: 'Groupe' },
  { id: 'autre', label: 'Autre', plural: 'Autres', detail: 'Détail', section: 'Groupe' },
];
export const kindOf = (id) => KINDS.find((k) => k.id === id) || KINDS[4];

/** Résumé affiché sur la carte d'une liste */
export function summary(kind, items) {
  const left = items.filter((i) => !i.done).length;
  const done = items.length - left;
  if (!items.length) return 'Liste vide';
  if (kind === 'todo') return `${done} sur ${items.length} faite${done > 1 ? 's' : ''}`;
  if (kind === 'chansons') return `${left} titre${left > 1 ? 's' : ''} à chanter`;
  if (kind === 'achats') return `${left} idée${left > 1 ? 's' : ''} en attente`;
  return `${left} article${left > 1 ? 's' : ''} restant${left > 1 ? 's' : ''}`;
}
