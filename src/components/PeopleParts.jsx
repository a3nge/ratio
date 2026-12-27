/* Ratio — Outils d'autiste : éléments partagés (visage, source, champs, carte d'une personne) */
import { useState } from 'react';
import { usePrefs } from '../lib/prefs.js';
import { avatarUri } from '../lib/avatars.js';
import { SOURCES, sourceOf, shortDate, CARD_OPTIONS, cardOf } from '../lib/people.js';
import { Icon } from './ui.jsx';

export const avatarStyleOf = (prefs) => prefs?.peopleAvatarStyle || 'avataaars';
export function PersonFace({ person, size = 48, round = false, ring }) {
  const prefs = usePrefs();
  const style = avatarStyleOf(prefs);
  const photo = person?.use_photo && person?.photo;
  return (
    <span className={'pp-face' + (round ? ' round' : '')} style={{ width: size, height: size, ...(ring ? { boxShadow: `0 0 0 2px ${ring}` } : {}) }} aria-hidden="true">
      <img src={photo || avatarUri(person, style)} alt="" width={size} height={size} draggable="false" />
    </span>
  );
}

export function SourcePill({ val }) {
  const s = sourceOf(val?.src);
  if (!s) return null;
  return <span className="pp-src" style={{ '--c': s.color }}>{s.label}{val.at ? ` · ${shortDate(val.at)}` : ''}</span>;
}
/** Choix de la source : Dit, Observé, Supposé */
export function SourcePicker({ value, onChange, compact }) {
  return (
    <div className={'pp-srcpick' + (compact ? ' compact' : '')} role="radiogroup" aria-label="Source de l’information">
      {SOURCES.map((s) => (
        <button key={s.id} type="button" role="radio" aria-checked={value === s.id} style={{ '--c': s.color }} onClick={() => onChange(value === s.id ? null : s.id)}>{compact ? s.label : s.long}</button>
      ))}
    </div>
  );
}

/** Saisie d'une valeur selon le genre de champ */
export function FieldInput({ f, value, onChange, autoFocus }) {
  const [other, setOther] = useState(f.kind === 'choice' && value && !(f.options || []).includes(value));
  if (f.kind === 'long') return <textarea className="input pp-area" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={f.ph || ''} aria-label={f.label} rows={4} autoFocus={autoFocus} />;
  if (f.kind === 'number') {
    return (
      <span className="price-input pp-num"><input className="input" type="text" inputMode="decimal" value={value ?? ''} onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))} aria-label={f.label} autoFocus={autoFocus} />{f.unit && <span aria-hidden="true">{f.unit}</span>}</span>
    );
  }
  if (f.kind === 'date') return <input className="input" type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={f.label} />;
  if (f.kind === 'choice') {
    return (
      <div className="stack" style={{ gap: 8 }}>
        <div className="q-chips" role="radiogroup" aria-label={f.label}>
          {(f.options || []).map((o) => <button key={o} type="button" role="radio" aria-checked={value === o} className={value === o ? 'on' : ''} onClick={() => { setOther(false); onChange(value === o ? '' : o); }}>{o}</button>)}
          <button type="button" className={other ? 'on' : ''} aria-pressed={other} onClick={() => { setOther(true); if ((f.options || []).includes(value)) onChange(''); }}>Autre…</button>
        </div>
        {other && <input className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="Préciser" aria-label={`${f.label} : autre`} autoFocus />}
      </div>
    );
  }
  return <input className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={f.ph || ''} aria-label={f.label} autoFocus={autoFocus} />;
}

/** Carte d'une personne dans la bibliothèque, avec les informations choisies dans les réglages */
export function PersonCard({ person, onClick }) {
  const prefs = usePrefs();
  const picked = cardOf(prefs).map((id) => CARD_OPTIONS.find((o) => o.id === id)).map((o) => ({ ...o, text: o.get(person) })).filter((o) => o.text);
  const lines = picked.filter((o) => !o.chip), chips = picked.filter((o) => o.chip);
  const sub = lines.slice(0, 2).map((o) => o.text).join(' · ');
  const rest = lines.slice(2);
  return (
    <button type="button" className="pp-card" onClick={onClick}>
      <span className="row" style={{ gap: 10, minWidth: 0 }}>
        <PersonFace person={person} size={50} />
        <span style={{ minWidth: 0 }}><b className="pp-card-n">{person.name}{person.is_me ? <small> · moi</small> : null}</b>{sub && <small className="pp-card-s">{sub}</small>}</span>
      </span>
      {chips.length > 0 && <span className="row" style={{ gap: 5, flexWrap: 'wrap' }}>{chips.map((o) => <span key={o.id} className="pp-chip">{o.text}</span>)}</span>}
      {rest.map((o) => <small key={o.id} className="pp-card-s">{o.text}</small>)}
    </button>
  );
}

export const LockIcon = ({ size = 16 }) => <Icon name="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" size={size} />;
export const PEOPLE_ICON = 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 1 0 0-6M22 21a6 6 0 0 0-5-6';
export const FACEID_ICON = 'M7 3H5a2 2 0 0 0-2 2v2M17 3h2a2 2 0 0 1 2 2v2M7 21H5a2 2 0 0 1-2-2v-2M17 21h2a2 2 0 0 0 2-2v-2M9 9v1M15 9v1M12 9v4h-1M9 16c1.7 1.3 4.3 1.3 6 0';
