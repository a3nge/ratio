/* Ratio — combos fond + texte et palettes.
   ComboPicker : un seul sélecteur de couleur, qu'on bascule entre « Fond » et « Texte », avec aperçu, suggestions
   de texte lisible et badge de lisibilité. Les palettes sont des suites de combos, construites à la main et réordonnables. */
import { useRef, useState } from 'react';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { palettesOf, uid, inkSuggestions, readability, sameHex, GENERATORS, generatePalette, colorWord } from '../lib/combos.js';
import { haptic } from '../lib/haptics.js';
import { tasteInkFor, learnInk, describeTaste, forgetTaste, tasteSamples, MIN_SAMPLES } from '../lib/taste.js';
import { ask } from '../lib/ask.js';
import Sheet from './Sheet.jsx';
import ColorField from './ColorField.jsx';
import { Icon, Grain } from './ui.jsx';
import { isPJ } from '../lib/design.js';
import { autoDuo, gradSpace } from '../lib/colors.js';

const SPARK = 'M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z';

/** Pastille « Aa » d'un combo */
export function ComboTile({ bg, ink, bg2, size = 48, onClick, label, pressed, children, name }) {
  const { auto } = inkSuggestions(bg);
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag type={onClick ? 'button' : undefined} className={'combo-tile' + (pressed ? ' on' : '')} onClick={onClick} aria-label={label || name} title={name} aria-pressed={onClick ? !!pressed : undefined}
      style={{ width: size, height: size, background: bg2 ? `radial-gradient(80% 110% at 100% 100%, ${bg2} 0%, transparent 70%), ${bg}` : bg, color: ink || auto }}>
      <Grain /><b>{children || 'Aa'}</b>
    </Tag>
  );
}

/** Badge de lisibilité (contraste texte / fond) */
export function ReadBadge({ bg, ink }) {
  const r = readability(bg, ink);
  return (
    <span className={'read-badge ' + (r.ok ? 'ok' : r.big ? 'mid' : 'bad')} role="status">
      <Icon name={r.ok ? 'check' : 'M12 8v5M12 16.5h.01M10.3 3.9 2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z'} size={14} stroke={2.4} />
      {r.label} · {r.text}:1
    </span>
  );
}

/**
 * Choix d'un combo : un seul sélecteur, pour le fond ou pour le texte.
 * ink = null → texte automatique (une variante lisible du fond).
 */
