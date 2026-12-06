import { useEffect, useRef } from 'react';
import L from 'leaflet';

/** Petite carte (OpenStreetMap, fond sombre CARTO) avec départ, arrivée et trajet. */
export default function RouteMap({ from, to }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);

  useEffect(() => {
    map.current = L.map(box.current, { zoomControl: false, attributionControl: true, scrollWheelZoom: false });
    L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', {
      maxZoom: 18,
      subdomains: 'abcd',
      attribution: '© OpenStreetMap · © CARTO',
    }).addTo(map.current);
    layer.current = L.layerGroup().addTo(map.current);
    return () => map.current.remove();
  }, []);

  useEffect(() => {
    const g = layer.current;
    g.clearLayers();
    const pts = [from, to].filter((p) => p && p.lat != null);
    if (!pts.length) {
      map.current.setView([46.6, 2.4], 4);
      return;
    }
    if (pts.length === 2) {
      // Arc léger entre les deux points
      const [a, b] = pts;
      const mid = [(a.lat + b.lat) / 2 + Math.abs(a.lon - b.lon) * 0.15, (a.lon + b.lon) / 2];
      const arc = [];
      for (let t = 0; t <= 1.0001; t += 0.05) {
        arc.push([
          (1 - t) ** 2 * a.lat + 2 * (1 - t) * t * mid[0] + t ** 2 * b.lat,
          (1 - t) ** 2 * a.lon + 2 * (1 - t) * t * mid[1] + t ** 2 * b.lon,
        ]);
      }
      L.polyline(arc, { color: '#FCCCDC', weight: 2.5, dashArray: '6 6' }).addTo(g);
    }
    if (from?.lat != null) L.circleMarker([from.lat, from.lon], { radius: 7, color: '#FCCCDC', weight: 3, fillColor: '#141213', fillOpacity: 1 }).addTo(g);
    if (to?.lat != null) L.circleMarker([to.lat, to.lon], { radius: 7, color: '#FCCCDC', weight: 2, fillColor: '#FCCCDC', fillOpacity: 1 }).addTo(g);
    if (pts.length === 2) map.current.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lon])), { padding: [28, 28] });
    else map.current.setView([pts[0].lat, pts[0].lon], 11);
  }, [from?.lat, from?.lon, to?.lat, to?.lon]); // eslint-disable-line

  return <div ref={box} className="map" role="img" aria-label={`Carte du trajet${from?.label ? ' depuis ' + from.label : ''}${to?.label ? ' vers ' + to.label : ''}`} />;
}
