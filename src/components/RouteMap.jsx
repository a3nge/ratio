import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Carte OpenStreetMap (tuiles officielles, sans clé API) avec départ, arrivée et trajet.
 * Les tuiles standard sont claires : bien lisibles, même dans l'interface sombre.
 */
export default function RouteMap({ from, to }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    const m = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, tap: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    // Recalcule la taille si le conteneur change (rotation, animation d'ouverture…)
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    const t = setTimeout(() => m.invalidateSize(), 400);
    return () => { clearTimeout(t); ro.disconnect(); m.remove(); };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    g.clearLayers();
    const pts = [from, to].filter((p) => p && p.lat != null);
    if (!pts.length) {
      m.setView([46.6, 2.4], 5);
      return;
    }
    if (pts.length === 2) {
      const [a, b] = pts;
      const mid = [(a.lat + b.lat) / 2 + Math.abs(a.lon - b.lon) * 0.15, (a.lon + b.lon) / 2];
      const arc = [];
      for (let t = 0; t <= 1.0001; t += 0.05) {
        arc.push([
          (1 - t) ** 2 * a.lat + 2 * (1 - t) * t * mid[0] + t ** 2 * b.lat,
          (1 - t) ** 2 * a.lon + 2 * (1 - t) * t * mid[1] + t ** 2 * b.lon,
        ]);
      }
      L.polyline(arc, { color: '#702F3B', weight: 3.5, opacity: 0.9, dashArray: '8 7' }).addTo(g);
    }
    const marker = (p, label, filled) => L.circleMarker([p.lat, p.lon], {
      radius: 8, color: '#702F3B', weight: 3, fillColor: filled ? '#702F3B' : '#FFFFFF', fillOpacity: 1,
    }).bindTooltip(label, { permanent: true, direction: 'top', offset: [0, -8], className: 'map-label' }).addTo(g);
    if (from?.lat != null) marker(from, from.name || 'Départ', false);
    if (to?.lat != null) marker(to, to.name || 'Arrivée', true);
    if (pts.length === 2) m.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lon])), { padding: [48, 48] });
    else m.setView([pts[0].lat, pts[0].lon], 12);
  }, [from?.lat, from?.lon, to?.lat, to?.lon]); // eslint-disable-line

  return <div ref={box} className="map" role="img" aria-label={`Carte du trajet${from?.label ? ' depuis ' + from.label : ''}${to?.label ? ' vers ' + to.label : ''}`} />;
}
