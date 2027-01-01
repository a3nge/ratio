import { NameLook } from '../components/DayParts.jsx';
import { ask } from '../lib/ask.js';
import { useEffect, useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast, getState, readLocalPrefs } from '../lib/store.js';
import { TimeField, DateTimeField } from '../components/TimeField.jsx';
import { go, back, href } from '../lib/router.js';
import { ymd, toLocalInput } from '../lib/dates.js';
import { isTripEvent, legsOf } from '../lib/events.js';
import LegsEditor, { legToForm, legFromForm, legsError } from '../components/LegsEditor.jsx';
import { inkFor, shadeOf } from '../lib/colors.js';
import Sheet from '../components/Sheet.jsx';
import { Icon, Toggle, AutoText } from '../components/ui.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
import { DateChips, TimeRange, Fold, More, Foot, useDraft, frDate } from '../components/Quick.jsx';
import { lazy, Suspense } from 'react';
const LazyMap = lazy(() => import('../components/RouteMap.jsx'));
const RouteMap = (props) => <Suspense fallback={<div className="map" aria-hidden="true" />}><LazyMap {...props} /></Suspense>;

const REMINDERS = [
  { v: '', l: 'Aucun' },
  { v: '10', l: '10 min avant' },
  { v: '30', l: '30 min avant' },
  { v: '60', l: '1 h avant' },
  { v: '180', l: '3 h avant' },
  { v: '1440', l: 'La veille' },
];

function initialForm(ev, query, categories) {
  if (ev) {
    const s = ev.all_day ? null : new Date(ev.starts_at);
    const e = ev.all_day ? null : new Date(ev.ends_at);
    return {
      title: ev.title,
      category_id: ev.category_id || '',
      all_day: ev.all_day,
      start: s ? toLocalInput(s) : `${ev.start_date}T09:00`,
      end: e ? toLocalInput(e) : `${ev.end_date}T10:00`,
      startDate: ev.all_day ? ev.start_date : ymd(s),
      endDate: ev.all_day ? ev.end_date : ymd(e),
      reminder: ev.reminder_minutes == null ? '' : String(ev.reminder_minutes),
      countdown: ev.countdown,
      place: ev.location ? { label: ev.location, name: ev.location.split(',')[0], lat: ev.location_lat ?? null, lon: ev.location_lon ?? null } : null,
      notes: ev.notes || '',
      legs: legsOf(ev).map(legToForm),
      recurrence: ev.recurrence || null,
      ical_hidden: ev.ical_hidden || null,
    };
  }
  const day = query.jour || ymd(new Date());
  // Depuis « Créer » : titre et heure lus dans la phrase
  const h0 = /^\d{2}:\d{2}$/.test(query.heure || '') ? query.heure : '09:00';
  const h1 = `${String(Math.min(23, Number(h0.slice(0, 2)) + 1)).padStart(2, '0')}:${h0.slice(3)}`;
  return {
    title: query.titre || '', category_id: '', all_day: false,
    start: `${day}T${h0}`, end: `${day}T${h1}`, startDate: day, endDate: day,
    // Rappel par défaut choisi dans Réglages → Notifications
    reminder: (() => { const p = { ...readLocalPrefs(), ...(getState().profile?.prefs || {}) }; const v = p.notif?.events?.defaultLead; return v == null || v === '' ? '' : String(v); })(),
    countdown: query.rebours === '1', place: null, notes: '', legs: [],
    trip_id: query.voyage || '',
    recurrence: null,
  };
}