export function ComboPicker({ bg, ink, bg2, onChange, preview }) {
  const prefs = usePrefs();
  const pjMode = isPJ(prefs);
  const [target, setTarget] = useState('bg');
  const { auto, list } = inkSuggestions(bg);
  const shown = ink || auto;
  const taste = tasteInkFor(bg, prefs);
  const tasteN = tasteSamples(prefs).length;
  return (
    <div className="stack" style={{ gap: 12 }}>
      {preview && preview(bg, shown)}
      <div className="combo-target-row">
        <div className="segmented combo-target" role="tablist" aria-label="Couleur à régler">
          <button type="button" role="tab" aria-selected={target === 'bg'} onClick={() => setTarget('bg')}><i style={{ background: bg }} />Fond</button>
          {pjMode && <button type="button" role="tab" aria-selected={target === 'bg2'} onClick={() => setTarget('bg2')}><i style={{ background: bg2 || autoDuo(bg) }} />Fond 2{bg2 ? '' : ' · auto'}</button>}
          <button type="button" role="tab" aria-selected={target === 'ink'} onClick={() => setTarget('ink')}><i style={{ background: shown }} />Texte{ink ? '' : ' · auto'}</button>
        </div>
        <button type="button" className="combo-swap" onClick={() => { haptic(); onChange({ bg: shown, ink: bg }); }} aria-label="Inverser le fond et le texte" title="Inverser le fond et le texte">
          <Icon name="M7 4v16M7 4 4 7M7 4l3 3M17 20V4M17 20l-3-3M17 20l3-3" size={20} stroke={2.2} /><span>Inverser</span>
        </button>
      </div>
      <div className="between" style={{ gap: 8, flexWrap: 'wrap' }}>
        <span className="muted small">{target === 'bg' ? 'Le texte suit tout seul, sauf si tu le choisis.' : 'Le texte et l’icône posés sur ce fond.'}</span>
        <ReadBadge bg={bg} ink={shown} />
      </div>
      {target === 'bg' && taste && !sameHex(taste, ink || '') && (
        <button type="button" className="taste-hint" onClick={() => { haptic(); onChange({ bg, ink: taste }); }}>
          <span className="combo-sugg-dot" style={{ background: bg, color: taste }}>Aa</span>
          <span className="grow" style={{ minWidth: 0, textAlign: 'left' }}><b style={{ display: 'block' }}>Texte selon tes goûts</b><span className="muted small">Appris de {tasteN} combo{tasteN > 1 ? 's' : ''} · touche pour l’appliquer</span></span>
          <Icon name={SPARK} size={18} />
        </button>
      )}
      {target === 'ink' && (
        <div className="combo-sugg" role="radiogroup" aria-label="Suggestions de texte">
          {taste && (
            <button type="button" role="radio" className="taste" aria-checked={!!ink && sameHex(ink, taste)} onClick={() => { haptic(); onChange({ bg, ink: taste }); }}>
              <span className="combo-sugg-dot" style={{ background: bg, color: taste }}>Aa</span><span>Selon tes goûts<small className="muted" style={{ display: 'block' }}>{tasteN} exemple{tasteN > 1 ? 's' : ''}</small></span>
            </button>
          )}
          <button type="button" role="radio" aria-checked={!ink} onClick={() => { haptic(); onChange({ bg, ink: null }); }}>
            <span className="combo-sugg-dot" style={{ background: bg, color: auto }}>Aa</span>Automatique
          </button>
          {list.map((s) => (
            <button key={s.id} type="button" role="radio" aria-checked={!!ink && sameHex(ink, s.ink)} onClick={() => { haptic(); onChange({ bg, ink: s.ink }); }}>
              <span className="combo-sugg-dot" style={{ background: bg, color: s.ink }}>Aa</span>{s.label}
            </button>
          ))}
        </div>
      )}
      {target === 'bg2' && (
        <>
          <span className="cf-duo-preview" style={{ '--tile': bg, '--tile2': bg2 || autoDuo(bg), '--tsp': gradSpace(bg, bg2 || autoDuo(bg)) }} aria-hidden="true" />
          <div className="segmented light" role="radiogroup" aria-label="Deuxième fond">
            <button type="button" role="radio" aria-checked={!bg2} onClick={() => { haptic(); onChange({ bg2: null }); }}>Automatique</button>
            <button type="button" role="radio" aria-checked={!!bg2} onClick={() => { haptic(); onChange({ bg2: bg2 || autoDuo(bg) }); }}>Au choix</button>
          </div>
          {bg2 && <ColorField label="Deuxième fond" value={bg2} onChange={(c) => onChange({ bg2: c })} noPalettes noDuo />}
        </>
      )}
      {target === 'bg' && <ColorField label="Fond" value={bg} onChange={(c) => onChange({ bg: c, ink })} onCombo={(c) => onChange({ bg: c.bg, ink: c.ink || null, ...(c.bg2 ? { bg2: c.bg2 } : {}) })} noDuo={pjMode} />}
      {target === 'ink' && <ColorField label="Texte sur mesure" value={shown} onChange={(c) => onChange({ bg, ink: c })} noPalettes noDuo />}
    </div>
  );
}

/** Aperçu générique d'un combo sur de vrais objets de Ratio */
export function ComboPreview({ bg, ink, name = 'Maison' }) {
  return (
    <div className="combo-preview" aria-label="Aperçu">
      <div className="combo-prev-card" style={{ background: bg, color: ink }}><Grain /><span className="caps" style={{ color: ink }}>À faire</span><b>{name}</b><span className="small">1 sur 4</span></div>
      <div className="stack" style={{ gap: 6 }}>
        <span className="combo-prev-pill" style={{ background: bg, color: ink }}><Icon name="check" size={14} stroke={2.4} />Activité</span>
        <span className="combo-prev-tag" style={{ background: bg, color: ink }}>Étiquette</span>
      </div>
    </div>
  );
}

