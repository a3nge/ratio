/* Ratio — réglages de la Journée : actions par défaut (durée, couleur, icône) et personnes. */
import { useRef, useState } from 'react';
import { useStore, insert, insertMany, update, remove, removeWhere, toast } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { useDragSort } from '../lib/dragSort.js';
import { paint, durLabel, DEFAULT_PRESETS, DURATIONS, DAY_COLORS, dayColorName } from '../lib/day.js';
import { BackButton, Icon } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import { DayIcon, IconPicker, ColorPicker, PaintDot, Avatar } from '../components/DayParts.jsx';
import { usePresets } from './Day.jsx';

/** Les actions livrées avec Ratio deviennent les tiennes dès la première modification */
async function materialize(presets) {
  if (!presets[0]?.builtin) return presets;
  return insertMany('day_presets', DEFAULT_PRESETS.map((p, i) => ({ ...p, position: i })));
}

function PresetSheet({ preset, onSave, onDelete, onClose }) {
  const [f, setF] = useState(() => ({ title: '', duration: 30, color: '#F29CB8', texture: 'grain', icon: null, ...preset }));
  const [picker, setPicker] = useState(null);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  return (
    <Sheet title="Action par défaut" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); if (!f.title.trim()) { toast('Donne un nom.'); return; } onSave({ title: f.title.trim(), duration: Math.max(5, Number(f.duration) || 30), color: f.color, texture: f.texture, icon: f.icon }); }}>
        <div className="between">
          <button type="button" className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>{preset ? 'Modifier l’action' : 'Nouvelle action'}</b>
          <button type="submit" className="link" style={{ minHeight: 44, fontWeight: 700 }}>OK</button>
        </div>
        <div className="task-title-row">
          <button type="button" className="task-big-pill" style={{ background: paint(f.color, f.texture) }} onClick={() => setPicker('icon')} aria-label="Choisir une icône">
            <DayIcon icon={f.icon} color={inkFor(f.color)} size={30} fallback={f.title || '+'} />
          </button>
          <input className="title-input grow" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Nom de l’action" aria-label="Nom de l’action" autoFocus={!preset} />
        </div>
        <button type="button" className="form-row" onClick={() => setPicker('color')}>
          <span>Couleur</span>
          <span className="row" style={{ gap: 8 }}><span className="muted small">{dayColorName(f.color)}</span><PaintDot color={f.color} texture={f.texture} size={22} /><Icon name="right" size={16} /></span>
        </button>
        <div className="stack" style={{ gap: 6 }}>
          <span className="field-label">Durée</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {DURATIONS.map((d) => <button type="button" key={d} aria-pressed={Number(f.duration) === d} onClick={() => set({ duration: d })}>{durLabel(d)}</button>)}
            <label className="dur-custom"><input type="number" inputMode="numeric" min="5" step="5" value={f.duration} onChange={(e) => set({ duration: e.target.value })} aria-label="Durée en minutes" /> min</label>
          </div>
        </div>
        {preset && <button type="button" className="btn block danger" onClick={onDelete}>Supprimer l’action</button>}
      </form>
      {picker === 'icon' && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(null)} />}
      {picker === 'color' && <ColorPicker color={f.color} texture={f.texture} icon={f.icon} onChange={set} onClose={() => setPicker(null)} />}
    </Sheet>
  );
}

function PersonSheet({ person, onClose }) {
  const people = useStore((s) => s.day_people);
  const [name, setName] = useState(person?.name || '');
  const [color, setColor] = useState(person?.color || DAY_COLORS[20].c);
  async function save() {
    if (!name.trim()) { toast('Donne un prénom.'); return; }
    if (person) await update('day_people', person.id, { name: name.trim(), color });
    else await insert('day_people', { name: name.trim(), color, position: people.length });
    onClose();
  }
  return (
    <Sheet title="Personne" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="between">
          <button type="button" className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>{person ? 'Modifier' : 'Nouvelle personne'}</b>
          <button type="submit" className="link" style={{ minHeight: 44, fontWeight: 700 }}>OK</button>
        </div>
        <div className="row" style={{ gap: 12 }}>
          <Avatar person={{ name: name || '?', color }} size={44} />
          <input className="title-input grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="Prénom" aria-label="Prénom" autoFocus={!person} />
        </div>
        <div className="day-palette" role="radiogroup" aria-label="Couleur">
          {DAY_COLORS.map((x) => (
            <button type="button" key={x.c} role="radio" aria-checked={x.c === color} aria-label={x.name} onClick={() => setColor(x.c)}>
              <PaintDot color={x.c} texture="uni" size={36} selected={x.c === color} />
            </button>
          ))}
        </div>
        {person && (
          <button type="button" className="btn block danger" onClick={async () => {
            if (!window.confirm(`Retirer ${person.name} ? Ses tâches restent, sans attribution.`)) return;
            await remove('day_people', person.id);
            onClose();
          }}>Retirer {person.name}</button>
        )}
      </form>
    </Sheet>
  );
}

