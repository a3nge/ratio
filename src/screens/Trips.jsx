import GlassIcon, { GlassGlyph, fromOldGlass } from '../components/GlassIcon.jsx';
import { DayIcon, PaintedIcon } from '../components/DayParts.jsx';
import { isPJ } from '../lib/design.js';
import { getPrefs } from '../lib/prefs.js';
import { newColor } from '../lib/design.js';
import { NameLook } from '../components/DayParts.jsx';
import { tileVars } from '../lib/colors.js';
import { isSharedRow, saveLook } from '../lib/store.js';
import { RubriqueGear } from '../components/RubriqueSettings.jsx';
import { useState } from 'react';
import { useStore, insert, update, toast } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { ymd, parseYmd, daysUntil, MOIS_COURT } from '../lib/dates.js';
import { inkFor, contrastOf, mix } from '../lib/colors.js';
import { syncTripEvent, eur, budgetLines } from '../lib/trips.js';
import { Icon, Grain, Swatches, Toggle } from '../components/ui.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
import { PEOPLE_ICON } from '../components/People.jsx';
import ColorField from '../components/ColorField.jsx';
import Sheet from '../components/Sheet.jsx';
import { RangeCalendar, rangeText, Fold, Foot } from '../components/Quick.jsx';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { TRIP_AGENDA_DEFAULT } from '../lib/events.js';

const MOIS_LONG = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export function dateRange(trip) {
  const a = parseYmd(trip.start_date), b = parseYmd(trip.end_date);
  if (trip.dates_tbd) return `${MOIS_LONG[a.getMonth()]}${a.getFullYear() !== new Date().getFullYear() ? ' ' + a.getFullYear() : ''} · dates à fixer`;
  const n = Math.round((b - a) / 86400000) + 1;
  const left = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? `${a.getDate()}` : `${a.getDate()} ${MOIS_COURT[a.getMonth()]}`;
  return `${left} → ${b.getDate()} ${MOIS_COURT[b.getMonth()]} · ${n} jour${n > 1 ? 's' : ''}`;
}

export function countdownLabel(trip) {
  if (trip.dates_tbd) return 'Esquisse';
  const n = daysUntil(parseYmd(trip.start_date));
  if (n > 1) return `J-${n}`;
  if (n === 1) return 'Demain';
  if (n === 0) return 'Aujourd’hui';
  return ymd(new Date()) <= trip.end_date ? 'En cours' : 'Terminé';
}

