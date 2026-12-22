// Ratio — données des widgets (lecture seule, protégé par un jeton secret propre aux widgets).
// GET ?token=<jeton>&type=agenda|semaine|rebours|courses|liste|calendrier|journee|frise[&nom=<nom de la liste ou du calendrier>]
// Réglage Supabase : désactiver « Verify JWT » pour cette fonction.
import { createClient } from 'jsr:@supabase/supabase-js@2';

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

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' } });

const MIN = 60000;
const JOURS = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];

function tzOffsetMin(date: Date, tz: string): number {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
    timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).formatToParts(date).map((x) => [x.type, x.value]));
  return Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - date.getTime()) / MIN);
}
function localToUtc(day: string, hm: string, tz: string): Date {
  const [y, mo, d] = day.split('-').map(Number);
  const [h, mi] = hm.split(':').map(Number);
  const guess = new Date(Date.UTC(y, mo - 1, d, h, mi));
  const first = new Date(guess.getTime() - tzOffsetMin(guess, tz) * MIN);
  return new Date(guess.getTime() - tzOffsetMin(first, tz) * MIN);
}
const localYmd = (date: Date, tz: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: tz, year: 'numeric', month: '2-digit', day: '2-digit' }).format(date);
const localHm = (date: Date, tz: string) =>
  new Intl.DateTimeFormat('fr-FR', { timeZone: tz, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(date);
function addDaysYmd(day: string, n: number) {
  const d = new Date(day + 'T12:00:00Z');
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
function dayLabel(day: string, today: string) {
  if (day === today) return 'Aujourd’hui';
  if (day === addDaysYmd(today, 1)) return 'Demain';
  const d = new Date(day + 'T12:00:00Z');
  return `${JOURS[d.getUTCDay()]} ${d.getUTCDate()} ${MOIS[d.getUTCMonth()]}`;
}
const norm = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();


// ---------- Répétitions (même règle que l'app) ----------
const DAYMS = 86400000;
const dnum = (iso: string) => Math.round(Date.parse(iso + 'T00:00:00Z') / DAYMS);
const isoOf = (n: number) => new Date(n * DAYMS).toISOString().slice(0, 10);
const wday = (iso: string) => new Date(dnum(iso) * DAYMS).getUTCDay();
function matchesRule(r: any, s: string, c: string): boolean {
  const n = Math.max(1, Number(r.interval) || 1);
  const ds = dnum(s), dc = dnum(c);
  if (dc < ds) return false;
  switch (r.freq) {
    case 'daily': return (dc - ds) % n === 0;
    case 'weekly': {
      const days = r.byday?.length ? r.byday : [wday(s)];
      if (!days.includes(wday(c))) return false;
      const mon = (d: number) => d - ((new Date(d * DAYMS).getUTCDay() + 6) % 7);
      return ((mon(dc) - mon(ds)) / 7) % n === 0;
    }
    case 'monthly': {
      if (c.slice(8) !== s.slice(8)) return false;
      return ((+c.slice(0, 4) - +s.slice(0, 4)) * 12 + (+c.slice(5, 7) - +s.slice(5, 7))) % n === 0;
    }
    case 'yearly': return c.slice(5) === s.slice(5) && (+c.slice(0, 4) - +s.slice(0, 4)) % n === 0;
    default: return false;
  }
}
function rankOf(r: any, s: string, c: string) {
  let k = 0;
  for (let d = dnum(s), end = dnum(c); d <= end && k < 5000; d++) if (matchesRule(r, s, isoOf(d))) k++;
  return k;
}
/** Jours (AAAA-MM-JJ inclus) couverts par l'événement, à l'heure locale */
function spanOfTz(e: any, tz: string): [string, string] {
  if (e.all_day) return [e.start_date, e.end_date || e.start_date];
  const s = new Date(e.starts_at);
  const end = new Date(Math.max(new Date(e.ends_at).getTime() - 1, s.getTime()));
  return [localYmd(s, tz), localYmd(end, tz)];
}
/** L'événement (ou son occurrence décalée) qui couvre le jour key, sinon null */
function occurrenceOn(e: any, key: string, tz: string): any {
  const r = e.recurrence;
  const [a, b] = spanOfTz(e, tz);
  if (!r?.freq) return key >= a && key <= b ? e : null;
  const len = dnum(b) - dnum(a);
  for (let k = 0; k <= len; k++) {
    const c = isoOf(dnum(key) - k);
    if (c < a || (r.until && c > r.until) || (e.exdates || []).includes(c) || !matchesRule(r, a, c)) continue;
    if (r.count && rankOf(r, a, c) > Number(r.count)) continue;
    const shift = (dnum(c) - dnum(a)) * DAYMS;
    if (!shift) return e;
    return e.all_day
      ? { ...e, start_date: c, end_date: isoOf(dnum(c) + len) }
      : { ...e, starts_at: new Date(Date.parse(e.starts_at) + shift).toISOString(), ends_at: new Date(Date.parse(e.ends_at) + shift).toISOString() };
  }
  return null;
}

type Item = { day: string; left: string; text: string; color: string; sort: string };

async function upcoming(admin: any, userId: string, tz: string, days: number, calendarIds: string[] | null) {
  const now = new Date();
  const today = localYmd(now, tz);
  const last = addDaysYmd(today, days - 1);
  const startIso = localToUtc(today, '00:00', tz).toISOString();
  const endIso = localToUtc(addDaysYmd(last, 1), '00:00', tz).toISOString();

  const [{ data: cats }, { data: cals }] = await Promise.all([
    admin.from('categories').select('id,color').eq('user_id', userId),
    admin.from('calendars').select('id,color,visible').eq('user_id', userId),
  ]);
  const catColor = new Map((cats ?? []).map((c: any) => [c.id, c.color]));
  const calColor = new Map((cals ?? []).map((c: any) => [c.id, c.color]));
  const hidden = new Set((cals ?? []).filter((c: any) => !c.visible).map((c: any) => c.id));

  let timedQ = admin.from('events').select('id,title,starts_at,ends_at,category_id,calendar_id').eq('user_id', userId).eq('all_day', false)
    .lt('starts_at', endIso).gt('ends_at', now.toISOString()).order('starts_at').limit(60);
  let allQ = admin.from('events').select('id,title,start_date,end_date,category_id,calendar_id').eq('user_id', userId).eq('all_day', true)
    .lte('start_date', last).gte('end_date', today).limit(60);
  if (calendarIds) { timedQ = timedQ.in('calendar_id', calendarIds); allQ = allQ.in('calendar_id', calendarIds); }
  const [{ data: timed }, { data: allDay }] = await Promise.all([timedQ, allQ]);

  const color = (e: any): string => (catColor.get(e.category_id) || calColor.get(e.calendar_id) || '#9C8B76') as string;
  const keep = (e: any) => calendarIds || !e.calendar_id || !hidden.has(e.calendar_id);
  const items: Item[] = [];
  for (const e of (allDay ?? []).filter(keep)) {
    const day = e.start_date < today ? today : e.start_date;
    items.push({ day, left: 'Journée', text: e.title, color: color(e), sort: day + ' 00:00' });
  }
  for (const e of (timed ?? []).filter(keep)) {
    const s = new Date(e.starts_at);
    const day = s < new Date(startIso) ? today : localYmd(s, tz);
    const left = s < now ? 'En cours' : localHm(s, tz);
    items.push({ day, left, text: e.title, color: color(e), sort: day + ' ' + (s < now ? '00:01' : localHm(s, tz)) });
  }
  items.sort((a, b) => a.sort.localeCompare(b.sort));
  return { today, items: items.map(({ sort, ...i }) => ({ ...i, dayLabel: dayLabel(i.day, today) })) };
}

Deno.serve(async (req) => {
  const url = new URL(req.url);
  const token = url.searchParams.get('token');
  const type = norm(url.searchParams.get('type') || 'agenda');
  const name = url.searchParams.get('nom') || '';
  if (!token) return json({ error: 'Lien incomplet' }, 400);

  // Les widgets « semaine » et « frise » demandent le script à jour (v=2) : l'ancien ne sait pas les dessiner
  if ((type === 'semaine' || type === 'frise' || type === 'agenda-horizontal' || type === 'journee-verticale') && !url.searchParams.get('v')) {
    return json({ error: 'Ce widget demande la nouvelle version du script : dans Ratio, Réglages → Widgets → Copier le script, puis remplace le script « Ratio » dans Scriptable.' });
  }
  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey());
  const { data: profile } = await admin.from('profiles').select('id,timezone').eq('widget_token', token).maybeSingle();
  if (!profile) return json({ error: 'Jeton de widget invalide' }, 404);
  const tz = profile.timezone || 'Europe/Paris';
  const uid = profile.id;

  try {
    if (type === 'agenda') {
      const { items } = await upcoming(admin, uid, tz, 3, null);
      return json({ type, title: 'Agenda', items: items.slice(0, 12), path: '#/agenda' });
    }


    if (type === 'semaine' || type === 'agenda-horizontal') {
      // Agenda en colonnes : un jour par colonne, périodes en couleur pleine, autres événements à leur heure
      const nDays = Math.min(7, Math.max(3, Number(url.searchParams.get('jours')) || 7));
      const now = new Date();
      const today = localYmd(now, tz);
      const last = addDaysYmd(today, nDays - 1);
      const startIso = localToUtc(today, '00:00', tz).toISOString();
      const endIso = localToUtc(addDaysYmd(last, 1), '00:00', tz).toISOString();
      const [{ data: cats }, { data: cals }] = await Promise.all([
        admin.from('categories').select('id,color').eq('user_id', uid),
        admin.from('calendars').select('id,color,visible').eq('user_id', uid),
      ]);
      const catColor = new Map((cats ?? []).map((c: any) => [c.id, c.color]));
      const calColor = new Map((cals ?? []).map((c: any) => [c.id, c.color]));
      const hidden = new Set((cals ?? []).filter((c: any) => !c.visible).map((c: any) => c.id));
      const cols = 'id,title,all_day,start_date,end_date,starts_at,ends_at,category_id,calendar_id';
      const [a, b, c] = await Promise.all([
        admin.from('events').select(cols).eq('user_id', uid).eq('all_day', false).lt('starts_at', endIso).gt('ends_at', startIso).limit(300),
        admin.from('events').select(cols).eq('user_id', uid).eq('all_day', true).lte('start_date', last).gte('end_date', today).limit(300),
        admin.from('events').select(cols + ',recurrence,exdates').eq('user_id', uid).not('recurrence', 'is', null).limit(300),
      ]);
      const byId = new Map<string, any>();
      for (const e of [...(a.data ?? []), ...(b.data ?? [])] as any[]) byId.set(e.id, e);
      for (const e of (c.data ?? []) as any[]) byId.set(e.id, e);   // version avec sa règle de répétition
      const events = [...byId.values()].filter((e: any) => !e.calendar_id || !hidden.has(e.calendar_id));
      const color = (e: any): string => (catColor.get(e.category_id) || calColor.get(e.calendar_id) || '#9C8B76') as string;
      const days = [];
      for (let i = 0; i < nDays; i++) {
        const key = addDaysYmd(today, i);
        const longs: any[] = [], timed: any[] = [];
        for (const raw of events) {
          const e = occurrenceOn(raw, key, tz);
          if (!e) continue;
          const [s0, s1] = spanOfTz(e, tz);
          if (key < s0 || key > s1) continue;
          const long = e.all_day || Date.parse(e.ends_at) - Date.parse(e.starts_at) >= DAYMS;
          if (long) longs.push({ text: e.title, color: color(e), first: s0 === key });
          else timed.push({ text: e.title, color: color(e), left: localHm(new Date(e.starts_at), tz), past: Date.parse(e.ends_at) < now.getTime() });
        }
        timed.sort((x, y) => x.left.localeCompare(y.left));
        const d = new Date(key + 'T12:00:00Z');
        days.push({ day: key, label: JOURS[d.getUTCDay()].replace('.', ''), num: d.getUTCDate(), today: key === today, longs, items: timed });
      }
      const t0 = new Date(today + 'T12:00:00Z');
      return json({ type: 'semaine', title: MOIS[t0.getUTCMonth()], days, path: '#/agenda' });
    }

    if (type === 'journee' || type === 'journée' || type === 'frise' || type === 'journee-verticale') {
      // Journée : tâche en cours (avec son avancement) et suivantes, à l'heure locale
      const now = new Date();
      const today = localYmd(now, tz);
      const [hh, mm] = localHm(now, tz).split(':').map(Number);
      const n = hh * 60 + mm;
      const { data: tasks, error } = await admin.from('day_tasks').select('id,title,start,duration,color,done').eq('user_id', uid).eq('date', today);
      if (error) return json({ type, error: 'Journée non activée (019_journee.sql)' });
      const toM = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
      const hm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
      const placed = (tasks ?? []).filter((t: any) => t.start).map((t: any) => ({ ...t, s: toM(t.start), e: toM(t.start) + t.duration })).sort((a: any, b: any) => a.s - b.s);
      const current = placed.filter((t: any) => !t.done && t.s <= n && n < t.e).map((t: any) => ({
        title: t.title, color: t.color, start: t.start, end: hm(t.e), left: t.e - n, progress: Math.round(((n - t.s) / Math.max(1, t.duration)) * 100) / 100,
      }));
      const next = placed.filter((t: any) => !t.done && t.s > n).slice(0, 10).map((t: any) => ({ title: t.title, color: t.color, start: t.start, end: hm(t.e), inMin: t.s - n }));
      const done = (tasks ?? []).filter((t: any) => t.done).length;
      // Frise verticale : toutes les activités placées de la journée, avec l'heure actuelle
      const all = placed.map((t: any) => ({ title: t.title, color: t.color, s: t.s, e: t.e, start: t.start, end: hm(t.e), done: !!t.done }));
      const loose = (tasks ?? []).filter((t: any) => !t.start).length;
      return json({ type, title: 'Journée', current, next, all, now: n, date: today, loose, done, total: (tasks ?? []).length, path: '#/journee' });
    }

    if (type === 'calendrier') {
      const { data: cals } = await admin.from('calendars').select('id,name,color').eq('user_id', uid).eq('widget', true);
      const cal = (cals ?? []).find((c: any) => !name || norm(c.name) === norm(name)) ?? (cals ?? []).find((c: any) => norm(c.name).includes(norm(name)));
      if (!cal) return json({ type, error: name ? `Aucun calendrier « ${name} » proposé en widget` : 'Aucun calendrier proposé en widget' });
      const { items } = await upcoming(admin, uid, tz, 14, [cal.id]);
      return json({ type, title: cal.name || 'Calendrier', color: cal.color, items: items.slice(0, 12), path: '#/agenda' });
    }

    if (type === 'rebours') {
      const today = localYmd(new Date(), tz);
      const { data: evs } = await admin.from('events').select('id,title,all_day,start_date,end_date,starts_at,ends_at').eq('user_id', uid).eq('countdown', true);
      const list = (evs ?? []).map((e: any) => {
        const start = e.all_day ? e.start_date : localYmd(new Date(e.starts_at), tz);
        const end = e.all_day ? e.end_date : localYmd(new Date(e.ends_at), tz);
        return { ...e, start, end };
      }).filter((e: any) => !name || norm(e.title).includes(norm(name)))
        .filter((e: any) => e.end >= today).sort((a: any, b: any) => a.start.localeCompare(b.start));
      const next = list[0];
      if (!next) return json({ type, title: 'Compte à rebours', empty: 'Aucun compte à rebours' });
      const days = Math.round((Date.parse(next.start + 'T12:00:00Z') - Date.parse(today + 'T12:00:00Z')) / 86400000);
      return json({
        type, title: next.title, days, unit: days > 1 ? 'jours' : days === 1 ? 'jour' : '',
        label: days > 0 ? null : days === 0 ? 'C’est aujourd’hui' : 'En cours',
        subtitle: dayLabel(next.start, today), others: list.length - 1, path: '#/evenement/' + next.id,
      });
    }

    if (type === 'courses' || type === 'liste') {
      const { data: lists } = await admin.from('lists').select('id,name,kind,color,position').eq('user_id', uid).order('position');
      const list = name
        ? (lists ?? []).find((l: any) => norm(l.name) === norm(name)) ?? (lists ?? []).find((l: any) => norm(l.name).includes(norm(name)))
        : (lists ?? []).find((l: any) => l.kind === 'courses');
      if (!list) return json({ type, error: name ? `Aucune liste « ${name} »` : 'Aucune liste de courses' });
      const { data: items } = await admin.from('list_items').select('text,detail,section,position').eq('list_id', list.id).eq('done', false).order('position');
      return json({
        type, title: list.name, color: list.color, count: (items ?? []).length,
        items: (items ?? []).slice(0, 12).map((i: any) => ({ text: i.text, detail: i.detail })), path: '#/liste/' + list.id,
      });
    }

    return json({ error: `Type de widget inconnu : ${type}` }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: 'Erreur du serveur' }, 500);
  }
});
