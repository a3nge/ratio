import { DATA_PATHS } from '../lib/iconSet.js';
import GlassIcon from './GlassIcon.jsx';
import { isPJ } from '../lib/design.js';
import { getPrefs } from '../lib/prefs.js';
/* Briques des listes typées : saisie d'un champ perso, étiquettes, statuts. */
import { useRef, useState } from 'react';
import { Icon, DateInput } from './ui.jsx';
import { DayIcon } from './DayParts.jsx';
import { DurationField } from './ListParts.jsx';
import { fileToCover } from '../lib/image.js';
import { toast } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { useTags, tagColor, cleanTag, ensureTag } from '../lib/tags.js';
import { statusOf } from '../lib/listTypes.js';
import { fuzzyFilter } from '../lib/fuzzy.js';
import PlaceInput from './PlaceInput.jsx';

/** Saisie d'un champ perso selon son genre */
export function FieldInput({ field, value, onChange }) {
  const f = field;
  const label = <span className="field-label">{f.label}</span>;
  switch (f.kind) {
    case 'longtext':
      return <label className="field">{label}<textarea className="input" rows={4} value={value || ''} onChange={(e) => onChange(e.target.value || null)} style={{ minHeight: 96, resize: 'vertical', paddingTop: 10 }} /></label>;
    case 'number':
    case 'price':
      return (
        <label className="field">{label}
          <span className="row" style={{ gap: 8 }}>
            <input className="input grow" type="text" inputMode="decimal" value={value ?? ''} placeholder={f.kind === 'price' ? '0,00' : '0'}
              onChange={(e) => { const v = e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''); onChange(v === '' ? null : v.endsWith('.') ? v : Number(v)); }} />
            {f.kind === 'price' && <b aria-hidden="true">€</b>}
          </span>
        </label>
      );
    case 'date':
      return <label className="field">{label}<DateInput value={value || ''} onChange={(v) => onChange(v || null)} label={f.label} /></label>;
    case 'duration':
      return <DurationField label={f.label} value={value ?? null} onChange={onChange} />;
    case 'rating':
      return (
        <div className="field">{label}
          <div className="stars-input" role="radiogroup" aria-label={f.label}>
            {[1, 2, 3, 4, 5].map((n) => (
              <button key={n} type="button" role="radio" aria-checked={Number(value) === n} aria-label={`${n} sur 5`}
                className={Number(value) >= n ? 'on' : ''} onClick={() => { haptic(); onChange(Number(value) === n ? null : n); }}>★</button>
            ))}
          </div>
        </div>
      );
    case 'choice':
      return (
        <div className="field">{label}
          <div className="chips" role="radiogroup" aria-label={f.label} style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
            {(f.options || []).map((o) => (
              <button key={o.id} type="button" role="radio" aria-checked={value === o.id} aria-pressed={value === o.id}
                onClick={() => onChange(value === o.id ? null : o.id)}><span className="dot" style={{ background: o.color }} aria-hidden="true" />{o.label}</button>
            ))}
          </div>
        </div>
      );
    case 'link':
      return <label className="field">{label}<input className="input" value={value || ''} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="exemple.fr" onChange={(e) => onChange(e.target.value || null)} /></label>;
    case 'place':
      return (
        <div className="field">
          <PlaceInput label={f.label} allowFreeText placeholder="Adresse, ville, lieu…" value={value && typeof value === 'object' ? value : value ? { label: value } : null}
            onPick={(p) => onChange(p ? { label: p.label, lat: p.lat ?? null, lon: p.lon ?? null } : null)} onClear={() => onChange(null)} />
        </div>
      );
    case 'photo':
      return <PhotoInput label={f.label} value={value} onChange={onChange} />;
    default:
      return <label className="field">{label}<input className="input" value={value || ''} onChange={(e) => onChange(e.target.value || null)} /></label>;
  }
}

