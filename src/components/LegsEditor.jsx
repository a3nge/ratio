import { TRANSPORTS, distanceKm, estimateDuration, minutesLabel } from '../lib/events.js';
import { toLocalInput } from '../lib/dates.js';
import { TimeField, DateTimeField } from './TimeField.jsx';
import { haptic } from '../lib/haptics.js';
import { useRef } from 'react';
import { Icon, DragHandle } from './ui.jsx';
import { useDragSort } from '../lib/dragSort.js';
import PlaceInput from './PlaceInput.jsx';
import { useRouteTime } from '../lib/routes.js';

const DIRS = [
  { id: 'aller', label: 'Trajet aller' },
  { id: 'retour', label: 'Trajet retour' },
];
const newId = () => 'l' + Math.random().toString(36).slice(2, 9);
const hasLine = (mode) => mode === 'bus' || mode === 'car';

/** Étape stockée → étape du formulaire (heures au format des champs datetime-local) */
export const legToForm = (l) => ({
  id: l.id || newId(), direction: l.direction === 'retour' ? 'retour' : 'aller', mode: l.mode || 'train', line: l.line || '',
  depart: l.depart_at ? toLocalInput(new Date(l.depart_at)) : '', arrive: l.arrive_at ? toLocalInput(new Date(l.arrive_at)) : '',
  from: l.from?.label ? l.from : null, to: l.to?.label ? l.to : null,
});
/** Étape du formulaire → étape stockée */
export const legFromForm = (l) => {
  const iso = (v) => { const d = v ? new Date(v) : null; return d && !isNaN(d) ? d.toISOString() : null; };
  const place = (p) => (p?.label ? { label: p.label, lat: p.lat ?? null, lon: p.lon ?? null } : null);
  return { id: l.id, direction: l.direction, mode: l.mode, line: hasLine(l.mode) ? l.line.trim() : '', depart_at: iso(l.depart), arrive_at: iso(l.arrive), from: place(l.from), to: place(l.to) };
};

/** Minutes entre l'arrivée d'une étape et le départ de la suivante */
const gapMinutes = (a, b) => (a.arrive && b.depart ? Math.round((new Date(b.depart) - new Date(a.arrive)) / 60000) : null);

function ModePicker({ value, onPick, label }) {
  return (
    <div className="transports compact" role="radiogroup" aria-label={label}>
      {TRANSPORTS.map((t) => (
        <button key={t.id} type="button" role="radio" aria-checked={value === t.id} onClick={() => onPick(t.id)}>
          <Icon name={t.d} size={18} stroke={1.7} />
          {t.label}
        </button>
      ))}
    </div>
  );
}

