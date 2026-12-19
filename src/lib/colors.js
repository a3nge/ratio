// Palette de Ratio : 4 couleurs « pop » + nuances harmonisées
export const POP = [
  { c: '#FCCCDC', name: 'Rose poudré' },
  { c: '#702F3B', name: 'Bordeaux' },
  { c: '#E4DDD3', name: 'Lin' },
  { c: '#8DB051', name: 'Pousse' },
];
export const HARMO = [
  { c: '#E8A3B8', name: 'Rose' },
  { c: '#C76B86', name: 'Framboise' },
  { c: '#A24A5B', name: 'Vin' },
  { c: '#4A1F28', name: 'Grenat' },
  { c: '#C9BBA8', name: 'Grège' },
  { c: '#9C8B76', name: 'Taupe' },
  { c: '#C3D7A0', name: 'Sauge' },
  { c: '#5E7D35', name: 'Olive' },
];
export const ALL_COLORS = [...POP, ...HARMO];
export const DEFAULT_COLOR = '#FCCCDC';

function luminance(hex) {
  const h = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const v = parseInt(h.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Couleur de texte lisible sur un fond donné */
/** Une couleur assez claire pour se lire sur un fond sombre (icône d'une tâche à venir, par exemple) */
export function readableOnDark(hex, bg = '#2A2526') {
  try {
    const ratio = (a, b) => { const [x, y] = [luminance(a), luminance(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
    let c = hex;
    for (let t = 0.2; t <= 1 && ratio(c, bg) < 3; t += 0.15) {
      const mix = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
      const [a, w] = [mix(hex), [255, 255, 255]];
      c = '#' + a.map((v, i) => Math.round(v + (w[i] - v) * t).toString(16).padStart(2, '0')).join('');
    }
    return c;
  } catch { return hex; }
}

export function inkFor(hex) {
  try {
    if (hex.toUpperCase() === '#702F3B' || hex.toUpperCase() === '#4A1F28') return '#FCCCDC';
    return luminance(hex) > 0.22 ? '#1A1214' : '#FFFFFF';
  } catch {
    return '#1A1214';
  }
}

export function colorName(hex) {
  return ALL_COLORS.find((x) => x.c.toUpperCase() === (hex || '').toUpperCase())?.name || hex;
}

/** Mélange deux couleurs (t = 0 → a, t = 1 → b) */
export function mix(a, b, t) {
  const p = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
  const [x, y] = [p(a), p(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** Nuance n° i d'une couleur, pour les sous-catégories : alternativement plus claire et plus foncée */
export function shadeOf(hex, i) {
  const step = 0.22 + Math.floor(i / 2) * 0.14;
  return i % 2 === 0 ? mix(hex, '#FFFFFF', Math.min(step, 0.7)) : mix(hex, '#1A1214', Math.min(step, 0.6));
}
