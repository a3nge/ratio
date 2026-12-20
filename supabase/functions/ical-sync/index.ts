// Ratio — synchronisation des calendriers abonnés (liens iCal).
// Appelée par l'application (un calendrier) ou par la tâche planifiée toutes les 30 min (tous).
// Réglage Supabase : désactiver « Verify JWT » ; la fonction vérifie elle-même l'appelant.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import ICAL from 'npm:ical.js@2.1.0';

/** Clé d'administration : nouveau format (SUPABASE_SECRET_KEYS) ou ancien (SUPABASE_SERVICE_ROLE_KEY) */
function adminKey(): string {
  const legacy = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
  if (legacy) return legacy;
  try {
    const keys = JSON.parse(Deno.env.get('SUPABASE_SECRET_KEYS') ?? '{}');
    return keys.default ?? (Object.values(keys)[0] as string);
  } catch {
    return '';
  }
}


const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type, x-cron-secret',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

const PAST_DAYS = 90;     // historique conservé
const FUTURE_DAYS = 400;  // horizon des événements récurrents
const MAX_OCCURRENCES = 3000;

const pad = (n: number) => String(n).padStart(2, '0');
const dateStr = (t: any) => `${t.year}-${pad(t.month)}-${pad(t.day)}`;
function minusOneDay(d: string) {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() - 1);
  return x.toISOString().slice(0, 10);
}

type Row = Record<string, unknown>;

function toRows(text: string, cal: { id: string; user_id: string }) {
  const root = new ICAL.Component(ICAL.parse(text));
  for (const tz of root.getAllSubcomponents('vtimezone')) ICAL.TimezoneService.register(tz);
  const calName = (root.getFirstPropertyValue('x-wr-calname') as string) || '';

  const from = new Date(Date.now() - PAST_DAYS * 86400000);
  const to = new Date(Date.now() + FUTURE_DAYS * 86400000);
  const vevents = root.getAllSubcomponents('vevent');

  // Exceptions (occurrences modifiées) rattachées à leur événement principal
  const masters = new Map<string, any>();
  const exceptions: any[] = [];
  for (const v of vevents) {
    const ev = new ICAL.Event(v);
    if (v.hasProperty('recurrence-id')) exceptions.push(ev);
    else masters.set(ev.uid, ev);
  }
  for (const ex of exceptions) masters.get(ex.uid)?.relateException(ex);

  const rows: Row[] = [];
  const push = (start: any, end: any, item: any) => {
    const allDay = start.isDate;
    const base: Row = {
      user_id: cal.user_id,
      calendar_id: cal.id,
      title: item.summary || '(sans titre)',
      location: item.location || null,
      notes: item.description ? String(item.description).slice(0, 2000) : null,
      all_day: allDay,
    };
    if (allDay) {
      const s = dateStr(start);
      const e = end ? minusOneDay(dateStr(end)) : s;
      Object.assign(base, { start_date: s, end_date: e < s ? s : e, starts_at: null, ends_at: null });
      base.external_uid = `${item.uid}|${s}`;
    } else {
      const s = start.toJSDate();
      const e = end ? end.toJSDate() : new Date(s.getTime() + 3600000);
      Object.assign(base, { starts_at: s.toISOString(), ends_at: (e < s ? s : e).toISOString(), start_date: null, end_date: null });
      base.external_uid = `${item.uid}|${s.toISOString()}`;
    }
    rows.push(base);
  };

  for (const ev of masters.values()) {
    if (!ev.startDate) continue;
    if (ev.isRecurring()) {
      const it = ev.iterator();
      let next: any;
      let guard = 0;
      while ((next = it.next()) && guard++ < 5000 && rows.length < MAX_OCCURRENCES) {
        const when = next.toJSDate();
        if (when > to) break;
        const d = ev.getOccurrenceDetails(next);
        if (d.endDate.toJSDate() < from) continue;
        push(d.startDate, d.endDate, d.item);
      }
    } else {
      const end = ev.endDate;
      if ((end ? end.toJSDate() : ev.startDate.toJSDate()) < from || ev.startDate.toJSDate() > to) continue;
      push(ev.startDate, end, ev);
    }
  }
  // Doublons éventuels (même uid et même début)
  const seen = new Set<string>();
  return { calName, rows: rows.filter((r) => (seen.has(r.external_uid as string) ? false : (seen.add(r.external_uid as string), true))) };
}

