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
export function PriceField({ value, onChange, label = 'Prix' }) {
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
      <span className="field-label">{label} (en euros)</span>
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

/* ---------- Temps d'exécution ---------- */
const DURATIONS = [5, 15, 30, 45, 60, 90, 120];
const durLabel = (m) => (m >= 60 ? `${Math.floor(m / 60)} h${m % 60 ? ' ' + (m % 60) : ''}` : `${m} min`);

/** Durée d'une tâche, en minutes (null = non précisée) */
export function DurationField({ value, onChange, label = 'Temps d’exécution' }) {
  const custom = value != null && !DURATIONS.includes(value);
  const [open, setOpen] = useState(custom);
  const h = value != null ? Math.floor(value / 60) : '';
  const m = value != null ? value % 60 : '';
  const setHM = (hh, mm) => {
    const total = (Number(hh) || 0) * 60 + (Number(mm) || 0);
    onChange(total > 0 ? total : null);
  };
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="chips" role="radiogroup" aria-label={label} style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
        <button type="button" role="radio" aria-checked={value == null} aria-pressed={value == null} onClick={() => { onChange(null); setOpen(false); }}>Aucun</button>
        {DURATIONS.map((d) => (
          <button type="button" key={d} role="radio" aria-checked={value === d && !open} aria-pressed={value === d && !open} onClick={() => { onChange(d); setOpen(false); }}>{durLabel(d)}</button>
        ))}
        <button type="button" role="radio" aria-checked={open} aria-pressed={open} onClick={() => setOpen(true)}>Autre</button>
      </div>
      {open && (
        <div className="row" style={{ gap: 8, marginTop: 6 }}>
          <label className="field grow"><span className="field-label">Heures</span>
            <input className="input" type="number" inputMode="numeric" min="0" value={h} onChange={(e) => setHM(e.target.value, m)} /></label>
          <label className="field grow"><span className="field-label">Minutes</span>
            <input className="input" type="number" inputMode="numeric" min="0" max="59" value={m} onChange={(e) => setHM(h, e.target.value)} /></label>
        </div>
      )}
    </div>
  );
}

/* ---------- Date limite ---------- */
const plusDays = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };

/** Date limite d'une tâche (AAAA-MM-JJ ou '') */
export function DueField({ value, onChange, label = 'Date limite' }) {
  const quick = [
    { l: 'Aujourd’hui', v: plusDays(0) },
    { l: 'Demain', v: plusDays(1) },
    { l: 'Dans 1 semaine', v: plusDays(7) },
  ];
  return (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="chips" role="radiogroup" aria-label={label} style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
        <button type="button" role="radio" aria-checked={!value} aria-pressed={!value} onClick={() => onChange('')}>Aucune</button>
        {quick.map((q) => <button type="button" key={q.l} role="radio" aria-checked={value === q.v} aria-pressed={value === q.v} onClick={() => onChange(q.v)}>{q.l}</button>)}
        <input className="input due-input" type="date" aria-label={`Choisir : ${label}`} value={value || ''} onChange={(e) => onChange(e.target.value)} />
      </div>
    </div>
  );
}