/** Répéter : jamais, chaque jour / semaine / mois / an, avec intervalle, jours de la semaine et fin */
const WEEK = [[1, 'L'], [2, 'M'], [3, 'M'], [4, 'J'], [5, 'V'], [6, 'S'], [0, 'D']];
function RepeatField({ value, start, onChange }) {
  const r = value || {};
  const preset = !r.freq ? '' : r.interval > 1 && r.freq === 'weekly' && r.interval === 2 && !r.custom ? 'weekly2' : r.custom ? 'custom' : r.freq;
  const choose = (v) => {
    if (!v) onChange(null);
    else if (v === 'weekly2') onChange({ freq: 'weekly', interval: 2 });
    else if (v === 'custom') onChange({ freq: r.freq || 'weekly', interval: r.interval || 1, byday: r.byday || [new Date(start + 'T12:00').getDay()], custom: true });
    else onChange({ freq: v, interval: 1 });
  };
  const end = r.until ? 'date' : r.count ? 'count' : 'never';
  return (
    <>
      <label className="form-row"><span>Répéter</span>
        <select value={preset} onChange={(e) => choose(e.target.value)}>
          <option value="">Jamais</option>
          <option value="daily">Chaque jour</option>
          <option value="weekly">Chaque semaine</option>
          <option value="weekly2">Toutes les 2 semaines</option>
          <option value="monthly">Chaque mois</option>
          <option value="yearly">Chaque année</option>
          <option value="custom">Personnaliser…</option>
        </select>
      </label>
      {r.freq && r.custom && (
        <div className="repeat-custom">
          <div className="row" style={{ gap: 8 }}>
            <span>Tous les</span>
            <input className="input" type="number" min="1" max="99" value={r.interval || 1} onChange={(e) => onChange({ ...r, interval: Math.max(1, Number(e.target.value) || 1) })} style={{ width: 64 }} aria-label="Intervalle" />
            <select value={r.freq} onChange={(e) => onChange({ ...r, freq: e.target.value })} aria-label="Unité">
              <option value="daily">jours</option><option value="weekly">semaines</option><option value="monthly">mois</option><option value="yearly">ans</option>
            </select>
          </div>
          {r.freq === 'weekly' && (
            <div className="weekday-pick" role="group" aria-label="Jours de la semaine">
              {WEEK.map(([d, l]) => {
                const on = (r.byday || []).includes(d);
                return <button key={d} type="button" aria-pressed={on} aria-label={['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'][d]}
                  onClick={() => { const next = on ? r.byday.filter((x) => x !== d) : [...(r.byday || []), d]; if (next.length) onChange({ ...r, byday: next }); }}>{l}</button>;
              })}
            </div>
          )}
        </div>
      )}
      {r.freq && (
        <div className="form-row"><span>Fin</span>
          <span className="row" style={{ gap: 6 }}>
            <select value={end} onChange={(e) => onChange({ ...r, until: e.target.value === 'date' ? (r.until || start) : null, count: e.target.value === 'count' ? (r.count || 10) : null })} aria-label="Fin de la répétition">
              <option value="never">Jamais</option><option value="date">Le…</option><option value="count">Après…</option>
            </select>
            {end === 'date' && <input type="date" value={r.until} min={start} onChange={(e) => e.target.value && onChange({ ...r, until: e.target.value })} aria-label="Dernière date" />}
            {end === 'count' && <><input className="input" type="number" min="1" max="999" value={r.count} onChange={(e) => onChange({ ...r, count: Math.max(1, Number(e.target.value) || 1) })} style={{ width: 64 }} aria-label="Nombre de fois" /><span className="muted">fois</span></>}
          </span>
        </div>
      )}
    </>
  );
}

