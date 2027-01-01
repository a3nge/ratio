// Ratio — accueil : « L'essentiel » en blocs de tailles différentes (le plus important en grand).
// Maintenant (carte floue) · Agenda · Courses · Voyage · Routine. Un bloc sans rien à dire ne s'affiche pas.
import { useMemo } from 'react';
import { useStore } from '../lib/store.js';
import { href } from '../lib/router.js';
import { ymd, hhmm, daysUntil } from '../lib/dates.js';
import { makeLookup, eventsOnDay, nextCountdowns, eventStart } from '../lib/events.js';
import { isPlannedOn, stepsOn, progress, MOMENTS } from '../lib/routines.js';
import { tileVars, inkFor } from '../lib/colors.js';
import GlassIcon from './GlassIcon.jsx';
import { useNow } from './Dock.jsx';

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;

export default function Essentiel() {
  const now = useNow();
  const s = useStore((x) => x);
  const lookup = useMemo(() => makeLookup(s.categories, s.calendars, s.trips), [s.categories, s.calendars, s.trips]);
  const d = new Date(); const today = ymd(d);
  const todayEv = useMemo(() => eventsOnDay(s.events || [], d, lookup), [s.events, lookup]); // eslint-disable-line
  const evCount = todayEv.longs.length + todayEv.timed.length;
  const nextEv = todayEv.timed.find((e) => new Date(e.starts_at) > d);
  const coursesIds = new Set((s.lists || []).filter((l) => l.kind === 'courses').map((l) => l.id));
  const courses = (s.list_items || []).filter((i) => coursesIds.has(i.list_id) && !i.done && !i.parent_id);
  const coursesList = (s.lists || []).find((l) => l.kind === 'courses');
  const trip = (s.trips || []).filter((t) => t.start_date && t.start_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const routine = (s.routines || []).filter((r) => isPlannedOn(r) && stepsOn(r).length)
    .map((r) => ({ r, p: progress(r, (s.routine_logs || []).find((l) => l.routine_id === r.id && l.date === today)) }))
    .filter((x) => !x.p.complete)
    .sort((a, b) => MOMENTS.findIndex((m) => m.id === a.r.moment) - MOMENTS.findIndex((m) => m.id === b.r.moment))[0];
  const cd = !now ? nextCountdowns(s.events || [])[0] : null;

  const blocks = [];
  if (now) {
    const c = now.color || '#F59BB8';
    blocks.push(
      <a key="now" className="ess-now" href={href(now.to)} style={{ ...tileVars(c), color: inkFor(c) }}>
        <span className="ess-cap">{now.live ? 'Maintenant' : 'Ensuite'} <span className="ess-pill">{now.badge}</span></span>
        <b className="ess-title">{now.title}</b>
        <span className="ess-meta">{now.meta}</span>
        {now.live && <span className="ess-bar" aria-hidden="true"><i style={{ width: `${Math.round(now.progress * 100)}%` }} /></span>}
      </a>,
    );
  } else if (cd) {
    const c = lookup.color(cd) || '#F59BB8';
    const n = daysUntil(eventStart(cd));
    blocks.push(
      <a key="cd" className="ess-now" href={href('/evenement/' + cd.id)} style={{ ...tileVars(c), color: inkFor(c) }}>
        <span className="ess-cap">Bientôt <span className="ess-pill">{n <= 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} jours`}</span></span>
        <b className="ess-title">{cd.title}</b>
        <span className="ess-meta">{lookup.source(cd)}</span>
      </a>,
    );
  }
  blocks.push(
    <a key="ag" className="ess-tile" href={href('/agenda')}>
      <span className="ess-top"><span className="ess-cap">Agenda</span><GlassIcon kind="agenda" size={40} /></span>
      <span><b className="ess-num">{evCount}</b><span className="ess-sub">{evCount > 1 ? 'événements' : 'événement'} aujourd’hui</span></span>
      <span className="ess-foot">{nextEv ? `${hhmm(new Date(nextEv.starts_at))} · ${nextEv.title}` : 'Rien d’autre de prévu'}</span>
    </a>,
  );
  if (coursesList) {
    blocks.push(
      <a key="co" className="ess-tile ess-fill" href={href('/liste/' + coursesList.id)} style={{ ...tileVars('#8DBC58'), color: '#1F2E0A' }}>
        <span className="ess-cap">Courses</span>
        <span><b className="ess-num">{courses.length}</b><span className="ess-sub">{courses.length > 1 ? 'articles' : 'article'} à prendre</span></span>
        <span className="ess-foot ellipsis">{courses.slice(0, 3).map((i) => i.text).join(', ') || 'Tout est pris'}</span>
      </a>,
    );
  }
  if (trip) {
    const n = daysUntil(new Date(trip.start_date + 'T12:00:00'));
    const c = trip.color || '#7AABFC';
    blocks.push(
      <a key="tr" className="ess-tile ess-fill" href={href('/voyage/' + trip.id)} style={{ ...tileVars(c), color: inkFor(c) }}>
        <span className="ess-cap">Voyage · {n <= 0 ? 'c’est parti' : n === 1 ? 'demain' : `dans ${n} jours`}</span>
        <b className="ess-big">{trip.name}</b>
        <span className="ess-foot">{new Date(trip.start_date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}{trip.end_date ? ' → ' + new Date(trip.end_date + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''}</span>
      </a>,
    );
  }
  if (routine) {
    blocks.push(
      <a key="ro" className="ess-tile" href={href('/routine/' + routine.r.id)}>
        <span className="ess-cap">{routine.r.name}</span>
        <b className="ess-num">{routine.p.done} / {routine.p.total}</b>
        <span className="ess-track" aria-hidden="true"><i style={{ width: `${(routine.p.done / Math.max(1, routine.p.total)) * 100}%`, background: routine.r.color || 'var(--pink)' }} /></span>
        <span className="ess-foot">{plural(routine.p.total - routine.p.done, 'étape')} restante{routine.p.total - routine.p.done > 1 ? 's' : ''}</span>
      </a>,
    );
  }
  // Nombre impair de petits blocs : le dernier prend toute la largeur
  const small = blocks.filter((b) => b.key !== 'now' && b.key !== 'cd').length;
  return <section className={'ess' + (small % 2 ? ' ess-odd' : '')} aria-label="L’essentiel">{blocks}</section>;
}
