// Adresses : tout s'ouvre dans Google Maps (appli Google Maps si installée, sinon le site)
/** Carte centrée sur un lieu (coordonnées si connues, sinon recherche de l'adresse) */
export function mapPlace(address, lat, lon) {
  const q = address ? encodeURIComponent(address) : lat != null && lon != null ? `${lat},${lon}` : '';
  if (lat != null && lon != null && !address) return `https://www.google.com/maps/search/?api=1&query=${lat},${lon}`;
  return `https://www.google.com/maps/search/?api=1&query=${q}`;
}
/** Itinéraire jusqu'au lieu, depuis là où l'on est */
export function mapRoute(address, lat, lon) {
  const dest = lat != null && lon != null ? `${lat},${lon}` : encodeURIComponent(address || '');
  return `https://www.google.com/maps/dir/?api=1&destination=${dest}`;
}
