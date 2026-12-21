// Ratio — police des titres : 17 polices de styles variés, choisies pour rester lisibles et belles dans l'appli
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
