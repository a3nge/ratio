// Ratio — recherche d'adresses avec Google Places (API « New »).
// La clé Google reste ici, dans le secret Supabase GOOGLE_MAPS_API_KEY : elle n'est jamais envoyée au navigateur.
// POST { action: 'autocomplete', input, session }  → { results: [{ id, name, context, types }] }
// POST { action: 'details', id, session }          → { address, lat, lon, types }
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
  let body: { action?: string; input?: string; id?: string; session?: string };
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

  return json({ error: 'bad_request' }, 400);
});
