/* Ratio — palettes de couleurs et ensembles fond / texte.
   Une palette regroupe des couleurs à retrouver dans tous les choix de couleur.
   Un ensemble fixe la couleur du texte (et des icônes) posée sur un fond : il s'applique partout où ce fond est utilisé. */
import { useState } from 'react';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { autoInkFor, contrastOf, inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import Sheet from './Sheet.jsx';
import ColorField from './ColorField.jsx';
import { Icon, Grain } from './ui.jsx';

const uid = () => Math.random().toString(36).slice(2, 10);
const same = (a, b) => String(a || '').toUpperCase() === String(b || '').toUpperCase();

/** Petit aperçu « Aa » d'un fond avec sa couleur de texte */
export function PairChip({ bg, ink, size = 44, onClick, label, pressed }) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag type={onClick ? 'button' : undefined} className="pair-chip" onClick={onClick} aria-label={label} aria-pressed={pressed}
      style={{ width: size, height: size, background: bg, color: ink || inkFor(bg) }}>
      <Grain /><b>Aa</b>
    </Tag>
  );
}

/** Choix de la couleur du texte et de l'icône sur un fond (automatique ou personnalisée) */
export function InkPicker({ bg }) {
  const prefs = usePrefs();
  const list = prefs.inkPairs || [];
  const mine = list.find((p) => same(p.bg, bg));
  const auto = autoInkFor(bg);
  const ink = mine?.ink || auto;
  const ratio = contrastOf(bg, ink);
  const setInk = (v) => {
    haptic();
    const rest = list.filter((p) => !same(p.bg, bg));
    setPrefs({ inkPairs: v ? [...rest, { id: mine?.id || uid(), bg, ink: v }] : rest });
  };
  return (
    <div className="stack" style={{ gap: 10 }}>
      <span className="field-label">Couleur du texte et de l’icône</span>
      <div className="segmented light" role="radiogroup" aria-label="Couleur du texte">
        <button type="button" role="radio" aria-checked={!mine} onClick={() => setInk(null)}>Automatique</button>
        <button type="button" role="radio" aria-checked={!!mine} onClick={() => !mine && setInk(auto)}>Personnalisée</button>
      </div>
      {!mine && <span className="muted small">Une variante de la couleur du fond, assez contrastée pour être lisible.</span>}
      {mine && (
        <>
          <ColorField label="Texte et icône" value={mine.ink} onChange={(c) => setInk(c)} />
          <span className="muted small">S’applique partout où ce fond est utilisé. Tu retrouves tes ensembles dans Réglages › Palettes.</span>
        </>
      )}
      {ratio < 4.5 && <p className="banner soft" style={{ margin: 0 }} role="status">Contraste faible ({ratio.toFixed(1).replace('.', ',')}:1) : le texte risque d’être difficile à lire. Vise 4,5:1 au moins.</p>}
    </div>
  );
}

export default function PaletteSettings() {
  const prefs = usePrefs();
  const palettes = prefs.palettes || [];
  const pairs = prefs.inkPairs || [];
  const [editPal, setEditPal] = useState(null);
  const [editPair, setEditPair] = useState(null);
  return (
    <section className="stack" style={{ gap: 22 }}>
      <div className="stack" style={{ gap: 10 }}>
        <div className="between"><span className="caps">Mes palettes</span></div>
        <p className="muted small" style={{ margin: 0 }}>Des groupes de couleurs à retrouver dans chaque choix de couleur (onglet « Palettes »).</p>
        {palettes.map((p) => (
          <button key={p.id} type="button" className="card palette-row" onClick={() => setEditPal(p)}>
            <span className="grow" style={{ minWidth: 0 }}><b style={{ display: 'block' }}>{p.name}</b><span className="muted small">{p.colors.length} couleur{p.colors.length > 1 ? 's' : ''}</span></span>
            <span className="palette-dots" aria-hidden="true">{p.colors.slice(0, 8).map((c) => <i key={c} style={{ background: c }} />)}</span>
            <Icon name="right" size={16} />
          </button>
        ))}
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setEditPal({ id: uid(), name: '', colors: [], isNew: true })}><Icon name="plus" size={16} />Nouvelle palette</button>
      </div>

      <div className="stack" style={{ gap: 10 }}>
        <span className="caps">Ensembles fond / texte</span>
        <p className="muted small" style={{ margin: 0 }}>La couleur du texte et des icônes posés sur un fond. Sans ensemble, Ratio choisit une variante lisible du fond.</p>
        <div className="pair-grid">
          {pairs.map((p) => <PairChip key={p.bg} bg={p.bg} ink={p.ink} size={56} label={`Ensemble ${p.bg} / ${p.ink}, modifier`} onClick={() => setEditPair(p)} />)}
          <button type="button" className="pair-add" onClick={() => setEditPair({ id: uid(), bg: '#702F3B', ink: '#FCCCDC', isNew: true })} aria-label="Nouvel ensemble"><Icon name="plus" size={20} /></button>
        </div>
      </div>
      {editPal && <PaletteSheet palette={editPal} onClose={() => setEditPal(null)} />}
      {editPair && <PairSheet pair={editPair} onClose={() => setEditPair(null)} />}
    </section>
  );
}

