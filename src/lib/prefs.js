// Préférences de l'utilisateur, lues depuis le profil (ou la copie locale)
import { useStore, readLocalPrefs, getState } from './store.js';

export function usePrefs() {
  const prefs = useStore((s) => s.profile?.prefs);
  return prefs && Object.keys(prefs).length ? prefs : readLocalPrefs();
}
export { setPrefs } from './store.js';
/** Préférences actuelles, hors composant */
export const getPrefs = () => { const p = getState().profile?.prefs; return p && Object.keys(p).length ? p : readLocalPrefs(); };

/** Couleur d'une liste pour soi : sur une liste partagée, chacun garde sa propre couleur (préférences du profil) */
export const listColorOf = (list, prefs) => (list && prefs?.listColors?.[list.id]) || list?.color;
/** Icône d'une liste pour soi (liste partagée : chacun garde la sienne) */
export const listIconOf = (list, prefs) => (list && prefs?.listIcons && list.id in prefs.listIcons ? prefs.listIcons[list.id] : list?.icon);
/** La liste avec la couleur et l'icône choisies par soi (ou celles d'origine) */
export const personalList = (list, prefs) => {
  if (!list) return list;
  const c = listColorOf(list, prefs), i = listIconOf(list, prefs);
  return c === list.color && i === list.icon ? list : { ...list, color: c, icon: i };
};
export function usePersonalList(list) {
  return personalList(list, usePrefs());
}
