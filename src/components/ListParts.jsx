import { useState } from 'react';

/** Choix du groupe par puces : pas besoin de retaper un groupe déjà utilisé */
export function GroupPicker({ groups, value, onChange, label = 'Groupe', accent = 'var(--pink)' }) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState('');
  const all = value && !groups.includes(value) ? [...groups, value] : groups;

  function confirm() {
    const v = draft.trim();
    if (v) onChange(v, true);
    setDraft('');
    setAdding(false);
  }

  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="chips group-chips" role="radiogroup" aria-label={label} style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
        <button type="button" role="radio" aria-checked={!value} aria-pressed={!value} onClick={() => onChange('', true)}>Sans groupe</button>
        {all.map((g) => (
          <button type="button" key={g} role="radio" aria-checked={value === g} aria-pressed={value === g} onClick={() => onChange(g, true)}
            style={value === g ? { background: accent, color: 'var(--ink)' } : undefined}>{g}</button>
        ))}
        {adding ? (
          <span className="row" style={{ gap: 6 }}>
            <input className="input" autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Nouveau groupe"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); confirm(); } if (e.key === 'Escape') setAdding(false); }}
              style={{ height: 36, width: 160, borderRadius: 18 }} />
            <button type="button" onClick={confirm} aria-label="Créer le groupe">OK</button>
          </span>
        ) : (
          <button type="button" onClick={() => setAdding(true)} style={{ borderStyle: 'dashed' }}>+ Nouveau</button>
        )}
      </div>
    </div>
  );
}

const MODES = [
  { id: 'none', label: 'Aucun' },
  { id: 'exact', label: 'Prix' },
  { id: 'environ', label: 'Environ' },
  { id: 'fourchette', label: 'Fourchette' },
];

export function priceMode(p) {
  if (p.min == null && p.max == null) return 'none';
  if (p.min != null && p.max != null && Number(p.min) !== Number(p.max)) return 'fourchette';
  return p.approx ? 'environ' : 'exact';
}

function Euro({ label, value, onChange }) {
  return (
    <label className="field grow">
      <span className="field-label">{label}</span>
      <span className="euro-input">
        <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={value ?? ''}
          onChange={(e) => onChange(e.target.value === '' ? null : Number(e.target.value))} />
        <span aria-hidden="true">€</span>
      </span>
    </label>
  );
}

/** Prix en euros : exact, environ, ou fourchette (min – max). value = { min, max, approx } */
export function PriceField({ value, onChange }) {
  const [mode, setMode] = useState(() => priceMode(value));
  function pick(m) {
    setMode(m);
    const base = value.min ?? value.max ?? null;
    if (m === 'none') onChange({ min: null, max: null, approx: false });
    if (m === 'exact') onChange({ min: base, max: base, approx: false });
    if (m === 'environ') onChange({ min: base, max: base, approx: true });
    if (m === 'fourchette') onChange({ min: value.min ?? null, max: value.max != null && value.max !== value.min ? value.max : null, approx: false });
  }
  return (
    <div className="field">
      <span className="field-label">Prix (en euros)</span>
      <div className="segmented" role="radiogroup" aria-label="Type de prix">
        {MODES.map((m) => (
          <button type="button" key={m.id} role="radio" aria-checked={mode === m.id} aria-selected={mode === m.id} onClick={() => pick(m.id)}>{m.label}</button>
        ))}
      </div>
      {(mode === 'exact' || mode === 'environ') && (
        <div className="row" style={{ marginTop: 6 }}>
          <Euro label={mode === 'environ' ? 'Environ' : 'Montant'} value={value.min} onChange={(v) => onChange({ min: v, max: v, approx: mode === 'environ' })} />
        </div>
      )}
      {mode === 'fourchette' && (
        <div className="row" style={{ gap: 8, marginTop: 6 }}>
          <Euro label="De" value={value.min} onChange={(v) => onChange({ ...value, min: v, approx: false })} />
          <Euro label="À" value={value.max} onChange={(v) => onChange({ ...value, max: v, approx: false })} />
        </div>
      )}
    </div>
  );
}
