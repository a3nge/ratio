import { useEffect, useRef, useState } from 'react';
import { Icon } from './ui.jsx';
import { supabase } from '../lib/supabase.js';

const ICONS = {
  avion: 'M12 2.5c.8 0 1.5.7 1.5 1.5v5.5l7.5 4.5v2l-7.5-2.5V18l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5v-4.5L3 16v-2l7.5-4.5V4c0-.8.7-1.5 1.5-1.5z',
  train: 'M8 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM6 10h12M9 16l-2.5 5M15 16l2.5 5',
  bus: 'M7 3h10a2 2 0 0 1 2 2v12H5V5a2 2 0 0 1 2-2zM5 11h14M8 17v3M16 17v3',
  port: 'M3 15h18l-2 5H5zM6 15V9h12v6M12 9V4',
  ville: 'M4 21V9l5-3v15M9 21V4l6 3v14M15 21v-9l5 2v7M3 21h18',
  lieu: 'pin',
};

/** Type de lieu d'après OpenStreetMap, pour afficher une icône parlante */
function kindOf(r) {
  const c = r.category || r.class, t = r.type || '';
  if (c === 'aeroway' || t === 'aerodrome') return 'avion';
  if (c === 'railway' || t === 'station' || t === 'halt') return 'train';
  if (t === 'bus_station' || t === 'bus_stop' || c === 'highway' && t === 'bus_stop') return 'bus';
  if (t === 'ferry_terminal' || t === 'harbour' || t === 'port') return 'port';
  if (c === 'boundary' || c === 'place' && ['city', 'town', 'village', 'hamlet', 'suburb', 'municipality', 'county', 'state', 'country', 'island'].includes(t)) return 'ville';
  return 'lieu';
}

function describe(r) {
  const a = r.address || {};
  const kind = kindOf(r);
  const street = [a.house_number, a.road || a.pedestrian || a.square].filter(Boolean).join(' ');
  let name = r.name || r.display_name.split(', ')[0];
  if (street && (!r.name || r.name === a.house_number)) name = street;
  const city = a.city || a.town || a.village || a.municipality || a.county || '';
  const context = [city !== name ? city : '', a.state && a.state !== city ? a.state : '', a.country]
    .filter(Boolean).filter((v, i, arr) => arr.indexOf(v) === i).join(', ');
  // Adresse complète pour un lieu précis (logement, restaurant…), nom court pour une gare ou une ville
  const label = kind === 'lieu'
    ? [name, street && street !== name ? street : '', [a.postcode, city !== name ? city : ''].filter(Boolean).join(' ')].filter(Boolean).join(', ')
    : [name, city !== name ? city : ''].filter(Boolean).join(', ');
  return { name, context: kind === 'lieu' && street && street !== name ? [street, context].join(', ') : context, kind, lat: Number(r.lat), lon: Number(r.lon), label };
}

/** Type de lieu d'après Google, pour la même icône parlante */
function kindOfGoogle(types = []) {
  const has = (...t) => t.some((x) => types.includes(x));
  if (has('airport', 'international_airport')) return 'avion';
  if (has('train_station', 'subway_station', 'light_rail_station', 'transit_station')) return 'train';
  if (has('bus_station', 'bus_stop')) return 'bus';
  if (has('ferry_terminal', 'marina')) return 'port';
  if (has('locality', 'postal_town', 'sublocality', 'administrative_area_level_1', 'administrative_area_level_2', 'administrative_area_level_3', 'country', 'neighborhood')) return 'ville';
  return 'lieu';
}

// Google Maps (par la fonction Supabase « places ») ; OpenStreetMap seulement si Google n'est pas disponible
let googleOff = !supabase;
async function google(body) {
  const { data, error } = await supabase.functions.invoke('places', { body });
  if (error || data?.error) { const e = new Error(data?.error || 'google'); e.google = true; throw e; }
  return data;
}
const newSession = () => (crypto.randomUUID ? crypto.randomUUID() : String(Math.random()).slice(2));

