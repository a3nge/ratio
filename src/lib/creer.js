// Ouvre la feuille « Créer » (bouton + de la barre, ou de la barre latérale)
import { haptic } from './haptics.js';
export const openCreer = () => { haptic(); window.dispatchEvent(new CustomEvent('ratio:creer')); };
