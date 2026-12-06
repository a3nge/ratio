import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { go, back, href } from '../lib/router.js';
import { ymd, toLocalInput } from '../lib/dates.js';
import { TRANSPORTS, distanceKm, estimateDuration } from '../lib/events.js';
import { inkFor } from '../lib/colors.js';
import { Icon, Toggle } from '../components/ui.jsx';
import PlaceInput from '../components/PlaceInput.jsx';
import RouteMap from '../components/RouteMap.jsx';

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
      location: ev.location || '',
      notes: ev.notes || '',
      mode: ev.transport_mode || '',
      from: ev.from_lat != null ? { label: ev.from_label, lat: ev.from_lat, lon: ev.from_lon } : ev.from_label ? { label: ev.from_label } : null,
      to: ev.to_lat != null ? { label: ev.to_label, lat: ev.to_lat, lon: ev.to_lon } : ev.to_label ? { label: ev.to_label } : null,
      trip_id: ev.trip_id || '',
      line: ev.transport_line || '',
    };
  }
  const day = query.jour || ymd(new Date());
  return {
    title: '', category_id: (query.voyage && categories.find((c) => c.name.toLowerCase() === 'voyage')?.id) || categories[0]?.id || '', all_day: false,
    start: `${day}T09:00`, end: `${day}T10:00`, startDate: day, endDate: day,
    reminder: '', countdown: query.rebours === '1', location: '', notes: '', mode: '', from: null, to: null,
    trip_id: query.voyage || '',
    line: '',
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
  const readOnly = !!ev?.calendar_id;
  const cal = ev?.calendar_id ? calendars.find((c) => c.id === ev.calendar_id) : null;

  const km = useMemo(() => (f.from?.lat != null && f.to?.lat != null ? distanceKm(f.from, f.to) : null), [f.from, f.to]);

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
      location: f.location.trim() || null,
      notes: f.notes.trim() || null,
      transport_mode: f.mode || null,
      from_label: f.mode ? f.from?.label || null : null,
      from_lat: f.mode ? f.from?.lat ?? null : null,
      from_lon: f.mode ? f.from?.lon ?? null : null,
      to_label: f.mode ? f.to?.label || null : null,
      to_lat: f.mode ? f.to?.lat ?? null : null,
      to_lon: f.mode ? f.to?.lon ?? null : null,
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
    const line = (f.mode === 'bus' || f.mode === 'car') && f.line.trim() ? f.line.trim() : null;
    if (line || ev?.transport_line) row.transport_line = line; // colonne ajoutée par 007_listes_prix_ligne.sql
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

  return (
    <form className="screen no-tabs" onSubmit={save} style={{ gap: 14 }}>
      <header className="between">
        <button type="button" className="link" style={{ color: 'var(--muted)', fontSize: 15, minHeight: 44 }} onClick={() => back('/agenda')}>{readOnly ? 'Retour' : 'Annuler'}</button>
        <span style={{ fontWeight: 600 }}>{ev ? 'Événement' : 'Nouvel événement'}</span>
        {readOnly ? <span style={{ width: 60 }} /> : <button className="btn primary" style={{ height: 40 }}>Enregistrer</button>}
      </header>

      {readOnly && (
        <p className="banner">Cet événement vient du calendrier abonné « {cal?.name || 'sans nom'} » : il se modifie à la source.</p>
      )}

      <label>
        <span className="sr-only">Titre</span>
        <input className="title-input" value={f.title} placeholder="Titre" readOnly={readOnly} onChange={(e) => set({ title: e.target.value })} autoFocus={!ev} />
      </label>

      <fieldset disabled={readOnly} style={{ border: 0, padding: 0, margin: 0, display: 'flex', flexDirection: 'column', gap: 14, minWidth: 0 }}>
        <div className="card-rows">
          <div className="form-row">
            <span>Catégorie</span>
            <select aria-label="Catégorie" value={f.category_id} onChange={(e) => set({ category_id: e.target.value })}
              style={category ? { background: category.color, color: inkFor(category.color), fontWeight: 600 } : undefined}>
              <option value="">Aucune</option>
              {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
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

        <section className="stack" style={{ gap: 8 }}>
          <h2 className="caps">Transport</h2>
          <div className="transports" role="radiogroup" aria-label="Mode de transport">
            {TRANSPORTS.map((t) => (
              <button key={t.id} type="button" role="radio" aria-checked={f.mode === t.id} onClick={() => set({ mode: f.mode === t.id ? '' : t.id })}>
                <Icon name={t.d} size={22} stroke={1.7} />
                {t.label}
              </button>
            ))}
          </div>
          {f.mode && (
            <div style={{ background: 'var(--surface)', borderRadius: 18 }}>
              <div style={{ padding: '0 14px' }}>
                {(f.mode === 'bus' || f.mode === 'car') && (
                  <>
                    <label className="place-search">
                      <span className="place-tag">Ligne</span>
                      <input value={f.line} onChange={(e) => set({ line: e.target.value })}
                        placeholder={f.mode === 'bus' ? 'Bus 38, ligne 2…' : 'FlixBus N 123, BlaBlaCar Bus…'} />
                    </label>
                    <div style={{ borderTop: '1px solid var(--line-soft)' }} />
                  </>
                )}
                <PlaceInput label="Départ" value={f.from} onPick={(p) => set({ from: p })} onClear={() => set({ from: null })} />
                <div style={{ borderTop: '1px solid var(--line-soft)' }} />
                <PlaceInput label="Arrivée" value={f.to} onPick={(p) => set({ to: p })} onClear={() => set({ to: null })} />
              </div>
              {km != null && (
                <p className="small" style={{ margin: 0, padding: '8px 14px', borderTop: '1px solid var(--line-soft)' }}>
                  ≈ {Math.round(km).toLocaleString('fr-FR')} km à vol d’oiseau · durée estimée {estimateDuration(f.mode, km)}
                </p>
              )}
              <RouteMap from={f.from} to={f.to} />
            </div>
          )}
        </section>

        <div className="card-rows">
          <label className="form-row" style={{ gap: 10 }}>
            <span style={{ display: 'flex', color: 'var(--muted)' }}><Icon name="pin" size={20} /></span>
            <input className="grow" value={f.location} placeholder="Lieu" onChange={(e) => set({ location: e.target.value })}
              style={{ border: 'none', background: 'transparent', outline: 'none', height: 44, fontSize: 15 }} />
          </label>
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