/** Formulaire de création / modification d'un voyage */
export function TripForm({ trip, onDone }) {
  const today = ymd(new Date());
  const [name, setName] = useState(trip?.name || '');
  const [destination, setDestination] = useState(trip?.destination ? { label: trip.destination, name: trip.destination.split(',')[0], lat: trip.destination_lat ?? null, lon: trip.destination_lon ?? null, kind: 'ville' } : null);
  const [start, setStart] = useState(trip?.start_date || today);
  const [end, setEnd] = useState(trip?.end_date || today);
  const [budget, setBudget] = useState(trip?.budget ?? '');
  const [color, setColor] = useState(trip?.color || newColor());
  const [icon, setIcon] = useState(trip?.icon || null);
  const [tbd, setTbd] = useState(!!trip?.dates_tbd);
  const categories = useStore((s) => s.categories);
  const span = useStore((s) => (trip ? s.events.find((e) => e.external_uid === 'trip:' + trip.id) : null));
  const [cat, setCat] = useState(span?.category_id || null);
  const agendaColor = usePrefs().tripAgendaColor || TRIP_AGENDA_DEFAULT;
  const [pickAgenda, setPickAgenda] = useState(false);
  const tops = categories.filter((c) => !c.parent_id).sort((a, b) => a.position - b.position);
  const subsOf = (id) => categories.filter((c) => c.parent_id === id).sort((a, b) => a.position - b.position);

  async function save(e) {
    e?.preventDefault?.();
    if (!name.trim()) { toast('Donne un nom au voyage.'); return; }
    if (end < start) { toast('Le retour doit être après le départ.'); return; }
    const row = { name: name.trim(), destination: destination?.label || null, start_date: start, end_date: end, budget: budget === '' ? null : Number(budget), color };
    // Icône du voyage (colonne de 049_voyages_icone.sql) : envoyée seulement si elle a été choisie
    if (icon || trip?.icon) row.icon = icon;
    if (tbd || trip?.dates_tbd) row.dates_tbd = tbd;
    // Coordonnées OpenStreetMap (colonnes de 011_listes_voyages.sql) : envoyées seulement si utiles
    if (destination?.lat != null || trip?.destination_lat != null) { row.destination_lat = destination?.lat ?? null; row.destination_lon = destination?.lon ?? null; }
    let saved;
    if (trip) {
      // Voyage partagé : la couleur reste personnelle
      const shared = isSharedRow('trips', trip);
      const { color: c, ...rest } = row;
      await update('trips', trip.id, shared ? rest : row);
      if (shared) await saveLook('trips', trip, { color: c });
      saved = { ...trip, ...row };
    }
    else saved = await insert('trips', row);
    await syncTripEvent(saved, cat);
    onDone(saved);
  }

  const isNew = !trip;
  const [step, setStep] = useState(1);
  const [nameTouched, setNameTouched] = useState(!!trip);
  const r = rangeText(start, end);
  const agendaCat = categories.find((c) => c.id === cat);
  const stepOne = (
    <>
      <div className="q-sec">
        {isNew && <h3 className="q-q">Où vas-tu ?</h3>}
        <div className="card-rows" style={{ background: 'var(--bg)' }}>
          <PlaceInput label="Lieu" value={destination} allowFreeText placeholder="Ville, pays"
            onPick={(p) => { setDestination(p); if (!nameTouched || !name.trim()) setName(p.name || p.label?.split(',')[0] || ''); }} onClear={() => setDestination(null)} />
        </div>
        <NameLook label="Nom du voyage" value={name} onName={(v) => { setName(v); setNameTouched(true); }} placeholder="Lisbonne, Week-end à Lyon…"
          icon={icon} color={color} onLook={(p) => { if (p.color) setColor(p.color); if ('icon' in p) setIcon(p.icon || null); }} />
      </div>
      <div className="q-sec">
        {isNew ? <h3 className="q-q">Quand ?</h3> : <span className="q-lab">Dates</span>}
        <Toggle label="Dates pas encore fixées" checked={tbd} onChange={setTbd} />
        {tbd && <span className="q-why" style={{ textAlign: 'left', marginTop: -4 }}>Choisis des dates approximatives : le voyage reste une esquisse, tu les fixeras plus tard.</span>}
        <RangeCalendar start={start} end={end} onChange={({ start: a, end: b }) => { setStart(a); setEnd(b); }} />
      </div>
    </>
  );
  const stepTwo = (
    <>
      {isNew && <div className="q-sec"><h3 className="q-q">Quelques détails</h3><span className="q-why" style={{ textAlign: 'left' }}>Facultatif : tout se change plus tard depuis la page du voyage.</span></div>}
      <label className="field"><span className="q-lab">Budget total</span>
        <span className="price-input"><input className="input" type="number" inputMode="decimal" min="0" step="1" value={budget} placeholder="0" onChange={(e) => setBudget(e.target.value)} /><span aria-hidden="true">€</span></span></label>
      <div className="q-group">
        <Fold icon="layers" label="Dans l’agenda" value={<><span className="dot" style={{ background: agendaCat?.color || agendaColor, width: 9, height: 9 }} />{agendaCat?.name || 'Voyages'}</>}>
          <div className="chips" role="radiogroup" aria-label="Catégorie dans l’agenda" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            <button type="button" role="radio" aria-checked={!cat} aria-pressed={!cat} onClick={() => setCat(null)}>
              <span className="dot" style={{ background: agendaColor, width: 10, height: 10, marginRight: 6 }} aria-hidden="true" />Voyages
            </button>
            {tops.flatMap((c) => [c, ...subsOf(c.id)]).map((c) => (
              <button key={c.id} type="button" role="radio" aria-checked={cat === c.id} aria-pressed={cat === c.id} onClick={() => setCat(c.id)}>
                <span className="dot" style={{ background: c.color, width: 10, height: 10, marginRight: 6 }} aria-hidden="true" />{c.parent_id ? '· ' : ''}{c.name}
              </button>
            ))}
          </div>
          <span className="muted small">La couleur dans l’agenda est soit la couleur commune « Voyages », soit celle d’une catégorie.{' '}
            <button type="button" className="link" style={{ minHeight: 0, fontSize: 'inherit' }} onClick={() => setPickAgenda((v) => !v)}>{pickAgenda ? 'Fermer' : 'Changer la couleur « Voyages »'}</button></span>
          {pickAgenda && <ColorField label="Couleur des voyages dans l’agenda" value={agendaColor} onChange={(c) => setPrefs({ tripAgendaColor: c })} />}
        </Fold>
      </div>
    </>
  );
  const onC = inkFor(color);
  return (
    <form className="stack" style={{ gap: 18 }} onSubmit={(e) => { if (isNew && step === 1) { e.preventDefault(); if (!name.trim()) { toast('Choisis une destination ou donne un nom au voyage.'); return; } setStep(2); return; } save(e); }}>
      {isNew ? (
        <>
          <div className="q-head">
            <button type="button" className="q-x" aria-label={step === 2 ? 'Retour' : 'Fermer'} onClick={() => (step === 2 ? setStep(1) : onDone(null))}><Icon name={step === 2 ? 'back' : 'close'} size={18} /></button>
            <b>{step === 2 && name.trim() ? name.trim() : 'Nouveau voyage'}</b><span />
          </div>
          <div className="q-steps"><i className="on" /><i className={step === 2 ? 'on' : ''} /><span style={{ marginLeft: 6 }}>Étape {step} sur 2{step === 2 ? ' · facultatif' : ''}</span></div>
          {step === 2 && (
            <div className="trip-preview" aria-label="Aperçu du voyage" style={{ background: `radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, ${color} 55%)`, color: onC }}>
              <b>{name.trim()}</b><span>{r.label}</span>
            </div>
          )}
          {step === 1 ? stepOne : stepTwo}
          {step === 1
            ? <Foot label="Continuer" color={color} onColor={onC} missing={!name.trim() ? 'Choisis une destination pour continuer.' : null}>
                <div className="q-sum"><b>{r.label}</b><span>{r.sub}</span></div>
              </Foot>
            : <Foot label="Créer le voyage" color={color} onColor={onC}>
                <button type="button" className="link" style={{ alignSelf: 'center', color: 'var(--muted)', order: 3 }} onClick={(e) => save(e)}>Passer cette étape</button>
              </Foot>}
        </>
      ) : (
        <>
          <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => onDone(null)}><Icon name="close" size={18} /></button><b>Modifier le voyage</b><span /></div>
          {stepOne}
          {stepTwo}
          <Foot label="Enregistrer" color={color} onColor={onC} missing={!name.trim() ? 'Donne un nom au voyage.' : null} />
        </>
      )}
    </form>
  );
}