function PaletteSheet({ palette, onClose }) {
  const prefs = usePrefs();
  const [name, setName] = useState(palette.name);
  const [colors, setColors] = useState(palette.colors);
  const [cur, setCur] = useState(palette.colors[0] || '#F29CB8');
  const list = prefs.palettes || [];
  const save = () => {
    if (!name.trim()) return;
    const row = { id: palette.id, name: name.trim(), colors };
    setPrefs({ palettes: palette.isNew ? [...list, row] : list.map((p) => (p.id === palette.id ? row : p)) });
    onClose();
  };
  const del = async () => {
    if (!await ask(`Supprimer la palette « ${palette.name} » ?`, { ok: 'Supprimer', danger: true })) return;
    setPrefs({ palettes: list.filter((p) => p.id !== palette.id) });
    onClose();
  };
  const title = palette.isNew ? 'Nouvelle palette' : 'Modifier la palette';
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span style={{ width: 44 }} /></div>
        <label className="field"><span className="field-label">Nom</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Automne, travail, chambre…" autoFocus={palette.isNew} /></label>
        <div className="stack" style={{ gap: 8 }}>
          <span className="field-label">Couleurs de la palette</span>
          <div className="swatches">
            {colors.map((c) => (
              <button key={c} type="button" className="swatch palette-del" style={{ background: c }} aria-label={`Retirer ${c}`} onClick={() => setColors(colors.filter((x) => x !== c))}>
                <Icon name="close" size={14} stroke={2.6} />
              </button>
            ))}
            {!colors.length && <span className="muted small">Aucune couleur pour l’instant.</span>}
          </div>
        </div>
        <ColorField label="Couleur à ajouter" value={cur} onChange={setCur} />
        <button type="button" className="btn" disabled={colors.some((c) => same(c, cur))} onClick={() => setColors([...colors, cur])}>
          {colors.some((c) => same(c, cur)) ? 'Déjà dans la palette' : 'Ajouter cette couleur'}
        </button>
        <div className="q-foot"><button type="button" className="btn primary block q-main" disabled={!name.trim()} onClick={save}>{name.trim() ? 'Enregistrer la palette' : 'Donne un nom à la palette'}</button></div>
        {!palette.isNew && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer la palette</button>}
      </div>
    </Sheet>
  );
}

function PairSheet({ pair, onClose }) {
  const prefs = usePrefs();
  const [bg, setBg] = useState(pair.bg);
  const [ink, setInk] = useState(pair.ink);
  const list = prefs.inkPairs || [];
  const ratio = contrastOf(bg, ink);
  const save = () => {
    const rest = list.filter((p) => !same(p.bg, pair.bg) && !same(p.bg, bg));
    setPrefs({ inkPairs: [...rest, { id: pair.id, bg, ink }] });
    onClose();
  };
  const del = () => { setPrefs({ inkPairs: list.filter((p) => !same(p.bg, pair.bg)) }); onClose(); };
  const title = pair.isNew ? 'Nouvel ensemble' : 'Modifier l’ensemble';
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span style={{ width: 44 }} /></div>
        <div className="pair-preview" style={{ background: bg, color: ink }}><Grain /><Icon name="check" size={26} stroke={2.4} /><b>Texte et icône</b></div>
        <ColorField label="Fond" value={bg} onChange={setBg} />
        <ColorField label="Texte et icône" value={ink} onChange={setInk} />
        <button type="button" className="link small" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={() => setInk(autoInkFor(bg))}>Reprendre la couleur automatique</button>
        {ratio < 4.5 && <p className="banner soft" style={{ margin: 0 }} role="status">Contraste faible ({ratio.toFixed(1).replace('.', ',')}:1) : vise 4,5:1 au moins pour que le texte reste lisible.</p>}
        <div className="q-foot"><button type="button" className="btn primary block q-main" onClick={save}>Enregistrer l’ensemble</button></div>
        {!pair.isNew && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer l’ensemble</button>}
      </div>
    </Sheet>
  );
}
