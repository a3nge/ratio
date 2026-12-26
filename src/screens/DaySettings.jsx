import { ask } from '../lib/ask.js';
/* Ratio — réglages de la Journée : actions par défaut (durée, couleur, icône) et personnes. */
import { useRef, useState } from 'react';
import { useStore, insert, insertMany, update, remove, removeWhere, toast } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { useDragSort } from '../lib/dragSort.js';
import { paint, durLabel, DEFAULT_PRESETS, DURATIONS, DAY_COLORS, dayColorName } from '../lib/day.js';
import { BackButton, Icon, DragHandle } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import ColorField from '../components/ColorField.jsx';
import { DayIcon, IconPicker, ColorPicker, PaintDot, Avatar } from '../components/DayParts.jsx';
import { usePresets, groupPresets } from './Day.jsx';
import { GrainQuick } from '../components/GrainSettings.jsx';
import { NotifLink } from '../components/NotificationSettings.jsx';

/** Les actions livrées avec Ratio deviennent les tiennes dès la première modification */
async function materialize(presets) {
  if (!presets[0]?.builtin) return presets;
  return insertMany('day_presets', DEFAULT_PRESETS.map((p, i) => ({ ...p, position: i })));
}

function PresetSheet({ preset, kind = 'action', categories = [], parentId = null, onSave, onDelete, onClose }) {
  const isCat = (preset?.kind || kind) === 'categorie';
  const catsOk = useStore((s) => s.dayCategoriesAvailable);
  const parent0 = categories.find((c) => c.id === (preset?.parent_id ?? parentId));
  const [f, setF] = useState(() => ({ title: '', duration: 30, color: '#F29CB8', texture: 'grain', icon: null, ...(parent0 && !preset ? { color: parent0.color, texture: parent0.texture, icon: parent0.icon, duration: parent0.duration } : {}), ...preset, parent_id: preset?.parent_id ?? parentId ?? null }));
  // Choisir une catégorie : l'action dérivée prend sa couleur, sa texture, son icône et sa durée
  const pickParent = (c) => set(c ? { parent_id: c.id, color: c.color, texture: c.texture, icon: c.icon || f.icon, duration: preset ? f.duration : c.duration } : { parent_id: null });
  const [picker, setPicker] = useState(null);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  return (
    <Sheet title="Action par défaut" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); if (!f.title.trim()) { toast('Donne un nom.'); return; } onSave({ title: f.title.trim(), duration: Math.min(1440, Math.max(1, Math.round(Number(f.duration)) || 30)), color: f.color, texture: f.texture, icon: f.icon, ...(catsOk ? { kind: isCat ? 'categorie' : 'action', parent_id: isCat ? null : f.parent_id } : {}) }); }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isCat ? (preset ? 'Modifier la catégorie' : 'Nouvelle catégorie') : preset ? 'Modifier l’action' : 'Nouvelle action'}</b><span />
        </div>
        <div className="task-title-row">
          <button type="button" className="task-big-pill" style={{ background: paint(f.color, f.texture) }} onClick={() => setPicker('icon')} aria-label="Choisir une icône">
            <DayIcon icon={f.icon} color={inkFor(f.color)} size={30} fallback={f.title || '+'} />
          </button>
          <input className="title-input grow" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder={isCat ? 'Sport, Maison, Travail…' : 'Nom de l’action'} aria-label={isCat ? 'Nom de la catégorie' : 'Nom de l’action'} autoFocus={!preset} />
        </div>
        {isCat && <p className="muted small" style={{ margin: '-6px 0 0' }}>Les actions dérivées de cette catégorie prennent sa couleur, son icône et sa durée. Si tu les changes ici, elles suivent (sauf celles que tu as personnalisées).</p>}
        {!isCat && catsOk && categories.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="field-label">Catégorie</span>
            <div className="chips" role="radiogroup" aria-label="Catégorie" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              <button type="button" role="radio" aria-checked={!f.parent_id} aria-pressed={!f.parent_id} onClick={() => pickParent(null)}>Aucune</button>
              {categories.map((c) => (
                <button type="button" key={c.id} role="radio" aria-checked={f.parent_id === c.id} aria-pressed={f.parent_id === c.id} onClick={() => pickParent(c)}>
                  <PaintDot color={c.color} texture={c.texture} size={14} />{c.title}
                </button>
              ))}
            </div>
          </div>
        )}
        <button type="button" className="form-row" onClick={() => setPicker('color')}>
          <span>Couleur</span>
          <span className="row" style={{ gap: 8 }}><span className="muted small">{dayColorName(f.color)}</span><PaintDot color={f.color} texture={f.texture} size={22} /><Icon name="right" size={16} /></span>
        </button>
        <div className="stack" style={{ gap: 6 }}>
          <span className="field-label">{isCat ? 'Durée par défaut' : 'Durée'}</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {DURATIONS.map((d) => <button type="button" key={d} aria-pressed={Number(f.duration) === d} onClick={() => set({ duration: d })}>{durLabel(d)}</button>)}
            <label className="dur-custom"><input type="number" inputMode="numeric" min="1" max="1440" step="1" value={f.duration} onChange={(e) => set({ duration: e.target.value })} aria-label="Durée en minutes" /> min</label>
          </div>
        </div>
        {preset && <button type="button" className="btn block danger" onClick={onDelete}>{isCat ? 'Supprimer la catégorie' : 'Supprimer l’action'}</button>}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">Enregistrer</button></div>
      </form>
      {picker === 'icon' && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(null)} />}
      {picker === 'color' && <ColorPicker color={f.color} texture={f.texture} icon={f.icon} onChange={set} onClose={() => setPicker(null)} />}
    </Sheet>
  );
}

