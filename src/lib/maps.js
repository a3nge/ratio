// Adresses : tout s'ouvre dans OpenStreetMap
/** Carte centrée sur un lieu (coordonnées si connues, sinon recherche de l'adresse) */
export function osmPlace(address, lat, lon) {
  if (lat != null && lon != null) return `https://www.openstreetmap.org/?mlat=${lat}&mlon=${lon}#map=17/${lat}/${lon}`;
  return `https://www.openstreetmap.org/search?query=${encodeURIComponent(address || '')}`;
}
/** Itinéraire jusqu'au lieu (le départ se choisit sur la page d'OpenStreetMap) */
export function osmRoute(address, lat, lon) {
  if (lat != null && lon != null) return `https://www.openstreetmap.org/directions?route=%3B${lat}%2C${lon}`;
  return osmPlace(address);
}
