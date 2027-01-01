import { useMemo } from 'react';
import { tileVars } from '../lib/colors.js';
import { useStore, update } from '../lib/store.js';
import { mapPlace } from '../lib/maps.js';
import { href } from '../lib/router.js';
import { cap, longDay, hhmm, parseYmd, sameDay } from '../lib/dates.js';
import { makeLookup, spanOf, isTripEvent, TRANSPORTS, legsOf, legsByDirection, minutesLabel, getTripAgendaColor, occurrenceOn, recurrenceLabel } from '../lib/events.js';
import { inkFor } from '../lib/colors.js';
import { BackButton, Icon, Grain, Swatches } from '../components/ui.jsx';
import { lazy, Suspense } from 'react';
const LazyMap = lazy(() => import('../components/RouteMap.jsx'));
const RouteMap = (props) => <Suspense fallback={<div className="map" aria-hidden="true" />}><LazyMap {...props} /></Suspense>;

const REMINDERS = { 10: '10 min avant', 30: '30 min avant', 60: '1 h avant', 180: '3 h avant', 1440: 'La veille' };

function duration(a, b) {
  const min = Math.round((b - a) / 60000);
  return min > 0 ? minutesLabel(min) : null;
}

/** Frise d'un trajet (aller ou retour) : chaque étape avec son moyen, ses heures et ses lieux */
function Journey({ title, dir, legs, ev }) {
  const first = legs[0], last = legs[legs.length - 1];
  const total = first.depart_at && last.arrive_at ? duration(new Date(first.depart_at), new Date(last.arrive_at)) : null;
  const modes = [...new Set(legs.map((l) => TRANSPORTS.find((t) => t.id === l.mode)?.label || l.mode))].join(' + ');
  return (
    <div className="stack" style={{ gap: 4 }}>
      <h3 className="dir-head"><span className={`dir-dot ${dir}`} aria-hidden="true" /><b>{title}</b>
        <span className="muted small" style={{ marginLeft: 'auto', fontWeight: 400 }}>{[modes, total].filter(Boolean).join(' · ')}</span>
      </h3>
      <div className={`trip-legs ${dir}`}>
        {legs.map((l, i) => {
          const mode = TRANSPORTS.find((t) => t.id === l.mode);
          const prev = legs[i - 1];
          const wait = prev?.arrive_at && l.depart_at ? Math.round((new Date(l.depart_at) - new Date(prev.arrive_at)) / 60000) : null;
          const sameStop = prev && prev.to?.label && prev.to.label === l.from?.label;
          return (
            <div key={l.id || i} className="stack" style={{ gap: 14 }}>
              {prev && (
                <div className="leg-wait">
                  {wait != null && wait >= 0 ? `Correspondance · ${minutesLabel(wait)}` : 'Correspondance'}
                  {sameStop ? '' : l.from?.label ? ` · repartir de ${l.from.label.split(',')[0]}` : ''}
                </div>
              )}
              {!sameStop && (
                <div className="leg">
                  <span className="leg-time">{legTime(l.depart_at, ev)}</span>
                  <span className="leg-dot" aria-hidden="true" />
                  <span className="grow"><span className="muted small">{i === 0 ? 'Départ' : 'Départ de l’étape ' + (i + 1)}</span><br /><b>{l.from?.label || 'Lieu non précisé'}</b></span>
                </div>
              )}
              {sameStop && l.depart_at && <div className="leg-wait" style={{ fontStyle: 'normal' }}>Départ à {legTime(l.depart_at, ev)}</div>}
              <div className="leg-mode">
                <span className="view-icon" aria-hidden="true">{mode && <Icon name={mode.d} size={15} stroke={1.8} />}</span>
                {mode?.label || l.mode}{l.line ? ` · ${l.line}` : ''}
                {l.depart_at && l.arrive_at && <span style={{ fontWeight: 400 }}>· {duration(new Date(l.depart_at), new Date(l.arrive_at))}</span>}
              </div>
              <div className="leg">
                <span className="leg-time">{legTime(l.arrive_at, ev)}</span>
                <span className={`leg-dot${i === legs.length - 1 ? ' filled' : ''}`} aria-hidden="true" />
                <span className="grow"><span className="muted small">{i === legs.length - 1 ? 'Arrivée' : 'Arrivée de l’étape ' + (i + 1)}</span><br /><b>{l.to?.label || 'Lieu non précisé'}</b></span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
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
export default function EventView({ id, query = {} }) {
  const raw = useStore((s) => s.events.find((e) => e.id === id));
  // Occurrence d'un événement répété : affichée à sa date
  const ev = raw && raw.recurrence?.freq && query.date ? (occurrenceOn(raw, query.date) || raw) : raw;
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
  const legs = legsOf(ev);
  const { aller, retour } = legsByDirection(legs);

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

  const place = ev.location_lat != null ? { lat: ev.location_lat, lon: ev.location_lon, name: ev.location?.split(',')[0], label: ev.location } : null;
  const mappable = legs.some((l) => l.from?.lat != null || l.to?.lat != null);

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="between">
        <BackButton to="/agenda" />
        {tripEvent && trip && <a className="ag-chip" href={href('/voyage/' + trip.id)}><Icon name="plane" size={16} />Ouvrir le voyage</a>}
      </header>
      {editable && <a className="q-fab" href={href(`/evenement/${ev.id}/modifier${query.date ? '?date=' + query.date : ''}`)}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={19} />Modifier</a>}

      <section className="pop view-hero" style={{ background: `linear-gradient(140deg, ${color}, ${color}E0)`, color: ink, ...tileVars(color)}}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        <span className="caps" style={{ color: ink, opacity: 0.85 }}>
          {tripEvent ? 'Voyage' : subscribed ? (subscribed.name || 'Calendrier abonné') : (category ? lookup.categoryName(category.id) : 'Sans catégorie')}
        </span>
        <h1 style={{ fontSize: 32, marginTop: 6, overflowWrap: 'anywhere' }}>{ev.title}</h1>
        <p style={{ margin: '8px 0 0', fontSize: 15, fontWeight: 500 }}>{when}</p>
        {raw.recurrence?.freq && <p style={{ margin: '4px 0 0', fontSize: 13, opacity: 0.8, display: 'flex', alignItems: 'center', gap: 6 }}><Icon name="M17 2l4 4-4 4M3 11V9a3 3 0 0 1 3-3h15M7 22l-4-4 4-4M21 13v2a3 3 0 0 1-3 3H3" size={14} />{recurrenceLabel(raw.recurrence)}</p>}
      </section>

      {tripEvent && <p className="banner">Ce voyage s’affiche automatiquement dans l’agenda. Ses dates se modifient depuis le voyage.</p>}
      {tripEvent && trip && (
        <section className="view-card stack" style={{ gap: 8 }}>
          <span className="field-label">Couleur dans l’agenda</span>
          <div className="chips" role="radiogroup" aria-label="Catégorie dans l’agenda" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            <button type="button" role="radio" aria-checked={!ev.category_id} aria-pressed={!ev.category_id} onClick={() => update('events', ev.id, { category_id: null })}>
              <span className="dot" style={{ background: getTripAgendaColor(), width: 10, height: 10, marginRight: 6 }} aria-hidden="true" />Voyages
            </button>
            {categories.filter((c) => !c.parent_id).flatMap((c) => [c, ...categories.filter((x) => x.parent_id === c.id)]).map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={ev.category_id === c.id} aria-pressed={ev.category_id === c.id} onClick={() => update('events', ev.id, { category_id: c.id })}>
                <span className="dot" style={{ background: c.color, width: 10, height: 10, marginRight: 6 }} aria-hidden="true" />{c.parent_id ? '· ' : ''}{c.name}
              </button>
            ))}
          </div>
          <span className="muted small">Indépendante de la couleur du voyage dans Voyages.</span>
        </section>
      )}
      {ev.alsoIn?.length > 0 && (
        <p className="banner">Aussi dans {ev.alsoIn.map((id) => `« ${calendars.find((c) => c.id === id)?.name || 'un calendrier abonné'} »`).join(', ')} : le même événement (titre et horaires) y existe, il n’est affiché qu’une fois.</p>
      )}
      {subscribed && <p className="banner">Événement du calendrier abonné « {subscribed.name || 'sans nom'} » : il se modifie à la source.</p>}

      {legs.length > 0 && (
        <section className="view-card stack" style={{ gap: 18 }}>
          {aller.length > 0 && <Journey title={retour.length ? 'Trajet aller' : 'Trajet'} dir="aller" legs={aller} ev={ev} />}
          {retour.length > 0 && <Journey title="Trajet retour" dir="retour" legs={retour} ev={ev} />}
          {mappable && <div className="view-map" style={{ marginTop: 0 }}><RouteMap legs={legs} /></div>}
        </section>
      )}

      {(ev.location || ev.reminder_minutes != null || ev.countdown || ev.ical_hidden || (trip && !tripEvent) || ev.notes) && (
        <section className="view-card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {ev.location && (
            <Row icon="pin" label="Lieu">
              {ev.location}
              <a className="link" style={{ display: 'block', marginTop: 2 }} target="_blank" rel="noopener"
                href={mapPlace(ev.location, place?.lat, place?.lon)}>Ouvrir dans Google Maps</a>
            </Row>
          )}
          {ev.reminder_minutes != null && <Row icon="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8M10.3 20a2 2 0 0 0 3.4 0" label="Rappel">{REMINDERS[ev.reminder_minutes] || `${ev.reminder_minutes} min avant`}</Row>}
          {ev.countdown && !tripEvent && <Row icon="timer" label="Compte à rebours">Affiché sur l’accueil</Row>}
          {ev.ical_hidden && <Row icon="M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.4M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6c1.6 0 3-.4 4.3-1" label="Lien iCal partagé">{ev.ical_hidden === 'occupe' ? 'Affiché comme « Occupé »' : 'Masqué'}</Row>}
          {trip && !tripEvent && <Row icon="plane" label="Voyage"><a className="link" href={href('/voyage/' + trip.id)} style={{ fontSize: 15 }}>{trip.name}</a></Row>}
          {ev.notes && <Row icon="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5" label="Notes"><span style={{ whiteSpace: 'pre-wrap' }}>{ev.notes}</span></Row>}
        </section>
      )}
      {place && <div className="view-map rounded"><RouteMap from={null} to={place} /></div>}
    </main>
  );
}
