// Ratio — temps de trajet réel par Google Maps (Routes API, via la fonction Supabase « places »).
// Repli : estimation à vol d'oiseau d'events.js quand Google n'est pas disponible (pas de clé, avion, pas de trajet trouvé).
import { useEffect, useState } from 'react';
import { supabase } from './supabase.js';

const cache = new Map();
let off = !supabase;

/** Clé de cache : départ arrondi à l'heure (la circulation et les horaires changent peu dans l'heure) */
function keyOf(mode, from, to, depart) {
  const hour = depart && mode !== 'pied' && mode !== 'velo' ? String(depart).slice(0, 13) : '';
  return [mode, from.lat.toFixed(4), from.lon.toFixed(4), to.lat.toFixed(4), to.lon.toFixed(4), hour].join('|');
}

async function fetchRoute(mode, from, to, depart) {
  const k = keyOf(mode, from, to, depart);
  if (!cache.has(k)) {
    cache.set(k, (async () => {
      const { data, error } = await supabase.functions.invoke('places', {
        body: { action: 'route', mode, from: { lat: from.lat, lon: from.lon }, to: { lat: to.lat, lon: to.lon }, depart: depart ? new Date(depart).toISOString() : undefined },
      });
      if (error || data?.error) {
        if (error?.context?.status === 503 || data?.error === 'no_key') off = true; // pas encore de clé Google
        cache.delete(k);
        return null;
      }
      return data?.minutes ? data : null;
    })());
  }
  return cache.get(k);
}

/** { minutes, km, traffic } du trajet le plus rapide selon Google, ou null (calcul en cours ou indisponible) */
export function useRouteTime(mode, from, to, depart) {
  const ready = !off && !!mode && mode !== 'avion' && from?.lat != null && to?.lat != null;
  const k = ready ? keyOf(mode, from, to, depart) : '';
  const [res, setRes] = useState({ k: '', v: null, loading: false });
  useEffect(() => {
    if (!ready) return undefined;
    let live = true;
    setRes((r) => ({ k, v: r.k === k ? r.v : null, loading: true }));
    const t = setTimeout(() => {
      fetchRoute(mode, from, to, depart).then((v) => { if (live) setRes({ k, v, loading: false }); }).catch(() => { if (live) setRes({ k, v: null, loading: false }); });
    }, 500);
    return () => { live = false; clearTimeout(t); };
  }, [k]); // eslint-disable-line react-hooks/exhaustive-deps
  return ready && res.k === k ? res : { v: null, loading: false };
}
