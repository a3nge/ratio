// Préférences de l'utilisateur, lues depuis le profil (ou la copie locale)
import { useStore, readLocalPrefs } from './store.js';

export function usePrefs() {
  const prefs = useStore((s) => s.profile?.prefs);
  return prefs && Object.keys(prefs).length ? prefs : readLocalPrefs();
}
export { setPrefs } from './store.js';

/** Couleur d'une liste pour soi : sur une liste partagée, chacun garde sa propre couleur (préférences du profil) */
export const listColorOf = (list, prefs) => (list && prefs?.listColors?.[list.id]) || list?.color;
/** La liste avec la couleur choisie par soi (ou celle d'origine) */
export function usePersonalList(list) {
  const prefs = usePrefs();
  if (!list) return list;
  const c = listColorOf(list, prefs);
  return c === list.color ? list : { ...list, color: c };
}
