import { ask } from '../lib/ask.js';
import { MorphButton } from '../components/Quick.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import PdfSheet from '../components/PdfSheet.jsx';
import { TimeField, DateTimeField } from '../components/TimeField.jsx';
import { osmRoute } from '../lib/maps.js';
import { GroupPicker } from '../components/ListParts.jsx';
import { useDragSort } from '../lib/dragSort.js';
import { haptic } from '../lib/haptics.js';
import LegsEditor, { legToForm, legFromForm, legsError } from '../components/LegsEditor.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
import LazyMap from '../components/LazyMap.jsx';
import { useStore, insert, insertMany, update, remove, removeWhere, toast, getState, shareItem, unshareItem } from '../lib/store.js';
import { ShareSheet, Faces, Face, PEOPLE_ICON } from '../components/People.jsx';
import { useTripPeople, SplitFields, TravelersSheet, Balance } from '../components/TripSplit.jsx';
import { sendToShopping } from './Menus.jsx';
import { go, href } from '../lib/router.js';
import { ymd, parseYmd, hhmm, cap, longDay, shortDay, JOURS_COURT } from '../lib/dates.js';
import { inkFor, readableOnDark } from '../lib/colors.js';
import { makeLookup, spanOf, transportSummary, TRANSPORTS, legsByDirection, legSummary } from '../lib/events.js';
import { BOOKING_KINDS, kindOf, isTransportBooking, EXPENSE_CATS, catOf, PACKING_TEMPLATES, guessPackingGroup, eur, tripDays, isSpanEvent, budgetLines, syncTripEvent } from '../lib/trips.js';
import { Icon, Grain, BackButton, Toggle, DragHandle, DateInput, AutoText } from '../components/ui.jsx';
import { TripForm, dateRange, countdownLabel } from './Trips.jsx';
import { PackAddSheet, PackEditSheet, itemVolume, litres } from '../components/Luggage.jsx';
import { BoxesBoard, BoxSheet, BoxFace, parentOf, countIn, affaires } from '../components/Boxes.jsx';
import { guessType } from '../lib/luggage.js';

const TABS = ['Programme', 'Réservations', 'Menus', 'Budget', 'Valise'];