export default function EventEditor({ id, query }) {
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const ev = id && id !== 'nouveau' ? events.find((e) => e.id === id) : null;
  const [f, setF] = useState(() => initialForm(ev, query, categories));
  const [newCat, setNewCat] = useState(null);
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const tripEvent = isTripEvent(ev || {});
  const recOk = useStore((s) => s.recurrenceAvailable);
  const hideOk = useStore((s) => s.icalHiddenAvailable);
  const readOnly = !!ev?.calendar_id || tripEvent;
  const cal = ev?.calendar_id ? calendars.find((c) => c.id === ev.calendar_id) : null;

  const mapLegs = useMemo(() => f.legs.map(legFromForm), [f.legs]);
  const hasMore = !!(f.trip_id || f.recurrence?.freq || f.countdown || f.ical_hidden || f.legs.length || f.notes);
  const [more, setMore] = useState(hasMore);
  const isNew = !ev;
  const draft = useDraft('event', isNew && !query.jour && !query.voyage && !query.titre);
  const [restored, setRestored] = useState(false);
  useEffect(() => {
    const d = draft.read();
    if (d?.title) { setF((x) => ({ ...x, ...d })); setRestored(true); }
  }, []);

  if (id && id !== 'nouveau' && !ev) {
    return (
      <main className="screen no-tabs">
        <p className="empty">Cet événement n’existe plus.</p>
        <a className="btn" href={href('/agenda')}>Retour à l’agenda</a>
      </main>
    );
  }

  function changeStart(v) {
    // Garde la même durée quand on déplace le début
    const oldS = new Date(f.start), oldE = new Date(f.end), nS = new Date(v);
    const end = isNaN(nS) ? f.end : toLocalInput(new Date(nS.getTime() + Math.max(oldE - oldS, 0)));
    set({ start: v, end });
  }

  async function save(e) {
    e.preventDefault();
    if (!f.title.trim()) { toast('Donne un nom à l’événement.'); document.querySelector('.q-title')?.focus(); return; }
    const row = {
      title: f.title.trim(),
      category_id: f.category_id || null,
      trip_id: f.trip_id || null,
      all_day: f.all_day,
      reminder_minutes: f.reminder === '' ? null : Number(f.reminder),
      countdown: f.countdown,
      location: f.place?.label || null,
      notes: f.notes.trim() || null,
    };
    // Masqué du lien iCal partagé (033_mes_rib_cartes.sql) : envoyé seulement si utile
    if (f.ical_hidden || ev?.ical_hidden) {
      if (!hideOk) { toast('Pour masquer un événement du lien partagé, lance la migration 033_mes_rib_cartes.sql dans Supabase.'); return; }
      row.ical_hidden = f.ical_hidden || null;
    }
    // Répétition (026_recurrences_icones.sql) : envoyée seulement si utile
    if (f.recurrence || ev?.recurrence) {
      if (!recOk) { toast('Pour répéter un événement, lance la migration 026_recurrences_icones.sql dans Supabase.'); return; }
      row.recurrence = f.recurrence?.freq ? f.recurrence : null;
    }
    if (f.all_day) {
      if (f.endDate < f.startDate) { toast('La fin doit être après le début.'); return; }
      Object.assign(row, { start_date: f.startDate, end_date: f.endDate, starts_at: null, ends_at: null });
    } else {
      const s = new Date(f.start), en = new Date(f.end);
      if (isNaN(s) || isNaN(en)) { toast('Vérifie les dates.'); return; }
      if (en < s) { toast('La fin doit être après le début.'); return; }
      Object.assign(row, { starts_at: s.toISOString(), ends_at: en.toISOString(), start_date: null, end_date: null });
    }
    // colonnes ajoutées par 008_categories_lieu.sql : envoyées seulement si utiles
    if (f.place?.lat != null || ev?.location_lat != null) { row.location_lat = f.place?.lat ?? null; row.location_lon = f.place?.lon ?? null; }

    // Trajets à étapes (aller / retour), horaires indépendants du début et de la fin de l'événement
    const err = legsError(f.legs);
    if (err) { toast(err); return; }
    const legs = f.legs.map(legFromForm);
    const outbound = legs.filter((l) => l.direction === 'aller');
    const main = outbound[0] || legs[0] || null;
    const endLeg = outbound.length ? outbound[outbound.length - 1] : main;
    // Anciennes colonnes remplies avec le trajet principal (widgets, rappels, versions précédentes)
    Object.assign(row, {
      transport_mode: main?.mode || null,
      from_label: main?.from?.label || null, from_lat: main?.from?.lat ?? null, from_lon: main?.from?.lon ?? null,
      to_label: endLeg?.to?.label || null, to_lat: endLeg?.to?.lat ?? null, to_lon: endLeg?.to?.lon ?? null,
    });
    const line = main?.line || null;
    if (line || ev?.transport_line) row.transport_line = line; // 007_listes_prix_ligne.sql
    if (main?.depart_at || endLeg?.arrive_at || ev?.depart_at || ev?.arrive_at) { // 009_horaires_transport.sql
      row.depart_at = main?.depart_at || null;
      row.arrive_at = endLeg?.arrive_at || null;
    }
    const multi = legs.length > 1 || legs.some((l) => l.direction === 'retour');
    if (multi || (legs.length && ev?.legs) || ev?.legs?.length) row.legs = legs.length ? legs : null; // 010_trajets_etapes.sql
    if (ev) await update('events', ev.id, row);
    else { await insert('events', row); try { localStorage.removeItem('ratio-draft-event'); } catch { /* */ } }
    back('/agenda');
  }

  async function del() {
    if (!await ask(ev.recurrence?.freq ? `Supprimer toute la série « ${ev.title} » ?` : `Supprimer « ${ev.title} » ?`)) return;
    await remove('events', ev.id);
    go('/agenda');
  }
  // Une seule occurrence d'une série : elle rejoint les dates exclues
  async function delOne() {
    if (!await ask(`Supprimer « ${ev.title} » du ${query.date.split('-').reverse().join('/')} seulement ?`)) return;
    await update('events', ev.id, { exdates: [...(ev.exdates || []), query.date] });
    go('/agenda');
  }

  const category = categories.find((c) => c.id === f.category_id);
  // Catégorie principale choisie (celle de la sous-catégorie si besoin), puis ses sous-catégories
  const topId = category ? category.parent_id || category.id : '';
  const tops = categories.filter((c) => !c.parent_id).sort((x, y) => x.position - y.position);
  const subs = topId ? categories.filter((c) => c.parent_id === topId).sort((x, y) => x.position - y.position) : [];

  // Horaire : jour + début + durée (la fin suit le début)
  const sDate = f.start.slice(0, 10), sTime = f.start.slice(11, 16);
  const durMin = Math.max(0, Math.round((new Date(f.end) - new Date(f.start)) / 60000)) || 60;
  const setRange = ({ start, duration }) => {
    const s0 = new Date(`${sDate}T${start}`);
    set({ start: `${sDate}T${start}`, end: toLocalInput(new Date(s0.getTime() + duration * 60000)) });
  };
  const setDay = (d) => {
    if (f.all_day) { set({ startDate: d, endDate: d > f.endDate ? d : f.endDate < f.startDate ? d : f.endDate === f.startDate ? d : f.endDate }); return; }
    const s0 = new Date(`${d}T${sTime}`);
    set({ start: `${d}T${sTime}`, end: toLocalInput(new Date(s0.getTime() + durMin * 60000)), startDate: d, endDate: d });
  };
  const multiTimed = !f.all_day && durMin >= 1440;
  const reminderLabel = REMINDERS.find((r) => r.v === f.reminder)?.l || 'Aucun';
  function close() {
    if (isNew && !readOnly && f.title.trim()) { draft.save(f); toast('Brouillon gardé : il sera repris au prochain événement.'); }
    back('/agenda');
  }
  const repeatLabel = !f.recurrence?.freq ? null : { daily: 'Chaque jour', weekly: f.recurrence.interval === 2 ? 'Toutes les 2 semaines' : 'Chaque semaine', monthly: 'Chaque mois', yearly: 'Chaque année' }[f.recurrence.freq];
  const moreHint = ['répéter', 'voyage', 'transport', 'compte à rebours', 'notes'].join(', ');

  return (
    <form className="screen no-tabs q-screen" onSubmit={save} style={{ gap: 18 }}>
      <header className="q-head">
        <button type="button" className="q-x" aria-label={readOnly ? 'Retour' : 'Fermer'} onClick={close}><Icon name={readOnly ? 'back' : 'close'} size={18} /></button>
        <b>{ev ? (readOnly ? 'Événement' : 'Modifier l’événement') : 'Nouvel événement'}</b>
        <span />
      </header>

      {readOnly && !tripEvent && (
        <p className="banner">Cet événement vient du calendrier abonné « {cal?.name || 'sans nom'} » : il se modifie à la source.</p>
      )}
      {tripEvent && (
        <p className="banner">Ce voyage s’affiche automatiquement dans l’agenda : modifie-le depuis <a className="link" href={href('/voyage/' + ev.trip_id)}>la page du voyage</a>.</p>
      )}
      {restored && (
        <div className="q-draft"><span>Brouillon repris.</span><button type="button" className="link" onClick={() => { draft.clear(); setF(initialForm(null, query, categories)); setRestored(false); }}>Effacer</button></div>
      )}

      <label>
        <span className="sr-only">Titre</span>
        <AutoText className="q-title" value={f.title} placeholder="Nom de l’événement" readOnly={readOnly} onChange={(e) => set({ title: e.target.value })} autoFocus={!ev} enterKeyHint="done"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
      </label>
      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 18, minWidth: 0 }}>
        <section className="q-sec">
          <div className="between"><span className="q-lab">Quand</span><Toggle label="Toute la journée" checked={f.all_day} onChange={(v) => set({ all_day: v, ...(v ? { startDate: sDate, endDate: multiTimed ? f.end.slice(0, 10) : sDate } : {}) })} /></div>
          <DateChips label="Jour" value={f.all_day ? f.startDate : sDate} onChange={setDay} />
          {f.all_day ? (
            <div className="q-group">
              <Fold icon="calendar" label="Jusqu’au" value={f.endDate === f.startDate ? 'Même jour' : frDate(f.endDate)} defaultOpen={f.endDate !== f.startDate}>
                <input type="date" className="input" value={f.endDate} min={f.startDate} onChange={(e) => e.target.value && set({ endDate: e.target.value })} aria-label="Dernier jour" />
              </Fold>
            </div>
          ) : multiTimed ? (
            <div className="card-rows">
              <div className="form-row"><span>Début</span><DateTimeField label="Début" value={f.start} onChange={changeStart} /></div>
              <div className="form-row"><span>Fin</span><DateTimeField label="Fin" value={f.end} min={f.start} onChange={(v) => set({ end: v })} /></div>
            </div>
          ) : (
            <TimeRange start={sTime} duration={durMin} onChange={setRange} durations={[30, 60, 90, 120, 180]} />
          )}
          {!f.all_day && !multiTimed && (
            <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={() => set({ end: toLocalInput(new Date(new Date(f.start).getTime() + 1440 * 60000)) })}>Se termine un autre jour</button>
          )}
        </section>

        <div className="q-group">
          <Fold icon="layers" label="Catégorie" value={category ? <><span className="dot" style={{ width: 9, height: 9, background: category.color }} />{category.name}</> : 'Aucune'}>
            <div className="chips" role="radiogroup" aria-label="Catégorie" style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
              <button type="button" role="radio" aria-checked={!f.category_id} aria-pressed={!f.category_id} onClick={() => set({ category_id: '' })}>Aucune</button>
              {tops.map((c) => {
                const on = topId === c.id;
                return (
                  <button type="button" key={c.id} role="radio" aria-checked={on} aria-pressed={on} onClick={() => set({ category_id: c.id })}
                    style={on ? { background: c.color, color: inkFor(c.color), borderColor: 'transparent' } : undefined}>
                    <span aria-hidden="true" className="dot" style={{ width: 9, height: 9, background: c.color, marginRight: 6, display: on ? 'none' : 'inline-block' }} />
                    {c.name}
                  </button>
                );
              })}
              <button type="button" className="chip-add" onClick={() => setNewCat({ parent: null })}><Icon name="plus" size={14} stroke={2.6} />Nouvelle</button>
            </div>
            {topId && (
              <div className="sub-chips chips" role="radiogroup" aria-label={`Sous-catégorie de ${categories.find((c) => c.id === topId)?.name}`} style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
{subs.length > 0 && (<button type="button" role="radio" aria-checked={f.category_id === topId} aria-pressed={f.category_id === topId} onClick={() => set({ category_id: topId })}>Aucune</button>)}
                {subs.map((c) => {
                  const on = f.category_id === c.id;
                  return (
                    <button type="button" key={c.id} role="radio" aria-checked={on} aria-pressed={on} onClick={() => set({ category_id: c.id })}
                      style={on ? { background: c.color, color: inkFor(c.color), borderColor: 'transparent' } : undefined}>
                      <span aria-hidden="true" className="dot" style={{ width: 8, height: 8, background: c.color, marginRight: 6, display: on ? 'none' : 'inline-block' }} />
                      {c.name}
                    </button>
                  );
                })}
                <button type="button" className="chip-add" onClick={() => setNewCat({ parent: topId })}><Icon name="plus" size={14} stroke={2.6} />Sous-catégorie</button>
              </div>
            )}
          </Fold>
          {newCat && <NewCategorySheet parent={categories.find((c) => c.id === newCat.parent) || null} onClose={() => setNewCat(null)} onDone={(c) => { setNewCat(null); set({ category_id: c.id }); }} />}
          <div style={{ padding: '0 14px' }}>
            <PlaceInput label="Lieu" value={f.place} allowFreeText placeholder="Adresse, lieu, ou un simple texte"
              onPick={(p) => set({ place: p })} onClear={() => set({ place: null })} />
          </div>
          <Fold icon="M6 16V11a6 6 0 0 1 12 0v5l1.5 2h-15zM10 20.5a2 2 0 0 0 4 0" label="Rappel" value={reminderLabel}>
            <div className="q-chips" role="radiogroup" aria-label="Rappel">
              {REMINDERS.map((r) => <button key={r.v} type="button" role="radio" aria-checked={f.reminder === r.v} className={f.reminder === r.v ? 'on' : ''} onClick={() => set({ reminder: r.v })}>{r.l}</button>)}
            </div>
          </Fold>
        </div>
        {f.place?.lat != null && !f.legs.length && <div className="rounded-map"><RouteMap from={null} to={f.place} /></div>}

        <More open={more} onToggle={() => setMore(!more)} hint={moreHint} />
        {more && <>
        <div className="card-rows">
          {(trips.length > 0 || f.trip_id) && (
            <div className="form-row">
              <span>Voyage</span>
              <select aria-label="Voyage" value={f.trip_id} onChange={(e) => set({ trip_id: e.target.value })}>
                <option value="">Aucun</option>
                {trips.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          )}
          <RepeatField value={f.recurrence} start={f.all_day ? f.startDate : f.start.slice(0, 10)} onChange={(r) => set({ recurrence: r })} />
          <Toggle label="Compte à rebours sur l’accueil" checked={f.countdown} onChange={(v) => set({ countdown: v })} />
          <Toggle label="Masquer du lien iCal partagé" checked={!!f.ical_hidden} onChange={(v) => set({ ical_hidden: v ? 'masque' : null })} />
          {f.ical_hidden && (
            <div className="stack" style={{ gap: 6, padding: '4px 0 12px' }}>
              <div className="segmented light" role="radiogroup" aria-label="Dans le lien partagé">
                {[['masque', 'Absent'], ['occupe', 'Juste « Occupé »']].map(([id, l]) => (
                  <button key={id} type="button" role="radio" aria-checked={f.ical_hidden === id} onClick={() => set({ ical_hidden: id })}>{l}</button>
                ))}
              </div>
              <span className="muted small">{f.ical_hidden === 'masque'
                ? 'Les personnes qui ont ton lien ne voient pas cet événement. Il reste dans ton agenda Ratio.'
                : 'Elles voient le créneau, nommé « Occupé », sans titre, lieu ni notes.'}</span>
            </div>
          )}
        </div>
        <LegsEditor legs={f.legs} onChange={(legs) => set({ legs })} />
        {mapLegs.some((l) => l.from?.lat != null || l.to?.lat != null) && (
          <div className="rounded-map"><RouteMap legs={mapLegs} /></div>
        )}
        <label className="field"><span className="q-lab">Notes</span>
          <textarea className="input" value={f.notes} placeholder="Code d’entrée, choses à apporter…" rows={3} onChange={(e) => set({ notes: e.target.value })} />
        </label>
        </>}
        {!more && repeatLabel && <p className="muted small" style={{ margin: '-10px 0 0', textAlign: 'center' }}>Se répète : {repeatLabel.toLowerCase()}</p>}
      </fieldset>

      {ev && !readOnly && ev.recurrence?.freq && query.date && query.date !== (ev.all_day ? ev.start_date : ymd(new Date(ev.starts_at))) && (
        <button type="button" className="q-danger" onClick={delOne}><Icon name="trash" size={18} />Supprimer cette date seulement</button>
      )}
      {ev && !readOnly && (
        <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={18} />{ev.recurrence?.freq ? 'Supprimer toute la série' : 'Supprimer l’événement'}</button>
      )}
      {!readOnly && <Foot label={ev ? 'Enregistrer les modifications' : 'Ajouter l’événement'} missing={!f.title.trim() ? 'Donne un nom à l’événement pour l’ajouter.' : null} />}
    </form>
  );
}

