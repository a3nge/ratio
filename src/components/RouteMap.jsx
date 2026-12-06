import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Carte OpenStreetMap (tuiles officielles, sans clé API) avec départ, arrivée et trajet.
 * Les tuiles standard sont claires : bien lisibles, même dans l'interface sombre.
 */
const COLORS = { aller: '#702F3B', retour: '#C76B86' };
const nameOf = (p) => p.name || p.label?.split(',')[0] || '';
const keyOf = (p) => `${p.lat.toFixed(4)},${p.lon.toFixed(4)}`;

function arc(a, b) {
  const mid = [(a.lat + b.lat) / 2 + Math.abs(a.lon - b.lon) * 0.15, (a.lon + b.lon) / 2];
  const out = [];
  for (let t = 0; t <= 1.0001; t += 0.05) {
    out.push([
      (1 - t) ** 2 * a.lat + 2 * (1 - t) * t * mid[0] + t ** 2 * b.lat,
      (1 - t) ** 2 * a.lon + 2 * (1 - t) * t * mid[1] + t ** 2 * b.lon,
    ]);
  }
  return out;
}

/**
 * Carte OpenStreetMap (tuiles officielles, sans clé API).
 * - `from` / `to` : un trajet simple, ou un seul lieu
 * - `legs` : toutes les étapes d'un trajet aller (bordeaux, plein) et retour (rose, en pointillés)
 */
export default function RouteMap({ from, to, legs }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const list = legs || [{ direction: 'aller', from, to }];
  const sig = list.map((l) => [l.direction, l.from?.lat, l.from?.lon, l.to?.lat, l.to?.lon].join(':')).join('|');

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
    const has = (p) => p && p.lat != null;
    // Lignes : retour d'abord, pour que l'aller reste au-dessus
    for (const l of [...list].sort((a, b) => (a.direction === 'retour' ? 0 : 1) - (b.direction === 'retour' ? 0 : 1))) {
      if (!has(l.from) || !has(l.to)) continue;
      const retour = l.direction === 'retour';
      L.polyline(arc(retour ? l.to : l.from, retour ? l.from : l.to), {
        color: COLORS[retour ? 'retour' : 'aller'], weight: 3.5, opacity: 0.9, dashArray: retour ? '3 8' : '9 6',
      }).addTo(g);
    }
    // Points uniques : départ (creux), arrivée finale (plein), correspondances (petits)
    const pts = new Map();
    const firstFrom = list.find((l) => has(l.from))?.from;
    const outbound = list.filter((l) => l.direction !== 'retour');
    const lastTo = [...(outbound.length ? outbound : list)].reverse().find((l) => has(l.to))?.to;
    for (const l of list) for (const p of [l.from, l.to]) if (has(p) && !pts.has(keyOf(p))) pts.set(keyOf(p), p);
    for (const [k, p] of pts) {
      const isStart = firstFrom && k === keyOf(firstFrom);
      const isEnd = lastTo && k === keyOf(lastTo);
      const main = isStart || isEnd || pts.size <= 2;
      L.circleMarker([p.lat, p.lon], {
        radius: main ? 8 : 6, color: '#702F3B', weight: 3,
        fillColor: isEnd ? '#702F3B' : '#FFFFFF', fillOpacity: 1,
      // Étiquettes permanentes pour le départ et l'arrivée ; les correspondances s'affichent au toucher s'il y a beaucoup de points
      }).bindTooltip(nameOf(p) || (isEnd ? 'Arrivée' : 'Départ'), { permanent: main || pts.size <= 3, direction: 'top', offset: [0, -8], className: 'map-label' }).addTo(g);
    }
    const all = [...pts.values()];
    if (!all.length) m.setView([46.6, 2.4], 5);
    else if (all.length === 1) m.setView([all[0].lat, all[0].lon], 12);
    else m.fitBounds(L.latLngBounds(all.map((p) => [p.lat, p.lon])), { padding: [48, 48] });
  }, [sig]); // eslint-disable-line

  const label = list.length > 1
    ? `Carte du trajet en ${list.length} étapes`
    : `Carte du trajet${from?.label ? ' depuis ' + from.label : ''}${(to || list[0]?.to)?.label ? ' vers ' + (to || list[0].to).label : ''}`;
  return <div ref={box} className="map" role="img" aria-label={label} />;
}