function PhotoInput({ label, value, onChange }) {
  const input = useRef(null);
  const [busy, setBusy] = useState(false);
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { onChange(await fileToCover(file)); } catch (err) { toast(err.message || 'Impossible de lire cette photo.'); }
    setBusy(false);
  }
  return (
    <div className="field"><span className="field-label">{label}</span>
      <div className="cover-picker">
        {value ? <span className="cover-thumb" style={{ backgroundImage: `url(${value})` }} role="img" aria-label={label} /> : <span className="cover-thumb empty" aria-hidden="true"><Icon name="M4 6h16v12H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01" size={22} /></span>}
        <div className="stack grow" style={{ gap: 6 }}>
          <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Préparation…' : value ? 'Changer la photo' : 'Choisir une photo'}</button>
          {value && <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={() => onChange(null)}>Retirer la photo</button>}
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
      </div>
    </div>
  );
}

/** Étiquette colorée */
export function TagChip({ name, onRemove, big }) {
  const c = tagColor(name);
  return (
    <span className={'tag-chip' + (big ? ' big' : '')} style={{ '--c': c }}>
      #{name}
      {onRemove && <button type="button" aria-label={`Retirer l’étiquette ${name}`} onClick={onRemove}><Icon name="close" size={12} stroke={2.6} /></button>}
    </span>
  );
}

/** Choisir les étiquettes d'un élément : celles de toutes les listes, ou en créer une */
export function TagPicker({ value = [], onChange, label = 'Étiquettes' }) {
  const all = useTags();
  const [q, setQ] = useState('');
  const has = (n) => value.some((t) => t.toLowerCase() === n.toLowerCase());
  const others = all.filter((t) => !has(t.name));
  const shown = q.trim() ? fuzzyFilter(others, q, (t) => t.name) : others;
  const exact = all.some((t) => t.name.toLowerCase() === cleanTag(q).toLowerCase());
  async function add(name) {
    const n = await ensureTag(name);
    if (n && !has(n)) onChange([...value, n]);
    setQ('');
    haptic();
  }
  return (
    <div className="field tag-picker"><span className="field-label">{label}</span>
      {value.length > 0 && <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{value.map((t) => <TagChip key={t} name={t} big onRemove={() => onChange(value.filter((x) => x !== t))} />)}</div>}
      <input className="input" value={q} placeholder="Chercher ou créer une étiquette…" enterKeyHint="done" autoCapitalize="none"
        onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); if (cleanTag(q)) add(q); } }} />
      {(shown.length > 0 || (cleanTag(q) && !exact)) && (
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
          {cleanTag(q) && !exact && <button type="button" className="tag-add" onClick={() => add(q)}><Icon name="plus" size={13} stroke={2.4} />Créer #{cleanTag(q)}</button>}
          {shown.slice(0, 12).map((t) => <button type="button" key={t.name} className="tag-chip tag-opt" style={{ '--c': t.color }} onClick={() => add(t.name)}>#{t.name}</button>)}
        </div>
      )}
    </div>
  );
}

/** Pastille de statut : un appui passe à l'étape suivante */
export function StatusPill({ item, type, onNext, small }) {
  const s = statusOf(item, type);
  return (
    <button type="button" className={'status-pill' + (small ? ' small' : '')} style={{ '--c': s.color }} onClick={onNext}
      aria-label={`Statut : ${s.label}. Passer à l’étape suivante`}>{s.label}</button>
  );
}

/** Choisir le statut (formulaire) */
export function StatusPicker({ type, value, onChange, label = 'Statut' }) {
  const cur = type.statuses.find((s) => s.id === value) || type.statuses[0];
  return (
    <div className="field"><span className="field-label">{label}</span>
      <div className="chips" role="radiogroup" aria-label={label} style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
        {type.statuses.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={cur.id === s.id} aria-pressed={cur.id === s.id} onClick={() => onChange(s.id)}>
            <span className="dot" style={{ background: s.color }} aria-hidden="true" />{s.label}
          </button>
        ))}
      </div>
    </div>
  );
}

/** Icône d'un type : tracé intégré (« M… ») ou icône choisie dans la bibliothèque */
export function TypeIcon({ icon, color = 'currentColor', size = 18, fallback = '' }) {
  if (DATA_PATHS[icon] && isPJ(getPrefs())) return <GlassIcon kind={DATA_PATHS[icon]} size={Math.round(size * 1.6)} />;
  if (icon && /^M[\d.\s-]/.test(icon)) return <span style={{ color, display: 'inline-flex', flexShrink: 0 }}><Icon name={icon} size={size} /></span>;
  return <DayIcon icon={icon} color={color} size={size} fallback={fallback} />;
}
