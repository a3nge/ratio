/* Ratio — Aperçu d'un voyage : aujourd'hui (pendant le voyage), la carte, ce qu'il reste à faire avant de partir,
   les journées en un coup d'œil, et les tuiles Trajets, Logement, Budget, Valise, Menus. */
import { useState } from 'react';
import { useStore } from '../lib/store.js';
import { hhmm, parseYmd, shortDay, cap } from '../lib/dates.js';
import { mapRoute } from '../lib/maps.js';
import { budgetLines, eur, isTransportBooking } from '../lib/trips.js';
import { Icon } from './ui.jsx';
import { ItemSheet } from './TripPlan.jsx';
import { useTrip, dayEntries, TripMap, dayTitle, dayShort, HOME } from './TripParts.jsx';

const CHEVRON = 'M9 5l7 7-7 7';
const TICKET = 'M4 8h16v3a2 2 0 0 0 0 4v3H4v-3a2 2 0 0 0 0-4z';

function Today({ trip, t, onTab, onBooking }) {
  const [sheet, setSheet] = useState(null);
  const day = t.today;
  const n = t.days.indexOf(day) + 1;
  const now = hhmm(new Date());
  const entries = dayEntries(t, day);
  const next = entries.find((e) => e.at && e.at >= now && !e.idea) || entries.find((e) => !e.at && !e.idea);
  const mins = next?.at ? (Number(next.at.slice(0, 2)) * 60 + Number(next.at.slice(3))) - (new Date().getHours() * 60 + new Date().getMinutes()) : null;
  const lodging = t.lodgingFor(day);
  const planned = entries.reduce((s, e) => s + (e.type === 'item' && !e.idea && e.x.amount != null ? Number(e.x.amount) : 0), 0);
  const tickets = t.bookings.filter((b) => !isTransportBooking(b) && b.date === day && b.kind !== 'hebergement');
  return (
    <section className="stack" style={{ gap: 12 }}>
      <div><span className="caps">Jour {n} sur {t.days.length}</span><h2 className="tj-h" style={{ fontSize: 34 }}>{cap(new Date().toLocaleDateString('fr-FR', { weekday: 'long' }))}</h2></div>
      {next && (
        <div className="to-next">
          <span className="caps" style={{ color: 'inherit', opacity: 0.75 }}>Ensuite{mins != null && mins >= 0 ? ` · dans ${mins < 60 ? `${mins} min` : `${Math.floor(mins / 60)} h ${String(mins % 60).padStart(2, '0')}`}` : ''}</span>
          <b className="to-next-title">{next.title}</b>
          <span style={{ opacity: 0.8 }}>{[next.at, next.place?.label?.split(',').slice(0, 2).join(',')].filter(Boolean).join(' · ')}</span>
          <div className="row" style={{ gap: 10 }}>
            {next.place && <a className="btn to-go" target="_blank" rel="noopener" href={mapRoute(next.place.label, next.place.lat, next.place.lon)}><Icon name="M3 11l18-8-8 18-2-8z" size={18} />Itinéraire</a>}
            <button className="btn to-more" onClick={() => (next.type === 'item' ? setSheet({ item: next.x }) : next.type === 'ride' ? onBooking(next.r.id) : onTab('jours', { day }))}>Détails</button>
          </div>
        </div>
      )}
      {entries.length > 0 && (
        <div className="mp-card">
          {entries.map((e) => {
            const done = e.at && e.at < now && e !== next;
            return (
              <button key={e.key} className={'to-line' + (e === next ? ' now' : '')} onClick={() => (e.type === 'item' ? setSheet({ item: e.x }) : onTab('jours', { day }))}>
                <span className="to-tm">{e.at || ''}</span>
                {done ? <span className="plus" style={{ display: 'flex' }}><Icon name="M5 12l5 5L20 7" size={16} stroke={2.4} /></span> : <span className={'to-dot' + (e.idea ? ' idea' : '')} />}
                <span className="grow ellipsis" style={{ textDecoration: done ? 'line-through' : 'none', opacity: done ? 0.6 : 1, color: e.idea ? 'var(--muted)' : undefined }}>{e.title}{e.idea ? ' · peut-être' : ''}</span>
              </button>
            );
          })}
        </div>
      )}
      <div className="to-quick">
        <button className="mp-card" onClick={() => setSheet({ preset: { kind: 'depense', day, status: 'prevu' } })}><span className="mp-ico"><Icon name="M12 3v18M8 7h6a3 3 0 0 1 0 6h-4a3 3 0 0 0 0 6h6" size={18} /></span>Ajouter une dépense</button>
        <button className="mp-card" onClick={() => setSheet({ preset: { kind: 'activite', status: 'idee' } })}><span className="mp-ico"><Icon name="M4 20h4L19 9l-4-4L4 16z" size={18} /></span>Noter une idée</button>
        {lodging && <button className="mp-card" onClick={() => onBooking(lodging.id)}><span className="mp-ico"><Icon name={HOME} size={18} /></span>{lodging.title}<span className="muted small">adresse, référence</span></button>}
        <button className="mp-card" onClick={() => onTab('carnet')}><span className="mp-ico"><Icon name={TICKET} size={18} /></span>Billets du jour<span className="muted small">{tickets.length ? `${tickets.length} réservation${tickets.length > 1 ? 's' : ''}` : 'le carnet'}</span></button>
      </div>
      {planned > 0 && <div className="ti-sum"><span>Prévu aujourd’hui</span><b>{eur(planned)}</b></div>}
      {sheet && <ItemSheet key={sheet.item?.id || 'new'} trip={trip} item={sheet.item} preset={sheet.preset} onClose={() => setSheet(null)} />}
    </section>
  );
}

