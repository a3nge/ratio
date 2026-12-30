/* Ratio — briques des écrans de création : raccourcis de date, horaire début → fin avec roue et durées,
   options repliées qui affichent leur valeur, bouton principal en bas. Communes aux deux designs. */
import { useEffect, useRef, useState } from 'react';
import { ymd, parseYmd, addDays, MOIS_COURT } from '../lib/dates.js';
import { Icon } from './ui.jsx';

const pad = (n) => String(n).padStart(2, '0');
const J3 = ['Dim.', 'Lun.', 'Mar.', 'Mer.', 'Jeu.', 'Ven.', 'Sam.'];
export const toMin = (t) => { const [h, m] = String(t || '0:0').split(':').map(Number); return (h || 0) * 60 + (m || 0); };
export const fromMin = (n) => { const v = ((Math.round(n) % 1440) + 1440) % 1440; return `${pad(Math.floor(v / 60))}:${pad(v % 60)}`; };
export function durText(min) {
  const m = Math.max(0, Math.round(min));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${pad(r)}` : `${h} h`;
}
/** « Dim. 27 déc. » / « Aujourd’hui » / « Demain » */
export function frDate(iso, { withRel = true } = {}) {
  if (!iso) return '';
  const d = parseYmd(iso), t = ymd(new Date());
  if (withRel && iso === t) return 'Aujourd’hui';
  if (withRel && iso === ymd(addDays(new Date(), 1))) return 'Demain';
  const y = d.getFullYear() !== new Date().getFullYear() ? ' ' + d.getFullYear() : '';
  return `${J3[d.getDay()]} ${d.getDate()} ${MOIS_COURT[d.getMonth()]}${y}`;
}

/** Aujourd’hui · Demain · les 2 jours suivants · Autre date (calendrier du téléphone) */
export function DateChips({ value, onChange, label = 'Jour', allowNone = false, noneLabel = 'Sans date' }) {
  const today = new Date();
  const opts = [0, 1, 2, 3].map((n) => ymd(addDays(today, n)));
  const other = value && !opts.includes(value);
  return (
    <div className="q-chips" role="radiogroup" aria-label={label}>
      {allowNone && <button type="button" role="radio" aria-checked={!value} className={!value ? 'on' : ''} onClick={() => onChange(null)}>{noneLabel}</button>}
      {opts.map((d, i) => (
        <button key={d} type="button" role="radio" aria-checked={value === d} className={value === d ? 'on' : ''} onClick={() => onChange(d)}>
          {i === 0 ? 'Aujourd’hui' : i === 1 ? 'Demain' : frDate(d, { withRel: false }).replace(/ \S+$/, '')}
        </button>
      ))}
      <label className={'q-other' + (other ? ' on' : '')}>
        <Icon name="calendar" size={16} />
        <span>{other ? frDate(value) : 'Autre date'}</span>
        <input type="date" value={value || ''} aria-label={`${label} : choisir une date`} onChange={(e) => e.target.value && onChange(e.target.value)} />
      </label>
    </div>
  );
}

/** Colonne de roue (défilement aimanté) */
const ROW = 40;
function WheelCol({ values, value, onChange, label }) {
  const ref = useRef(null);
  const busy = useRef(false);
  const timer = useRef(null);
  useEffect(() => {
    const i = values.indexOf(value);
    if (ref.current && i >= 0 && !busy.current) ref.current.scrollTop = i * ROW;
  }, [value, values]);
  const onScroll = () => {
    busy.current = true;
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      busy.current = false;
      const el = ref.current; if (!el) return;
      const i = Math.max(0, Math.min(values.length - 1, Math.round(el.scrollTop / ROW)));
      if (values[i] !== value) { onChange(values[i]); try { navigator.vibrate?.(5); } catch { /* */ } }
    }, 90);
  };
  return (
    <div className="q-wcol" ref={ref} onScroll={onScroll} role="listbox" aria-label={label} tabIndex={0}
      onKeyDown={(e) => {
        const i = values.indexOf(value);
        if (e.key === 'ArrowDown' && i < values.length - 1) { e.preventDefault(); onChange(values[i + 1]); }
        if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); onChange(values[i - 1]); }
      }}>
      <div style={{ height: ROW * 2 }} />
      {values.map((v) => (
        <div key={v} role="option" aria-selected={v === value} className={'q-wv' + (v === value ? ' on' : '')}
          onClick={() => { const i = values.indexOf(v); ref.current?.scrollTo({ top: i * ROW, behavior: 'smooth' }); onChange(v); }}>{v}</div>
      ))}
      <div style={{ height: ROW * 2 }} />
    </div>
  );
}
const HOURS = Array.from({ length: 24 }, (_, h) => pad(h));
const MINS = Array.from({ length: 60 }, (_, i) => pad(i));
/** Roue heures : minutes, à la minute près, avec raccourcis (00, 15, 30, 45) et ± 1 minute */
export function TimeWheel({ value, onChange, label = 'Heure' }) {
  const [h, m] = (value || '09:00').split(':');
  const nudge = (k) => { const t = (Number(h) * 60 + Number(m) + k + 1440) % 1440; onChange(`${pad(Math.floor(t / 60))}:${pad(t % 60)}`); };
  return (
    <div className="stack" style={{ gap: 8 }}>
      <div className="q-wheel" role="group" aria-label={label}>
        <WheelCol values={HOURS} value={h} label={`${label} : heure`} onChange={(v) => onChange(`${v}:${m}`)} />
        <b aria-hidden="true">:</b>
        <WheelCol values={MINS} value={m} label={`${label} : minutes`} onChange={(v) => onChange(`${h}:${v}`)} />
      </div>
      <div className="q-wquick" role="group" aria-label={`${label} : raccourcis`}>
        <button type="button" onClick={() => nudge(-1)} aria-label="Une minute plus tôt">−1</button>
        {['00', '15', '30', '45'].map((x) => <button key={x} type="button" aria-pressed={m === x} onClick={() => onChange(`${h}:${x}`)}>:{x}</button>)}
        <button type="button" onClick={() => nudge(1)} aria-label="Une minute plus tard">+1</button>
      </div>
    </div>
  );
}

export const DURS = [15, 30, 45, 60, 90, 120, 180];
/** Début → fin sur une ligne, avec la durée. Toucher une heure ouvre la roue ; les durées fixent la fin. */
export function TimeRange({ start, duration, onChange, durations = DURS, endLabel = 'Fin' }) {
  const [open, setOpen] = useState(null); // 'start' | 'end' | null
  const end = fromMin(toMin(start) + duration);
  const nextDay = toMin(start) + duration >= 1440;
  const custom = !durations.includes(duration);
  return (
    <div className="q-time">
      <div className="q-trow">
        <Icon name="timer" size={18} />
        <button type="button" className={open === 'start' ? 'on' : ''} aria-expanded={open === 'start'} aria-label={`Début : ${start}`} onClick={() => setOpen(open === 'start' ? null : 'start')}>{start}</button>
        <span className="q-arr" aria-hidden="true">→</span>
        <button type="button" className={open === 'end' ? 'on' : ''} aria-expanded={open === 'end'} aria-label={`${endLabel} : ${end}`} onClick={() => setOpen(open === 'end' ? null : 'end')}>{end}{nextDay && <small> +1 j</small>}</button>
        <span className="q-dur">{durText(duration)}</span>
      </div>
      {open && (
        <div className="q-pop">
          <span className="q-lab">{open === 'start' ? 'Début' : endLabel}{open === 'start' && <span className="muted"> · la durée est gardée</span>}</span>
          <TimeWheel label={open === 'start' ? 'Début' : endLabel} value={open === 'start' ? start : end}
            onChange={(v) => {
              if (open === 'start') onChange({ start: v, duration });
              else { let d = toMin(v) - toMin(start); if (d <= 0) d += 1440; onChange({ start, duration: d }); }
            }} />
        </div>
      )}
      <div className="q-chips" role="radiogroup" aria-label="Durée">
        {durations.map((d) => (
          <button key={d} type="button" role="radio" aria-checked={duration === d} className={duration === d ? 'on' : ''} onClick={() => { onChange({ start, duration: d }); }}>{durText(d)}</button>
        ))}
        <button type="button" className={custom ? 'on' : ''} aria-pressed={custom} onClick={() => setOpen('end')}>{custom ? durText(duration) : 'Autre…'}</button>
      </div>
    </div>
  );
}

/** Ligne d'option repliée : icône, libellé, valeur actuelle ; s'ouvre sur place */
export function Fold({ icon, label, value, children, open: openProp, defaultOpen = false, onToggle }) {
  const [o, setO] = useState(defaultOpen);
  const open = openProp ?? o;
  return (
    <div className={'q-fold' + (open ? ' open' : '')}>
      <button type="button" className="q-fold-head" aria-expanded={open} onClick={() => { setO(!open); onToggle?.(!open); }}>
        {icon && <span className="q-ico"><Icon name={icon} size={19} /></span>}
        <span className="q-fold-l">{label}</span>
        <span className="q-fold-v">{value}</span>
        <Icon name="right" size={15} />
      </button>
      {open && <div className="q-fold-body">{children}</div>}
    </div>
  );
}

/** « Plus d’options · … » */
export function More({ open, onToggle, hint }) {
  return (
    <button type="button" className="q-more" aria-expanded={open} onClick={onToggle}>
      <Icon name={open ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'} size={16} />
      <span>{open ? 'Moins d’options' : 'Plus d’options'}{!open && hint ? <span className="muted"> · {hint}</span> : null}</span>
    </button>
  );
}

/** Bouton principal collé en bas, toujours visible ; dit pourquoi s'il manque quelque chose */
export function Foot({ label, missing, onClick, color, onColor, submit = true, children }) {
  return (
    <div className="q-foot">
      {children}
      <button type={submit ? 'submit' : 'button'} className={'btn primary q-main' + (missing ? ' is-missing' : '')} aria-disabled={!!missing}
        style={color ? { background: color, color: onColor } : undefined} onClick={onClick}>{label}</button>
      {missing && <span className="q-why">{missing}</span>}
    </div>
  );
}

/** Brouillon local : repris à la prochaine ouverture, effacé une fois enregistré */
export function useDraft(key, enabled) {
  const k = 'ratio-draft-' + key;
  const read = () => { try { return enabled ? JSON.parse(localStorage.getItem(k) || 'null') : null; } catch { return null; } };
  return {
    read,
    save: (v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* */ } },
    clear: () => { try { localStorage.removeItem(k); } catch { /* */ } },
  };
}

/** Calendrier de période : on touche le départ puis le retour ; la période se colore */
export function RangeCalendar({ start, end, onChange, min }) {
  const [cur, setCur] = useState(() => { const d = parseYmd(start || ymd(new Date())); return { y: d.getFullYear(), m: d.getMonth() }; });
  const [picking, setPicking] = useState('start');
  const first = new Date(cur.y, cur.m, 1);
  const off = (first.getDay() + 6) % 7;
  const n = new Date(cur.y, cur.m + 1, 0).getDate();
  const cells = [...Array(off).fill(null), ...Array.from({ length: n }, (_, i) => ymd(new Date(cur.y, cur.m, i + 1)))];
  const MOIS_L = ['Janvier', 'Février', 'Mars', 'Avril', 'Mai', 'Juin', 'Juillet', 'Août', 'Septembre', 'Octobre', 'Novembre', 'Décembre'];
  const tap = (d) => {
    if (picking === 'start' || d < start) { onChange({ start: d, end: d }); setPicking('end'); }
    else { onChange({ start, end: d }); setPicking('start'); }
  };
  const shift = (k) => setCur(({ y, m }) => { const d = new Date(y, m + k, 1); return { y: d.getFullYear(), m: d.getMonth() }; });
  return (
    <div className="q-range">
      <div className="q-range-h">
        <button type="button" className="icon-btn ghost" aria-label="Mois précédent" onClick={() => shift(-1)}><Icon name="left" size={18} /></button>
        <span>{MOIS_L[cur.m]} {cur.y}</span>
        <button type="button" className="icon-btn ghost" aria-label="Mois suivant" onClick={() => shift(1)}><Icon name="right" size={18} /></button>
      </div>
      <div className="q-range-dw" aria-hidden="true">{['L', 'M', 'M', 'J', 'V', 'S', 'D'].map((x, i) => <span key={i}>{x}</span>)}</div>
      <div className="q-range-dd">
        {cells.map((d, i) => d ? (
          <button key={d} type="button" disabled={!!min && d < min} onClick={() => tap(d)}
            className={(d === start ? 'a ' : '') + (d === end ? 'b ' : '') + (d > start && d < end ? 'in' : '')}
            aria-label={frDate(d, { withRel: false })} aria-pressed={d === start || d === end}>{Number(d.slice(8))}</button>
        ) : <span key={'e' + i} />)}
      </div>
      <span className="q-why" style={{ display: 'block', marginTop: 6 }}>{picking === 'end' ? 'Touche le jour du retour.' : 'Touche le jour du départ.'}</span>
    </div>
  );
}
export function rangeText(a, b) {
  if (!a) return '';
  const n = Math.round((parseYmd(b) - parseYmd(a)) / 86400000) + 1;
  return { label: a === b ? frDate(a, { withRel: false }) : `${frDate(a, { withRel: false })} → ${frDate(b, { withRel: false })}`, sub: n === 1 ? '1 jour' : `${n} jours · ${n - 1} nuit${n > 2 ? 's' : ''}` };
}

/** Bouton qui devient une barre : il s'écrase en barre de progression pendant l'action, puis devient vert avec le résultat */
export function MorphButton({ className = 'btn', style, onAction, children, done = 'C’est fait', minMs = 1100, ariaLabel }) {
  const [st, setSt] = useState('idle');
  const run = async (e) => {
    e?.preventDefault?.();
    if (st !== 'idle') return;
    setSt('busy');
    const t0 = Date.now();
    try {
      const r = await onAction();
      await new Promise((res) => setTimeout(res, Math.max(0, minMs - (Date.now() - t0))));
      if (r === false) { setSt('idle'); return; }
      setSt('done');
      try { navigator.vibrate?.(12); } catch { /* */ }
      setTimeout(() => setSt('idle'), 1500);
    } catch { setSt('idle'); }
  };
  return (
    <button type="button" className={`${className} morph ${st}`} style={{ ...style, '--morph-ms': `${minMs - 300}ms` }} onClick={run} aria-busy={st === 'busy'} aria-label={ariaLabel}>
      {st === 'busy' && <span className="morph-bar" aria-hidden="true"><i /></span>}
      {st === 'done' ? <><Icon name="M5 12.5l4.5 4.5L19 7.5" size={16} stroke={2.6} />{done}</> : children}
    </button>
  );
}
