/* Ratio — Idées : l'esquisse du voyage. On note tout, rangé en listes, et on place une idée sur un jour quand on veut. */
import { useState } from 'react';
import { insert, update } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { distanceKm } from '../lib/events.js';
import { itemKindOf, MOMENTS, eur, budgetLines } from '../lib/trips.js';
import { useStore } from '../lib/store.js';
import { Icon, AutoText } from './ui.jsx';
import { ItemSheet, guessKind } from './TripPlan.jsx';
import { useTrip, dayShort } from './TripParts.jsx';

const LISTS = [
  { id: 'voir', label: 'À voir et à faire', kinds: ['visite', 'activite'] },
  { id: 'manger', label: 'À manger', kinds: ['repas'] },
  { id: 'pratique', label: 'Courses et pratique', kinds: ['depense', 'autre'] },
];
const MOMENT_SHORT = { matin: 'matin', midi: 'midi', apres_midi: 'aprèm', soir: 'soir' };

export default function TripIdeas({ trip }) {
  const t = useTrip(trip);
  const bookings = useStore((s) => s.bookings);
  const expenses = useStore((s) => s.expenses);
  const itemsAll = useStore((s) => s.trip_items) || [];
  const [quick, setQuick] = useState('');
  const [filter, setFilter] = useState('all');
  const [placing, setPlacing] = useState(null);
  const [sheet, setSheet] = useState(null);
  const homes = t.lodgings.filter((l) => l.address_lat != null).map((l) => ({ lat: l.address_lat, lon: l.address_lon }));
  const near = (x) => x.place_lat != null && homes.some((h) => distanceKm(h, { lat: x.place_lat, lon: x.place_lon }) < 1.5);
  const shown = t.items.filter((x) => (filter === 'todo' ? !x.day : filter === 'near' ? near(x) : true));
  const placed = t.items.filter((x) => x.day).length;
  const { ideasTotal } = budgetLines(trip, bookings, expenses, itemsAll);

  async function add(e) {
    e.preventDefault();
    const title = quick.trim();
    if (!title) return;
    haptic();
    await insert('trip_items', { trip_id: trip.id, title, status: 'idee', ...guessKind(title), position: Date.now() / 1000 });
    setQuick('');
  }
  const place = (x, p) => { haptic(); update('trip_items', x.id, p); };

  const row = (x) => {
    const k = itemKindOf(x.kind);
    const idea = x.status === 'idee';
    const isPlacing = placing === x.id;
    return (
      <div key={x.id} className={'ti-row' + (isPlacing ? ' open' : '')}>
        <div className="row" style={{ gap: 10 }}>
          <button className="ti-main" onClick={() => setSheet({ item: x })} aria-label={`${x.title}, ${idea ? 'idée' : 'prévu'}`}>
            <span className={'ti-ico' + (idea ? ' idea' : '')} aria-hidden="true"><Icon name={k.icon} size={16} /></span>
            <span className="grow" style={{ minWidth: 0 }}>
              <b className="ti-title">{x.title}</b>
              <span className="muted small">{[x.place && x.place.split(',')[0], x.amount != null && (idea ? `~${eur(x.amount)}` : eur(x.amount)), idea && x.day ? 'peut-être' : null].filter(Boolean).join(' · ') || k.label}</span>
            </span>
          </button>
          {x.day
            ? <button className={'ti-when' + (idea ? ' idea' : '')} onClick={() => setPlacing(isPlacing ? null : x.id)} aria-label={`Déplacer ${x.title}`}>{dayShort(x.day).split(' ')[0]} {x.moment ? MOMENT_SHORT[x.moment] : dayShort(x.day).split(' ')[1]}{idea ? ' ?' : ''}</button>
            : <button className="ti-place" onClick={() => setPlacing(isPlacing ? null : x.id)} aria-expanded={isPlacing}>Placer</button>}
        </div>
        {isPlacing && (
          <div className="ti-placer">
            <span className="muted small" style={{ fontWeight: 600 }}>Placer sur…</span>
            <div className="chips mp-chips" role="radiogroup" aria-label="Jour">
              <button role="radio" aria-checked={!x.day} onClick={() => place(x, { day: null, moment: null })}>Pas encore</button>
              {t.days.map((d) => <button key={d} role="radio" aria-checked={x.day === d} onClick={() => place(x, { day: d })}>{dayShort(d)}</button>)}
            </div>
            {x.day && (
              <div className="chips mp-chips" role="radiogroup" aria-label="Moment">
                {MOMENTS.map((m) => <button key={m.id} role="radio" aria-checked={x.moment === m.id} onClick={() => place(x, { moment: x.moment === m.id ? null : m.id })}>{m.label.toLowerCase()}</button>)}
              </div>
            )}
            {x.day && idea && <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => { place(x, { status: 'prevu' }); setPlacing(null); }}>C’est décidé</button>}
          </div>
        )}
      </div>
    );
  };

  return (
    <section className="stack" style={{ gap: 14 }}>
      <div>
        <h2 className="tj-h">Tes envies</h2>
        <p className="muted small" style={{ margin: '6px 0 0' }}>Note tout, sans rien figer. Place une idée sur un jour quand tu veux, ou garde-la en réserve.</p>
      </div>
      <form className="mm-add" onSubmit={add}>
        <Icon name="plus" size={18} stroke={2} />
        <AutoText className="input" value={quick} onChange={(e) => setQuick(e.target.value)} placeholder="Une idée : marché, musée, courses…" aria-label="Ajouter une idée" enterKeyHint="done" />
        {quick.trim() && <button className="btn sm primary">Ajouter</button>}
      </form>
      <div className="chips" role="radiogroup" aria-label="Filtrer" style={{ marginRight: 0 }}>
        <button role="radio" aria-checked={filter === 'all'} aria-pressed={filter === 'all'} onClick={() => setFilter('all')}>Toutes · {t.items.length}</button>
        <button role="radio" aria-checked={filter === 'todo'} aria-pressed={filter === 'todo'} onClick={() => setFilter('todo')}>À placer · {t.unplaced.length}</button>
        {homes.length > 0 && <button role="radio" aria-checked={filter === 'near'} aria-pressed={filter === 'near'} onClick={() => setFilter('near')}>Près du logement</button>}
      </div>
      {t.items.length > 0 && (
        <div className="ti-sum"><span><b>{placed} placée{placed > 1 ? 's' : ''}</b> sur {t.items.length}</span>{ideasTotal > 0 && <span className="muted">~{eur(ideasTotal)} d’idées hors budget</span>}</div>
      )}
      {LISTS.map((l) => {
        const list = shown.filter((x) => l.kinds.includes(x.kind));
        if (!list.length) return null;
        return (
          <div key={l.id} className="stack" style={{ gap: 8 }}>
            <div className="between"><span className="caps">{l.label}</span><span className="muted small">{list.length}</span></div>
            <div className="ti-card">{list.map(row)}</div>
          </div>
        );
      })}
      {!shown.length && <p className="empty">{filter === 'all' ? 'Aucune idée pour l’instant. Note la première ci-dessus.' : 'Rien ici pour ce filtre.'}</p>}
      {sheet && <ItemSheet key={sheet.item?.id || 'new'} trip={trip} item={sheet.item} preset={sheet.preset} onClose={() => setSheet(null)} />}
    </section>
  );
}
