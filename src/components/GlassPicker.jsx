// Ratio — choix d'une icône (design Plein Jour) : la bibliothèque d'icônes en verre, par thème, avec recherche
// et la couleur de l'icône (ses couleurs d'origine, ou une teinte au choix).
import { useMemo, useState } from 'react';
import GlassIcon from './GlassIcon.jsx';
import { LIB } from './glassLib.jsx';
import { POP_PJ, HARMO_PJ } from '../lib/colors.js';
import { fold, fuzzyMatch } from '../lib/fuzzy.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from './ui.jsx';

/** « glass:valise@#F59BB8 » → { kind: 'valise', tint: '#F59BB8' } */
export function parseGlass(v) {
  if (typeof v !== 'string' || !v.startsWith('glass:')) return null;
  const [kind, tint] = v.slice(6).split('@');
  return { kind, tint: tint || null };
}
const SW = [...POP_PJ, ...HARMO_PJ];

export default function GlassPicker({ value, onPick, onClose, withHead = false }) {
  const cur = parseGlass(value);
  const [q, setQ] = useState('');
  const [tint, setTint] = useState(cur?.tint || null);
  const f = fold(q.trim());
  const groups = useMemo(() => {
    if (!f) return LIB;
    const hits = LIB.flatMap(([, items]) => items).filter(([id, label, kw]) => fold(`${label} ${kw} ${id}`).includes(f) || fuzzyMatch(f, label));
    return [['Résultats', hits]];
  }, [f]);
  const pick = (id) => { haptic(); onPick(tint ? `glass:${id}@${tint}` : `glass:${id}`); };
  return (
    <div className="gp">
      {withHead && (
        <div className="gp-head"><b>Icône</b><button type="button" className="icon-btn" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button></div>
      )}
      <label className="glass-search">
        <Icon name="M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-3.5-3.5" size={18} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher : café, sport, valise…" aria-label="Chercher une icône" enterKeyHint="search" />
      </label>
      <div className="gp-tints" role="radiogroup" aria-label="Couleur de l’icône">
        <button type="button" role="radio" aria-checked={!tint} className={'gp-tint gp-auto' + (!tint ? ' on' : '')} onClick={() => { haptic(); setTint(null); }}>D’origine</button>
        {SW.map((x) => (
          <button key={x.c} type="button" role="radio" aria-checked={tint === x.c} aria-label={x.name} title={x.name}
            className={'gp-tint' + (tint === x.c ? ' on' : '')} onClick={() => { haptic(); setTint(x.c); }}><i style={{ background: x.c }} /></button>
        ))}
      </div>
      <div className="gp-body">
        {groups.map(([title, items]) => (
          <section key={title} className="gp-group">
            <span className="caps">{title}</span>
            <div className="gp-grid">
              {items.map(([id, label]) => (
                <button key={id} type="button" className={'gp-item' + (cur?.kind === id ? ' on' : '')} onClick={() => pick(id)} aria-label={label} aria-pressed={cur?.kind === id}>
                  <GlassIcon kind={id} color={tint || undefined} size={44} /><span>{label}</span>
                </button>
              ))}
            </div>
            {!items.length && <p className="muted small" style={{ margin: 0 }}>Aucune icône pour « {q.trim()} ».</p>}
          </section>
        ))}
        {value && <button type="button" className="link gp-none" onClick={() => { haptic(); onPick(null); }}>Sans icône</button>}
      </div>
    </div>
  );
}
