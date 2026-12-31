// Ratio — recherche d'adresses avec Google Places (API « New »).
// La clé Google reste ici, dans le secret Supabase GOOGLE_MAPS_API_KEY : elle n'est jamais envoyée au navigateur.
// POST { action: 'autocomplete', input, session }  → { results: [{ id, name, context, types }] }
// POST { action: 'details', id, session }          → { address, lat, lon, types }
// POST { action: 'route', mode, from: {lat, lon}, to: {lat, lon}, depart? } → { minutes, km } (Routes API)
// Réservé aux comptes connectés (« Verify JWT » activé).

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json; charset=utf-8' } });

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  const key = Deno.env.get('GOOGLE_MAPS_API_KEY');
  if (!key) return json({ error: 'no_key' }, 503);
  let body: { action?: string; input?: string; id?: string; session?: string; mode?: string; from?: { lat: number; lon: number }; to?: { lat: number; lon: number }; depart?: string };
  try { body = await req.json(); } catch { return json({ error: 'bad_request' }, 400); }

  if (body.action === 'autocomplete') {
    const input = String(body.input || '').slice(0, 200).trim();
    if (input.length < 2) return json({ results: [] });
    const r = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key },
      body: JSON.stringify({ input, languageCode: 'fr', regionCode: 'fr', sessionToken: body.session || undefined }),
    });
    const data = await r.json();
    if (!r.ok) return json({ error: data?.error?.status || 'google_error', message: data?.error?.message }, 502);
    const results = (data.suggestions || []).map((s: any) => s.placePrediction).filter(Boolean).slice(0, 6).map((p: any) => ({
      id: p.placeId,
      name: p.structuredFormat?.mainText?.text || p.text?.text || '',
      context: p.structuredFormat?.secondaryText?.text || '',
      types: p.types || [],
    }));
    return json({ results });
  }

  if (body.action === 'details') {
    const id = String(body.id || '');
    if (!/^[\w-]+$/.test(id)) return json({ error: 'bad_request' }, 400);
    const qs = new URLSearchParams({ languageCode: 'fr', regionCode: 'fr', ...(body.session ? { sessionToken: body.session } : {}) });
    const r = await fetch(`https://places.googleapis.com/v1/places/${id}?${qs}`, {
      // Champs « Essentials » seulement : le moins cher
      headers: { 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'formattedAddress,location,types' },
    });
    const p = await r.json();
    if (!r.ok) return json({ error: p?.error?.status || 'google_error', message: p?.error?.message }, 502);
    return json({ address: p.formattedAddress || '', lat: p.location?.latitude ?? null, lon: p.location?.longitude ?? null, types: p.types || [] });
  }

  if (body.action === 'route') {
    const pt = (p?: { lat: number; lon: number }) =>
      p && Number.isFinite(+p.lat) && Number.isFinite(+p.lon) ? { location: { latLng: { latitude: +p.lat, longitude: +p.lon } } } : null;
    const origin = pt(body.from), destination = pt(body.to);
    if (!origin || !destination) return json({ error: 'bad_request' }, 400);
    const mode = String(body.mode || '');
    const TRAVEL: Record<string, string> = { voiture: 'DRIVE', pied: 'WALK', velo: 'BICYCLE', bus: 'TRANSIT', car: 'TRANSIT', train: 'TRANSIT', bateau: 'TRANSIT' };
    const travelMode = TRAVEL[mode];
    if (!travelMode) return json({ minutes: null, km: null });
    const dep = body.depart ? new Date(body.depart) : null;
    const future = dep && !isNaN(+dep) && dep.getTime() > Date.now() + 60000;
    const ONLY: Record<string, string[]> = { bus: ['BUS'], car: ['BUS'], train: ['TRAIN', 'RAIL'] };
    const ask = async (restrict: boolean) => {
      const req: Record<string, unknown> = { origin, destination, travelMode, languageCode: 'fr', units: 'METRIC' };
      if (future) req.departureTime = dep!.toISOString();
      if (travelMode === 'DRIVE') req.routingPreference = future ? 'TRAFFIC_AWARE' : 'TRAFFIC_UNAWARE';
      if (travelMode === 'TRANSIT' && restrict && ONLY[mode]) req.transitPreferences = { allowedTravelModes: ONLY[mode] };
      const r = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Goog-Api-Key': key, 'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters' },
        body: JSON.stringify(req),
      });
      return { ok: r.ok, data: await r.json() };
    };
    let { ok, data } = await ask(true);
    // Pas de trajet avec ce seul mode (ex. car longue distance) : on accepte tous les transports en commun
    if (ok && !data.routes?.length && travelMode === 'TRANSIT') ({ ok, data } = await ask(false));
    if (!ok) return json({ error: data?.error?.status || 'google_error', message: data?.error?.message }, 502);
    const route = data.routes?.[0];
    if (!route) return json({ minutes: null, km: null });
    const sec = parseInt(String(route.duration || '0'), 10);
    return json({ minutes: Math.max(1, Math.round(sec / 60)), km: route.distanceMeters ? Math.round(route.distanceMeters / 100) / 10 : null, traffic: travelMode === 'DRIVE' && !!future });
  }

  return json({ error: 'bad_request' }, 400);
});
