import { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

/**
 * Carte d'un voyage : le logement, les étapes numérotées dans l'ordre (reliées en pointillés),
 * les idées en pointillé. Tuiles OpenStreetMap, sans clé.
 * points : [{ lat, lon, label, kind: 'home' | 'stop' | 'idea', n, color }]
 */
const esc = (s) => String(s || '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const HOME = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 11l8-7 8 7M6 10v10h12V10"/></svg>';

export default function PlacesMap({ points = [], route = true, label = 'Carte du voyage', onPick }) {
  const box = useRef(null);
  const map = useRef(null);
  const layer = useRef(null);
  const sig = points.map((p) => [p.kind, p.n, p.lat?.toFixed(5), p.lon?.toFixed(5)].join(':')).join('|');

  useEffect(() => {
    const m = L.map(box.current, { zoomControl: true, attributionControl: true, scrollWheelZoom: false, tap: true });
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a>',
    }).addTo(m);
    layer.current = L.layerGroup().addTo(m);
    map.current = m;
    const ro = new ResizeObserver(() => m.invalidateSize());
    ro.observe(box.current);
    const t = setTimeout(() => m.invalidateSize(), 400);
    return () => { clearTimeout(t); ro.disconnect(); m.remove(); };
  }, []);

  useEffect(() => {
    const m = map.current;
    const g = layer.current;
    g.clearLayers();
    const pts = points.filter((p) => p.lat != null && p.lon != null);
    const path = pts.filter((p) => p.kind !== 'idea');
    if (route && path.length > 1) L.polyline(path.map((p) => [p.lat, p.lon]), { color: '#3B4A80', weight: 3, opacity: 0.8, dashArray: '6 7' }).addTo(g);
    for (const p of pts) {
      const html = p.kind === 'home'
        ? `<span class="pm-pin home">${HOME}</span>`
        : p.kind === 'idea' ? `<span class="pm-pin idea">${p.n ?? ''}</span>`
          : `<span class="pm-pin" style="background:${p.color || '#7AABFC'}">${p.n ?? ''}</span>`;
      const mk = L.marker([p.lat, p.lon], { icon: L.divIcon({ html, className: 'pm-icon', iconSize: [30, 30], iconAnchor: [15, 15] }), keyboard: true, title: p.label || '' })
        .bindTooltip(esc(p.label), { direction: 'top', offset: [0, -14], className: 'map-label' }).addTo(g);
      if (onPick && p.id) mk.on('click', () => onPick(p.id));
    }
    if (!pts.length) m.setView([46.6, 2.4], 5);
    else if (pts.length === 1) m.setView([pts[0].lat, pts[0].lon], 14);
    else m.fitBounds(L.latLngBounds(pts.map((p) => [p.lat, p.lon])), { padding: [36, 36], maxZoom: 16 });
  }, [sig]); // eslint-disable-line

  return <div ref={box} className="map pm-map" role="img" aria-label={label} />;
}