/* ---------- Réglages › Palettes ---------- */
export default function PaletteSettings() {
  const prefsP = usePrefs();
  const prefs = usePrefs();
  const palettes = palettesOf(prefs);
  const [edit, setEdit] = useState(null);
  const [gen, setGen] = useState(false);
  return (
    <section className="stack" style={{ gap: 14 }}>
      <p className="muted" style={{ margin: 0 }}>{isPJ(prefsP) ? 'Une palette regroupe des combos : un fond, un texte, et si tu veux un deuxième fond pour le dégradé. Tu les retrouves dans chaque choix de couleur : une pastille donne tout d’un coup.' : 'Une palette regroupe des combos fond + texte. Tu les retrouves dans chaque choix de couleur : une pastille donne le fond et le texte d’un coup.'}</p>
      <TasteCard />
      {palettes.map((p) => (
        <button key={p.id} type="button" className="card palette-row" onClick={() => setEdit(p)}>
          <span className="grow stack" style={{ gap: 8, minWidth: 0 }}>
            <b>{p.name}</b>
            <span className="palette-tiles">
              {p.combos.slice(0, 7).map((c) => <ComboTile key={c.id} bg={c.bg} ink={c.ink} bg2={c.bg2} name={c.name} size={34} />)}
              {p.combos.length > 7 && <span className="muted small">+{p.combos.length - 7}</span>}
              {!p.combos.length && <span className="muted small">Vide</span>}
            </span>
          </span>
          <Icon name="right" size={16} />
        </button>
      ))}
      <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
        <button type="button" className="btn primary" onClick={() => setGen(true)}><Icon name="M12 3l1.8 4.7L18.5 9.5l-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8zM19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z" size={16} />Créer depuis une couleur</button>
        <button type="button" className="btn" onClick={() => setEdit({ id: uid(), name: '', combos: [], isNew: true })}><Icon name="plus" size={16} />Palette vide</button>
      </div>
      {edit && <PaletteSheet palette={edit} onClose={() => setEdit(null)} />}
      {gen && <GeneratorSheet onClose={() => setGen(false)} onDone={(p) => { setGen(false); setEdit(p); }} />}
    </section>
  );
}

