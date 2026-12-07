import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { go, back, href } from '../lib/router.js';
import { ymd, toLocalInput } from '../lib/dates.js';
import { isTripEvent, legsOf } from '../lib/events.js';
import LegsEditor, { legToForm, legFromForm, legsError } from '../components/LegsEditor.jsx';
import { inkFor } from '../lib/colors.js';
import { Icon, Toggle } from '../components/ui.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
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
    };
  }
  const day = query.jour || ymd(new Date());
  return {
    title: '', category_id: '', all_day: false,
    start: `${day}T09:00`, end: `${day}T10:00`, startDate: day, endDate: day,
    reminder: '', countdown: query.rebours === '1', place: null, notes: '', legs: [],
    trip_id: query.voyage || '',
  };
}

export default function EventEditor({ id, query }) {
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const ev = id && id !== 'nouveau' ? events.find((e) => e.id === id) : null;
  const [f, setF] = useState(() => initialForm(ev, query, categories));
  const set = (patch) => setF((x) => ({ ...x, ...patch }));
  const tripEvent = isTripEvent(ev || {});
  const readOnly = !!ev?.calendar_id || tripEvent;
  const cal = ev?.calendar_id ? calendars.find((c) => c.id === ev.calendar_id) : null;

  const mapLegs = useMemo(() => f.legs.map(legFromForm), [f.legs]);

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
    if (!f.title.trim()) { toast('Donne un titre à l’événement.'); return; }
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
    else await insert('events', row);
    back('/agenda');
  }

  async function del() {
    if (!window.confirm(`Supprimer « ${ev.title} » ?`)) return;
    await remove('events', ev.id);
    go('/agenda');
  }

  const category = categories.find((c) => c.id === f.category_id);
  // Catégorie principale choisie (celle de la sous-catégorie si besoin), puis ses sous-catégories
  const topId = category ? category.parent_id || category.id : '';
  const tops = categories.filter((c) => !c.parent_id).sort((x, y) => x.position - y.position);
  const subs = topId ? categories.filter((c) => c.parent_id === topId).sort((x, y) => x.position - y.position) : [];

  return (
    <form className="screen no-tabs" onSubmit={save} style={{ gap: 14 }}>
      <header className="between">
        <button type="button" className="link" style={{ color: 'var(--muted)', fontSize: 15, minHeight: 44 }} onClick={() => back('/agenda')}>{readOnly ? 'Retour' : 'Annuler'}</button>
        <span style={{ fontWeight: 600 }}>{ev ? 'Événement' : 'Nouvel événement'}</span>
        {readOnly ? <span style={{ width: 60 }} /> : <button className="btn primary" style={{ height: 40 }}>Enregistrer</button>}
      </header>

      {readOnly && !tripEvent && (
        <p className="banner">Cet événement vient du calendrier abonné « {cal?.name || 'sans nom'} » : il se modifie à la source.</p>
      )}
      {tripEvent && (
        <p className="banner">Ce voyage s’affiche automatiquement dans l’agenda : modifie-le depuis <a className="link" href={href('/voyage/' + ev.trip_id)}>la page du voyage</a>.</p>
      )}

      <label>
        <span className="sr-only">Titre</span>
        <input className="title-input" value={f.title} placeholder="Titre" readOnly={readOnly} onChange={(e) => set({ title: e.target.value })} autoFocus={!ev} />
      </label>

      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
        <div className="card-rows">
          <div className="field" style={{ padding: '12px 0' }}>
            <span className="field-label">Catégorie</span>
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
            </div>
            {subs.length > 0 && (
              <div className="sub-chips chips" role="radiogroup" aria-label={`Sous-catégorie de ${categories.find((c) => c.id === topId)?.name}`} style={{ marginRight: 0, paddingRight: 0 }}>
                <button type="button" role="radio" aria-checked={f.category_id === topId} aria-pressed={f.category_id === topId} onClick={() => set({ category_id: topId })}>Aucune</button>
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
              </div>
            )}
          </div>
          {(trips.length > 0 || f.trip_id) && (
            <div className="form-row">
              <span>Voyage</span>
              <select aria-label="Voyage" value={f.trip_id} onChange={(e) => set({ trip_id: e.target.value })}>
                <option value="">Aucun</option>
                {trips.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
              </select>
            </div>
          )}
          <Toggle label="Toute la journée" checked={f.all_day} onChange={(v) => set({ all_day: v })} />
          {f.all_day ? (
            <>
              <label className="form-row"><span>Début</span>
                <input type="date" value={f.startDate} onChange={(e) => set({ startDate: e.target.value, endDate: e.target.value > f.endDate ? e.target.value : f.endDate })} /></label>
              <label className="form-row"><span>Fin</span>
                <input type="date" value={f.endDate} min={f.startDate} onChange={(e) => set({ endDate: e.target.value })} /></label>
            </>
          ) : (
            <>
              <label className="form-row"><span>Début</span>
                <input type="datetime-local" value={f.start} onChange={(e) => changeStart(e.target.value)} /></label>
              <label className="form-row"><span>Fin</span>
                <input type="datetime-local" value={f.end} min={f.start} onChange={(e) => set({ end: e.target.value })} /></label>
            </>
          )}
          <label className="form-row"><span>Rappel</span>
            <select value={f.reminder} onChange={(e) => set({ reminder: e.target.value })}>
              {REMINDERS.map((r) => <option key={r.v} value={r.v}>{r.l}</option>)}
            </select>
          </label>
          <Toggle label="Compte à rebours sur l’accueil" checked={f.countdown} onChange={(v) => set({ countdown: v })} />
        </div>

        <LegsEditor legs={f.legs} onChange={(legs) => set({ legs })} />
        {mapLegs.some((l) => l.from?.lat != null || l.to?.lat != null) && (
          <div className="rounded-map"><RouteMap legs={mapLegs} /></div>
        )}

        <div className="card-rows">
          <PlaceInput label="Lieu" value={f.place} allowFreeText placeholder="Adresse, lieu, ou un simple texte"
            onPick={(p) => set({ place: p })} onClear={() => set({ place: null })} />
          {f.place?.lat != null && !f.legs.length && <div style={{ margin: '0 -14px' }}><RouteMap from={null} to={f.place} /></div>}
          <label style={{ display: 'block', padding: '10px 0' }}>
            <span className="sr-only">Notes</span>
            <textarea value={f.notes} placeholder="Notes" rows={3} onChange={(e) => set({ notes: e.target.value })}
              style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', resize: 'vertical', fontSize: 15 }} />
          </label>
        </div>
      </fieldset>

      {ev && !readOnly && (
        <button type="button" className="btn danger block" onClick={del}><Icon name="trash" size={18} />Supprimer l’événement</button>
      )}
    </form>
  );
}

