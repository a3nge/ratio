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
