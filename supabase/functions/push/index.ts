// Ratio — notifications (Web Push).
// Actions :
//   GET  ?action=key                      → clé publique (créée automatiquement au premier appel)
//   POST {action:'subscribe', subscription} (utilisateur connecté) → enregistre cet appareil
//   POST {action:'unsubscribe', endpoint}  (utilisateur connecté)
//   POST {action:'test'}                   (utilisateur connecté) → notification de test
//   POST {action:'tick'} + x-cron-secret   → envoie les rappels dus (tâche planifiée chaque minute)
// Réglage Supabase : désactiver « Verify JWT » ; la fonction vérifie elle-même l'appelant.
import { createClient } from 'jsr:@supabase/supabase-js@2';
import * as webpush from 'jsr:@negrel/webpush@0.5.0';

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
  'Access-Control-Allow-Methods': 'GET, POST, OPTIONS',
};
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...CORS, 'Content-Type': 'application/json' } });

/* ---------- Dates et fuseaux horaires ---------- */
const MIN = 60000;
const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];

/** Décalage (minutes) du fuseau tz par rapport à UTC à l'instant date */
export function tzOffsetMin(date: Date, tz: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date).map((x) => [x.type, x.value]));
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second);
  return Math.round((asUtc - date.getTime()) / MIN);
}
/** Heure locale 'AAAA-MM-JJ' + 'HH:MM' dans le fuseau tz → instant UTC */
export function localToUtc(day: string, hm: string, tz: string): Date {
  const [y, mo, d] = day.split('-').map(Number);
  const [h, mi] = hm.split(':').map(Number);
  const guess = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const first = new Date(guess.getTime() - tzOffsetMin(guess, tz) * MIN);
  return new Date(guess.getTime() - tzOffsetMin(first, tz) * MIN);
}
export function localYmd(date: Date, tz: string): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
}
export function localHm(date: Date, tz: string): string {
  return new Intl.DateTimeFormat('fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
}
function addDaysYmd(day: string, n: number): string {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function delayText(minutes: number): string {
  if (minutes <= 0) return 'Maintenant';
  if (minutes < 60) return `Dans ${minutes} min`;
  if (minutes < 1440) return `Dans ${Math.round(minutes / 60)} h`;
  return 'Demain';
}

type Ev = { id: string; user_id: string; title: string; all_day: boolean; starts_at: string | null; start_date: string | null; reminder_minutes: number | null; location: string | null };
type Bk = { id: string; user_id: string; title: string; deadline: string; trip_id: string };
type Pf = { id: string; timezone: string; morning_digest: boolean; booking_alerts: boolean };
export type Due = { kind: string; ref: string; user: string; fireAt: Date; title: string; body: string; url: string };

export const ALL_DAY_HOUR = '09:00'; // heure de référence des rappels d'un événement « journée »
export const DIGEST_HOUR = '07:30';
export const DEADLINE_HOUR = '09:00';

/** Rappels à envoyer dans la fenêtre [from, to] */
export function dueReminders(now: Date, from: Date, to: Date, events: Ev[], bookings: Bk[], profiles: Pf[], todayCount: Map<string, string[]>): Due[] {
  const tzOf = new Map(profiles.map((p) => [p.id, p.timezone || 'Europe/Paris']));
  const out: Due[] = [];
  for (const e of events) {
    if (e.reminder_minutes == null) continue;
    const tz = tzOf.get(e.user_id) || 'Europe/Paris';
    const start = e.all_day ? localToUtc(e.start_date!, ALL_DAY_HOUR, tz) : new Date(e.starts_at!);
    const fireAt = new Date(start.getTime() - e.reminder_minutes * MIN);
    if (fireAt < from || fireAt > to) continue;
    const when = e.all_day ? 'Toute la journée' : localHm(start, tz);
    const lead = e.all_day
      ? (e.reminder_minutes >= 1440 ? 'Demain' : 'Aujourd’hui')
      : delayText(Math.round((start.getTime() - now.getTime()) / MIN));
    out.push({ kind: 'event', ref: e.id, user: e.user_id, fireAt, title: e.title, body: [lead, when, e.location].filter(Boolean).join(' · '), url: '#/evenement/' + e.id });
  }
  for (const b of bookings) {
    const p = profiles.find((x) => x.id === b.user_id);
    if (!p || !p.booking_alerts) continue;
    const fireAt = localToUtc(addDaysYmd(b.deadline, -1), DEADLINE_HOUR, p.timezone || 'Europe/Paris');
    if (fireAt < from || fireAt > to) continue;
    out.push({ kind: 'booking', ref: b.id, user: b.user_id, fireAt, title: 'Réservation à faire', body: `« ${b.title} » est à réserver avant demain.`, url: '#/voyage/' + b.trip_id + '?onglet=reservations' });
  }
  for (const p of profiles) {
    if (!p.morning_digest) continue;
    const tz = p.timezone || 'Europe/Paris';
    const today = localYmd(now, tz);
    const fireAt = localToUtc(today, DIGEST_HOUR, tz);
    if (fireAt < from || fireAt > to) continue;
    const items = todayCount.get(p.id) || [];
    const d = new Date(today + 'T12:00:00Z');
    out.push({
      kind: 'digest', ref: p.id, user: p.id, fireAt,
      title: `Ta journée · ${JOURS[d.getUTCDay()]} ${d.getUTCDate()}`,
      body: items.length ? items.slice(0, 4).join(' · ') + (items.length > 4 ? ` · +${items.length - 4}` : '') : 'Rien de prévu aujourd’hui.',
      url: '#/',
    });
  }
  return out;
}

/* ---------- Clés et envoi ---------- */
async function appServer(admin: any) {
  let { data } = await admin.from('push_config').select('vapid').eq('id', 1).maybeSingle();
  if (!data) {
    const keys = await webpush.generateVapidKeys({ extractable: true });
    const vapid = await webpush.exportVapidKeys(keys);
    const ins = await admin.from('push_config').insert({ id: 1, vapid }).select('vapid').maybeSingle();
    data = ins.data ?? (await admin.from('push_config').select('vapid').eq('id', 1).single()).data; // si deux appels simultanés
  }
  const vapidKeys = await webpush.importVapidKeys(data.vapid, { extractable: false });
  const server = await webpush.ApplicationServer.new({
    contactInformation: Deno.env.get('PUSH_CONTACT') || 'mailto:ratio@users.noreply.github.com',
    vapidKeys,
  });
  return { server, vapidKeys };
}

async function sendTo(admin: any, server: any, userId: string, payload: Record<string, string>) {
  const { data: subs } = await admin.from('push_subscriptions').select('*').eq('user_id', userId);
  let sent = 0;
  for (const s of subs ?? []) {
    try {
      await server.subscribe({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } })
        .pushTextMessage(JSON.stringify(payload), { ttl: 3600, urgency: webpush.Urgency.High });
      sent++;
    } catch (e) {
      const status = (e as any)?.response?.status;
      if (status === 404 || status === 410) await admin.from('push_subscriptions').delete().eq('id', s.id); // appareil désabonné
      else console.error('push', status, String(e));
    }
  }
  return sent;
}

async function tick(admin: any, server: any) {
  const now = new Date();
  const from = new Date(now.getTime() - 10 * MIN); // rattrape un éventuel retard de la tâche planifiée
  const to = new Date(now.getTime() + 30 * 1000);
  const dayBefore = new Date(now.getTime() - 2 * 86400000).toISOString().slice(0, 10);
  const dayAfter = new Date(now.getTime() + 3 * 86400000).toISOString().slice(0, 10);

  const [{ data: profiles }, { data: timed }, { data: allDay }, { data: bookings }] = await Promise.all([
    admin.from('profiles').select('id,timezone,morning_digest,booking_alerts'),
    admin.from('events').select('id,user_id,title,all_day,starts_at,start_date,reminder_minutes,location')
      .not('reminder_minutes', 'is', null).eq('all_day', false)
      .gte('starts_at', from.toISOString()).lte('starts_at', new Date(now.getTime() + 2 * 86400000).toISOString()),
    admin.from('events').select('id,user_id,title,all_day,starts_at,start_date,reminder_minutes,location')
      .not('reminder_minutes', 'is', null).eq('all_day', true).gte('start_date', dayBefore).lte('start_date', dayAfter),
    admin.from('bookings').select('id,user_id,title,deadline,trip_id').eq('status', 'a_reserver').gte('deadline', dayBefore).lte('deadline', dayAfter),
  ]);

  // Contenu du résumé du matin
  const todayCount = new Map<string, string[]>();
  for (const p of (profiles ?? []).filter((x: Pf) => x.morning_digest)) {
    const tz = p.timezone || 'Europe/Paris';
    const today = localYmd(now, tz);
    const start = localToUtc(today, '00:00', tz).toISOString();
    const end = localToUtc(addDaysYmd(today, 1), '00:00', tz).toISOString();
    const [{ data: t }, { data: a }, { data: m }] = await Promise.all([
      admin.from('events').select('title,starts_at,calendar_id').eq('user_id', p.id).eq('all_day', false).gte('starts_at', start).lt('starts_at', end).order('starts_at'),
      admin.from('events').select('title').eq('user_id', p.id).eq('all_day', true).lte('start_date', today).gte('end_date', today),
      admin.from('meals').select('title,slot').eq('user_id', p.id).eq('date', today),
    ]);
    todayCount.set(p.id, [
      ...(a ?? []).map((x: any) => x.title),
      ...(t ?? []).map((x: any) => `${localHm(new Date(x.starts_at), tz)} ${x.title}`),
      ...(m ?? []).map((x: any) => `${x.slot === 'midi' ? 'Midi' : 'Dîner'} : ${x.title}`),
    ]);
  }

  const due = dueReminders(now, from, to, [...(timed ?? []), ...(allDay ?? [])], bookings ?? [], profiles ?? [], todayCount);
  let sent = 0;
  for (const d of due) {
    // Marque comme envoyé d'abord : si l'insertion échoue (déjà là), on n'envoie pas en double
    const ins = await admin.from('reminders_sent').insert({ kind: d.kind, ref_id: d.ref, fire_at: d.fireAt.toISOString() });
    if (ins.error) continue;
    sent += await sendTo(admin, server, d.user, { title: d.title, body: d.body, url: d.url, tag: `${d.kind}-${d.ref}` });
  }
  return { due: due.length, sent };
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS });
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey());
  const url = new URL(req.url);

  try {
    const { server, vapidKeys } = await appServer(admin);

    if (req.method === 'GET' && url.searchParams.get('action') === 'key') {
      return json({ key: await webpush.exportApplicationServerKey(vapidKeys) });
    }

    const body = await req.json().catch(() => ({}));
    const cronSecret = Deno.env.get('CRON_SECRET');
    if (body.action === 'tick') {
      if (!cronSecret || req.headers.get('x-cron-secret') !== cronSecret) return json({ error: 'Non autorisé' }, 401);
      return json(await tick(admin, server));
    }

    // Actions de l'utilisateur connecté
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    const { data, error } = await admin.auth.getUser(jwt);
    if (error || !data.user) return json({ error: 'Non autorisé' }, 401);
    const userId = data.user.id;

    if (body.action === 'subscribe') {
      const s = body.subscription;
      if (!s?.endpoint || !s?.keys?.p256dh || !s?.keys?.auth) return json({ error: 'Abonnement invalide' }, 400);
      const { error: e } = await admin.from('push_subscriptions').upsert(
        { user_id: userId, endpoint: s.endpoint, p256dh: s.keys.p256dh, auth: s.keys.auth, device: String(body.device || '').slice(0, 120) },
        { onConflict: 'endpoint' },
      );
      if (e) return json({ error: e.message }, 500);
      if (body.timezone) await admin.from('profiles').update({ timezone: String(body.timezone).slice(0, 60) }).eq('id', userId);
      return json({ ok: true });
    }
    if (body.action === 'unsubscribe') {
      await admin.from('push_subscriptions').delete().eq('user_id', userId).eq('endpoint', body.endpoint || '');
      return json({ ok: true });
    }
    if (body.action === 'test') {
      const sent = await sendTo(admin, server, userId, { title: 'Ratio', body: 'Les notifications fonctionnent. Tes rappels arriveront ici.', url: '#/', tag: 'test' });
      return json({ sent });
    }
    return json({ error: 'Action inconnue' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