async function syncOne(admin: any, cal: any) {
  try {
    const url = cal.url.replace(/^webcal:\/\//i, 'https://');
    const res = await fetch(url, { headers: { 'User-Agent': 'Ratio-Calendar/1.0', Accept: 'text/calendar, */*' } });
    if (!res.ok) throw new Error(`Le serveur du calendrier a répondu ${res.status}`);
    const text = await res.text();
    if (!text.includes('BEGIN:VCALENDAR')) throw new Error('Ce lien ne renvoie pas un calendrier iCal');
    const parsed = toRows(text, cal);
    const { calName } = parsed;
    let rows = parsed.rows;

    // Calendrier Ratio qui renvoie nos propres événements (le sien, ou un écho) : on ne les importe pas deux fois
    const own = new Set<string>();
    const ratioIds = [...new Set(rows.map((r) => /^([0-9a-f-]{36})@ratio\|/i.exec(String(r.external_uid))?.[1]).filter(Boolean))] as string[];
    for (let i = 0; i < ratioIds.length; i += 200) {
      const { data } = await admin.from('events').select('id').eq('user_id', cal.user_id).in('id', ratioIds.slice(i, i + 200));
      for (const e of data ?? []) own.add(e.id);
    }
    if (own.size) rows = rows.filter((r) => !own.has(String(r.external_uid).split('@')[0]));
    if (ratioIds.length && own.size === ratioIds.length && !rows.length) {
      // Son propre lien Ratio : on retire les copies déjà importées (sinon elles restent en double)
      await admin.from('events').delete().eq('calendar_id', cal.id);
      throw new Error('C’est ton propre calendrier Ratio : ses événements sont déjà dans ton agenda. Tu peux retirer cet abonnement.');
    }

    // Mise à jour sans doublons : chaque événement est unique par (calendrier, uid) ;
    // ceux qui ne sont plus dans le flux sont retirés ensuite
    const runAt = new Date().toISOString();
    rows = rows.map((r) => ({ ...r, synced_at: runAt }));
    let upserted = true;
    for (let i = 0; i < rows.length; i += 500) {
      const up = await admin.from('events').upsert(rows.slice(i, i + 500), { onConflict: 'calendar_id,external_uid' });
      if (up.error) {
        // Base pas encore à jour (020_preferences_menus_calendriers.sql non lancé) : ancienne méthode
        if (i === 0 && /synced_at|constraint|ON CONFLICT/i.test(up.error.message)) { upserted = false; break; }
        throw up.error;
      }
    }
    if (upserted) {
      const stale = await admin.from('events').delete().eq('calendar_id', cal.id).or(`synced_at.is.null,synced_at.lt.${runAt}`);
      if (stale.error) throw stale.error;
    } else {
      const del = await admin.from('events').delete().eq('calendar_id', cal.id);
      if (del.error) throw del.error;
      const plain = rows.map(({ synced_at, ...r }) => r);
      for (let i = 0; i < plain.length; i += 500) {
        const ins = await admin.from('events').insert(plain.slice(i, i + 500));
        if (ins.error) throw ins.error;
      }
    }
    const patch: Row = { last_synced_at: new Date().toISOString(), last_error: null };
    if (!cal.name && calName) patch.name = calName;
    await admin.from('calendars').update(patch).eq('id', cal.id);
    return { id: cal.id, events: rows.length };
  } catch (e) {
    const message = e instanceof Error ? e.message : String(e);
    await admin.from('calendars').update({ last_error: message.slice(0, 300) }).eq('id', cal.id);
    return { id: cal.id, error: message };
  }
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey());
  const body = await req.json().catch(() => ({}));
  const cronSecret = Deno.env.get('CRON_SECRET');
  const isCron = !!cronSecret && req.headers.get('x-cron-secret') === cronSecret;

  let query = admin.from('calendars').select('*');
  if (!isCron) {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data.user) return json({ error: 'Non autorisé' }, 401);
    query = query.eq('user_id', data.user.id);
    if (body.calendar_id) query = query.eq('id', body.calendar_id);
  }
  const { data: calendars, error } = await query;
  if (error) return json({ error: error.message }, 500);

  const results = [];
  for (const cal of calendars ?? []) results.push(await syncOne(admin, cal));
  const failed = results.filter((r) => 'error' in r);
  return json({ results }, failed.length && !isCron && body.calendar_id ? 422 : 200);
});
