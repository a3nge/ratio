import { NameLook } from '../components/DayParts.jsx';
import { isSharedRow, saveLook } from '../lib/store.js';
import { RubriqueGear } from '../components/RubriqueSettings.jsx';
import { useState } from 'react';
import { useStore, insert, update, toast } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { ymd, parseYmd, daysUntil, MOIS_COURT } from '../lib/dates.js';
import { inkFor } from '../lib/colors.js';
import { syncTripEvent, eur } from '../lib/trips.js';
import { Icon, Grain, Swatches } from '../components/ui.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
import { PEOPLE_ICON } from '../components/People.jsx';
import ColorField from '../components/ColorField.jsx';
import Sheet from '../components/Sheet.jsx';
import { RangeCalendar, rangeText, Fold, Foot } from '../components/Quick.jsx';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { TRIP_AGENDA_DEFAULT } from '../lib/events.js';

export function dateRange(trip) {
  const a = parseYmd(trip.start_date), b = parseYmd(trip.end_date);
  const n = Math.round((b - a) / 86400000) + 1;
  const left = a.getMonth() === b.getMonth() && a.getFullYear() === b.getFullYear() ? `${a.getDate()}` : `${a.getDate()} ${MOIS_COURT[a.getMonth()]}`;
  return `${left} → ${b.getDate()} ${MOIS_COURT[b.getMonth()]} · ${n} jour${n > 1 ? 's' : ''}`;
}

export function countdownLabel(trip) {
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
  const [color, setColor] = useState(trip?.color || '#FCCCDC');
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
          allowIcon={false} color={color} onLook={(p) => p.color && setColor(p.color)} />
      </div>
      <div className="q-sec">
        {isNew ? <h3 className="q-q">Quand ?</h3> : <span className="q-lab">Dates</span>}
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

export default function Trips() {
  const trips = useStore((s) => s.trips);
  const me = useStore((s) => s.session?.user?.id);
  const shares = useStore((s) => s.shares);
  const [creating, setCreating] = useState(false);
  const today = ymd(new Date());
  const upcoming = trips.filter((t) => t.end_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date));
  const past = trips.filter((t) => t.end_date < today).sort((a, b) => b.start_date.localeCompare(a.start_date));

  const card = (t) => {
    const ink = inkFor(t.color);
    return (
      <a key={t.id} className="pop" href={href('/voyage/' + t.id)}
        style={{ display: 'block', borderRadius: 24, padding: '16px 18px', background: `radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, ${t.color} 55%)`, color: ink, '--tile': t.color }}>
        <Grain />
        <span className="between" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>{dateRange(t)}
            {((me && t.user_id && t.user_id !== me) || shares.some((x) => x.kind === 'trip' && x.trip_id === t.id)) && <><Icon name={PEOPLE_ICON} size={14} stroke={2.2} /><span className="sr-only">partagé</span></>}</span>
          <span className="pill" style={{ background: 'rgba(20,18,19,0.14)', color: ink, fontSize: 12 }}>{countdownLabel(t)}</span>
        </span>
        <span style={{ display: 'block', fontFamily: 'var(--display)', fontSize: 32, fontWeight: 700, letterSpacing: '-0.02em', lineHeight: 1.05, marginTop: 18 }}>{t.name}</span>
        <span style={{ display: 'block', fontSize: 13, marginTop: 4 }}>{t.destination || ' '}{t.budget ? ` · budget ${eur(t.budget)}` : ''}</span>
      </a>
    );
  };

  return (
    <main className="screen" style={{ gap: 16 }}>
      <header className="between">
        <h1 style={{ fontSize: 34 }}>Voyages</h1>
        <RubriqueGear id="voyages" />
      </header>
      <button className="q-fab" onClick={() => setCreating(true)}><Icon name="plus" size={20} stroke={2.4} />Voyage</button>
      {creating && <Sheet title="Nouveau voyage" onClose={() => setCreating(false)}><TripForm onDone={(t) => { setCreating(false); if (t) go('/voyage/' + t.id); }} /></Sheet>}
      <div className="trip-grid">{upcoming.map(card)}</div>
      {!upcoming.length && !creating && <p className="empty">Aucun voyage prévu. Crée-en un avec le bouton « Voyage » en bas.</p>}
      {past.length > 0 && (
        <section className="stack">
          <h2 className="caps">Voyages passés</h2>
          {past.map((t) => (
            <a key={t.id} className="event-row" href={href('/voyage/' + t.id)}>
              <span className="bar" style={{ background: t.color }} />
              <span className="grow"><span className="title" style={{ display: 'block' }}>{t.name}</span><span className="meta">{dateRange(t)}</span></span>
            </a>
          ))}
        </section>
      )}
    </main>
  );
}