/* ---------- Programme ---------- */
/* ---------- Menus du voyage : les mêmes repas que dans Menus, jour par jour pendant le voyage ---------- */
function TripMenus({ trip }) {
  const meals = useStore((s) => s.meals);
  const me = useStore((s) => s.session?.user?.id);
  const owner = trip.user_id || me;
  const days = tripDays(trip);
  const [adding, setAdding] = useState(null);   // « AAAA-MM-JJ|midi »
  const [text, setText] = useState('');
  // Les repas du voyage sont ceux de la personne qui l'a créé : toutes les personnes du voyage les voient et les modifient
  const get = (key, slot) => meals.find((m) => m.date === key && m.slot === slot && (!me || !m.user_id || m.user_id === owner));
  const tripMeals = days.flatMap((d) => ['midi', 'diner'].map((x) => get(ymd(d), x)).filter(Boolean));
  async function add(e, key, slot) {
    e.preventDefault();
    const t = text.trim();
    if (!t) return;
    await insert('meals', { date: key, slot, title: t, ...(owner && owner !== me ? { user_id: owner } : {}) });
    setText(''); setAdding(null);
  }
  return (
    <section className="stack" style={{ gap: 10 }}>
      <div className="between">
        <p className="muted small" style={{ margin: 0, maxWidth: 240 }}>Les repas du voyage, aussi dans Menus. Les personnes du voyage les voient et les modifient.</p>
        {tripMeals.length > 0 && <MorphButton className="ag-chip" onAction={() => sendToShopping(tripMeals)} done="Ajouté aux courses"><Icon name="cart" size={16} />Vers les courses</MorphButton>}
      </div>
      {days.map((d) => {
        const key = ymd(d);
        return (
          <div key={key} className="trip-menu-day">
            <span className="trip-menu-date">{JOURS_COURT[d.getDay()]}. {d.getDate()}</span>
            <div className="stack" style={{ gap: 4, flex: 1, minWidth: 0 }}>
              {['midi', 'diner'].map((slot) => {
                const m = get(key, slot);
                const k = key + '|' + slot;
                return (
                  <div key={slot} className="trip-menu-slot">
                    <span className="muted small" style={{ width: 40 }}>{slot === 'midi' ? 'Midi' : 'Dîner'}</span>
                    {m ? (
                      <span className="grow row" style={{ gap: 6, minWidth: 0 }}>
                        <span className="grow ellipsis">{m.title}</span>
                        <button className="icon-btn sm ghost" aria-label={`Retirer ${m.title}`} onClick={() => remove('meals', m.id)}><Icon name="close" size={16} /></button>
                      </span>
                    ) : adding === k ? (
                      <form className="grow row" style={{ gap: 6 }} onSubmit={(e) => add(e, key, slot)}>
                        <AutoText className="input" autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Pique-nique, resto…" onBlur={() => !text.trim() && setAdding(null)} style={{ height: 36 }} />
                        {text.trim() && <button className="btn sm primary">Ajouter</button>}
                      </form>
                    ) : (
                      <button className="link grow" style={{ textAlign: 'left', minHeight: 32, color: 'var(--muted)' }} onClick={() => { setAdding(k); setText(''); }}>+ Ajouter</button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** Ajouter une activité pour un jour, sans heure ni durée */
function DayActivityAdd({ trip, day }) {
  const [open, setOpen] = useState(false);
  const [title, setTitle] = useState('');
  const splitOk = useStore((s) => s.tripSplitAvailable);
  async function add(e) {
    e.preventDefault();
    const t = title.trim();
    if (!t) return;
    haptic();
    await insert('events', { title: t, all_day: true, start_date: day, end_date: day, starts_at: null, ends_at: null, trip_id: trip.id, category_id: null, countdown: false, ...(splitOk ? { show_in_agenda: true } : {}) });
    setTitle('');
  }
  if (!open) return <button className="link day-act-btn" onClick={() => setOpen(true)}>+ Activité dans la journée</button>;
  return (
    <form className="mm-add day-act-form" onSubmit={add}>
      <Icon name="plus" size={18} stroke={2} />
      <AutoText className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Musée, marché, plage… (sans heure)" aria-label="Activité dans la journée" autoFocus enterKeyHint="done" onBlur={() => !title.trim() && setOpen(false)} />
      {title.trim() && <button className="btn sm primary">Ajouter</button>}
    </form>
  );
}

function Programme({ trip, onTab }) {
  const splitOk = useStore((s) => s.tripSplitAvailable);
  const events = useStore((s) => s.events);
  const bookings = useStore((s) => s.bookings);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);
  const mine = events.filter((e) => e.trip_id === trip.id && !isSpanEvent(e, trip));
  const days = tripDays(trip);
  // Transports réservés : chaque trajet (aller, retour) apparaît le jour de son départ
  const rides = bookings.filter((b) => b.trip_id === trip.id && isTransportBooking(b)).flatMap((b) => {
    const { aller, retour } = legsByDirection(bookingLegs(b));
    return [['Aller', aller], ['Retour', retour]].filter(([, l]) => l.length && l[0].depart_at).map(([dir, l]) => ({
      key: b.id + dir, day: ymd(new Date(l[0].depart_at)), at: l[0].depart_at, title: aller.length && retour.length ? `${dir} · ${b.title}` : b.title, meta: legSummary(l), mode: l[0].mode,
    }));
  });
  const extra = [...new Set([...mine.map((e) => spanOf(e)[0]), ...rides.map((r) => r.day)].filter((d) => d < trip.start_date || d > trip.end_date))].map(parseYmd);
  const all = [...days, ...extra].sort((a, b) => a - b);

  return (
    <section className="stack" style={{ gap: 14 }}>
      {all.map((d) => {
        const key = ymd(d);
        const list = mine.filter((e) => spanOf(e)[0] === key).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
        const n = days.findIndex((x) => ymd(x) === key);
        return (
          <div key={key} className="stack" style={{ gap: 8 }}>
            <div className="between">
              <h2 style={{ fontSize: 16 }}>{n >= 0 ? `Jour ${n + 1} · ` : ''}{longDay(d)}</h2>
              <a className="link" href={href(`/evenement/nouveau?jour=${key}&voyage=${trip.id}`)}>+ Événement</a>
            </div>
            {[...list.map((e) => ({ e, at: e.all_day ? '' : e.starts_at })), ...rides.filter((r) => r.day === key).map((r) => ({ r, at: r.at }))]
              .sort((x, y) => String(x.at).localeCompare(String(y.at))).map(({ e, r }) => (e ? (
              <div key={e.id} className={'prog-row' + (e.show_in_agenda === false ? ' off-agenda' : '')}>
                <a className="event-row" href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))}>
                  <span className="time">{e.all_day ? 'Dans la journée' : hhmm(new Date(e.starts_at))}</span>
                  <span className="dot" style={{ background: lookup.color(e) }} />
                  <span className="grow">
                    <span className="title" style={{ display: 'block' }}>{e.title}</span>
                    <span className="meta">{[transportSummary(e) || null, e.location].filter(Boolean).join(' · ') || lookup.source(e)}{e.show_in_agenda === false ? ' · pas dans l’agenda' : ''}</span>
                  </span>
                </a>
                {splitOk && (
                  <button className="agenda-toggle" aria-pressed={e.show_in_agenda !== false}
                    aria-label={e.show_in_agenda === false ? `Afficher « ${e.title} » dans l’agenda` : `Ne plus afficher « ${e.title} » dans l’agenda`}
                    onClick={() => { haptic(); update('events', e.id, { show_in_agenda: e.show_in_agenda === false }); }}>
                    <Icon name={e.show_in_agenda === false ? 'M5.5 5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 3v4M16 3v4M4 21L20 4' : 'M5.5 5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 3v4M16 3v4M9 15l2 2 4-4'} size={18} />
                  </button>
                )}
              </div>
            ) : (
              <button key={r.key} className="event-row" onClick={() => onTab(1)} style={{ width: '100%', border: 'none', textAlign: 'left' }}>
                <span className="time">{hhmm(new Date(r.at))}</span>
                <span className="ride-icon" aria-hidden="true"><Icon name={TRANSPORTS.find((t) => t.id === r.mode)?.d || 'plane'} size={14} stroke={1.8} /></span>
                <span className="grow">
                  <span className="title" style={{ display: 'block' }}>{r.title}</span>
                  <span className="meta">{r.meta}</span>
                </span>
              </button>
            )))}
            {!list.length && !rides.some((r) => r.day === key) && <p className="muted small" style={{ margin: 0 }}>Rien de prévu ce jour-là.</p>}
            <DayActivityAdd trip={trip} day={key} />
          </div>
        );
      })}
    </section>
  );
}

/* ---------- Réservations ---------- */
const LEGACY_MODE = { vol: 'avion', train: 'train', bus: 'bus' };

/** Étapes d'une réservation ; un ancien vol / train / bus devient la 1re étape de l'aller */
function bookingLegs(b) {
  if (Array.isArray(b?.legs) && b.legs.length) return b.legs;
  if (b && LEGACY_MODE[b.kind]) {
    const d = b.date && b.time ? new Date(`${b.date}T${b.time}`) : null;
    return [{ id: 'l0', direction: 'aller', mode: LEGACY_MODE[b.kind], line: '', depart_at: d && !isNaN(d) ? d.toISOString() : null, arrive_at: null, from: null, to: null }];
  }
  return [];
}
const shortName = (p) => p?.label?.split(',')[0] || '';

/** Titre automatique d'un transport : « Paris → Lisbonne » */
function autoTitle(legs) {
  const aller = legs.filter((l) => l.direction !== 'retour');
  const list = aller.length ? aller : legs;
  const a = shortName(list[0]?.from), z = shortName(list[list.length - 1]?.to);
  return a && z ? `${a} → ${z}` : '';
}

function BookingForm({ trip, booking, onDone }) {
  const people = useTripPeople(trip);
  const splitOk = useStore((s) => s.tripSplitAvailable);
  const [who, setWho] = useState({ paid_by: booking?.paid_by || null, split: booking?.split || null });
  const startKind = booking ? (LEGACY_MODE[booking.kind] ? 'transport' : booking.kind) : 'transport';
  const [f, setF] = useState(() => ({
    kind: startKind, title: booking?.title || '', date: booking?.date || trip.start_date, time: booking?.time || '',
    details: booking?.details || '', reference: booking?.reference || '', status: booking?.status || 'a_reserver',
    deadline: booking?.deadline || '', amount: booking?.amount ?? '', paid: booking?.paid || false,
    legs: bookingLegs(booking).map(legToForm),
    place: booking?.address ? { label: booking.address, name: booking.address.split(',')[0], lat: booking.address_lat ?? null, lon: booking.address_lon ?? null } : null,
  }));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const k = kindOf(f.kind);
  const mapLegs = useMemo(() => f.legs.map(legFromForm), [f.legs]);

  async function save(e) {
    e.preventDefault();
    const row = {
      kind: f.kind, details: f.details.trim() || null,
      reference: f.reference.trim() || null, status: f.status, deadline: f.status === 'a_reserver' && f.deadline ? f.deadline : null,
      amount: f.amount === '' ? null : Number(f.amount), paid: f.paid,
      ...(splitOk && people.length > 1 ? { paid_by: who.paid_by || people.find((p) => p.me)?.id || people[0].id, split: who.split } : {}),
    };
    if (k.legs) {
      const err = legsError(f.legs);
      if (err) { toast(err); return; }
      const legs = f.legs.map(legFromForm);
      const title = f.title.trim() || autoTitle(legs);
      if (!title) { toast('Donne un titre ou indique au moins un départ et une arrivée.'); return; }
      const first = legs.find((l) => l.depart_at);
      const d = first ? new Date(first.depart_at) : null;
      Object.assign(row, { title, legs: legs.length ? legs : null, date: d ? ymd(d) : f.date || null, time: d ? hhmm(d) : null });
    } else {
      if (!f.title.trim()) { toast('Donne un titre à la réservation.'); return; }
      Object.assign(row, { title: f.title.trim(), date: f.date || null, time: f.time || null });
      if (booking?.legs) row.legs = null;
    }
    // Adresse (colonnes de 011_listes_voyages.sql) : envoyée seulement si utile
    if ((k.address && f.place) || booking?.address) {
      row.address = k.address ? f.place?.label || null : null;
      row.address_lat = k.address ? f.place?.lat ?? null : null;
      row.address_lon = k.address ? f.place?.lon ?? null : null;
    }
    if (booking) await update('bookings', booking.id, row);
    else await insert('bookings', { ...row, trip_id: trip.id });
    onDone();
  }
  async function del() {
    if (!await ask(`Supprimer « ${booking.title} » ?`)) return;
    await remove('bookings', booking.id);
    onDone();
  }

  const lodging = f.kind === 'hebergement';
  return (
    <Sheet title={booking ? 'Modifier la réservation' : 'Nouvelle réservation'} onClose={onDone}>
    <form className="stack" style={{ gap: 14 }} onSubmit={save}>
      <div className="q-head">
        <button type="button" className="q-x" aria-label="Fermer" onClick={onDone}><Icon name="close" size={18} /></button>
        <b>{booking ? 'Modifier la réservation' : 'Nouvelle réservation'}</b><span />
      </div>
      <div className="chips" role="radiogroup" aria-label="Type" style={{ flexWrap: 'wrap', marginRight: 0 }}>
        {BOOKING_KINDS.map((x) => <button type="button" key={x.id} role="radio" aria-checked={f.kind === x.id} aria-pressed={f.kind === x.id} onClick={() => set({ kind: x.id })}>{x.label}</button>)}
      </div>
      <label className="field"><span className="field-label">{k.legs ? 'Titre (facultatif, sinon « départ → arrivée »)' : 'Titre'}</span>
        <AutoText className="input" value={f.title} onChange={(e) => set({ title: e.target.value })}
          placeholder={k.legs ? (autoTitle(mapLegs) || `Paris → ${trip.destination?.split(',')[0] || trip.name}`) : lodging ? 'Hôtel, appartement…' : 'Visite, location…'} /></label>

      {k.legs ? (
        <>
          <LegsEditor legs={f.legs} onChange={(legs) => set({ legs })} />
          {mapLegs.some((l) => l.from?.lat != null || l.to?.lat != null) && <div className="rounded-map"><LazyMap legs={mapLegs} /></div>}
        </>
      ) : (
        <>
          <div className="row" style={{ gap: 8, flexWrap: 'wrap', alignItems: 'flex-end' }}>
            <label className="field grow" style={{ minWidth: 160 }}><span className="field-label">{lodging ? 'Arrivée le' : 'Date'}</span>
              <DateInput value={f.date} onChange={(v) => set({ date: v || '' })} label={lodging ? 'Arrivée le' : 'Date'} /></label>
            <div className="field"><span className="field-label">{lodging ? 'Check-in' : 'Heure'}</span>
              <TimeField compact allowEmpty label={lodging ? 'Check-in' : 'Heure'} value={f.time} onChange={(v) => set({ time: v })} /></div>
          </div>
          <div className="card-rows" style={{ background: 'var(--surface-2)' }}>
            <PlaceInput label="Adresse" value={f.place} allowFreeText placeholder={lodging ? 'Adresse du logement' : 'Adresse, lieu…'}
              onPick={(p) => set({ place: p })} onClear={() => set({ place: null })} />
          </div>
          {f.place?.lat != null && <div className="rounded-map"><LazyMap from={null} to={f.place} /></div>}
        </>
      )}

      <label className="field"><span className="field-label">Détails (facultatif)</span>
        <input className="input" value={f.details} onChange={(e) => set({ details: e.target.value })} placeholder={lodging ? '5 nuits, annulation gratuite jusqu’au…' : 'Siège 12A, bagage en soute…'} /></label>
      <label className="field"><span className="field-label">Référence (facultatif)</span>
        <input className="input" value={f.reference} onChange={(e) => set({ reference: e.target.value })} autoCapitalize="characters" /></label>
      <div className="segmented" role="radiogroup" aria-label="Statut">
        <button type="button" role="radio" aria-checked={f.status === 'confirme'} aria-selected={f.status === 'confirme'} onClick={() => set({ status: 'confirme' })}>Confirmé</button>
        <button type="button" role="radio" aria-checked={f.status === 'a_reserver'} aria-selected={f.status === 'a_reserver'} onClick={() => set({ status: 'a_reserver' })}>À réserver</button>
      </div>
      {f.status === 'a_reserver' && (
        <label className="field"><span className="field-label">À réserver avant le (facultatif)</span>
          <DateInput value={f.deadline} onChange={(v) => set({ deadline: v || '' })} label="À réserver avant le" /></label>
      )}
      <label className="field"><span className="field-label">Montant en € (facultatif, compté dans le budget)</span>
        <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={f.amount} onChange={(e) => set({ amount: e.target.value })} /></label>
      {f.amount !== '' && <Toggle label="Déjà payé" checked={f.paid} onChange={(v) => set({ paid: v })} />}
      {f.amount !== '' && splitOk && people.length > 1 && <SplitFields people={people} paidBy={who.paid_by} split={who.split} amount={f.amount} onChange={setWho} />}
      {booking && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={18} />Supprimer</button>}
      <div className="q-foot"><button className={'btn primary q-main' + ((k.legs ? !f.title.trim() && !autoTitle(mapLegs) : !f.title.trim()) ? ' is-missing' : '')}>{booking ? 'Enregistrer' : 'Ajouter la réservation'}</button>
        {(k.legs ? !f.title.trim() && !autoTitle(mapLegs) : !f.title.trim()) && <span className="q-why">{k.legs ? 'Donne un titre, ou indique d’où tu pars et où tu arrives.' : 'Donne un titre à la réservation.'}</span>}</div>
    </form>
    </Sheet>
  );
}

function BookingCard({ b, onEdit }) {
  const k = kindOf(b.kind);
  const legs = bookingLegs(b);
  const { aller, retour } = legsByDirection(legs);
  const mode = legs.length ? TRANSPORTS.find((t) => t.id === legs[0].mode) : null;
  // Tuiles aux couleurs du voyage : logement en version douce, activités en pleine couleur, transports entre les deux
  const tile = k.cat === 'logement' ? 'color-mix(in oklab, var(--pink) 30%, #E4DDD3)' : k.cat === 'activites' ? 'var(--pink)' : 'color-mix(in oklab, var(--pink) 62%, white)';
  const tileInk = k.cat === 'activites' ? 'var(--on-pink)' : '#1A1214';
  return (
    <div className="card booking-card">
      <button className="row grow" onClick={onEdit} aria-label={`Modifier ${b.title}`}>
        <span aria-hidden="true" className="booking-tile" style={{ background: tile, color: tileInk }}>
          <Icon name={mode?.d || k.icon} size={20} stroke={1.7} />
        </span>
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="between" style={{ alignItems: 'flex-start', gap: 8 }}>
            <span style={{ fontWeight: 600, minWidth: 0, overflowWrap: 'anywhere' }}>{b.title}</span>
            {b.status === 'confirme'
              ? <span className="pill" style={{ background: 'rgba(141,176,81,0.16)', color: '#A9C878', flexShrink: 0 }}>Confirmé</span>
              : <span className="pill" style={{ background: 'var(--wine)', color: 'var(--pink-text, var(--pink))', flexShrink: 0 }}>À réserver</span>}
          </span>
          {legs.length > 0 ? (
            <>
              {aller.length > 0 && <span className="booking-line"><span className="dir-dot aller" aria-hidden="true" />{retour.length ? 'Aller · ' : ''}{bookingDay(aller) || (b.date ? `${cap(shortDay(parseYmd(b.date)))} · ` : '')}{legSummary(aller)}</span>}
              {retour.length > 0 && <span className="booking-line"><span className="dir-dot retour" aria-hidden="true" />Retour · {bookingDay(retour)}{legSummary(retour)}</span>}
            </>
          ) : (
            <span className="muted small" style={{ display: 'block', marginTop: 2 }}>
              {b.date ? cap(shortDay(parseYmd(b.date))) : 'Date à définir'}{b.time ? ` · ${b.time}` : ''}
            </span>
          )}
          {b.address && <span className="booking-line"><Icon name="pin" size={13} />{b.address}</span>}
          {(b.details || b.reference || b.amount != null) && (
            <span className="muted small" style={{ display: 'block', marginTop: 2 }}>{[b.amount != null && eur(b.amount), b.reference && `Réf. ${b.reference}`, b.details].filter(Boolean).join(' · ')}</span>
          )}
          {b.status === 'a_reserver' && b.deadline && <span className="small" style={{ display: 'block', color: '#F2A7B5', marginTop: 2 }}>À réserver avant le {shortDay(parseYmd(b.deadline))}</span>}
        </span>
      </button>
      {b.address && (
        <a className="booking-maps" target="_blank" rel="noopener"
          href={osmRoute(b.address, b.address_lat, b.address_lon)}>
          <Icon name="M3 11l18-8-8 18-2-8z" size={15} />Itinéraire
        </a>
      )}
    </div>
  );
}
/** « Sam. 22 déc. · » devant le résumé d'un trajet */
function bookingDay(legs) {
  const d = legs.find((l) => l.depart_at)?.depart_at;
  return d ? `${cap(shortDay(new Date(d)))} · ` : '';
}

function Bookings({ trip }) {
  const all = useStore((s) => s.bookings);
  const [editing, setEditing] = useState(null); // id, 'new' ou null
  const list = all.filter((b) => b.trip_id === trip.id).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.time).localeCompare(String(b.time)));
  const ok = list.filter((b) => b.status === 'confirme').length;
  const groups = [
    { id: 'transport', label: 'Transports', items: list.filter((b) => isTransportBooking(b)) },
    { id: 'logement', label: 'Logement', items: list.filter((b) => !isTransportBooking(b) && b.kind === 'hebergement') },
    { id: 'autres', label: 'Sur place', items: list.filter((b) => !isTransportBooking(b) && b.kind !== 'hebergement') },
  ];

  return (
    <section className="stack">
      <div className="between">
        <h2>{ok} confirmée{ok > 1 ? 's' : ''} · {list.length - ok} à réserver</h2>
      </div>
      <button className="q-fab" onClick={() => setEditing('new')}><Icon name="plus" size={20} stroke={2.4} />Réservation</button>
      {editing === 'new' && <BookingForm trip={trip} onDone={() => setEditing(null)} />}
      {editing && editing !== 'new' && list.find((b) => b.id === editing) && <BookingForm key={editing} trip={trip} booking={list.find((b) => b.id === editing)} onDone={() => setEditing(null)} />}
      {groups.filter((g) => g.items.length).map((g) => (
        <div key={g.id} className="stack" style={{ gap: 8 }}>
          <h3 className="caps">{g.label}</h3>
          {g.items.map((b) => <BookingCard key={b.id} b={b} onEdit={() => setEditing(b.id)} />)}
        </div>
      ))}
      {!list.length && editing !== 'new' && <p className="empty">Aucune réservation. Ajoute tes transports, ton logement et tes activités.</p>}
    </section>
  );
}

/* ---------- Budget ---------- */
function ExpenseForm({ trip, expense, onDone }) {
  const people = useTripPeople(trip);
  const splitOk = useStore((s) => s.tripSplitAvailable);
  const [who, setWho] = useState({ paid_by: expense?.paid_by || null, split: expense?.split || null });
  const [label, setLabel] = useState(expense?.label || '');
  const [category, setCategory] = useState(expense?.category || 'repas');
  const [amount, setAmount] = useState(expense?.amount ?? '');
  const [paid, setPaid] = useState(expense?.paid || false);
  async function save(e) {
    e.preventDefault();
    if (!label.trim() || amount === '') { toast('Indique un libellé et un montant.'); return; }
    const row = { label: label.trim(), category, amount: Number(amount), paid, ...(splitOk && people.length > 1 ? { paid_by: who.paid_by || people.find((p) => p.me)?.id || people[0].id, split: who.split } : {}) };
    if (expense) await update('expenses', expense.id, row);
    else await insert('expenses', { ...row, trip_id: trip.id });
    onDone();
  }
  return (
    <Sheet title={expense ? 'Modifier la dépense' : 'Nouvelle dépense'} onClose={onDone}>
    <form className="stack" style={{ gap: 14 }} onSubmit={save}>
      <div className="q-head">
        <button type="button" className="q-x" aria-label="Fermer" onClick={onDone}><Icon name="close" size={18} /></button>
        <b>{expense ? 'Modifier la dépense' : 'Nouvelle dépense'}</b><span />
      </div>
      <label className="field"><span className="field-label">Libellé</span>
        <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Repas, musée, taxi…" /></label>
      <div className="row" style={{ gap: 8 }}>
        <label className="field grow"><span className="field-label">Catégorie</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {EXPENSE_CATS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select></label>
        <label className="field" style={{ width: 130 }}><span className="field-label">Montant (€)</span>
          <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      </div>
      <Toggle label="Déjà payé" checked={paid} onChange={setPaid} />
      {splitOk && people.length > 1 && <SplitFields people={people} paidBy={who.paid_by} split={who.split} amount={amount} onChange={setWho} />}
      {expense && <button type="button" className="q-danger" onClick={async () => { await remove('expenses', expense.id); onDone(); }}><Icon name="trash" size={18} />Supprimer</button>}
      <div className="q-foot"><button className="btn primary q-main">{expense ? 'Enregistrer' : 'Ajouter la dépense'}</button></div>
    </form>
    </Sheet>
  );
}

function Budget({ trip, onTab }) {
  const bookings = useStore((s) => s.bookings);
  const expenses = useStore((s) => s.expenses);
  const splitOk = useStore((s) => s.tripSplitAvailable);
  const volOk = useStore((s) => s.packVolumeAvailable);
  const people = useTripPeople(trip);
  const [travelers, setTravelers] = useState(false);
  const [editing, setEditing] = useState(null);
  const { lines, planned, paid, byCat } = budgetLines(trip, bookings, expenses);
  const budget = trip.budget != null ? Number(trip.budget) : null;
  const left = budget != null ? budget - planned : null;

  return (
    <section className="stack" style={{ gap: 12 }}>
      <div className="pop" style={{ borderRadius: 22, padding: 16, background: 'linear-gradient(140deg, var(--pink), color-mix(in oklab, var(--pink) 45%, #E4DDD3))', color: 'var(--on-pink)' }}>
        <Grain />
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="caps" style={{ color: 'inherit', opacity: .75 }}>Déjà payé</div>
            <div style={{ fontFamily: 'var(--display)', fontSize: 40, fontWeight: 700, lineHeight: 1, marginTop: 4 }}>{eur(paid)}</div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 13, lineHeight: 1.45 }}>
            <div>{eur(planned)} prévus</div>
            <div style={{ fontWeight: 600 }}>{budget != null ? `Budget ${eur(budget)}` : 'Pas de budget fixé'}</div>
          </div>
        </div>
        {left != null && (
          <div style={{ marginTop: 10, fontSize: 13, fontWeight: 600, color: 'inherit' }}>
            {left >= 0 ? `Marge restante : ${eur(left)}` : `Dépassement prévu : ${eur(-left)}`}
          </div>
        )}
      </div>

      {byCat.length > 0 && (
        <div className="card" style={{ padding: 14 }}>
          <div role="img" aria-label={'Répartition : ' + byCat.map((c) => `${c.label} ${eur(c.total)}`).join(', ')} style={{ display: 'flex', gap: 3, height: 12 }}>
            {byCat.map((c) => <span key={c.id} style={{ width: `${(c.total / planned) * 100}%`, minWidth: 6, borderRadius: 6, background: c.color }} />)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px 16px', marginTop: 12, fontSize: 13 }}>
            {byCat.map((c) => (
              <div key={c.id} className="row" style={{ gap: 8 }}>
                <span aria-hidden="true" className="dot" style={{ width: 8, height: 8, background: c.color }} />
                <span className="grow">{c.label}</span><b>{eur(c.total)}</b>
              </div>
            ))}
          </div>
        </div>
      )}

      {splitOk && (people.length > 1
        ? <Balance trip={trip} lines={lines} people={people} onTravelers={() => setTravelers(true)} />
        : <button className="card row" style={{ gap: 10, padding: 14, width: '100%', textAlign: 'left', color: 'var(--text)' }} onClick={() => setTravelers(true)}>
            <Icon name={PEOPLE_ICON} size={20} />
            <span className="grow"><b style={{ display: 'block' }}>Partager les frais</b><span className="muted small">Ajoute des voyageurs (ou invite quelqu’un) pour noter qui paie quoi et savoir qui doit combien.</span></span>
            <Icon name="right" size={16} />
          </button>)}
      {travelers && <TravelersSheet trip={trip} people={people} onClose={() => setTravelers(false)} />}

      <div className="between">
        <h2>Dépenses</h2>
      </div>
      <button className="q-fab" onClick={() => setEditing('new')}><Icon name="plus" size={20} stroke={2.4} />Dépense</button>
      {editing === 'new' && <ExpenseForm trip={trip} onDone={() => setEditing(null)} />}
      {editing && editing !== 'new' && expenses.find((x) => x.id === editing) && <ExpenseForm key={editing} trip={trip} expense={expenses.find((x) => x.id === editing)} onDone={() => setEditing(null)} />}
      {lines.length > 0 && (
        <div className="card-rows">
          {lines.map((l) => (false
            ? null
            : (
              <button key={l.id} className="item-row" onClick={() => (l.booking ? onTab(1) : setEditing(l.id))}
                style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, textAlign: 'left', minHeight: 52 }}>
                <span aria-hidden="true" className="dot" style={{ width: 8, height: 8, background: catOf(l.category).color }} />
                <span className="grow"><span style={{ display: 'block', fontSize: 14 }}>{l.label}</span>{l.booking && <span className="muted small">Réservation</span>}</span>
                {splitOk && people.length > 1 && l.paid && (() => { const p = people.find((x) => x.id === l.paid_by) || people[0]; return <span className="row" style={{ gap: 4 }} title={`Payé par ${p.short}`}><Face person={p} size={18} /></span>; })()}
                <span className="small" style={{ color: l.paid ? '#A9C878' : 'var(--muted)' }}>{l.paid ? 'Payé' : 'Prévu'}</span>
                <b style={{ width: 70, textAlign: 'right', fontSize: 14 }}>{eur(l.amount)}</b>
              </button>
            )))}
        </div>
      )}
      {!lines.length && editing !== 'new' && <p className="empty">Aucune dépense. Les montants de tes réservations s’ajoutent ici automatiquement.</p>}
    </section>
  );
}

/* ---------- Valise : même système de groupes que les listes ---------- */
function Packing({ trip }) {
  const splitOk = useStore((s) => s.tripSplitAvailable);
  const people = useTripPeople(trip);
  const bags = splitOk && people.length > 1;
  // Valise affichée : la commune (null) ou celle d'une personne ; la sienne par défaut
  const [bag, setBag] = useState(() => (bags ? people.find((p) => p.me)?.id ?? null : null));
  const everything = useStore((s) => s.packing);
  const all = bags ? everything.filter((i) => (i.owner || null) === bag) : everything;
  const [sheet, setSheet] = useState(null); // 'new', un id, ou null
  const [addIn, setAddIn] = useState(null); // contenant où ajouter
  const [boxEdit, setBoxEdit] = useState(null);
  const [templates, setTemplates] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [mode, setModeRaw] = useState(() => { try { return (localStorage.getItem('ratio-valise-mode') === 'liste' ? 'liste' : localStorage.getItem('ratio-valise-mode') ? 'rangement' : 'liste'); } catch { return 'liste'; } });
  const setMode = (m) => { haptic(); setModeRaw(m); try { localStorage.setItem('ratio-valise-mode', m); } catch { /* */ } };
  const containers = useRef({});
  const tripAll = all.filter((i) => i.trip_id === trip.id).sort((a, b) => a.position - b.position);
  const boxList = tripAll.filter((i) => i.is_box);
  const boxIds = new Set(boxList.map((b) => b.id));
  const items = tripAll.filter((i) => !i.is_box);
  const groups = [];
  items.forEach((i) => { if (i.section && !groups.includes(i.section)) groups.push(i.section); });
  const done = items.filter((i) => i.done).length;
  const visible = hideDone ? items.filter((i) => !i.done) : items;
  const sections = [...(visible.some((i) => !i.section) ? [''] : []), ...groups.filter((g) => visible.some((i) => i.section === g))];
  const editing = sheet && sheet !== 'new' ? tripAll.find((i) => i.id === sheet) : null;

  const dnd = useDragSort((ids) => {
    const current = getState().packing.filter((i) => i.trip_id === trip.id).sort((a, b) => a.position - b.position);
    const slots = current.map((i, n) => (ids.includes(i.id) ? n : -1)).filter((n) => n >= 0);
    const order = [...current];
    slots.forEach((slot, n) => { order[slot] = current.find((i) => i.id === ids[n]); });
    order.forEach((it, n) => { if (it.position !== n + 1) update('packing', it.id, { position: n + 1 }); });
  });

  async function useTemplate(t) {
    const have = new Set(items.map((i) => i.text.toLowerCase()));
    const fresh = t.items.filter(([x]) => !have.has(x.toLowerCase()));
    const p = Math.max(0, ...items.map((i) => i.position)) + 1;
    if (fresh.length) await insertMany('packing', fresh.map(([x, s], k) => { const g = getState().packVolumeAvailable ? guessType(x) : null; return { trip_id: trip.id, text: x, section: s, done: false, position: p + k, ...(bags && bag ? { owner: bag } : {}), ...(g ? { type_id: g.id, qty: 1, volume: g.vol } : {}) }; }));
    toast(fresh.length ? `${fresh.length} objet${fresh.length > 1 ? 's' : ''} ajouté${fresh.length > 1 ? 's' : ''}.` : 'Tout y est déjà.');
    setTemplates(false);
  }

  const bagCount = (id) => everything.filter((i) => i.trip_id === trip.id && (i.owner || null) === id && !i.done && !i.is_box).length;
  return (
    <section className="stack" style={{ gap: 12 }}>
      {bags && (
        <div className="chips bag-tabs" role="tablist" aria-label="Valises">
          {[{ id: null, short: 'Commune' }, ...people].map((p) => (
            <button key={p.id || 'commune'} role="tab" aria-selected={bag === p.id} aria-pressed={bag === p.id} onClick={() => { haptic(); setBag(p.id); }}>
              {p.id ? <Face person={p} size={20} /> : <Icon name="M4 8h16v12H4zM9 8V5h6v3" size={16} />}
              {p.id ? (p.me ? 'Ma valise' : p.short) : 'Commune'}
              {bagCount(p.id) > 0 && <span className="bag-count">{bagCount(p.id)}</span>}
            </button>
          ))}
        </div>
      )}
      {bags && <p className="muted small" style={{ margin: '-4px 0 0' }}>{bag === null ? 'Ce qu’on emporte pour tout le monde : tente, trousse de secours, chargeurs…' : 'Chacun sa valise : ce qui est ici ne se mélange pas avec celle des autres.'}</p>}
      <div className="segmented pk-modes" role="tablist" aria-label="Affichage de la valise">
        <button role="tab" aria-selected={mode === 'liste'} onClick={() => setMode('liste')}>Liste</button>
        <button role="tab" aria-selected={mode === 'rangement'} onClick={() => setMode('rangement')}>Rangement</button>
      </div>
      {mode === 'rangement' ? <BoxesBoard trip={trip} owner={bags ? bag : null} items={tripAll} onAddItem={(p) => { setAddIn(p); setSheet('new'); }} onEditItem={(id) => setSheet(id)} /> : <>
      <div className="row" style={{ gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{done} / {items.length} prêts</span>
        <span className="grow" style={{ height: 6, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: items.length ? `${(done / items.length) * 100}%` : 0, background: 'var(--green)', borderRadius: 3, transition: 'width .5s var(--ios)' }} />
        </span>
        <button className="ag-chip" onClick={() => setTemplates((v) => !v)} aria-expanded={templates}>Modèles</button>
      </div>
      <button className="q-fab" onClick={() => { haptic(); setAddIn(null); setSheet('new'); }}><Icon name="plus" size={20} stroke={2.4} />Objet</button>
      {templates && (
        <Sheet title="Partir d’un modèle" onClose={() => setTemplates(false)}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setTemplates(false)}><Icon name="close" size={18} /></button><b>Partir d’un modèle</b><span /></div>
            <p className="muted small" style={{ margin: 0 }}>Les objets du modèle s’ajoutent à la valise. Ceux déjà présents ne sont pas ajoutés en double.</p>
            <div className="lg-results">
              {PACKING_TEMPLATES.map((t) => <button key={t.id} type="button" className="lg-res" onClick={() => useTemplate(t)}><span className="grow"><b>{t.label}</b><small className="muted" style={{ display: 'block' }}>{t.items.length} objets : {t.items.slice(0, 3).map(([x]) => x).join(', ')}…</small></span><span className="lg-res-add" aria-hidden="true"><Icon name="plus" size={16} stroke={2.4} /></span></button>)}
            </div>
          </div>
        </Sheet>
      )}
      {done > 0 && (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" style={{ height: 36, fontSize: 13 }} aria-pressed={hideDone} onClick={() => setHideDone((v) => !v)}>
            {hideDone ? `Afficher les objets prêts (${done})` : 'Masquer les objets prêts'}
          </button>
          <button className="link" style={{ marginLeft: 'auto' }} onClick={async () => await ask(done > 1 ? `Retirer les ${done} objets cochés de la valise ?` : 'Retirer l’objet coché de la valise ?') && removeWhere('packing', (i) => i.trip_id === trip.id && i.done && !i.is_box && (!bags || (i.owner || null) === bag))}>Retirer les cochés</button>
        </div>
      )}
      {boxList.length > 0 && (
        <section className="group-card">
          <header className="group-head">
            <span className="dot" style={{ width: 8, height: 8, background: 'var(--pink)' }} aria-hidden="true" />
            <h2 style={{ color: 'var(--pink-text)' }}>Contenants</h2>
            <button type="button" className="link" style={{ marginLeft: 'auto', fontSize: 14 }} onClick={() => setMode('rangement')}>Voir le rangement</button>
          </header>
          {boxList.filter((b) => !hideDone || !b.done).map((b) => (
            <div key={b.id} className={'check-row item-row2' + (b.done ? ' done' : '')}>
              <input type="checkbox" checked={b.done} aria-label={`${b.done ? 'Décocher' : 'Cocher'} ${b.text}`} onChange={() => { haptic(); update('packing', b.id, { done: !b.done }); }} style={{ accentColor: 'var(--pink)' }} />
              <button className="item-main" onClick={() => setBoxEdit(b)} aria-label={`Modifier ${b.text}`}>
                <span className="txt row" style={{ gap: 8 }}><BoxFace box={b} size={24} />{b.text}</span>
                <span className="pk-vol">{affaires(countIn(tripAll, b.id))}{parentOf(b, boxIds) ? ` · dans ${boxList.find((x) => x.id === b.parent_id)?.text}` : ''}</span>
              </button>
            </div>
          ))}
        </section>
      )}
      {sections.map((s) => {
        const its = visible.filter((i) => (i.section || '') === s);
        return (
          <section key={s || '_'} className="group-card">
            {(s || groups.length > 0) && (
              <header className="group-head">
                <span className="dot" style={{ width: 8, height: 8, background: s ? 'var(--pink)' : 'var(--faint)' }} aria-hidden="true" />
                <h2 style={{ color: s ? 'var(--pink-text)' : 'var(--muted)' }}>{s || 'Sans groupe'}</h2>
                <span className="muted small">{its.filter((i) => !i.done).length}</span>
              </header>
            )}
            <div ref={(el) => { containers.current[s] = el; }}>
              {its.map((i) => (
                <div key={i.id} data-id={i.id} className={'drag-row check-row item-row2' + (i.done ? ' done' : '')}>
                  <input type="checkbox" checked={i.done} aria-label={`${i.done ? 'Décocher' : 'Cocher'} ${i.text}`}
                    onChange={() => { haptic(); update('packing', i.id, { done: !i.done }); }} style={{ accentColor: 'var(--pink)' }} />
                  <button className="item-main" onClick={() => setSheet(i.id)} aria-label={`Modifier ${i.text}`}><span className="txt">{i.text}{Number(i.qty) > 1 ? <b className="pk-qty"> ×{i.qty}</b> : null}</span><span className="pk-vol">{parentOf(i, boxIds) && <span className="pk-in"><i style={{ background: boxList.find((b) => b.id === i.parent_id)?.color || '#A8A29E' }} />{boxList.find((b) => b.id === i.parent_id)?.text}</span>}{litres(itemVolume(i)[0])}{itemVolume(i)[1] ? ' estimé' : ''}</span></button>
                  <DragHandle dnd={dnd} id={i.id} box={() => containers.current[s]} label={`${i.text}`} />
                </div>
              ))}
            </div>
          </section>
        );
      })}
      {!items.length && (
        <button className="empty list-empty" onClick={() => setSheet('new')}>
          <span className="add-circle" style={{ background: 'var(--pink)', color: 'var(--on-pink)' }}><Icon name="plus" size={22} stroke={2.2} /></span>
          Valise vide : ajoute un objet ou pars d’un modèle
        </button>
      )}
      {items.length > 1 && <p className="muted small" style={{ margin: '-4px 0 0' }}>Touche un objet pour le modifier ou changer son groupe, fais-le glisser par ≡ pour le déplacer.</p>}
      </>}
      {sheet === 'new' && <PackAddSheet trip={trip} bag={bags ? bag : null} parent={addIn} onClose={() => { setSheet(null); setAddIn(null); }} />}
      {boxEdit && <BoxSheet trip={trip} owner={bags ? bag : null} box={boxEdit} onClose={() => setBoxEdit(null)} />}
      {editing && <PackEditSheet key={editing.id} item={editing} groups={groups} onClose={() => setSheet(null)} />}
    </section>
  );
}

/* ---------- Écran du voyage ---------- */
export default function Trip({ id, query }) {
  const trip = useStore((s) => s.trips.find((t) => t.id === id));
  const me = useStore((s) => s.session?.user?.id);
  const allShares = useStore((s) => s.shares);
  const collabOk = useStore((s) => s.collabAvailable);
  const shares = useMemo(() => allShares.filter((x) => x.kind === 'trip' && x.trip_id === id), [allShares, id]);
  const [sharing, setSharing] = useState(false);
  const [pdfOpen, setPdfOpen] = useState(false);
  const hasSpan = useStore((s) => s.events.some((e) => e.external_uid === 'trip:' + id));
  // Voyage reçu : il apparaît aussi dans son propre agenda (avec son compte à rebours)
  useEffect(() => { if (trip && me && trip.user_id && trip.user_id !== me && !hasSpan) syncTripEvent(trip); }, [trip?.id, me, hasSpan]);
  const [tab, setTab] = useState(() => Math.max(0, TABS.findIndex((t) => t.toLowerCase().startsWith((query.onglet || 'prog').slice(0, 4)))));
  const [editing, setEditing] = useState(false);

  if (!trip) {
    return (
      <main className="screen">
        <p className="empty">Ce voyage n’existe plus.</p>
        <a className="btn" href={href('/voyages')}>Tous les voyages</a>
      </main>
    );
  }
  const ink = inkFor(trip.color);
  const owner = !me || !trip.user_id || trip.user_id === me;
  const people = [...(owner ? [] : [{ id: trip.user_id, email: shares[0]?.owner_email }]), ...shares.filter((x) => x.user_id !== me).map((x) => ({ id: x.user_id, email: x.email }))];
  // Toute la page prend la couleur du voyage (boutons, liens, tuiles, budget)
  const themed = { '--pink': trip.color, '--on-pink': ink, '--pink-text': readableOnDark(trip.color, '#1F1B1C') };
  const myShare = shares.find((x) => x.user_id === me);


  async function delTrip() {
    if (!await ask(`Supprimer le voyage « ${trip.name} » avec ses réservations, son budget et sa valise ? Les événements du programme restent dans l’agenda.`)) return;
    await removeWhere('events', (e) => e.external_uid === 'trip:' + trip.id);
    await remove('trips', trip.id);
    go('/voyages');
  }

  return (
    <main className="screen" style={{ paddingTop: 0, gap: 16, ...themed }}>
      <header className="pop trip-hero" style={{
        background: `radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, ${trip.color} 55%)`, color: ink, '--tile': trip.color }}>
        <Grain />
        <div className="between">
          <BackButton to="/voyages" />
          <div className="row" style={{ gap: 6, flexWrap: 'wrap', justifyContent: 'flex-end' }}>
            <button className="ag-chip" style={{ background: 'rgba(20,18,19,0.12)', border: 'none', color: ink }} onClick={() => setSharing(true)}>
              {people.length ? <Faces people={people} size={22} ring={trip.color} /> : <Icon name={PEOPLE_ICON} size={16} />}{people.length ? 'Partagé' : 'Partager'}
            </button>
            <button className="ag-chip" style={{ background: 'rgba(20,18,19,0.12)', border: 'none', color: ink }} onClick={() => setEditing(true)}>
              <Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={16} />Modifier
            </button>
            <button type="button" className="ag-chip" style={{ background: 'rgba(20,18,19,0.12)', border: 'none', color: ink }} aria-label="Exporter le voyage en PDF" onClick={() => setPdfOpen(true)}><Icon name="M7 3h7l5 5v13H7zM14 3v5h5M10 14h6M10 17h4" size={16} />PDF</button>
          </div>
        </div>
        <p className="caps" style={{ color: ink, marginTop: 14 }}>{dateRange(trip)} · {countdownLabel(trip)}</p>
        <h1 style={{ fontSize: 42, marginTop: 4 }}>{trip.name}</h1>
        {trip.destination && <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 500 }}>{trip.destination}</p>}
      </header>

      {editing && (
        <Sheet title="Modifier le voyage" onClose={() => setEditing(false)}>
          <TripForm trip={trip} onDone={() => setEditing(false)} />
          {owner
            ? <button className="q-danger" style={{ display: 'flex', margin: '0 auto' }} onClick={delTrip}><Icon name="trash" size={17} />Supprimer le voyage</button>
            : <button className="btn block" onClick={() => setSharing(true)}><Icon name="logout" size={18} />Quitter le voyage…</button>}
        </Sheet>
      )}

      <div className="segmented" role="tablist" aria-label="Sections du voyage">
        {TABS.map((t, i) => <button key={t} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} style={{ padding: '0 4px', fontSize: 12.5 }}>{t}</button>)}
      </div>

      {tab === 0 && <Programme trip={trip} onTab={setTab} />}
      {tab === 1 && <Bookings trip={trip} />}
      {tab === 2 && <TripMenus trip={trip} />}
      {tab === 3 && <Budget trip={trip} onTab={setTab} />}
      {tab === 4 && <Packing trip={trip} />}
      {pdfOpen && <PdfSheet what={`Le carnet de « ${trip.name} »`} build={() => import('../lib/pdf.js').then((m) => m.buildTripPdfFile(trip))} onClose={() => setPdfOpen(false)} />}
      {sharing && (
        <ShareSheet title="Partager le voyage" what={`« ${trip.name} »`} owner={owner} available={collabOk}
          intro="Elle verra le voyage dans ses Voyages et pourra modifier le programme, les réservations, le budget et la valise."
          setupHint="Pour partager un voyage, lance la migration 024_collaboration.sql dans Supabase (étape L du README)."
          ownerRef={{ id: trip.user_id, email: shares[0]?.owner_email }}
          people={shares.map((x) => ({ id: x.user_id, email: x.email, key: x.id, share: x }))}
          onInvite={(email) => shareItem('trip', { trip: trip.id }, email)}
          onRemove={(m) => unshareItem(m.share.id)}
          onLeave={async () => { if (myShare && await unshareItem(myShare.id)) { await removeWhere('events', (e) => e.external_uid === 'trip:' + trip.id); setSharing(false); go('/voyages'); } }}
          onClose={() => setSharing(false)} />
      )}
    </main>
  );
}
