// Préférences de l'utilisateur, lues depuis le profil (ou la copie locale)
import { useStore, readLocalPrefs } from './store.js';

export function usePrefs() {
  const prefs = useStore((s) => s.profile?.prefs);
  return prefs && Object.keys(prefs).length ? prefs : readLocalPrefs();
}
export { setPrefs } from './store.js';