function PaletteSheet({ palette, onClose }) {
  const prefs = usePrefs();
  const [name, setName] = useState(palette.name);
  const [combos, setCombos] = useState(palette.combos);
  const [editing, setEditing] = useState(null); // { combo, index } ; index -1 = nouveau
  const drag = useRef(null);
  const move = (from, to) => setCombos((cs) => { const a = [...cs]; const [x] = a.splice(from, 1); a.splice(to, 0, x); return a; });
  const save = () => {
    if (!name.trim()) return;
    const all = palettesOf(prefs);
    const row = { id: palette.id, name: name.trim(), combos };
    setPrefs({ palettes: palette.isNew ? [...all, row] : all.map((p) => (p.id === palette.id ? row : p)) });
    // Seuls les textes choisis à la main servent d'exemples (pas ceux d'une palette générée telle quelle)
    learnInk(combos.filter((c) => c.ink && c.hand).map((c) => ({ bg: c.bg, ink: c.ink })));
    onClose();
  };
  const del = async () => {
    if (!await ask(`Supprimer la palette « ${palette.name} » ?`, { ok: 'Supprimer', danger: true })) return;
    setPrefs({ palettes: palettesOf(prefs).filter((p) => p.id !== palette.id) });
    onClose();
  };
  const title = palette.isNew ? 'Nouvelle palette' : 'Modifier la palette';
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span style={{ width: 44 }} /></div>
        <label className="field"><span className="field-label">Nom</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Automne, travail, chambre…" autoFocus={palette.isNew} /></label>
        <div className="stack" style={{ gap: 8 }}>
          <div className="between"><span className="field-label">Combos</span>{combos.length > 1 && <span className="muted small">Fais glisser ⠿ pour changer l’ordre</span>}</div>
          <div className="combo-list">
            {combos.map((c, i) => (
              <div key={c.id} className="combo-row">
                <button type="button" className="combo-row-main" onClick={() => setEditing({ combo: c, index: i })} aria-label={`Modifier le combo ${c.name || i + 1}`}>
                  <ComboTile bg={c.bg} ink={c.ink} bg2={c.bg2} size={44} />
                  <span className="grow" style={{ minWidth: 0, textAlign: 'left' }}>
                    <b className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{c.name || colorWord(c.bg)}</b>
                    <span className="muted small">Fond {c.bg}{c.bg2 ? ` → ${c.bg2}` : ''} · texte {c.ink || 'auto'}</span>
                  </span>
                </button>
                <span className="combo-handle" role="button" tabIndex={0} aria-label={`Déplacer le combo ${i + 1} (flèches haut et bas)`}
                  onKeyDown={(e) => { if (e.key === 'ArrowUp' && i > 0) { e.preventDefault(); move(i, i - 1); } if (e.key === 'ArrowDown' && i < combos.length - 1) { e.preventDefault(); move(i, i + 1); } }}
                  onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); const h = e.currentTarget.closest('.combo-row').offsetHeight + 8; drag.current = { i, y: e.clientY, h }; haptic(); }}
                  onPointerMove={(e) => {
                    const d = drag.current; if (!d) return;
                    const k = Math.round((e.clientY - d.y) / d.h);
                    if (!k) return;
                    const j = Math.max(0, Math.min(combos.length - 1, d.i + k));
                    if (j !== d.i) { move(d.i, j); d.y += (j - d.i) * d.h; d.i = j; }
                  }}
                  onPointerUp={() => { drag.current = null; }} onPointerCancel={() => { drag.current = null; }}>⠿</span>
              </div>
            ))}
            {!combos.length && <p className="muted small" style={{ margin: 0 }}>Aucun combo pour l’instant.</p>}
          </div>
          <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setEditing({ combo: { id: uid(), bg: combos[combos.length - 1]?.bg || '#702F3B', ink: null }, index: -1 })}><Icon name="plus" size={16} />Ajouter un combo</button>
        </div>
        <div className="q-foot"><button type="button" className="btn primary block q-main" onClick={save}>{name.trim() ? 'Enregistrer la palette' : 'Donne un nom à la palette'}</button></div>
        {!palette.isNew && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer la palette</button>}
      </div>
      {editing && (
        <ComboSheet combo={editing.combo} isNew={editing.index < 0} onClose={() => setEditing(null)}
          onSave={(c) => { const changed = editing.index < 0 || c.ink !== editing.combo.ink || c.bg !== editing.combo.bg; const cc = c.ink && changed ? { ...c, hand: true } : c; setCombos((cs) => (editing.index < 0 ? [...cs, cc] : cs.map((x, k) => (k === editing.index ? cc : x)))); setEditing(null); }}
          onDelete={() => { setCombos((cs) => cs.filter((_, k) => k !== editing.index)); setEditing(null); }} />
      )}
    </Sheet>
  );
}

function ComboSheet({ combo, isNew, onSave, onDelete, onClose }) {
  const [c, setC] = useState(combo);
  const title = isNew ? 'Nouveau combo' : 'Modifier le combo';
  return (
    <Sheet title={title} onClose={onClose} full>
      <div className="scroll-sheet">
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span style={{ width: 44 }} /></div>
        <div className="scroll-sheet-body">
        <label className="field"><span className="field-label">Nom du combo</span>
          <input className="input" value={c.name || ''} onChange={(e) => setC({ ...c, name: e.target.value })} placeholder={colorWord(c.bg)} /></label>
        <ComboPicker bg={c.bg} ink={c.ink} bg2={c.bg2} onChange={(p) => setC({ ...c, ...p })} preview={(bg, ink) => <ComboPreview bg={bg} ink={ink} name={c.name || colorWord(bg)} />} />
        {!isNew && <button type="button" className="q-danger" onClick={onDelete}><Icon name="trash" size={17} />Retirer de la palette</button>}
        </div>
        <div className="q-foot"><button type="button" className="btn primary block q-main" onClick={() => onSave({ ...c, name: (c.name || '').trim() || colorWord(c.bg) })}>{isNew ? 'Ajouter à la palette' : 'Enregistrer le combo'}</button></div>
      </div>
    </Sheet>
  );
}