function PersonSheet({ person, onClose }) {
  const people = useStore((s) => s.day_people);
  const [name, setName] = useState(person?.name || '');
  const [color, setColor] = useState(person?.color || DAY_COLORS[36].c);
  async function save() {
    if (!name.trim()) { toast('Donne un prénom.'); return; }
    if (person) await update('day_people', person.id, { name: name.trim(), color });
    else await insert('day_people', { name: name.trim(), color, position: people.length });
    onClose();
  }
  return (
    <Sheet title="Personne" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{person ? 'Modifier' : 'Nouvelle personne'}</b><span />
        </div>
        <div className="row" style={{ gap: 12 }}>
          <Avatar person={{ name: name || '?', color }} size={44} />
          <input className="title-input grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="Prénom" aria-label="Prénom" autoFocus={!person} />
        </div>
        <ColorField label="Couleur" value={color} onChange={setColor} />
        {person && (
          <button type="button" className="btn block danger" onClick={async () => {
            if (!await ask(`Retirer ${person.name} ? Ses tâches restent, sans attribution.`)) return;
            await remove('day_people', person.id);
            onClose();
          }}>Retirer {person.name}</button>
        )}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

export default function DaySettings() {
  const presets = usePresets();
  const people = [...useStore((s) => s.day_people)].sort((a, b) => a.position - b.position);
  const [sheet, setSheet] = useState(null);
  const listRef = useRef(null);
  const groups = groupPresets(presets);
  const boxes = useRef({});
  // Réordonner dans un groupe : les éléments reprennent les places qu'ils occupaient, dans le nouvel ordre
  const dnd = useDragSort(async (ids) => {
    const rows = await materialize(presets);
    const byTitle = (id) => (id.startsWith('def-') ? rows[Number(id.slice(4))] : rows.find((r) => r.id === id));
    const picked = ids.map(byTitle).filter(Boolean);
    const slots = picked.map((r) => r.position).sort((a, b) => a - b);
    picked.forEach((r, i) => { if (r.position !== slots[i]) update('day_presets', r.id, { position: slots[i] }); });
  });

  async function savePreset(patch) {
    if (sheet.preset) {
      const rows = await materialize(presets);
      const target = sheet.preset.builtin ? rows[Number(sheet.preset.id.slice(4))] : sheet.preset;
      await update('day_presets', target.id, patch);
      // Catégorie modifiée : ses actions dérivées suivent, sauf ce qu'on y a personnalisé
      if (target.kind === 'categorie') {
        for (const child of rows.filter((r) => r.parent_id === target.id)) {
          const follow = {};
          for (const k of ['color', 'texture', 'icon', 'duration']) if (child[k] === target[k] && patch[k] !== target[k]) follow[k] = patch[k];
          if (Object.keys(follow).length) await update('day_presets', child.id, follow);
        }
      }
    } else {
      await materialize(presets);
      await insert('day_presets', { ...patch, position: presets.reduce((m, p) => Math.max(m, p.position ?? 0), -1) + 1 });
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

  const presetRow = (p, child) => (
            <div key={p.id} data-id={p.id} className={'drag-row item-row preset-setting' + (child ? ' preset-child' : '')} onClick={() => setSheet({ type: 'preset', preset: p })}>
              <span className="preset-pill" style={{ background: paint(p.color, p.texture) }}><DayIcon icon={p.icon} color={inkFor(p.color)} size={20} fallback={p.title} /></span>
              <span className="grow ellipsis">{p.title}</span>
              <span className="muted small">{durLabel(p.duration)}</span>
              <DragHandle dnd={dnd} id={p.id} box={() => boxes.current[child ? p.parent_id : 'loose']} label={`${p.title}`} />
            </div>
          );

  return (
    <main className="screen no-tabs" style={{ gap: 18 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/journee" />
        <h1 style={{ fontSize: 30 }}>Réglages de la journée</h1>
      </header>

      <section className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h2 className="caps">Actions par défaut</h2>
          <span className="row" style={{ gap: 14 }}>
            <button className="link" onClick={() => setSheet({ type: 'preset', preset: null, kind: 'categorie' })}>+ Catégorie</button>
            <button className="link" onClick={() => setSheet({ type: 'preset', preset: null })}>+ Action</button>
          </span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Proposées en un geste quand tu ajoutes une tâche. Range-les dans des catégories (Sport, Maison…) : leurs actions dérivées en prennent la couleur, l’icône et la durée. Glisse ≡ pour réordonner.</p>
        {groups.loose.length > 0 && (
          <div className="card-rows" ref={(el) => { boxes.current.loose = el; }}>
            {groups.loose.map((p) => presetRow(p, false))}
          </div>
        )}
        {groups.cats.map((c) => (
          <div key={c.id} className="preset-group">
            <button className="preset-cat" onClick={() => setSheet({ type: 'preset', preset: c })}>
              <span className="preset-pill" style={{ background: paint(c.color, c.texture) }}><DayIcon icon={c.icon} color={inkFor(c.color)} size={20} fallback={c.title} /></span>
              <span className="grow ellipsis"><b>{c.title}</b><span className="muted small"> · catégorie · {groups.childrenOf(c.id).length} action{groups.childrenOf(c.id).length > 1 ? 's' : ''}</span></span>
              <Icon name="right" size={16} />
            </button>
            <div className="card-rows" ref={(el) => { boxes.current[c.id] = el; }}>
              {groups.childrenOf(c.id).map((p) => presetRow(p, true))}
              <button className="item-row preset-add-child" onClick={() => setSheet({ type: 'preset', preset: null, parentId: c.id })}><Icon name="plus" size={16} stroke={2.2} />Action dérivée de « {c.title} »</button>
            </div>
          </div>
        ))}
        {!presets[0]?.builtin && (
          <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={async () => {
            if (!await ask('Remettre les actions livrées avec Ratio ? Tes actions personnalisées seront remplacées.')) return;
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
        <p className="muted small" style={{ margin: 0 }}>Dans Scriptable, mets le paramètre <code style={{ color: 'var(--pink-text, var(--pink))' }}>journee</code> pour voir la tâche en cours et les suivantes, ou <code style={{ color: 'var(--pink-text, var(--pink))' }}>frise</code> pour la journée verticale, heure par heure (Réglages → Widgets).</p>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Apparence et rappels</h2>
        <GrainQuick section="journee" title="Grain dans la Journée" />
        <NotifLink section="journee" label="Notifications des activités" />
      </section>

      {sheet?.type === 'preset' && <PresetSheet preset={sheet.preset} kind={sheet.kind} parentId={sheet.parentId} categories={groups.cats} onSave={savePreset} onDelete={deletePreset} onClose={() => setSheet(null)} />}
      {sheet?.type === 'person' && <PersonSheet person={sheet.person} onClose={() => setSheet(null)} />}
    </main>
  );
}
