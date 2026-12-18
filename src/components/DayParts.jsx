/* Ratio — Journée : icône (embarquée ou Iconify), choix d'icône, de couleur et de texture, personnes. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { BUNDLED } from '../lib/dayIcons.js';
import { DAY_COLORS, TEXTURES, paint, dayColorName } from '../lib/day.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from './ui.jsx';
import Sheet from './Sheet.jsx';

/** Icône d'une tâche : embarquée (instantanée), sinon chargée depuis Iconify ; à défaut, l'initiale */
export function DayIcon({ icon, color = 'currentColor', size = 24, fallback = '' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [icon]);
  if (icon && BUNDLED[icon]) {
    return (
      <svg width={size} height={size} viewBox="0 0 256 256" aria-hidden="true" style={{ color, flexShrink: 0 }}
        dangerouslySetInnerHTML={{ __html: BUNDLED[icon].b }} />
    );
  }
  if (icon && !failed) {
    const [set, name] = icon.split(':');
    const tint = color.startsWith('#') ? `?color=${encodeURIComponent(color)}` : '';
    return <img src={`https://api.iconify.design/${set}/${name}.svg${tint}`} width={size} height={size} alt="" loading="lazy" onError={() => setFailed(true)} style={{ flexShrink: 0 }} />;
  }
  return <span aria-hidden="true" style={{ width: size, height: size, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size * 0.6, color, flexShrink: 0 }}>{(fallback || '•').slice(0, 1).toUpperCase()}</span>;
}

/** Pastille de couleur avec sa texture */
export function PaintDot({ color, texture, size = 28, selected = false }) {
  return <span className={'paint-dot' + (selected ? ' on' : '')} style={{ width: size, height: size, background: paint(color, texture) }} aria-hidden="true" />;
}

// Recherche Iconify en anglais : quelques mots français courants traduits
const FR_EN = {
  neige: 'snow', manger: 'food', repas: 'food', cuisine: 'cooking', courses: 'shopping', sport: 'sport', dormir: 'sleep', lit: 'bed', voiture: 'car', travail: 'work',
  ordinateur: 'computer', livre: 'book', lire: 'book', musique: 'music', chien: 'dog', chat: 'cat', bebe: 'baby', enfant: 'child', ecole: 'school', medecin: 'doctor',
  sante: 'health', argent: 'money', maison: 'home', jardin: 'garden', plante: 'plant', fleur: 'flower', cafe: 'coffee', the: 'tea', eau: 'water', douche: 'shower', bain: 'bath',
  menage: 'clean', linge: 'laundry', velo: 'bike', course: 'run', marcher: 'walk', piscine: 'swim', telephone: 'phone', appel: 'call', reunion: 'meeting', fete: 'party',
  cadeau: 'gift', anniversaire: 'birthday', avion: 'plane', train: 'train', bus: 'bus', film: 'movie', jeu: 'game', photo: 'camera', peinture: 'paint', dessin: 'draw',
  priere: 'pray', meditation: 'meditation', yoga: 'yoga', dents: 'tooth', cheveux: 'hair', vetements: 'clothes', poubelle: 'trash', soleil: 'sun', lune: 'moon', pluie: 'rain',
  hiver: 'winter', noel: 'christmas', patinoire: 'skate', patin: 'skate', ski: 'ski', montagne: 'mountain', plage: 'beach', mer: 'sea', guitare: 'guitar', piano: 'piano',
  ecrire: 'write', mail: 'mail', courrier: 'mail', banque: 'bank', pharmacie: 'pharmacy', medicament: 'pill', coiffeur: 'barber', boulangerie: 'bread', pain: 'bread',
};
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
const SETS = [
  { id: 'ph', label: 'Pleines', suffix: '-fill' },
  { id: 'ph-line', label: 'Traits', prefix: 'ph', suffix: '-bold' },
  { id: 'fluent-emoji-flat', label: 'Émojis' },
  { id: 'mdi', label: 'Material' },
];

