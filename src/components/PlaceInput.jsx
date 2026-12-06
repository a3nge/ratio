import { useEffect, useRef, useState } from 'react';

/** Champ de lieu avec suggestions OpenStreetMap (Nominatim). */
export default function PlaceInput({ label, value, filled, onPick, onClear }) {
  const [q, setQ] = useState(value || '');
  const [results, setResults] = useState([]);
  const [open, setOpen] = useState(false);
  const timer = useRef();
  const ctrl = useRef();

  useEffect(() => { setQ(value || ''); }, [value]);

  function search(text) {
    setQ(text);
    clearTimeout(timer.current);
    if (text.trim().length < 3) { setResults([]); return; }
    timer.current = setTimeout(async () => {
      ctrl.current?.abort();
      ctrl.current = new AbortController();
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=5&accept-language=fr&q=${encodeURIComponent(text)}`;
        const res = await fetch(url, { signal: ctrl.current.signal });
        const data = await res.json();
        setResults(data.map((r) => ({
          label: r.display_name.split(', ').slice(0, 3).join(', '),
          full: r.display_name,
          lat: Number(r.lat),
          lon: Number(r.lon),
        })));
        setOpen(true);
      } catch { /* recherche annulée ou hors ligne */ }
    }, 600);
  }

  return (
    <div className="place">
      <div className="place-row">
        <span aria-hidden="true" className="dot" style={filled ? { background: 'var(--pink)' } : { border: '2px solid var(--pink)' }} />
        <label className="row grow" style={{ gap: 10 }}>
        <span className="muted" style={{ width: 58, fontSize: 13, flexShrink: 0 }}>{label}</span>
        <input value={q} placeholder="Ville, gare, aéroport…" autoComplete="off"
          onChange={(e) => search(e.target.value)} onFocus={() => results.length && setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 200)}
          onKeyDown={(e) => { if (e.key === 'Escape') setOpen(false); }} />
        </label>
        {q && <button type="button" className="link" onClick={() => { setQ(''); setResults([]); onClear(); }} aria-label={`Effacer ${label.toLowerCase()}`}>Effacer</button>}
      </div>
      {open && results.length > 0 && (
        <div className="suggest" role="listbox" aria-label={`Suggestions pour ${label.toLowerCase()}`}>
          {results.map((r, i) => (
            <button key={i} type="button" role="option" aria-selected="false" title={r.full}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => { onPick(r); setQ(r.label); setOpen(false); }}>{r.label}</button>
          ))}
        </div>
      )}
    </div>
  );
}