/** Créer une palette à partir d'une seule couleur : on choisit la couleur et un style, la palette se remplit toute seule */
function GeneratorSheet({ onClose, onDone }) {
  const [color, setColor] = useState('#C76B86');
  const [kind, setKind] = useState('nuances');
  const prefs = usePrefs();
  const hasTaste = tasteSamples(prefs).length >= MIN_SAMPLES;
  const [text, setText] = useState(hasTaste ? 'gout' : 'meme');
  const combos = generatePalette(color, kind, text);
  const g = GENERATORS.find((x) => x.id === kind);
  const create = () => {
    const pal = { id: uid(), name: `${colorWord(color)} · ${g.label.toLowerCase()}`, combos, isNew: true };
    onDone(pal);
  };
  return (
    <Sheet title="Créer depuis une couleur" onClose={onClose} full>
      <div className="scroll-sheet">
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Créer depuis une couleur</b><span style={{ width: 44 }} /></div>
        <div className="scroll-sheet-body">
        <div className="gen-preview" aria-label="Aperçu de la palette">
          {combos.map((c) => (
            <span key={c.id} className="gen-swatch" style={{ background: c.bg, color: c.ink || inkSuggestions(c.bg).auto }}>
              <Grain /><b>Aa</b><small>{c.name}</small>
            </span>
          ))}
        </div>
        <ColorField label="Ta couleur de départ" value={color} onChange={setColor} />
        <div className="stack" style={{ gap: 8 }}>
          <span className="field-label">Style</span>
          <div className="gen-kinds" role="radiogroup" aria-label="Style de palette">
            {GENERATORS.map((x) => (
              <button key={x.id} type="button" role="radio" aria-checked={kind === x.id} onClick={() => { haptic(); setKind(x.id); }}>
                <b>{x.label}</b><span className="muted small">{x.desc}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <span className="field-label">Texte des combos</span>
          <div className="segmented light" role="radiogroup" aria-label="Texte des combos">
            {hasTaste && <button type="button" role="radio" aria-checked={text === 'gout'} onClick={() => setText('gout')}>Selon tes goûts</button>}
            <button type="button" role="radio" aria-checked={text === 'meme'} onClick={() => setText('meme')}>Même teinte</button>
            <button type="button" role="radio" aria-checked={text === 'auto'} onClick={() => setText('auto')}>Automatique</button>
          </div>
        </div>
        <span className="muted small" style={{ textAlign: 'center' }}>Tu pourras ensuite renommer, modifier, retirer ou réordonner chaque combo.</span>
        </div>
        <div className="q-foot"><button type="button" className="btn primary block q-main" onClick={create}>Créer cette palette ({combos.length} combos)</button></div>
      </div>
    </Sheet>
  );
}

/** Ce que Ratio a appris de tes choix de texte */
function TasteCard() {
  const prefs = usePrefs();
  const d = describeTaste(prefs);
  const n = tasteSamples(prefs).length;
  return (
    <section className="card taste-card" aria-label="Tes goûts de texte">
      <div className="row" style={{ gap: 10, alignItems: 'flex-start' }}>
        <span className="taste-ico" aria-hidden="true"><Icon name={SPARK} size={18} /></span>
        <div className="grow stack" style={{ gap: 4, minWidth: 0 }}>
          <b>Tes goûts de texte</b>
          {d ? <span>{d.text}</span> : <span className="muted">Choisis toi-même le texte de {MIN_SAMPLES - n > 1 ? `${MIN_SAMPLES - n} combos` : 'un combo de plus'} : Ratio apprendra ce que tu aimes et te le proposera ensuite.</span>}
          <span className="muted small">{n ? `Appris de ${n} choix · ` : ''}chaque texte choisi à la main affine les propositions.</span>
        </div>
      </div>
      {n > 0 && <button type="button" className="link small" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={async () => { if (await ask('Oublier ce que Ratio a appris de tes choix de texte ?', { ok: 'Oublier' })) forgetTaste(); }}>Repartir de zéro</button>}
    </section>
  );
}