/** Choix d'un lieu : recherche Google Maps, résultats lisibles, lieu choisi bien visible */
export default function PlaceInput({ label, sub = null, value, onPick, onClear, allowFreeText = false, placeholder = 'Ville, gare, aéroport, adresse…' }) {
  const [q, setQ] = useState('');
  const [results, setResults] = useState([]);
  const [state, setState] = useState('idle'); // idle | loading | done | error
  const [editing, setEditing] = useState(!value?.label);
  const timer = useRef();
  const ctrl = useRef();
  const session = useRef(newSession());

  useEffect(() => { if (value?.label) setEditing(false); }, [value?.label]);

  function search(text) {
    setQ(text);
    clearTimeout(timer.current);
    if (text.trim().length < 3) { setResults([]); setState('idle'); return; }
    setState('loading');
    timer.current = setTimeout(async () => {
      ctrl.current?.abort();
      ctrl.current = new AbortController();
      const mine = ctrl.current;
      try {
        if (!googleOff) {
          try {
            const { results: rs } = await google({ action: 'autocomplete', input: text, session: session.current });
            if (mine.signal.aborted) return;
            setResults(rs.map((r) => ({ placeId: r.id, name: r.name, context: r.context, kind: kindOfGoogle(r.types) })));
            setState('done');
            return;
          } catch (e) {
            if (!e.google) throw e;
            googleOff = true; // pas de clé ou fonction absente : on reste sur OpenStreetMap
          }
        }
        const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=6&accept-language=fr&q=${encodeURIComponent(text)}`;
        const res = await fetch(url, { signal: mine.signal });
        const data = await res.json();
        setResults(data.map(describe));
        setState('done');
      } catch (e) {
        if (e.name !== 'AbortError') setState('error');
      }
    }, 550);
  }

  async function pick(r) {
    if (r.placeId) {
      // Coordonnées et adresse complète du lieu choisi (clôt la session de recherche Google)
      setState('loading');
      try {
        const d = await google({ action: 'details', id: r.placeId, session: session.current });
        const kind = r.kind;
        const city = (r.context || '').split(', ')[0];
        const label = kind === 'lieu'
          ? (d.address && !d.address.startsWith(r.name) ? `${r.name}, ${d.address}` : d.address || r.name)
          : [r.name, city && city !== r.name ? city : ''].filter(Boolean).join(', ');
        r = { name: r.name, context: r.context, kind, lat: d.lat, lon: d.lon, label };
      } catch {
        r = { name: r.name, context: r.context, kind: r.kind, lat: null, lon: null, label: [r.name, r.context].filter(Boolean).join(', ') };
      }
      session.current = newSession();
    }
    onPick(r);
    setQ('');
    setResults([]);
    setState('idle');
    setEditing(false);
  }

  if (!editing && value?.label) {
    return (
      <div className="place-chosen">
        <span className="place-tag">{label}{sub && <span className="place-time">{sub}</span>}</span>
        <span className="place-icon" aria-hidden="true"><Icon name={ICONS[value.kind] || 'pin'} size={18} /></span>
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="place-name">{value.name || value.label}</span>
          {(value.context || (value.name && value.label !== value.name)) && <span className="place-context">{value.context || value.label}</span>}
        </span>
        <button type="button" className="link" onClick={() => setEditing(true)}>Modifier</button>
        <button type="button" className="icon-btn ghost" aria-label={`Retirer le lieu (${label})`} onClick={() => { onClear(); setEditing(true); }} style={{ width: 36, height: 36, color: 'var(--faint)', marginRight: -8 }}>
          <Icon name="close" size={16} />
        </button>
      </div>
    );
  }

  return (
    <div className="place">
      <label className="place-search">
        <span className="place-tag">{label}{sub && <span className="place-time">{sub}</span>}</span>
        <span className="row grow" style={{ gap: 8 }}>
          <span style={{ display: 'flex', color: 'var(--muted)' }}><Icon name="M11 4.5a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13zM16 16l4 4" size={18} /></span>
          <input value={q} placeholder={placeholder} autoComplete="off" enterKeyHint="search"
            onChange={(e) => search(e.target.value)} autoFocus={!!value?.label}
            onKeyDown={(e) => {
              if (e.key !== 'Enter') return;
              e.preventDefault();
              if (results[0]) pick(results[0]);
              else if (allowFreeText && q.trim()) pick({ label: q.trim(), name: q.trim(), lat: null, lon: null, kind: 'lieu' });
            }} />
        </span>
        {q ? (
          <button type="button" className="link" onClick={() => { setQ(''); setResults([]); setState('idle'); }}>Effacer</button>
        ) : value?.label ? (
          <button type="button" className="link" onClick={() => setEditing(false)}>Annuler</button>
        ) : null}
      </label>
      {state === 'loading' && <p className="place-hint">Recherche…</p>}
      {state === 'error' && <p className="place-hint">Recherche impossible (connexion ?). Réessaie dans un instant.</p>}
      {state === 'done' && !results.length && !allowFreeText && <p className="place-hint">Aucun lieu trouvé. Essaie avec le nom de la ville.</p>}
      {allowFreeText && q.trim().length > 0 && (
        <button type="button" className="place-free" onClick={() => pick({ label: q.trim(), name: q.trim(), lat: null, lon: null, kind: 'lieu' })}>
          Utiliser « {q.trim()} » sans le situer sur la carte
        </button>
      )}
      {results.length > 0 && (
        <ul className="place-results" role="listbox" aria-label={`Lieux trouvés (${label})`}>
          {results.map((r, i) => (
            <li key={i}>
              <button type="button" role="option" aria-selected="false" onClick={() => pick(r)}>
                <span className="place-icon" aria-hidden="true"><Icon name={ICONS[r.kind] || 'pin'} size={18} /></span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="place-name">{r.name}</span>
                  {r.context && <span className="place-context">{r.context}</span>}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      {value?.label && editing && !q && <p className="place-hint">Actuellement : {value.label}</p>}
    </div>
  );
}