/** État de préparation d'un voyage : réservations, valise, idées */
function prepOf(t, st) {
  const bookings = st.bookings.filter((b) => b.trip_id === t.id && b.reservation !== false);
  const toReserve = bookings.filter((b) => b.status === 'a_reserver').sort((a, b) => String(a.deadline || '9').localeCompare(String(b.deadline || '9')));
  const packing = st.packing.filter((p) => p.trip_id === t.id && !p.is_box);
  const packed = packing.filter((p) => p.done).length;
  const items = (st.trip_items || []).filter((x) => x.trip_id === t.id);
  const unplaced = items.filter((x) => !x.day).length;
  const total = bookings.length + packing.length + items.length;
  const done = (bookings.length - toReserve.length) + packed + (items.length - unplaced);
  return { toReserve, packing, packed, items, unplaced, total, done };
}

/** Vignette d'un voyage : son icône ; en Plein Jour, une valise en verre à sa couleur s'il n'en a pas ; sinon son initiale */
const letterTile = (t) => {
  if (isPJ(getPrefs())) {
    // L'icône seule, en verre de la couleur du voyage, avec un reflet adouci ; éclaircie si la couleur est trop sombre pour le fond
    const c = t.color || '#7AABFC';
    const ico = contrastOf(c, '#0B0B0E') < 3.5 ? mix(c, '#FFFFFF', 0.35) : c;
    const flat = t.icon && /^(ph|mdi):/.test(fromOldGlass(t.icon)?.icon || t.icon) ? (fromOldGlass(t.icon)?.icon || t.icon) : null;
    return <span className="tr-glass" aria-hidden="true">{flat ? <GlassGlyph icon={flat} color={ico} size={40} sheen /> : t.icon ? <PaintedIcon icon={t.icon} color={ico} size={40} /> : <GlassIcon kind="voyages" color={ico} size={44} sheen />}</span>;
  }
  if (t.icon) return <span className="tr-tile" style={{ background: t.color, color: inkFor(t.color) }} aria-hidden="true"><DayIcon icon={t.icon} color={inkFor(t.color)} size={24} /></span>;
  return <span className="tr-tile" style={{ background: t.color, color: inkFor(t.color) }} aria-hidden="true">{t.name.trim().charAt(0).toUpperCase()}</span>;
};