/** Choix d'une icône : bibliothèque embarquée (mots-clés français) + recherche Iconify (des milliers d'icônes) */
export function IconPicker({ value, color, onPick, onClose }) {
  const [q, setQ] = useState('');
  const [set, setSet] = useState(SETS[0]);
  const [remote, setRemote] = useState({ q: '', icons: [], loading: false, error: '' });
  const timer = useRef();
  const local = useMemo(() => {
    const f = fold(q);
    return Object.entries(BUNDLED).filter(([n, v]) => !f || fold(v.k).includes(f) || n.includes(f)).map(([n]) => n);
  }, [q]);
  useEffect(() => {
    clearTimeout(timer.current);
    const f = fold(q);
    if (f.length < 2) { setRemote({ q: '', icons: [], loading: false, error: '' }); return; }
    timer.current = setTimeout(async () => {
      const query = f.split(/\s+/).map((w) => FR_EN[w] || w).join(' ');
      setRemote((r) => ({ ...r, loading: true, error: '' }));
      try {
        const prefix = set.prefix || set.id;
        const res = await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=160&prefixes=${prefix}`);
        const data = await res.json();
        let icons = data.icons || [];
        if (set.suffix) { const keep = icons.filter((n) => n.endsWith(set.suffix)); icons = keep.length ? keep : icons; }
        let wider = false;
        if (!icons.length) {
          // Rien dans ce style : on cherche dans toutes les collections d'Iconify
          const all = await (await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=60`)).json();
          icons = all.icons || [];
          wider = icons.length > 0;
        }
        setRemote({ q: f, icons: icons.filter((n) => !BUNDLED[n]).slice(0, 60), loading: false, error: '', wider });
      } catch {
        setRemote({ q: f, icons: [], loading: false, error: 'Recherche indisponible (hors ligne ?)' });
      }
    }, 350);
    return () => clearTimeout(timer.current);
  }, [q, set]);
  const pick = (n) => { haptic(); onPick(n); onClose(); };
  const Cell = ({ n }) => (
    <button type="button" className={'icon-cell' + (value === n ? ' on' : '')} onClick={() => pick(n)} aria-label={n.split(':')[1]} title={n}>
      <DayIcon icon={n} color={color} size={26} />
    </button>
  );
  return (
    <Sheet title="Icône" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)' }} onClick={() => { onPick(null); onClose(); }}>Aucune</button>
          <b>Icône</b>
          <button className="link" onClick={onClose}>Fermer</button>
        </div>
        <label className="search-field">
          <Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher : café, sport, neige…" aria-label="Chercher une icône" />
        </label>
        {local.length > 0 && (
          <section className="stack" style={{ gap: 6 }}>
            {q && <h3 className="caps" style={{ margin: 0 }}>Bibliothèque</h3>}
            <div className="icon-grid">{local.map((n) => <Cell key={n} n={n} />)}</div>
          </section>
        )}
        {fold(q).length >= 2 && (
          <section className="stack" style={{ gap: 8 }}>
            <div className="between">
              <h3 className="caps" style={{ margin: 0 }}>Plus d’icônes</h3>
              <span className="muted small">via Iconify</span>
            </div>
            <div className="chips" role="tablist" aria-label="Style d’icônes">
              {SETS.map((x) => <button key={x.id} role="tab" aria-selected={set.id === x.id} aria-pressed={set.id === x.id} onClick={() => setSet(x)}>{x.label}</button>)}
            </div>
            {remote.loading && <p className="muted small" style={{ margin: 0 }}>Recherche…</p>}
            {!remote.loading && remote.wider && <p className="muted small" style={{ margin: 0 }}>Rien dans ce style : voici des icônes d’autres collections.</p>}
            {remote.error && <p className="muted small" style={{ margin: 0 }}>{remote.error}</p>}
            {!remote.loading && !remote.error && remote.q && !remote.icons.length && <p className="muted small" style={{ margin: 0 }}>Rien trouvé. Essaie un mot en anglais (« skate », « laundry »…).</p>}
            <div className="icon-grid">{remote.icons.map((n) => <Cell key={n} n={n} />)}</div>
          </section>
        )}
      </div>
    </Sheet>
  );
}

/** Choix de la couleur et de la texture */
export function ColorPicker({ color, texture, icon, onChange, onClose }) {
  return (
    <Sheet title="Couleur" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <span style={{ width: 60 }} />
          <b>Couleur</b>
          <button className="link" onClick={onClose}>OK</button>
        </div>
        <div className="color-preview" style={{ background: paint(color, texture) }}>
          <DayIcon icon={icon} color={inkFor(color)} size={34} />
          <span style={{ color: inkFor(color) }}>{dayColorName(color)}</span>
        </div>
        <div className="chips" role="radiogroup" aria-label="Texture" style={{ marginRight: 0 }}>
          {TEXTURES.map((t) => (
            <button key={t.id} role="radio" aria-checked={texture === t.id} aria-pressed={texture === t.id} onClick={() => { haptic(); onChange({ texture: t.id }); }}>
              <PaintDot color={color} texture={t.id} size={16} />{t.label}
            </button>
          ))}
        </div>
        <div className="day-palette" role="radiogroup" aria-label="Couleur">
          {DAY_COLORS.map((x) => (
            <button key={x.c} role="radio" aria-checked={x.c === color} aria-label={x.name} title={x.name} onClick={() => { haptic(); onChange({ color: x.c }); }}>
              <PaintDot color={x.c} texture={texture} size={40} selected={x.c === color} />
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

/** Pastille d'une personne */
export function Avatar({ person, size = 22 }) {
  if (!person) return null;
  return (
    <span className="avatar" title={person.name} style={{ width: size, height: size, fontSize: size * 0.48, background: person.color, color: inkFor(person.color) }}>
      {person.name.slice(0, 1).toUpperCase()}
    </span>
  );
}
