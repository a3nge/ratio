import { useMemo } from 'react';
import { useStore } from '../lib/store.js';
import { href } from '../lib/router.js';
import { cap, longDay, hhmm, parseYmd, sameDay } from '../lib/dates.js';
import { makeLookup, spanOf, isTripEvent, TRANSPORTS, distanceKm } from '../lib/events.js';
import { inkFor } from '../lib/colors.js';
import { BackButton, Icon, Grain } from '../components/ui.jsx';
import { lazy, Suspense } from 'react';
const LazyMap = lazy(() => import('../components/RouteMap.jsx'));
const RouteMap = (props) => <Suspense fallback={<div className="map" aria-hidden="true" />}><LazyMap {...props} /></Suspense>;

const REMINDERS = { 10: '10 min avant', 30: '30 min avant', 60: '1 h avant', 180: '3 h avant', 1440: 'La veille' };

function duration(a, b) {
  const min = Math.round((b - a) / 60000);
  if (min <= 0) return null;
  const h = Math.floor(min / 60), m = min % 60;
  return h ? `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}` : `${m} min`;
}

/** Heure d'un départ ou d'une arrivée ; la date est ajoutée si elle diffère du jour de l'événement */
function legTime(iso, ev) {
  if (!iso) return '—';
  const d = new Date(iso);
  const day = ev.all_day ? parseYmd(ev.start_date) : new Date(ev.starts_at);
  return sameDay(d, day) ? hhmm(d) : `${d.getDate()}/${d.getMonth() + 1} ${hhmm(d)}`;
}

function Row({ icon, label, children }) {
  return (
    <div className="view-row">
      <span className="view-icon" aria-hidden="true"><Icon name={icon} size={18} /></span>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="muted small">{label}</div>
        <div className="view-value">{children}</div>
      </div>
    </div>
  );
}