export default function DaySettings() {
  const presets = usePresets();
  const people = [...useStore((s) => s.day_people)].sort((a, b) => a.position - b.position);
  const [sheet, setSheet] = useState(null);
  const listRef = useRef(null);
  const dnd = useDragSort(async (ids) => {
    const rows = await materialize(presets);
    const byTitle = (id) => (id.startsWith('def-') ? rows[Number(id.slice(4))] : rows.find((r) => r.id === id));
    ids.forEach((id, i) => { const r = byTitle(id); if (r) update('day_presets', r.id, { position: i }); });
  });

  async function savePreset(patch) {
    if (sheet.preset) {
      const rows = await materialize(presets);
      const target = sheet.preset.builtin ? rows[Number(sheet.preset.id.slice(4))] : sheet.preset;
      await update('day_presets', target.id, patch);
    } else {
      await materialize(presets);
      await insert('day_presets', { ...patch, position: presets.length });
    }
    haptic();
    setSheet(null);
  }
  async function deletePreset() {
    const rows = await materialize(presets);
    const target = sheet.preset.builtin ? rows[Number(sheet.preset.id.slice(4))] : sheet.preset;
    await remove('day_presets', target.id);
    setSheet(null);
  }

  return (
    <main className="screen no-tabs" style={{ gap: 18 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/journee" />
        <h1 style={{ fontSize: 30 }}>Réglages de la journée</h1>
      </header>

      <section className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h2 className="caps">Actions par défaut</h2>
          <button className="link" onClick={() => setSheet({ type: 'preset', preset: null })}>Ajouter</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Proposées en un geste quand tu ajoutes une tâche. Règle leur durée, leur couleur et leur icône ; glisse ≡ pour les réordonner.</p>
        <div className="card-rows" ref={listRef}>
          {presets.map((p) => (
            <div key={p.id} data-id={p.id} className="drag-row item-row preset-setting" onClick={() => setSheet({ type: 'preset', preset: p })}>
              <span className="preset-pill" style={{ background: paint(p.color, p.texture) }}><DayIcon icon={p.icon} color={inkFor(p.color)} size={20} fallback={p.title} /></span>
              <span className="grow ellipsis">{p.title}</span>
              <span className="muted small">{durLabel(p.duration)}</span>
              <span className="drag-handle" role="button" tabIndex={-1} aria-label={`Déplacer ${p.title}`} onClick={(e) => e.stopPropagation()}
                onPointerDown={(e) => dnd.onPointerDown(e, p.id, listRef.current)} onPointerMove={dnd.onPointerMove} onPointerUp={dnd.onPointerUp} onPointerCancel={dnd.onPointerUp}>
                <Icon name="M5 9h14M5 15h14" size={18} />
              </span>
            </div>
          ))}
        </div>
        {!presets[0]?.builtin && (
          <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={async () => {
            if (!window.confirm('Remettre les actions livrées avec Ratio ? Tes actions personnalisées seront remplacées.')) return;
            await removeWhere('day_presets', () => true);
            toast('Actions par défaut rétablies.');
          }}>Rétablir les actions d’origine</button>
        )}
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h2 className="caps">Personnes</h2>
          <button className="link" onClick={() => setSheet({ type: 'person', person: null })}>Ajouter</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Pour les tâches faites à plusieurs : attribue une tâche ou ses sous-tâches à chacun. Les tâches en même temps s’affichent côte à côte.</p>
        {people.length > 0 && (
          <div className="card-rows">
            {people.map((p) => (
              <button key={p.id} className="item-row" onClick={() => setSheet({ type: 'person', person: p })}>
                <Avatar person={p} size={28} />
                <span className="grow">{p.name}</span>
                <Icon name="right" size={16} />
              </button>
            ))}
          </div>
        )}
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Widget</h2>
        <p className="muted small" style={{ margin: 0 }}>Dans Scriptable, mets le paramètre <code style={{ color: 'var(--pink)' }}>journee</code> pour voir la tâche en cours et les suivantes (Réglages → Widgets).</p>
      </section>

      {sheet?.type === 'preset' && <PresetSheet preset={sheet.preset} onSave={savePreset} onDelete={deletePreset} onClose={() => setSheet(null)} />}
      {sheet?.type === 'person' && <PersonSheet person={sheet.person} onClose={() => setSheet(null)} />}
    </main>
  );
}
