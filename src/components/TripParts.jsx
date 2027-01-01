/* Ratio — pièces communes des écrans de voyage : données du voyage, temps de trajet entre deux étapes, carte. */
import { lazy, Suspense, useMemo } from 'react';
import { useStore } from '../lib/store.js';
import { ymd, parseYmd, hhmm, shortDay, JOURS_COURT } from '../lib/dates.js';
import { distanceKm, estimateDuration, minutesLabel, TRANSPORTS, legsByDirection, legSummary } from '../lib/events.js';
import { tripDays, isSpanEvent, isTransportBooking, itemSortKey } from '../lib/trips.js';
import { useRouteTime } from '../lib/routes.js';
import { Icon } from './ui.jsx';

const Map = lazy(() => import('./PlacesMap.jsx'));
/** Carte des lieux du voyage, chargée seulement quand elle s'affiche */
export function TripMap(props) {
  return <Suspense fallback={<div className="map pm-map" aria-hidden="true" />}><Map {...props} /></Suspense>;
}

export const HOME = 'M4 11l8-7 8 7M6 10v10h12V10';
export const MOON = 'M20 14A8 8 0 1 1 10 4a6 6 0 0 0 10 10z';
export const MOMENT_LABEL = { matin: 'Matin', midi: 'Midi', apres_midi: 'Après-midi', soir: 'Soir' };
/** Moment d'une heure « HH:MM » */
export const momentOfTime = (t) => (!t || t >= '99' ? 'soir' : t < '12:00' ? 'matin' : t < '14:00' ? 'midi' : t < '18:00' ? 'apres_midi' : 'soir');
/** « sam. 23 » */
export const dayShort = (d) => { const x = parseYmd(d); return `${JOURS_COURT[x.getDay()].toLowerCase()} ${x.getDate()}`; };

function bookingLegs(b) {
  if (Array.isArray(b.legs) && b.legs.length) return b.legs;
  return [];
}

/** Tout ce qu'il faut pour afficher un voyage */
export function useTrip(trip) {
  const itemsAll = useStore((s) => s.trip_items) || [];
  const bookingsAll = useStore((s) => s.bookings);
  const eventsAll = useStore((s) => s.events);
  const packingAll = useStore((s) => s.packing);
  return useMemo(() => {
    const id = trip.id;
    const items = itemsAll.filter((x) => x.trip_id === id).sort((a, b) => (a.position || 0) - (b.position || 0));
    const bookings = bookingsAll.filter((b) => b.trip_id === id);
    const events = eventsAll.filter((e) => e.trip_id === id && !isSpanEvent(e, trip) && !items.some((x) => x.event_id === e.id));
    const days = tripDays(trip).map(ymd);
    const lodgings = bookings.filter((b) => b.kind === 'hebergement').sort((a, b) => String(a.date || '').localeCompare(String(b.date || '')));
    /** Le logement de la nuit de ce jour : le dernier dont l'arrivée est passée */
    const lodgingFor = (day) => [...lodgings].reverse().find((b) => !b.date || b.date <= day) || lodgings[0] || null;
    const rides = bookings.filter(isTransportBooking).flatMap((b) => {
      const { aller, retour } = legsByDirection(bookingLegs(b));
      return [['Aller', aller], ['Retour', retour]].filter(([, l]) => l.length && l[0].depart_at).map(([dir, l]) => ({
        key: b.id + dir, id: b.id, day: ymd(new Date(l[0].depart_at)), at: l[0].depart_at, title: aller.length && retour.length ? `${dir} · ${b.title}` : b.title,
        meta: legSummary(l), mode: l[0].mode, to: l[l.length - 1].to, from: l[0].from,
      }));
    });
    const packing = packingAll.filter((p) => p.trip_id === id && !p.is_box);
    const reservable = bookings.filter((b) => b.reservation !== false);
    const toReserve = reservable.filter((b) => b.status === 'a_reserver').sort((a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9')));
    const today = ymd(new Date());
    return {
      items, bookings, events, days, lodgings, lodgingFor, rides, packing, toReserve, reservable, today,
      ideas: items.filter((x) => x.status === 'idee'),
      unplaced: items.filter((x) => !x.day),
      packed: packing.filter((p) => p.done).length,
      ongoing: !trip.dates_tbd && today >= trip.start_date && today <= trip.end_date,
      before: trip.dates_tbd || today < trip.start_date,
    };
  }, [trip, itemsAll, bookingsAll, eventsAll, packingAll]);
}

/** Les étapes d'un jour, dans l'ordre : événements, trajets, éléments du programme (idées comprises si demandé) */
export function dayEntries(t, day, { ideas = true } = {}) {
  const evs = t.events.filter((e) => (e.all_day ? e.start_date : ymd(new Date(e.starts_at))) === day).map((e) => {
    const at = e.all_day ? null : hhmm(new Date(e.starts_at));
    return { type: 'event', key: 'e' + e.id, e, sort: at || '99:98', at, title: e.title, place: e.location_lat != null && e.location_lon != null ? { lat: Number(e.location_lat), lon: Number(e.location_lon), label: e.location } : null };
  });
  const rs = t.rides.filter((r) => r.day === day).map((r) => ({ type: 'ride', key: r.key, r, sort: hhmm(new Date(r.at)), at: hhmm(new Date(r.at)), title: r.title, place: r.to?.lat != null ? { lat: r.to.lat, lon: r.to.lon, label: r.to.label } : null }));
  const ok = (lat, lon) => Number.isFinite(Number(lat)) && Number.isFinite(Number(lon)) && lat !== null && lon !== null;
  const its = t.items.filter((x) => x.day === day && (ideas || x.status !== 'idee')).map((x) => ({
    type: 'item', key: 'i' + x.id, x, sort: itemSortKey(x), at: x.time || null, title: x.title, idea: x.status === 'idee',
    place: ok(x.place_lat, x.place_lon) ? { lat: Number(x.place_lat), lon: Number(x.place_lon), label: x.place } : null,
  }));
  const list = [...evs, ...rs, ...its].sort((a, b) => a.sort.localeCompare(b.sort));
  let n = 0;
  for (const e of list) if (e.place) e.n = ++n;
  return list;
}

/** Temps de trajet entre deux étapes : Google Maps si possible, sinon une estimation */
export function Leg({ a, b }) {
  const km = a && b ? distanceKm(a, b) : 0;
  const mode = km < 1.6 ? 'pied' : 'bus';
  const route = useRouteTime(km > 0.05 ? mode : null, a, b, null);
  if (!a || !b || !Number.isFinite(km) || km < 0.05) return null;
  const txt = route.v ? minutesLabel(route.v.minutes) : estimateDuration(mode, km);
  const t = TRANSPORTS.find((x) => x.id === mode);
  return (
    <div className="tj-leg"><Icon name={t.d} size={15} />{txt} {mode === 'pied' ? 'à pied' : 'en transports'}{route.v ? '' : ' (estimé)'}</div>
  );
}

/** Titre d'un jour : arrivée, départ, ou la première visite */
export function dayTitle(trip, t, day) {
  if (day === trip.start_date && !trip.dates_tbd) return 'Arrivée';
  if (day === trip.end_date && !trip.dates_tbd) return 'Départ';
  const first = t.items.find((x) => x.day === day && (x.kind === 'visite' || x.kind === 'activite') && x.status !== 'idee')
    || t.items.find((x) => x.day === day && x.status !== 'idee') || t.events.find((e) => e.start_date === day || (e.starts_at && ymd(new Date(e.starts_at)) === day));
  return first ? (first.place?.split(',')[0] || first.title) : 'Libre';
}

export { shortDay, bookingLegs };