/** Créer une catégorie (ou une sous-catégorie) sans quitter l'événement */
function NewCategorySheet({ parent, onClose, onDone }) {
  const categories = useStore((s) => s.categories);
  const siblings = categories.filter((c) => (c.parent_id || null) === (parent?.id || null));
  const [name, setName] = useState('');
  const [color, setColor] = useState(parent ? shadeOf(parent.color, siblings.length) : '#C76B86');
  const title = parent ? `Sous-catégorie de ${parent.name}` : 'Nouvelle catégorie';
  async function save() {
    if (!name.trim()) return;
    const row = { name: name.trim(), color, position: siblings.length, ...(parent ? { parent_id: parent.id } : {}) };
    const c = await insert('categories', row);
    onDone(c);
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span style={{ width: 44 }} /></div>
        <NameLook label="Nom" value={name} onName={setName} autoFocus placeholder={parent ? 'Réunions, sport…' : 'Travail, amis, santé…'}
          allowIcon={false} color={color} onLook={(p) => p.color && setColor(p.color)} inputProps={{ onKeyDown: (e) => e.key === 'Enter' && save() }} />
        <div className="q-foot">
          <button type="button" className="btn primary block q-main" disabled={!name.trim()} onClick={save}>{name.trim() ? 'Créer et choisir' : 'Donne un nom pour créer'}</button>
        </div>
      </div>
    </Sheet>
  );
}
