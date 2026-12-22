// Ratio — flux iCal du calendrier « Ratio » (lecture seule, protégé par un jeton secret).
// URL : https://<projet>.supabase.co/functions/v1/ical-export?token=<jeton>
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


const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
const utc = (iso: string) => new Date(iso).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
const dateOnly = (d: string) => d.replace(/-/g, '');
function nextDay(d: string) {
  const x = new Date(d + 'T00:00:00Z');
  x.setUTCDate(x.getUTCDate() + 1);
  return x.toISOString().slice(0, 10);
}
/** Plie les lignes à 75 octets comme l'exige la norme iCalendar */
function fold(line: string) {
  const bytes = new TextEncoder().encode(line);
  if (bytes.length <= 75) return line;
  const out: string[] = [];
  let cur = '';
  let len = 0;
  for (const ch of line) {
    const n = new TextEncoder().encode(ch).length;
    if (len + n > (out.length ? 74 : 75)) { out.push(cur); cur = ''; len = 0; }
    cur += ch; len += n;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const MODES: Record<string, string> = { bus: 'Bus', car: 'Car', train: 'Train', avion: 'Avion', bateau: 'Bateau', voiture: 'Voiture' };

Deno.serve(async (req) => {
  const token = new URL(req.url).searchParams.get('token');
  if (!token) return new Response('Lien incomplet', { status: 400 });

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, adminKey());
  const { data: profile } = await admin.from('profiles').select('id,prefs').eq('ical_token', token).maybeSingle();
  if (!profile) return new Response('Calendrier introuvable', { status: 404 });

  // Ce que montre le lien partagé : tout, « Occupé » seulement, ou rien (réglage Calendriers)
  const share = (profile as any).prefs?.icalShare || 'tout';
  const masked = share === 'occupe';
  const [{ data: events }, { data: cats }] = await Promise.all([
    admin.from('events').select('*').eq('user_id', profile.id).is('calendar_id', null),
    admin.from('categories').select('id,name').eq('user_id', profile.id),
  ]);
  const catName = new Map((cats ?? []).map((c) => [c.id, c.name]));

  const lines = [
    'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Ratio//Agenda//FR', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH',
    'X-WR-CALNAME:Ratio', 'X-WR-TIMEZONE:Europe/Paris', 'REFRESH-INTERVAL;VALUE=DURATION:PT30M', 'X-PUBLISHED-TTL:PT30M',
  ];
  for (const e of share === 'rien' ? [] : events ?? []) {
    lines.push('BEGIN:VEVENT', `UID:${e.id}@ratio`, `DTSTAMP:${utc(e.updated_at || e.created_at)}`);
    if (e.all_day) {
      lines.push(`DTSTART;VALUE=DATE:${dateOnly(e.start_date)}`, `DTEND;VALUE=DATE:${dateOnly(nextDay(e.end_date))}`);
    } else {
      lines.push(`DTSTART:${utc(e.starts_at)}`, `DTEND:${utc(e.ends_at)}`);
    }
    // Répétition : règle iCalendar (RRULE) et dates supprimées (EXDATE)
    const r = e.recurrence;
    if (r?.freq && ['daily', 'weekly', 'monthly', 'yearly'].includes(r.freq)) {
      const parts = [`FREQ=${r.freq.toUpperCase()}`];
      if (Number(r.interval) > 1) parts.push(`INTERVAL=${Number(r.interval)}`);
      if (r.freq === 'weekly' && Array.isArray(r.byday) && r.byday.length) parts.push(`BYDAY=${r.byday.map((d: number) => ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'][d]).join(',')}`);
      if (r.until) parts.push(`UNTIL=${String(r.until).replaceAll('-', '')}${e.all_day ? '' : 'T235959Z'}`);
      else if (Number(r.count) > 0) parts.push(`COUNT=${Number(r.count)}`);
      lines.push(`RRULE:${parts.join(';')}`);
      for (const x of Array.isArray(e.exdates) ? e.exdates : []) {
        if (e.all_day) lines.push(`EXDATE;VALUE=DATE:${String(x).replaceAll('-', '')}`);
        else { const t = new Date(e.starts_at); const d = new Date(`${x}T00:00:00Z`); d.setUTCHours(t.getUTCHours(), t.getUTCMinutes(), 0, 0); lines.push(`EXDATE:${utc(d.toISOString())}`); }
      }
    }
    if (masked) {
      // Seulement le créneau : ni titre, ni lieu, ni notes, ni catégorie, ni rappel
      lines.push('SUMMARY:Occupé', 'CLASS:PRIVATE', 'TRANSP:OPAQUE', 'END:VEVENT');
      continue;
    }
    lines.push(`SUMMARY:${esc(e.title)}`);
    if (e.location) lines.push(`LOCATION:${esc(e.location)}`);
    const desc: string[] = [];
    const legs: any[] = Array.isArray(e.legs) && e.legs.length ? e.legs : e.transport_mode ? [{
      direction: 'aller', mode: e.transport_mode, line: e.transport_line, depart_at: e.depart_at, arrive_at: e.arrive_at,
      from: e.from_label ? { label: e.from_label } : null, to: e.to_label ? { label: e.to_label } : null,
    }] : [];
    if (legs.length) {
      const hm = (iso: string) => new Intl.DateTimeFormat('fr-FR', { timeZone: 'Europe/Paris', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date(iso));
      const legLine = (l: any) => {
        const dep = [l.depart_at ? 'départ ' + hm(l.depart_at) : '', l.from?.label || ''].filter(Boolean).join(' ');
        const arr = [l.arrive_at ? 'arrivée ' + hm(l.arrive_at) : '', l.to?.label || ''].filter(Boolean).join(' ');
        return `${MODES[l.mode] ?? l.mode}${l.line ? ' ' + l.line : ''}${dep || arr ? ' : ' + [dep, arr].filter(Boolean).join(' → ') : ''}`;
      };
      const hasReturn = legs.some((l) => l.direction === 'retour');
      for (const [dir, title] of [['aller', 'Trajet aller'], ['retour', 'Trajet retour']]) {
        const list = legs.filter((l) => (l.direction === 'retour') === (dir === 'retour'));
        if (!list.length) continue;
        if (hasReturn || list.length > 1) desc.push(hasReturn ? title + ' :' : 'Trajet :');
        for (const l of list) desc.push((hasReturn || list.length > 1 ? '• ' : '') + legLine(l));
      }
    }
    if (e.notes) desc.push(e.notes);
    if (desc.length) lines.push(`DESCRIPTION:${esc(desc.join('\n'))}`);
    if (e.category_id && catName.get(e.category_id)) lines.push(`CATEGORIES:${esc(catName.get(e.category_id)!)}`);
    if (e.reminder_minutes != null) {
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(e.title)}`, `TRIGGER:-PT${e.reminder_minutes}M`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');

  return new Response(lines.map(fold).join('\r\n') + '\r\n', {
    headers: {
      'Content-Type': 'text/calendar; charset=utf-8',
      'Content-Disposition': 'inline; filename="ratio.ics"',
      'Cache-Control': 'max-age=300',
    },
  });
});