export default function TripOverview({ trip, onTab, onSub, onBooking }) {
  const t = useTrip(trip);
  const bookings = useStore((s) => s.bookings);
  const expenses = useStore((s) => s.expenses);
  const itemsAll = useStore((s) => s.trip_items) || [];
  const { planned, ideasTotal } = budgetLines(trip, bookings, expenses, itemsAll);
  const homes = t.lodgings.filter((l) => l.address_lat != null).map((l) => ({ lat: l.address_lat, lon: l.address_lon, label: l.title, kind: 'home' }));
  const placedPts = t.days.flatMap((d) => dayEntries(t, d).filter((e) => e.place).map((e) => ({ ...e.place, kind: e.idea ? 'idea' : 'stop', n: e.n, label: e.title })));
  const freePts = t.unplaced.filter((x) => x.place_lat != null).map((x) => ({ lat: x.place_lat, lon: x.place_lon, label: x.title, kind: 'idea' }));
  const points = [...homes, ...placedPts, ...freePts];
  const rides = t.rides.sort((a, b) => a.at.localeCompare(b.at));
  const lodging = t.lodgings[0];
  const pct = t.packing.length ? Math.round((t.packed / t.packing.length) * 100) : null;
  const todo = [
    ...t.toReserve.map((b) => ({ key: b.id, title: `Réserver ${b.title.charAt(0).toLowerCase() + b.title.slice(1)}`, sub: b.deadline ? `avant le ${shortDay(parseYmd(b.deadline))}` : 'à réserver', urgent: !!b.deadline, go: () => onBooking(b.id) })),
    ...(t.unplaced.length ? [{ key: 'ideas', title: `Placer ${t.unplaced.length} idée${t.unplaced.length > 1 ? 's' : ''}`, sub: 'sur un jour, quand tu veux', go: () => onTab('idees') }] : []),
    ...(t.packing.length && t.packed < t.packing.length ? [{ key: 'pack', title: 'Finir la valise', sub: `${t.packed} affaire${t.packed > 1 ? 's' : ''} sur ${t.packing.length}`, go: () => onSub('valise') }] : []),
  ];
  return (
    <section className="stack" style={{ gap: 18 }}>
      {t.ongoing && <Today trip={trip} t={t} onTab={onTab} onBooking={onBooking} />}

      {points.length > 0 && (
        <div className="to-map">
          <TripMap points={points} route={false} label={`Carte de ${trip.name}`} />
          <div className="to-map-bar">
            <span className="to-map-chip">{placedPts.length + freePts.length} lieu{placedPts.length + freePts.length > 1 ? 'x' : ''}{freePts.length + placedPts.filter((p) => p.kind === 'idea').length ? ' · idées en pointillé' : ''}</span>
            <button className="to-map-btn" onClick={() => onTab('jours')}>Voir les jours</button>
          </div>
        </div>
      )}

      {t.before && todo.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          <div className="between"><h2 className="mp-h2">Avant de partir</h2><span className="muted small">{todo.length} à faire</span></div>
          <div className="mp-card">
            {todo.map((x) => (
              <button key={x.key} className="to-todo" onClick={x.go}>
                <span className={'to-box' + (x.urgent ? ' warn' : '')} aria-hidden="true" />
                <span className="grow" style={{ minWidth: 0 }}><span style={{ display: 'block' }}>{x.title}</span><span className={'small' + (x.urgent ? ' to-warn' : ' muted')}>{x.sub}</span></span>
                <Icon name={CHEVRON} size={18} />
              </button>
            ))}
          </div>
        </section>
      )}

      <section className="stack" style={{ gap: 10 }}>
        <div className="between"><h2 className="mp-h2">Le séjour</h2><button className="link" onClick={() => onTab('jours')}>Tout voir</button></div>
        <div className="to-days">
          {t.days.map((d) => {
            const list = dayEntries(t, d);
            const stops = list.filter((e) => !e.idea).length;
            const ideas = list.length - stops;
            const first = list.find((e) => e.type === 'ride');
            return (
              <button key={d} className={'to-day' + (d === t.today ? ' today' : '') + (list.length ? '' : ' empty')} onClick={() => onTab('jours', { day: d })}>
                <span className="caps">{dayShort(d)}</span>
                <b className="ellipsis">{dayTitle(trip, t, d)}</b>
                <span className="muted small">{first ? `${first.r.mode === 'avion' ? 'vol' : first.r.mode} ${first.at}` : list.length ? [stops && `${stops} étape${stops > 1 ? 's' : ''}`, ideas && `${ideas} idée${ideas > 1 ? 's' : ''}`].filter(Boolean).join(' · ') : 'rien de prévu'}</span>
              </button>
            );
          })}
        </div>
      </section>

      <section className="to-tiles">
        <button className="to-tile" onClick={() => onTab('carnet', { filter: 'trajets' })}>
          <span className="caps">Trajets</span>
          {rides.length ? <><b>{cap(rides[0].title.replace(/^(Aller|Retour) · /, ''))}</b><span className="muted small">{cap(shortDay(new Date(rides[0].at)))} {hhmm(new Date(rides[0].at))}{rides.length > 1 ? ` · ${rides.length} trajets` : ''}</span></> : <span className="muted small">Aucun trajet pour l’instant</span>}
        </button>
        <button className="to-tile" onClick={() => (lodging ? onBooking(lodging.id) : onTab('carnet', { filter: 'reservations' }))}>
          <span className="caps">Logement</span>
          {lodging ? <><b className="ellipsis2">{lodging.title}</b><span className="muted small">{lodging.date ? `arrivée ${shortDay(parseYmd(lodging.date))}${lodging.time ? ` dès ${lodging.time}` : ''}` : 'date à définir'}</span></> : <span className="muted small">À trouver</span>}
        </button>
        <button className="to-tile" onClick={() => onSub('budget')}>
          <span className="caps">Budget</span>
          <b className="to-num">{eur(planned)}</b>
          <span className="muted small">prévus{ideasTotal > 0 ? ` · ~${eur(ideasTotal)} d’idées` : ''}</span>
        </button>
        <button className="to-tile" onClick={() => onSub('valise')}>
          <span className="caps">Valise</span>
          <b className="to-num">{pct != null ? `${pct} %` : '—'}</b>
          {pct != null ? <span className="mp-bar thin"><span style={{ width: `${pct}%`, background: 'var(--text)' }} /></span> : <span className="muted small">à préparer</span>}
        </button>
        <button className="to-tile wide" onClick={() => onSub('menus')}>
          <span className="caps">Menus</span>
          <span className="muted small">Les repas du séjour et les courses</span>
        </button>
      </section>
    </section>
  );
}
