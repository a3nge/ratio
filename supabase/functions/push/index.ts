// Ratio — notifications (Web Push).
// Actions :
//   GET  ?action=key                      → clé publique (créée automatiquement au premier appel)
//   POST {action:'subscribe', subscription} (utilisateur connecté) → enregistre cet appareil
//   POST {action:'unsubscribe', endpoint}  (utilisateur connecté)
//   POST {action:'test', kind?}            (utilisateur connecté) → notification d'exemple (générale ou d'un type)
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
type Pf = { id: string; timezone: string; morning_digest: boolean; booking_alerts: boolean; prefs?: any };
export type Due = { kind: string; ref: string; user: string; fireAt: Date; title: string; body: string; url: string };

export const ALL_DAY_HOUR = '09:00'; // heure de référence des rappels d'un événement « journée »
export const DEADLINE_HOUR = '09:00';

/* ---------- Réglages de notification d'un utilisateur (profiles.prefs.notif), avec les valeurs par défaut ---------- */
export type Np = {
  events: { on: boolean };
  digest: { on: boolean; time: string; agenda: boolean; repas: boolean; journee: boolean; menage: boolean; soins: boolean };
  day: { on: boolean; lead: number };
  soins: { on: boolean; matin: string; midi: string; soir: string; nuit: string };
  menage: { on: boolean; time: string; late: boolean };
  swaps: { on: boolean };
  split: { on: boolean };
  remb: { on: boolean; time: string };
  bookings: { on: boolean };
  plans: { on: boolean; time: string };
  countdown: { on: boolean; time: string };
  quiet: { on: boolean; from: string; to: string; events: boolean };
};
export function notifPrefs(p: Pf): Np {
  const n = (p.prefs && p.prefs.notif) || {};
  const m = (k: string, d: any) => ({ ...d, ...(n[k] || {}) });
  return {
    events: m('events', { on: true }),
    digest: m('digest', { on: !!p.morning_digest, time: '07:30', agenda: true, repas: true, journee: true, menage: true, soins: true }),
    day: m('day', { on: false, lead: 5 }),
    soins: m('soins', { on: false, matin: '08:00', midi: '12:30', soir: '19:00', nuit: '22:00' }),
    menage: m('menage', { on: false, time: '09:00', late: true }),
    swaps: m('swaps', { on: true }),
    split: m('split', { on: true }),
    remb: m('remb', { on: true, time: '09:00' }),
    bookings: m('bookings', { on: p.booking_alerts !== false }),
    plans: m('plans', { on: false, time: '19:00' }),
    countdown: m('countdown', { on: false, time: '09:00' }),
    quiet: m('quiet', { on: false, from: '22:00', to: '07:00', events: true }),
  };
}
/** L'heure locale hm tombe-t-elle dans la plage « Ne pas déranger » [from, to[ (qui peut passer minuit) ? */
export function inQuiet(hm: string, q: { from: string; to: string }): boolean {
  if (q.from === q.to) return false;
  return q.from < q.to ? hm >= q.from && hm < q.to : hm >= q.from || hm < q.to;
}
const euro = (n: number) => `${Number(n).toLocaleString('fr-FR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 })} €`;
const listText = (items: string[], max = 4) => items.slice(0, max).join(' · ') + (items.length > max ? ` · +${items.length - max}` : '');
const toMin = (hm: string) => { const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
const fromMin = (x: number) => { const v = ((x % 1440) + 1440) % 1440; return `${String(Math.floor(v / 60)).padStart(2, '0')}:${String(v % 60).padStart(2, '0')}`; };
const MOMENTS: Record<string, string> = { matin: 'du matin', midi: 'du midi', soir: 'du soir', nuit: 'de la nuit' };

/* Ménage : mêmes règles que l'application (lib/menage.js) */
const shiftYmd = (day: string, n: number) => addDaysYmd(day, n);
function houseState(t: any, today: string): string {
  if (!t.due) return 'finie';
  const a = shiftYmd(t.due, -(t.before_days || 0)), b = shiftYmd(t.due, t.after_days || 0);
  if (today > b) return 'retard';
  if (today >= t.due) return 'jour';
  if (today >= a) return 'possible';
  return 'plus-tard';
}
function houseAssignee(t: any): string | null {
  if (t.next_assignee) return t.next_assignee;
  if (t.mode === 'tour') return t.rotation?.length ? t.rotation[(t.turn || 0) % t.rotation.length] : null;
  if (t.mode === 'libre') return null;
  return t.assignee || null;
}

/** Rappels d'événements, réservations et résumé du matin dans la fenêtre [from, to] */
export function dueReminders(now: Date, from: Date, to: Date, events: Ev[], bookings: Bk[], profiles: Pf[], todayCount: Map<string, string[]>): Due[] {
  const tzOf = new Map(profiles.map((p) => [p.id, p.timezone || 'Europe/Paris']));
  const npOf = new Map(profiles.map((p) => [p.id, notifPrefs(p)]));
  const out: Due[] = [];
  for (const e of events) {
    if (e.reminder_minutes == null) continue;
    if (npOf.get(e.user_id) && !npOf.get(e.user_id)!.events.on) continue;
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
    if (!p || !npOf.get(p.id)!.bookings.on) continue;
    const fireAt = localToUtc(addDaysYmd(b.deadline, -1), DEADLINE_HOUR, p.timezone || 'Europe/Paris');
    if (fireAt < from || fireAt > to) continue;
    out.push({ kind: 'booking', ref: b.id, user: b.user_id, fireAt, title: 'Réservation à faire', body: `« ${b.title} » est à réserver avant demain.`, url: '#/voyage/' + b.trip_id + '?onglet=reservations' });
  }
  for (const p of profiles) {
    const np = npOf.get(p.id)!;
    if (!np.digest.on) continue;
    const tz = p.timezone || 'Europe/Paris';
    const today = localYmd(now, tz);
    const fireAt = localToUtc(today, np.digest.time, tz);
    if (fireAt < from || fireAt > to) continue;
    const items = todayCount.get(p.id) || [];
    const d = new Date(today + 'T12:00:00Z');
    out.push({
      kind: 'digest', ref: p.id, user: p.id, fireAt,
      title: `Ta journée · ${JOURS[d.getUTCDay()]} ${d.getUTCDate()}`,
      body: items.length ? listText(items) : 'Rien de prévu aujourd’hui.',
      url: '#/',
    });
  }
  return out;
}

/** Exemples envoyés par « Tester » pour chaque type de notification */
export const SAMPLES: Record<string, { title: string; body: string; url: string }> = {
  general: { title: 'Ratio', body: 'Les notifications fonctionnent. Tes rappels arriveront ici.', url: '#/' },
  events: { title: 'Dîner chez Léa', body: 'Dans 30 min · 19:30 · 12 rue des Lilas', url: '#/agenda' },
  digest: { title: 'Ta journée', body: '09:00 Dentiste · Midi : Salade niçoise · 3 activités · Ménage : Aspirateur', url: '#/' },
  day: { title: 'Yoga', body: 'Dans 5 min · 18:30 – 19:15', url: '#/journee' },
  soins: { title: 'Soins du soir', body: 'Visage · Dents', url: '#/routines' },
  menage: { title: 'Ménage du jour', body: 'Aspirateur · Poubelles · en retard : Salle de bain', url: '#/menage' },
  swaps: { title: 'Échange de tâche', body: 'Leeam a fait « Vaisselle » à ta place : 15 min à rendre.', url: '#/menage' },
  split: { title: 'Dépense partagée', body: 'Leeam a ajouté « Courses » · 87,45 € (Carrefour)', url: '#/partage' },
  remb: { title: 'Remboursement en retard', body: 'Sécu : 60 € attendus pour « Consultation dermatologue ».', url: '#/comptes?vue=quotidien' },
  bookings: { title: 'Réservation à faire', body: '« Hôtel à Lisbonne » est à réserver avant demain.', url: '#/voyages' },
  plans: { title: 'Demain', body: 'Loyer · −750 €', url: '#/comptes' },
  countdown: { title: 'J-7 · Vacances à Lisbonne', body: 'Plus qu’une semaine !', url: '#/' },
};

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

/** Lecture tolérante : une table absente (migration pas encore lancée) compte comme vide */
async function rows(q: any): Promise<any[]> {
  try { const { data, error } = await q; if (error) { console.error(error.message); return []; } return data ?? []; } catch (e) { console.error(String(e)); return []; }
}

async function tick(admin: any, server: any) {
  const now = new Date();
  const from = new Date(now.getTime() - 10 * MIN); // rattrape un éventuel retard de la tâche planifiée
  const to = new Date(now.getTime() + 30 * 1000);
  const inWin = (d: Date) => d >= from && d <= to;
  const dayBefore = new Date(now.getTime() - 2 * 86400000).toISOString().slice(0, 10);
  const dayAfter = new Date(now.getTime() + 3 * 86400000).toISOString().slice(0, 10);

  // Seulement les personnes qui ont au moins un appareil abonné
  const subs = await rows(admin.from('push_subscriptions').select('user_id'));
  const users = [...new Set(subs.map((x: any) => x.user_id))];
  if (!users.length) return { due: 0, sent: 0 };
  const profiles: Pf[] = await rows(admin.from('profiles').select('id,timezone,morning_digest,booking_alerts,prefs').in('id', users));
  const npOf = new Map(profiles.map((p) => [p.id, notifPrefs(p)]));
  const tzOf = (u: string) => profiles.find((p) => p.id === u)?.timezone || 'Europe/Paris';
  const want = (k: keyof Np) => profiles.filter((p) => (npOf.get(p.id)![k] as any).on).map((p) => p.id);

  const [timed, allDay, bookings] = await Promise.all([
    rows(admin.from('events').select('id,user_id,title,all_day,starts_at,start_date,reminder_minutes,location').in('user_id', users)
      .not('reminder_minutes', 'is', null).eq('all_day', false)
      .gte('starts_at', from.toISOString()).lte('starts_at', new Date(now.getTime() + 2 * 86400000).toISOString())),
    rows(admin.from('events').select('id,user_id,title,all_day,starts_at,start_date,reminder_minutes,location').in('user_id', users)
      .not('reminder_minutes', 'is', null).eq('all_day', true).gte('start_date', dayBefore).lte('start_date', dayAfter)),
    rows(admin.from('bookings').select('id,user_id,title,deadline,trip_id').in('user_id', users).eq('status', 'a_reserver').gte('deadline', dayBefore).lte('deadline', dayAfter)),
  ]);

  // Ménage : foyers, membres et tâches des personnes concernées (tâches du jour et résumé)
  const houseUsers = [...new Set([...want('menage'), ...want('swaps'), ...profiles.filter((p) => npOf.get(p.id)!.digest.on && npOf.get(p.id)!.digest.menage).map((p) => p.id)])];
  const myMembers = houseUsers.length ? await rows(admin.from('house_members').select('id,household_id,user_id,name').in('user_id', houseUsers)) : [];
  const hhIds = [...new Set(myMembers.map((m: any) => m.household_id))];
  const [houseTasks, allMembers] = hhIds.length
    ? await Promise.all([rows(admin.from('house_tasks').select('id,household_id,title,due,before_days,after_days,mode,assignee,rotation,turn,next_assignee').in('household_id', hhIds)), rows(admin.from('house_members').select('id,household_id,name,user_id').in('household_id', hhIds))])
    : [[], []];
  const choresFor = (u: string, today: string, late: boolean) => {
    const mine = myMembers.filter((m: any) => m.user_id === u);
    const out: { jour: string[]; retard: string[] } = { jour: [], retard: [] };
    for (const t of houseTasks) {
      const me = mine.find((m: any) => m.household_id === t.household_id);
      if (!me) continue;
      const who = houseAssignee(t);
      if (who && who !== me.id) continue;
      const st = houseState(t, today);
      if (st === 'jour') out.jour.push(t.title);
      else if (st === 'retard' && late) out.retard.push(t.title);
    }
    return out;
  };

  // Soins (routines) et Journée : lus pour les personnes concernées
  const soinUsers = [...new Set([...want('soins'), ...profiles.filter((p) => npOf.get(p.id)!.digest.on && npOf.get(p.id)!.digest.soins).map((p) => p.id)])];
  const routines = soinUsers.length ? await rows(admin.from('routines').select('id,user_id,name,moment,days').in('user_id', soinUsers)) : [];
  const logs = routines.length ? await rows(admin.from('routine_logs').select('routine_id,date,done').in('routine_id', routines.map((r: any) => r.id)).gte('date', dayBefore)) : [];
  const weekday = (day: string) => { const d = new Date(day + 'T12:00:00Z').getUTCDay(); return d === 0 ? 7 : d; };
  const routinesOn = (u: string, day: string) => routines.filter((r: any) => r.user_id === u && (r.days || []).includes(weekday(day)));
  const dayUsers = [...new Set([...want('day'), ...profiles.filter((p) => npOf.get(p.id)!.digest.on && npOf.get(p.id)!.digest.journee).map((p) => p.id)])];
  const dayTasks = dayUsers.length
    ? await rows(admin.from('day_tasks').select('id,user_id,title,date,start,duration,done,shared_with').gte('date', dayBefore).lte('date', dayAfter)
      .or(`user_id.in.(${dayUsers.join(',')}),shared_with.ov.{${dayUsers.join(',')}}`))
    : [];
  const tasksOf = (u: string) => dayTasks.filter((t: any) => t.user_id === u || (t.shared_with || []).includes(u));

  // Contenu du résumé du matin
  const todayCount = new Map<string, string[]>();
  for (const p of profiles.filter((x) => npOf.get(x.id)!.digest.on)) {
    const np = npOf.get(p.id)!.digest;
    const tz = p.timezone || 'Europe/Paris';
    const today = localYmd(now, tz);
    const start = localToUtc(today, '00:00', tz).toISOString();
    const end = localToUtc(addDaysYmd(today, 1), '00:00', tz).toISOString();
    const parts: string[] = [];
    if (np.agenda) {
      const [t, a] = await Promise.all([
        rows(admin.from('events').select('title,starts_at').eq('user_id', p.id).eq('all_day', false).gte('starts_at', start).lt('starts_at', end).order('starts_at')),
        rows(admin.from('events').select('title').eq('user_id', p.id).eq('all_day', true).lte('start_date', today).gte('end_date', today)),
      ]);
      parts.push(...a.map((x: any) => x.title), ...t.map((x: any) => `${localHm(new Date(x.starts_at), tz)} ${x.title}`));
    }
    if (np.repas) {
      const m = await rows(admin.from('meals').select('title,slot').eq('user_id', p.id).eq('date', today));
      parts.push(...m.map((x: any) => `${x.slot === 'midi' ? 'Midi' : 'Dîner'} : ${x.title}`));
    }
    if (np.journee) {
      const n = tasksOf(p.id).filter((t: any) => t.date === today && !t.done).length;
      if (n) parts.push(`${n} activité${n > 1 ? 's' : ''} dans ta Journée`);
    }
    if (np.menage) {
      const c = choresFor(p.id, today, true);
      if (c.jour.length || c.retard.length) parts.push(`Ménage : ${[...c.jour, ...c.retard].slice(0, 3).join(', ')}`);
    }
    if (np.soins) {
      const n = routinesOn(p.id, today).length;
      if (n) parts.push(`${n} soin${n > 1 ? 's' : ''}`);
    }
    todayCount.set(p.id, parts);
  }

  const due: Due[] = dueReminders(now, from, to, [...timed, ...allDay], bookings, profiles, todayCount);

  for (const p of profiles) {
    const np = npOf.get(p.id)!;
    const tz = p.timezone || 'Europe/Paris';
    const today = localYmd(now, tz);
    const at = (hm: string, day = today) => localToUtc(day, hm, tz);

    // Journée : début des activités
    if (np.day.on) {
      for (const t of tasksOf(p.id)) {
        if (t.done || !t.start) continue;
        const startAt = at(t.start, t.date);
        const fireAt = new Date(startAt.getTime() - (Number(np.day.lead) || 0) * MIN);
        if (!inWin(fireAt)) continue;
        const end = fromMin(toMin(t.start) + (t.duration || 30));
        due.push({ kind: 'daytask', ref: t.id, user: p.id, fireAt, title: t.title, body: `${np.day.lead ? `Dans ${np.day.lead} min` : 'Maintenant'} · ${t.start} – ${end}`, url: '#/journee' });
      }
    }
    // Soins : un rappel par moment de la journée
    if (np.soins.on) {
      for (const mo of ['matin', 'midi', 'soir', 'nuit']) {
        const hm = (np.soins as any)[mo];
        if (!hm) continue;
        const fireAt = at(hm);
        if (!inWin(fireAt)) continue;
        const list = routinesOn(p.id, today).filter((r: any) => r.moment === mo && !logs.some((l: any) => l.routine_id === r.id && l.date === today && (l.done || []).length));
        if (!list.length) continue;
        due.push({ kind: 'soins', ref: `${p.id}-${today}-${mo}`, user: p.id, fireAt, title: `Soins ${MOMENTS[mo]}`, body: listText(list.map((r: any) => r.name)), url: '#/routines' });
      }
    }
    // Ménage : tâches du jour (et en retard)
    if (np.menage.on) {
      const fireAt = at(np.menage.time);
      if (inWin(fireAt)) {
        const c = choresFor(p.id, today, np.menage.late);
        if (c.jour.length || c.retard.length) {
          const body = [c.jour.length ? listText(c.jour, 3) : '', c.retard.length ? `en retard : ${listText(c.retard, 2)}` : ''].filter(Boolean).join(' · ');
          due.push({ kind: 'menage', ref: `${p.id}-${today}`, user: p.id, fireAt, title: 'Ménage du jour', body, url: '#/menage' });
        }
      }
    }
    // Remboursements attendus : le lendemain de la date limite
    if (np.remb.on) {
      const fireAt = at(np.remb.time);
      if (inWin(fireAt)) {
        const late = await rows(admin.from('reimbursements').select('id,title,amount,source,received').eq('user_id', p.id).eq('done', false).eq('expected_on', addDaysYmd(today, -1)));
        for (const r of late) {
          const got = (r.received || []).reduce((s: number, x: any) => s + Number(x.amount || 0), 0);
          due.push({ kind: 'remb', ref: r.id, user: p.id, fireAt, title: 'Remboursement en retard', body: `${r.source ? r.source + ' : ' : ''}${euro(Number(r.amount) - got)} attendus pour « ${r.title} ».`, url: '#/comptes?vue=quotidien' });
        }
      }
    }
    // Dépenses prévues : la veille
    if (np.plans.on) {
      const fireAt = at(np.plans.time);
      if (inWin(fireAt)) {
        const list = await rows(admin.from('bank_plans').select('label,amount').eq('user_id', p.id).eq('active', true).eq('date', addDaysYmd(today, 1)));
        if (list.length) due.push({ kind: 'plans', ref: `${p.id}-${today}`, user: p.id, fireAt, title: 'Demain', body: listText(list.map((x: any) => `${x.label} · ${Number(x.amount) < 0 ? '−' : '+'}${euro(Math.abs(Number(x.amount)))}`), 3), url: '#/comptes' });
      }
    }
    // Comptes à rebours : J-7, J-1 et le jour J
    if (np.countdown.on) {
      const fireAt = at(np.countdown.time);
      if (inWin(fireAt)) {
        const days = [7, 1, 0].map((n) => addDaysYmd(today, n));
        const evs = await rows(admin.from('events').select('id,title,all_day,start_date,starts_at').eq('user_id', p.id).eq('countdown', true)
          .gte('starts_at', localToUtc(today, '00:00', tz).toISOString()).lte('starts_at', localToUtc(addDaysYmd(today, 8), '00:00', tz).toISOString()));
        const evsAll = await rows(admin.from('events').select('id,title,all_day,start_date').eq('user_id', p.id).eq('countdown', true).in('start_date', days));
        for (const e of [...evs, ...evsAll]) {
          const day = e.all_day ? e.start_date : localYmd(new Date(e.starts_at), tz);
          const n = days.indexOf(day);
          if (n < 0) continue;
          const label = ['J-7', 'J-1', 'C’est aujourd’hui'][n];
          due.push({ kind: 'countdown', ref: `${e.id}-${label}`, user: p.id, fireAt, title: `${label} · ${e.title}`, body: ['Plus qu’une semaine !', 'C’est demain !', 'Le grand jour est arrivé.'][n], url: '#/evenement/' + e.id });
        }
      }
    }
  }

  // Échanges de tâches du Ménage : la personne qui doit rendre le temps
  if (want('swaps').length) {
    const swaps = await rows(admin.from('house_swaps').select('id,helper,debtor,minutes,items,created_at').in('household_id', hhIds).gte('created_at', from.toISOString()).lte('created_at', to.toISOString()));
    for (const sw of swaps) {
      const debtor = allMembers.find((m: any) => m.id === sw.debtor);
      const helper = allMembers.find((m: any) => m.id === sw.helper);
      if (!debtor?.user_id || !npOf.get(debtor.user_id)?.swaps.on || debtor.user_id === helper?.user_id) continue;
      const what = (sw.items || [])[0]?.title;
      due.push({ kind: 'swap', ref: sw.id, user: debtor.user_id, fireAt: new Date(sw.created_at), title: 'Échange de tâche', body: `${helper?.name || 'Quelqu’un'} a fait ${what ? `« ${what} »` : 'une tâche'} à ta place : ${sw.minutes} min à rendre.`, url: '#/menage' });
    }
  }
  // Dépenses partagées : ce que les autres membres ajoutent
  const splitUsers = want('split');
  if (splitUsers.length) {
    const mem = await rows(admin.from('split_members').select('id,group_id,user_id,name').in('user_id', splitUsers));
    const groups = [...new Set(mem.map((m: any) => m.group_id))];
    if (groups.length) {
      const [exp, members] = await Promise.all([
        rows(admin.from('split_expenses').select('id,group_id,title,amount,shop,kind,paid_by,to_member,created_by,created_at').in('group_id', groups).gte('created_at', from.toISOString()).lte('created_at', to.toISOString())),
        rows(admin.from('split_members').select('id,group_id,user_id,name').in('group_id', groups)),
      ]);
      for (const e of exp) {
        const author = members.find((m: any) => m.user_id && m.user_id === e.created_by);
        for (const me of mem.filter((m: any) => m.group_id === e.group_id && m.user_id !== e.created_by)) {
          const who = author?.name || 'Quelqu’un';
          const body = e.kind === 'remboursement'
            ? (e.to_member === me.id ? `${who} t’a remboursé ${euro(e.amount)}.` : `${who} a enregistré un remboursement de ${euro(e.amount)}.`)
            : `${who} a ajouté « ${e.title} » · ${euro(e.amount)}${e.shop ? ` (${e.shop})` : ''}`;
          due.push({ kind: 'split', ref: `${e.id}-${me.user_id}`, user: me.user_id, fireAt: new Date(e.created_at), title: 'Dépense partagée', body, url: '#/partage/' + e.group_id });
        }
      }
    }
  }

  let sent = 0;
  for (const d of due) {
    // Ne pas déranger : on laisse passer les rappels d'événements si la personne l'a choisi
    const q = npOf.get(d.user)?.quiet;
    if (q?.on && inQuiet(localHm(d.fireAt < from ? now : d.fireAt, tzOf(d.user)), q) && !(d.kind === 'event' && q.events)) continue;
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
      const sample = SAMPLES[String(body.kind || 'general')] || SAMPLES.general;
      const sent = await sendTo(admin, server, userId, { ...sample, tag: 'test-' + (body.kind || 'general') });
      return json({ sent });
    }
    return json({ error: 'Action inconnue' }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: e instanceof Error ? e.message : String(e) }, 500);
  }
});