function LegCard({ leg, index, total, onChange, onRemove, dnd, box }) {
  const set = (patch) => onChange({ ...leg, ...patch });
  const km = leg.from?.lat != null && leg.to?.lat != null ? distanceKm(leg.from, leg.to) : null;
  const dirName = leg.direction === 'retour' ? 'retour' : 'aller';
  const route = useRouteTime(leg.mode, leg.from, leg.to, leg.depart);
  const g = route.v;
  const arriveAt = g && leg.depart ? toLocalInput(new Date(new Date(leg.depart).getTime() + g.minutes * 60000)) : null;
  return (
    <div className="leg-card" aria-label={`Étape ${index + 1} du trajet ${dirName}`} role="group">
      <div className="leg-card-head">
        <span className="leg-num">{index + 1}</span>
        <b className="grow">Étape {index + 1}</b>
        <button type="button" className="icon-btn sm" aria-label={`Retirer l’étape ${index + 1}`} onClick={onRemove}><Icon name="trash" size={16} /></button>
        {total > 1 && <DragHandle dnd={dnd} id={leg.id} box={box} label={`l’étape ${index + 1}`} />}
      </div>
      <ModePicker value={leg.mode} label={`Moyen de transport de l’étape ${index + 1}`} onPick={(mode) => set({ mode })} />
      <div style={{ padding: '0 14px' }}>
        {hasLine(leg.mode) && (
          <label className="place-search" style={{ borderBottom: '1px solid var(--line-soft)' }}>
            <span className="place-tag">Ligne</span>
            <input value={leg.line} onChange={(e) => set({ line: e.target.value })}
              placeholder={leg.mode === 'bus' ? 'Bus 38, ligne 2…' : 'FlixBus N 123, BlaBlaCar Bus…'} />
          </label>
        )}
        <label className="place-search">
          <span className="place-tag">Départ</span>
          <DateTimeField label={`Départ de l’étape ${index + 1}`} value={leg.depart}
            onChange={(v) => set({ depart: v, arrive: leg.arrive && v > leg.arrive ? '' : leg.arrive })} />
        </label>
        <PlaceInput label="De" value={leg.from} onPick={(p) => set({ from: p })} onClear={() => set({ from: null })} />
        <label className="place-search" style={{ borderTop: '1px solid var(--line-soft)' }}>
          <span className="place-tag">Arrivée</span>
          <DateTimeField label={`Arrivée de l’étape ${index + 1}`} value={leg.arrive || (leg.depart ? leg.depart : '')} min={leg.depart || undefined}
            onChange={(v) => set({ arrive: v })} />
        </label>
        <PlaceInput label="À" value={leg.to} onPick={(p) => set({ to: p })} onClear={() => set({ to: null })} />
      </div>
      {km != null && (
        <div className="leg-time" style={{ borderTop: '1px solid var(--line-soft)' }}>
          {g ? (
            <p className="small" style={{ margin: 0 }}>
              <b>{minutesLabel(g.minutes)}</b> {g.traffic ? 'avec la circulation prévue' : leg.mode === 'pied' ? 'à pied' : leg.mode === 'velo' ? 'à vélo' : leg.mode === 'voiture' ? 'en voiture' : 'en transports en commun'}
              {g.km ? ` · ${g.km.toLocaleString('fr-FR')} km` : ''} <span className="muted">· Google Maps</span>
            </p>
          ) : (
            <p className="small muted" style={{ margin: 0 }}>
              ≈ {Math.round(km).toLocaleString('fr-FR')} km à vol d’oiseau · durée estimée {estimateDuration(leg.mode, km)}{route.loading ? ' · calcul Google Maps…' : ''}
            </p>
          )}
          {arriveAt && arriveAt !== leg.arrive && (
            <button type="button" className="btn sm" onClick={() => { haptic(); set({ arrive: arriveAt }); }}>
              Arrivée à {arriveAt.slice(11, 16)}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Trajets à étapes : un bloc « Trajet aller » et un bloc « Trajet retour »,
 * chacun avec autant d'étapes (moyens de transport) que nécessaire.
 */
export default function LegsEditor({ legs, onChange }) {
  const byDir = (d) => legs.filter((l) => l.direction === d);

  function setDir(d, list) {
    const other = legs.filter((l) => l.direction !== d);
    onChange(d === 'aller' ? [...list, ...other] : [...other, ...list]);
  }

  function add(d, mode) {
    haptic();
    const list = byDir(d);
    const prev = list[list.length - 1];
    // La nouvelle étape part de là où la précédente arrive
    let from = prev?.to || null;
    if (!prev && d === 'retour') {
      const aller = byDir('aller');
      from = aller[aller.length - 1]?.to || null;
    }
    setDir(d, [...list, { id: newId(), direction: d, mode, line: '', depart: '', arrive: '', from, to: null }]);
  }

  function reverseOutbound() {
    haptic();
    const aller = byDir('aller');
    setDir('retour', [...aller].reverse().map((l) => ({ id: newId(), direction: 'retour', mode: l.mode, line: l.line, depart: '', arrive: '', from: l.to, to: l.from })));
  }

  const boxes = useRef({});
  const dnd = useDragSort((ids) => {
    const d = legs.find((l) => l.id === ids[0])?.direction;
    if (d) setDir(d, ids.map((id) => legs.find((l) => l.id === id)).filter(Boolean));
  });
  return (
    <section className="stack" style={{ gap: 14 }}>
      <h2 className="caps">Transport</h2>
      {DIRS.map((d) => {
        const list = byDir(d.id);
        const first = list[0], last = list[list.length - 1];
        const total = first?.depart && last?.arrive ? Math.round((new Date(last.arrive) - new Date(first.depart)) / 60000) : null;
        return (
          <div key={d.id} className="legs-block" role="group" aria-label={d.label}>
            <div className="between" style={{ alignItems: 'baseline' }}>
              <h3 className="legs-title"><span className={`dir-dot ${d.id}`} aria-hidden="true" />{d.label}</h3>
              {list.length > 0 && (
                <span className="muted small">
                  {list.length} étape{list.length > 1 ? 's' : ''}{total > 0 ? ` · ${minutesLabel(total)}` : ''}
                </span>
              )}
            </div>
            <div className="stack" style={{ gap: 8 }} ref={(el) => { boxes.current[d.id] = el; }}>
            {list.map((l, i) => (
              <div key={l.id} data-id={l.id} className="drag-row plain stack" style={{ gap: 8 }}>
                {i > 0 && (() => {
                  const gap = gapMinutes(list[i - 1], l);
                  return (
                    <p className={`connection${gap != null && gap < 0 ? ' bad' : ''}`}>
                      {gap == null ? 'Correspondance' : gap < 0 ? 'Départ avant l’arrivée de l’étape précédente' : `Correspondance · ${minutesLabel(gap)}`}
                    </p>
                  );
                })()}
                <LegCard leg={l} index={i} total={list.length}
                  onChange={(nl) => setDir(d.id, list.map((x) => (x.id === l.id ? nl : x)))}
                  onRemove={() => setDir(d.id, list.filter((x) => x.id !== l.id))}
                  dnd={dnd} box={() => boxes.current[d.id]} />
              </div>
            ))}
            </div>
            <div className="add-leg">
              <span className="small muted">{list.length ? 'Ajouter une étape :' : d.id === 'aller' ? 'Comment y vas-tu ?' : 'Comment rentres-tu ?'}</span>
              <ModePicker value={null} label={`Ajouter une étape au ${d.label.toLowerCase()}`} onPick={(mode) => add(d.id, mode)} />
              {d.id === 'retour' && !list.length && byDir('aller').length > 0 && (
                <button type="button" className="btn block" onClick={reverseOutbound}>
                  <Icon name="M7 7h11l-3-3M17 17H6l3 3" size={18} />Reprendre l’aller à l’envers
                </button>
              )}
            </div>
          </div>
        );
      })}
    </section>
  );
}

/** Vérifie les heures ; renvoie un message d'erreur ou null */
export function legsError(legs) {
  for (const d of ['aller', 'retour']) {
    const list = legs.filter((l) => l.direction === d);
    for (let i = 0; i < list.length; i++) {
      const l = list[i];
      if (l.depart && l.arrive && new Date(l.arrive) < new Date(l.depart)) return `Trajet ${d}, étape ${i + 1} : l’arrivée doit être après le départ.`;
    }
  }
  return null;
}
