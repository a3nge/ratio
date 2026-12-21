// Ratio — police des titres : des polices classiques, lisibles partout, et des polices extravagantes pour les titres
export const FONTS = [
  { id: 'Bricolage Grotesque', style: 'Grotesque expressive (d’origine)', axes: 'opsz,wght@12..96,500;12..96,700' },
  { id: 'Fraunces', style: 'Serif douce' },
  { id: 'Playfair Display', style: 'Serif élégante' },
  { id: 'Lora', style: 'Serif littéraire' },
  { id: 'Libre Baskerville', style: 'Serif classique', weights: '400;700' },
  { id: 'Cormorant Garamond', style: 'Garamond raffinée' },
  { id: 'Space Grotesk', style: 'Grotesque technique' },
  { id: 'Syne', style: 'Grotesque artistique' },
  { id: 'Outfit', style: 'Géométrique moderne' },
  { id: 'Sora', style: 'Géométrique large' },
  { id: 'Unbounded', style: 'Ronde et large' },
  { id: 'Lexend', style: 'Très lisible' },
  { id: 'Manrope', style: 'Moderne sobre' },
  { id: 'Josefin Sans', style: 'Vintage géométrique' },
  { id: 'Comfortaa', style: 'Arrondie' },
  { id: 'Nunito', style: 'Ronde et douce' },
  { id: 'Caveat', style: 'Manuscrite' },
  // Extravagantes : pour les grands titres, à l'image des polices des stories Instagram
  { id: 'League Gothic', style: 'Très serrée, au plus proche de « Squeeze » d’Instagram', weights: '400', extra: true },
  { id: 'Fjalla One', style: 'Condensée grasse, façon « Squeeze »', weights: '400', extra: true },
  { id: 'Big Shoulders Display', style: 'Haute et serrée', weights: '700;900', extra: true },
  { id: 'Anton', style: 'Affiche condensée', weights: '400', extra: true },
  { id: 'Bebas Neue', style: 'Capitales d’affiche', weights: '400', extra: true },
  { id: 'Gravitas One', style: 'Affiche grasse, façon « Poster »', weights: '400', extra: true },
  { id: 'Abril Fatface', style: 'Didone très contrastée', weights: '400', extra: true },
  { id: 'Poiret One', style: 'Art déco, façon « Deco »', weights: '400', extra: true },
  { id: 'Bagel Fat One', style: 'Bulle grasse, façon « Bubble »', weights: '400', extra: true },
  { id: 'Shrikhand', style: 'Rétro italique', weights: '400', extra: true },
  { id: 'Bungee', style: 'Enseigne urbaine', weights: '400', extra: true },
  { id: 'Rubik Mono One', style: 'Blocs géométriques', weights: '400', extra: true },
  { id: 'Righteous', style: 'Rétro arrondie', weights: '400', extra: true },
  { id: 'Monoton', style: 'Néon à lignes', weights: '400', extra: true },
  { id: 'Rubik Glitch', style: 'Glitch', weights: '400', extra: true },
  { id: 'Pacifico', style: 'Script surf', weights: '400', extra: true },
  { id: 'Lobster', style: 'Script gras', weights: '400', extra: true },
  { id: 'Permanent Marker', style: 'Feutre', weights: '400', extra: true },
];
const urlOf = (f) => `https://fonts.googleapis.com/css2?family=${f.id.replace(/ /g, '+')}:${f.axes || `wght@${f.weights || '500;700'}`}&display=swap`;
const loaded = new Set(['Bricolage Grotesque']);
/** Charge une police (une seule fois) */
export function loadFont(id) {
  const f = FONTS.find((x) => x.id === id);
  if (!f || loaded.has(id)) return;
  loaded.add(id);
  const link = document.createElement('link');
  link.rel = 'stylesheet';
  link.href = urlOf(f);
  document.head.appendChild(link);
}
/** Charge toutes les polices (aperçu dans les réglages) */
export const loadAllFonts = () => FONTS.forEach((f) => loadFont(f.id));
/** Applique la police des titres à toute l'appli */
export function applyFont(id) {
  const root = document.documentElement.style;
  if (!id || id === 'Bricolage Grotesque') { root.removeProperty('--display'); return; }
  loadFont(id);
  root.setProperty('--display', `'${id}', 'Bricolage Grotesque', 'Inter', system-ui, sans-serif`);
}