/** Consultation d'un événement (lecture seule), avec accès à la modification */
export default function EventView({ id }) {
  const ev = useStore((s) => s.events.find((e) => e.id === id));
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);

  if (!ev) {
    return (
      <main className="screen no-tabs">
        <header className="row"><BackButton to="/agenda" /></header>
        <p className="empty">Cet événement n’existe plus.</p>
      </main>
    );
  }

  const color = lookup.color(ev);
  const ink = inkFor(color);
  const tripEvent = isTripEvent(ev);
  const trip = ev.trip_id ? trips.find((t) => t.id === ev.trip_id) : null;
  const subscribed = ev.calendar_id ? calendars.find((c) => c.id === ev.calendar_id) : null;
  const editable = !tripEvent && !ev.calendar_id;
  const category = ev.category_id ? categories.find((c) => c.id === ev.category_id) : null;
  const mode = TRANSPORTS.find((t) => t.id === ev.transport_mode);

  const [a, b] = spanOf(ev);
  let when;
  if (ev.all_day) {
    when = a === b ? `${cap(longDay(parseYmd(a)))} · toute la journée` : `Du ${longDay(parseYmd(a))} au ${longDay(parseYmd(b))}`;
  } else {
    const s = new Date(ev.starts_at), e = new Date(ev.ends_at);
    when = sameDay(s, e)
      ? `${cap(longDay(s))} · ${hhmm(s)} – ${hhmm(e)}`
      : `Du ${longDay(s)} ${hhmm(s)} au ${longDay(e)} ${hhmm(e)}`;
  }

  const from = ev.from_lat != null ? { lat: ev.from_lat, lon: ev.from_lon, name: ev.from_label?.split(',')[0], label: ev.from_label } : null;
  const to = ev.to_lat != null ? { lat: ev.to_lat, lon: ev.to_lon, name: ev.to_label?.split(',')[0], label: ev.to_label } : null;
  const place = ev.location_lat != null ? { lat: ev.location_lat, lon: ev.location_lon, name: ev.location?.split(',')[0], label: ev.location } : null;
  const km = from && to ? distanceKm(from, to) : null;

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="between">
        <BackButton to="/agenda" />
        {editable && <a className="btn primary" href={href(`/evenement/${ev.id}/modifier`)}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={18} />Modifier</a>}
        {tripEvent && trip && <a className="btn primary" href={href('/voyage/' + trip.id)}><Icon name="plane" size={18} />Ouvrir le voyage</a>}
      </header>

      <section className="pop view-hero" style={{ background: `linear-gradient(140deg, ${color}, ${color}E0)`, color: ink }}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        <span className="caps" style={{ color: ink, opacity: 0.85 }}>
          {tripEvent ? 'Voyage' : subscribed ? (subscribed.name || 'Calendrier abonné') : (category?.name || 'Sans catégorie')}
        </span>
        <h1 style={{ fontSize: 32, marginTop: 6, overflowWrap: 'anywhere' }}>{ev.title}</h1>
        <p style={{ margin: '8px 0 0', fontSize: 15, fontWeight: 500 }}>{when}</p>
      </section>

      {tripEvent && <p className="banner">Ce voyage s’affiche automatiquement dans l’agenda. Ses dates se modifient depuis le voyage.</p>}
      {subscribed && <p className="banner">Événement du calendrier abonné « {subscribed.name || 'sans nom'} » : il se modifie à la source.</p>}

      {mode && (
        <section className="view-card">
          <div className="row" style={{ gap: 10, marginBottom: 4 }}>
            <span className="view-icon" style={{ background: 'var(--pink)', color: 'var(--ink)' }} aria-hidden="true"><Icon name={mode.d} size={18} stroke={1.7} /></span>
            <b>{mode.label}{ev.transport_line ? ` · ${ev.transport_line}` : ''}</b>
            {ev.depart_at && ev.arrive_at && <span className="muted small" style={{ marginLeft: 'auto' }}>{duration(new Date(ev.depart_at), new Date(ev.arrive_at))}</span>}
          </div>
          <div className="trip-legs">
            <div className="leg">
              <span className="leg-time">{legTime(ev.depart_at, ev)}</span>
              <span className="leg-dot" aria-hidden="true" />
              <span className="grow"><span className="muted small">Départ</span><br /><b>{ev.from_label || 'Lieu non précisé'}</b></span>
            </div>
            <div className="leg">
              <span className="leg-time">{legTime(ev.arrive_at, ev)}</span>
              <span className="leg-dot filled" aria-hidden="true" />
              <span className="grow"><span className="muted small">Arrivée</span><br /><b>{ev.to_label || 'Lieu non précisé'}</b></span>
            </div>
          </div>
          {km != null && <p className="muted small" style={{ margin: '8px 0 0' }}>≈ {Math.round(km).toLocaleString('fr-FR')} km à vol d’oiseau</p>}
          {(from || to) && <div className="view-map"><RouteMap from={from} to={to} /></div>}
        </section>
      )}

      {(ev.location || ev.reminder_minutes != null || ev.countdown || (trip && !tripEvent) || ev.notes) && (
        <section className="view-card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {ev.location && (
            <Row icon="pin" label="Lieu">
              {ev.location}
              {place && (
                <a className="link" style={{ display: 'block', marginTop: 2 }} target="_blank" rel="noopener"
                  href={`https://maps.apple.com/?q=${encodeURIComponent(ev.location)}&ll=${place.lat},${place.lon}`}>Ouvrir dans Plans</a>
              )}
            </Row>
          )}
          {ev.reminder_minutes != null && <Row icon="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 20a2 2 0 0 0 3.4 0" label="Rappel">{REMINDERS[ev.reminder_minutes] || `${ev.reminder_minutes} min avant`}</Row>}
          {ev.countdown && !tripEvent && <Row icon="timer" label="Compte à rebours">Affiché sur l’accueil</Row>}
          {trip && !tripEvent && <Row icon="plane" label="Voyage"><a className="link" href={href('/voyage/' + trip.id)} style={{ fontSize: 15 }}>{trip.name}</a></Row>}
          {ev.notes && <Row icon="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5" label="Notes"><span style={{ whiteSpace: 'pre-wrap' }}>{ev.notes}</span></Row>}
        </section>
      )}
      {place && <div className="view-map rounded"><RouteMap from={null} to={place} /></div>}
    </main>
  );
}