export default function Trips() {
  const trips = useStore((s) => s.trips);
  const me = useStore((s) => s.session?.user?.id);
  const shares = useStore((s) => s.shares);
  const bookings = useStore((s) => s.bookings);
  const packing = useStore((s) => s.packing);
  const tripItems = useStore((s) => s.trip_items);
  const expenses = useStore((s) => s.expenses);
  const st = { bookings, packing, trip_items: tripItems };
  const [creating, setCreating] = useState(false);
  const today = ymd(new Date());
  const upcoming = trips.filter((t) => t.end_date >= today || t.dates_tbd).sort((a, b) => (a.dates_tbd - b.dates_tbd) || a.start_date.localeCompare(b.start_date));
  const past = trips.filter((t) => t.end_date < today && !t.dates_tbd).sort((a, b) => b.start_date.localeCompare(a.start_date));
  const hero = upcoming.find((t) => !t.dates_tbd);
  const rest = upcoming.filter((t) => t !== hero);
  const shared = (t) => (me && t.user_id && t.user_id !== me) || shares.some((x) => x.kind === 'trip' && x.trip_id === t.id);

  const heroCard = (t) => {
    const ink = inkFor(t.color);
    const p = prepOf(t, st);
    const n = daysUntil(parseYmd(t.start_date));
    const ongoing = today >= t.start_date;
    const dayN = ongoing ? Math.round((parseYmd(today) - parseYmd(t.start_date)) / 86400000) + 1 : 0;
    const total = Math.round((parseYmd(t.end_date) - parseYmd(t.start_date)) / 86400000) + 1;
    return (
      <a className="pop tr-hero" href={href('/voyage/' + t.id)} style={{ background: `radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, ${t.color} 55%)`, color: ink, ...tileVars(t.color)}}>
        <Grain />
        <span className="between" style={{ alignItems: 'flex-start' }}>
          <span className="caps" style={{ color: ink, display: 'inline-flex', gap: 6, alignItems: 'center' }}>{ongoing ? 'En cours' : 'Prochain voyage'}{shared(t) && <><Icon name={PEOPLE_ICON} size={14} stroke={2.2} /><span className="sr-only">partagé</span></>}</span>
          <span className="pill" style={{ background: 'rgba(20,18,19,0.14)', color: ink }}>{ongoing ? `jour ${dayN} sur ${total}` : n === 0 ? 'aujourd’hui' : n === 1 ? 'demain' : `dans ${n} jours`}</span>
        </span>
        <b className="tr-hero-name">{t.name}</b>
        <span style={{ fontSize: 15, fontWeight: 500 }}>{dateRange(t)}{t.destination && t.destination.split(',')[0] !== t.name ? ` · ${t.destination.split(',')[0]}` : ''}</span>
        {!ongoing && p.total > 0 && (
          <span className="tr-prep">
            <span className="between" style={{ fontWeight: 600, fontSize: 14 }}><span>Préparation</span><span>{p.done} sur {p.total}</span></span>
            <span className="tr-bar"><span style={{ width: `${Math.round((p.done / p.total) * 100)}%` }} /></span>
            {p.toReserve.length > 0 && <span className="tr-line"><Icon name="M12 7v5l3 2M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z" size={16} />{p.toReserve.length} réservation{p.toReserve.length > 1 ? 's' : ''} à faire{p.toReserve[0].deadline ? `, la 1re avant le ${parseYmd(p.toReserve[0].deadline).getDate()} ${MOIS_COURT[parseYmd(p.toReserve[0].deadline).getMonth()]}` : ''}</span>}
            {p.packing.length > 0 && <span className="tr-line"><Icon name="M7 7h10v13H7zM9 7V4h6v3" size={16} />Valise prête à {Math.round((p.packed / p.packing.length) * 100)} %</span>}
            {p.unplaced > 0 && <span className="tr-line"><Icon name="M4 20h4L19 9l-4-4L4 16z" size={16} />{p.unplaced} idée{p.unplaced > 1 ? 's' : ''} pas encore placée{p.unplaced > 1 ? 's' : ''}</span>}
          </span>
        )}
      </a>
    );
  };
  const row = (t, isPast) => {
    const p = prepOf(t, st);
    const spent = isPast ? budgetLines(t, bookings, expenses, tripItems || []).planned : 0;
    const n = daysUntil(parseYmd(t.start_date));
    const meta = isPast
      ? [`${MOIS_COURT[parseYmd(t.start_date).getMonth()]} ${parseYmd(t.start_date).getFullYear()}`, `${Math.round((parseYmd(t.end_date) - parseYmd(t.start_date)) / 86400000) + 1} jours`, spent > 0 && eur(spent)]
      : [t.dates_tbd ? dateRange(t) : `${dateRange(t)} · dans ${n} jours`, p.items.length && `${p.items.length} idée${p.items.length > 1 ? 's' : ''}`];
    return (
      <a key={t.id} className="tr-row" href={href('/voyage/' + t.id)}>
        {letterTile(t)}
        <span className="grow" style={{ minWidth: 0 }}><b style={{ display: 'block' }}>{t.name}</b><span className="muted small">{meta.filter(Boolean).join(' · ')}</span></span>
        {t.dates_tbd ? <span className="mp-tag est">esquisse</span> : <Icon name="right" size={18} />}
      </a>
    );
  };

  return (
    <main className="screen" style={{ gap: 20 }}>
      <header className="between">
        <h1 style={{ fontSize: 34 }}>Voyages</h1>
        <RubriqueGear id="voyages" />
      </header>
      <button className="q-fab" onClick={() => setCreating(true)}><Icon name="plus" size={20} stroke={2.4} />Voyage</button>
      {creating && <Sheet title="Nouveau voyage" onClose={() => setCreating(false)}><TripForm onDone={(t) => { setCreating(false); if (t) go('/voyage/' + t.id); }} /></Sheet>}
      {hero && heroCard(hero)}
      {rest.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          <h2 className="caps">En préparation</h2>
          <div className="mp-card">{rest.map((t) => row(t, false))}</div>
        </section>
      )}
      {!upcoming.length && !creating && <p className="empty">Aucun voyage prévu. Crée-en un avec le bouton « Voyage » en bas : les dates peuvent attendre.</p>}
      {past.length > 0 && (
        <section className="stack" style={{ gap: 10 }}>
          <h2 className="caps">Souvenirs</h2>
          <div className="mp-card">{past.map((t) => row(t, true))}</div>
        </section>
      )}
    </main>
  );
}
