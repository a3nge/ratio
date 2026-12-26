/* Ratio — choisir une heure simplement : heures, minutes de 5 en 5 (ou à la minute près), et raccourcis « 00 » et « 30 ». */
import { useState } from 'react';
const pad = (n) => String(n).padStart(2, '0');
const HOURS = Array.from({ length: 24 }, (_, h) => pad(h));
const MINUTES = Array.from({ length: 12 }, (_, i) => pad(i * 5));
const ALL_MINUTES = Array.from({ length: 60 }, (_, i) => pad(i));
// Préférence retenue sur l'appareil : minutes de 5 en 5 (par défaut) ou à la minute près
const readPrecise = () => { try { return localStorage.getItem('ratio-minutes') === '1'; } catch { return false; } };

/** value / onChange : « HH:MM » (vide possible si allowEmpty) */
export function TimeField({ value, onChange, label = 'Heure', compact = false, allowEmpty = false }) {
  const [h, m] = (value || '').split(':');
  const hh = h ?? '';
  const mm = m ?? '';
  const [precise, setPrecise] = useState(readPrecise);
  const togglePrecise = () => { const v = !precise; setPrecise(v); try { localStorage.setItem('ratio-minutes', v ? '1' : '5'); } catch { /* */ } };
  // Une minute hors des pas de 5 (heure importée) reste proposée telle quelle
  const base = precise ? ALL_MINUTES : MINUTES;
  const minutes = mm && !base.includes(mm) ? [...base, mm].sort() : base;
  const emit = (nh, nm) => {
    if (nh === '' && allowEmpty) { onChange(''); return; }
    onChange(`${nh || '09'}:${nm || '00'}`);
  };
  return (
    <span className={'timefield' + (compact ? ' compact' : '')} role="group" aria-label={label}>
      <select value={hh} onChange={(e) => emit(e.target.value, mm)} aria-label={`${label} : heure`}>
        {(allowEmpty || !hh) && <option value="">--</option>}
        {HOURS.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
      <span className="timefield-sep" aria-hidden="true">:</span>
      <select value={mm} onChange={(e) => (e.target.value === 'pas' ? togglePrecise() : emit(hh, e.target.value))} aria-label={`${label} : minutes`} disabled={!hh && allowEmpty}>
        {!mm && <option value="">--</option>}
        {minutes.map((x) => <option key={x} value={x}>{x}</option>)}
        <option value="pas">{precise ? '↺ De 5 en 5' : '⋯ À la minute près'}</option>
      </select>
      {!compact && (
        <span className="timefield-quick">
          {['00', '30'].map((x) => (
            <button key={x} type="button" aria-pressed={mm === x} aria-label={`${label} : ${x} minutes`} onClick={() => emit(hh, x)}>{x}</button>
          ))}
          <button type="button" className="tf-mode" aria-pressed={precise} onClick={togglePrecise}
            aria-label={precise ? 'Minutes à la minute près : passer de 5 en 5' : 'Minutes de 5 en 5 : passer à la minute près'}>{precise ? '1 min' : '5 min'}</button>
        </span>
      )}
    </span>
  );
}

/** value / onChange : « AAAA-MM-JJTHH:MM » (comme un champ datetime-local) */
export function DateTimeField({ value, onChange, min, label = 'Date et heure' }) {
  const [d, t] = (value || '').split('T');
  return (
    <span className="datetimefield">
      <input type="date" value={d || ''} min={min ? min.split('T')[0] : undefined} aria-label={`${label} : jour`}
        onChange={(e) => e.target.value && onChange(`${e.target.value}T${t || '09:00'}`)} />
      <TimeField compact value={(t || '').slice(0, 5)} label={label} onChange={(nt) => onChange(`${d || new Date().toISOString().slice(0, 10)}T${nt}`)} />
    </span>
  );
}
