/* Ratio — Outils d'autiste : éléments partagés (visage, source, champs, carte d'une personne) */
import { useEffect, useRef, useState } from 'react';
import { decryptJson, useUnlocked } from '../lib/vault.js';
import { usePrefs } from '../lib/prefs.js';
import { avatarUri } from '../lib/avatars.js';
import { SOURCES, sourceOf, shortDate, CARD_OPTIONS, cardOf, optionsOf, agree } from '../lib/people.js';
import { OPPRESSIONS, SCHEMAS, MAX_SECONDARY_SCHEMAS } from '../lib/peopleLists.js';
import { fuzzyMatch } from '../lib/fuzzy.js';
import { Icon } from './ui.jsx';

export const avatarStyleOf = (prefs) => prefs?.peopleAvatarStyle || 'avataaars';
export function PersonFace({ person, size = 48, round = false, ring }) {
  const prefs = usePrefs();
  const style = avatarStyleOf(prefs);
  const photo = person?.use_photo && person?.photo;
  return (
    <span className={'pp-face' + (round ? ' round' : '')} style={{ width: size, height: size, ...(style === 'lorelei' && !photo ? { background: '#EDE6F7' } : {}), ...(ring ? { boxShadow: `0 0 0 2px ${ring}` } : {}) }} aria-hidden="true">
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

/** Choix multiple, groupé, avec la définition de chaque option */
function MultiPicker({ f, value, onChange }) {
  const opts = optionsOf(f);
  const sel = Array.isArray(value) ? value : [];
  const [q, setQ] = useState('');
  const shown = q.trim() ? opts.filter((x) => fuzzyMatch(q, `${x.label} ${x.desc || ''}`)) : opts;
  const groups = [...new Set(shown.map((x) => x.group || ''))];
  const toggle = (id) => onChange(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="pp-pickhead">
        {opts.length > 12 && <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher" aria-label={`Chercher dans ${f.label}`} enterKeyHint="search" />}
        {sel.length > 0 ? (
          <div className="pp-selchips" aria-label="Cochés">
            {sel.map((id) => <button key={id} type="button" className="pp-chip on" onClick={() => toggle(id)} aria-label={`Décocher ${opts.find((x) => x.id === id)?.label || id}`}>{opts.find((x) => x.id === id)?.label || id}<Icon name="close" size={12} stroke={2.6} /></button>)}
          </div>
        ) : <span className="muted small">Rien de coché pour l’instant.</span>}
      </div>
      {!shown.length && <p className="muted small" style={{ margin: 0 }}>Aucun résultat pour « {q} ».</p>}
      {groups.map((g) => (
        <div key={g} className="stack" style={{ gap: 6 }}>
          {g && <span className="q-lab">{g}</span>}
          {shown.filter((x) => (x.group || '') === g).map((x) => (
            <button key={x.id} type="button" role="checkbox" aria-checked={sel.includes(x.id)} className="pp-check" onClick={() => toggle(x.id)}>
              <span className="pp-box" aria-hidden="true">{sel.includes(x.id) && <Icon name="check" size={14} stroke={3} />}</span>
              <span><b>{x.label}</b>{x.desc && <small>{x.desc}</small>}</span>
            </button>
          ))}
        </div>
      ))}
    </div>
  );
}
/** Systèmes d'oppression combattus : système › formes › manières de lutter */
function CausesPicker({ value, onChange }) {
  const sel = Array.isArray(value) ? value : [];
  const has = (k) => sel.includes(k);
  const toggle = (k) => {
    if (has(k)) onChange(sel.filter((x) => x !== k && !x.startsWith(k + '.')));
    else {
      const parts = k.split('.');
      const add = [k, parts[0]];
      if (parts.length === 3 && parts[1] !== '~') add.push(parts[0] + '.' + parts[1]);
      onChange([...new Set([...sel, ...add])]);
    }
  };
  const Box = ({ k, label, desc, level }) => (
    <button type="button" role="checkbox" aria-checked={has(k)} className={'pp-check lv' + level} onClick={() => toggle(k)}>
      <span className="pp-box" aria-hidden="true">{has(k) && <Icon name="check" size={14} stroke={3} />}</span>
      <span><b>{label}</b>{desc && <small>{desc}</small>}</span>
    </button>
  );
  return (
    <div className="stack" style={{ gap: 6 }}>
      <p className="muted small" style={{ margin: 0 }}>Coche les systèmes que la personne combat activement, puis précise les formes et sa manière de lutter.</p>
      {OPPRESSIONS.map((S) => (
        <div key={S.id} className="stack" style={{ gap: 6 }}>
          <Box k={S.id} label={S.label} desc={S.desc} level={0} />
          {has(S.id) && <>
            {(S.subs || []).map((U) => (
              <div key={U.id} className="stack" style={{ gap: 6 }}>
                <Box k={`${S.id}.${U.id}`} label={U.label} desc={U.desc} level={1} />
                {has(`${S.id}.${U.id}`) && (U.ways || []).map((W) => <Box key={W.id} k={`${S.id}.${U.id}.${W.id}`} label={W.label} desc={W.desc} level={2} />)}
              </div>
            ))}
            {(S.ways || []).length > 0 && <>
              <span className="q-lab pp-lv1">Manières de lutter</span>
              {S.ways.map((W) => <Box key={W.id} k={`${S.id}.~.${W.id}`} label={W.label} desc={W.desc} level={1} />)}
            </>}
          </>}
        </div>
      ))}
    </div>
  );
}
/** Schéma central + schémas secondaires (thérapie des schémas de J. Young) */
function SchemasPicker({ value, onChange }) {
  const v0 = value && typeof value === 'object' && !Array.isArray(value) ? value : { central: null, secondary: [] };
  const [mode, setMode] = useState('central');
  const sec = v0.secondary || [];
  const groups = [...new Set(SCHEMAS.map((x) => x.group))];
  function pick(id) {
    if (mode === 'central') onChange({ central: v0.central === id ? null : id, secondary: sec.filter((x) => x !== id) });
    else if (sec.includes(id)) onChange({ ...v0, secondary: sec.filter((x) => x !== id) });
    else if (id !== v0.central && sec.length < MAX_SECONDARY_SCHEMAS) onChange({ ...v0, secondary: [...sec, id] });
  }
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="segmented light" role="tablist" aria-label="Schéma">
        <button type="button" role="tab" aria-selected={mode === 'central'} onClick={() => setMode('central')}>Schéma central</button>
        <button type="button" role="tab" aria-selected={mode === 'sec'} onClick={() => setMode('sec')}>Secondaires · {sec.length}/{MAX_SECONDARY_SCHEMAS}</button>
      </div>
      {mode === 'sec' && sec.length >= MAX_SECONDARY_SCHEMAS && <span className="muted small">{MAX_SECONDARY_SCHEMAS} schémas secondaires au maximum : décoche-en un pour en choisir un autre.</span>}
      {groups.map((g) => (
        <div key={g} className="stack" style={{ gap: 6 }}>
          <span className="q-lab">{g}</span>
          {SCHEMAS.filter((x) => x.group === g).map((x) => {
            const isC = v0.central === x.id, isS = sec.includes(x.id);
            const on = mode === 'central' ? isC : isS;
            return (
              <button key={x.id} type="button" role={mode === 'central' ? 'radio' : 'checkbox'} aria-checked={on} className="pp-check" onClick={() => pick(x.id)} disabled={mode === 'sec' && isC}>
                <span className={'pp-box' + (mode === 'central' ? ' round' : '')} aria-hidden="true">{on && <Icon name="check" size={14} stroke={3} />}</span>
                <span><b>{x.label}{mode === 'sec' && isC ? ' · central' : ''}{mode === 'central' && isS ? ' · secondaire' : ''}</b><small>{x.desc}</small></span>
              </button>
            );
          })}
        </div>
      ))}
      <p className="muted small" style={{ margin: 0 }}>Les 18 schémas précoces inadaptés de Jeffrey Young, regroupés en 5 domaines.</p>
    </div>
  );
}

/** Saisie d'une valeur selon le genre de champ */
function useLateFocus(on) {
  const ref = useRef(null);
  useEffect(() => { if (!on) return undefined; const t = setTimeout(() => ref.current?.focus({ preventScroll: true }), 480); return () => clearTimeout(t); }, [on]);
  return ref;
}
export function FieldInput({ f, value, onChange, autoFocus, pr }) {
  const focusRef = useLateFocus(autoFocus);
  const [other, setOther] = useState(f.kind === 'choice' && value && !(f.options || []).includes(value));
  if (f.kind === 'multi') return <MultiPicker f={f} value={value} onChange={onChange} />;
  if (f.kind === 'causes') return <CausesPicker value={value} onChange={onChange} />;
  if (f.kind === 'schemas') return <SchemasPicker value={value} onChange={onChange} />;
  if (f.kind === 'long') return <textarea className="input pp-area" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={f.ph || ''} aria-label={f.label} rows={4} ref={focusRef} />;
  if (f.kind === 'number') {
    return (
      <span className="price-input pp-num"><input className="input" type="text" inputMode="decimal" value={value ?? ''} onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))} aria-label={f.label} ref={focusRef} />{f.unit && <span aria-hidden="true">{f.unit}</span>}</span>
    );
  }
  if (f.kind === 'date') return <input className="input" type="date" value={value ?? ''} onChange={(e) => onChange(e.target.value)} aria-label={f.label} />;
  if (f.kind === 'choice') {
    return (
      <div className="stack" style={{ gap: 8 }}>
        <div className="q-chips" role="radiogroup" aria-label={f.label}>
          {(f.options || []).map((o) => <button key={o} type="button" role="radio" aria-checked={value === o} className={value === o ? 'on' : ''} onClick={() => { setOther(false); onChange(value === o ? '' : o); }}>{agree(o, pr)}</button>)}
          <button type="button" className={other ? 'on' : ''} aria-pressed={other} onClick={() => { setOther(true); if ((f.options || []).includes(value)) onChange(''); }}>Autre…</button>
        </div>
        {other && <input className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder="Préciser" aria-label={`${f.label} : autre`} autoFocus />}
      </div>
    );
  }
  return <input className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={f.ph || ''} aria-label={f.label} ref={focusRef} enterKeyHint="done" />;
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

/** Parties Santé déchiffrées (sur l'appareil) de plusieurs personnes : { id: données } */
export function useSecrets(list) {
  const unlocked = useUnlocked();
  const [map, setMap] = useState({});
  const sig = list.map((p) => p.id + ':' + (p.secret || '').length + (p.secret || '').slice(-8)).join('|');
  useEffect(() => {
    let live = true;
    if (!unlocked) { setMap({}); return undefined; }
    (async () => {
      const out = {};
      for (const p of list) { if (!p.secret) continue; try { out[p.id] = await decryptJson(p.secret); } catch { /* illisible */ } }
      if (live) setMap(out);
    })();
    return () => { live = false; };
  }, [sig, unlocked]);
  return map;
}
