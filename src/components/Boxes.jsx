/* Ratio — Valise : les contenants (valises, sacs, trousses, pochettes…) se rangent les uns dans les autres,
   et les affaires se rangent dedans en les faisant glisser, ou en touchant le contenant voulu. */
import { useEffect, useRef, useState } from 'react';
import Sheet from './Sheet.jsx';
import { Foot } from './Quick.jsx';
import { useStore, insert, update, remove, getState, toast } from '../lib/store.js';
import { ask } from '../lib/ask.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { Icon, Swatches, DragHandle } from './ui.jsx';
import { DayIcon, IconPicker } from './DayParts.jsx';
import { BagSheet } from './Luggage.jsx';
import { bagType, typeOf, guessType, itemVolume, bagVolume, FILL, litres, recommend } from '../lib/luggage.js';

export const BOX_PRESETS = [
  { name: 'Trousse de toilette', icon: 'mdi:toothbrush-paste', color: '#7EC4EE', vol: 3 },
  { name: 'Trousse à pharmacie', icon: 'mdi:medical-bag', color: '#F08A75', vol: 2 },
  { name: 'Pochette à câbles', icon: 'mdi:power-plug-outline', color: '#A99BE8', vol: 1.5 },
  { name: 'Pochette documents', icon: 'mdi:file-document-outline', color: '#F5C451', vol: 1 },
  { name: 'Sac à chaussures', icon: 'mdi:shoe-sneaker', color: '#C9A27E', vol: 8 },
  { name: 'Cube de rangement', icon: 'mdi:cube-outline', color: '#7FD1B2', vol: 10 },
  { name: 'Sac à linge sale', icon: 'mdi:basket-outline', color: '#B39DDB', vol: 15 },
  { name: 'Sac pour liquides', icon: 'mdi:water-outline', color: '#9FD3E8', vol: 1 },
];
const CAP_CHOICES = [1, 2, 3, 5, 10, 20, 40];

/* ---------- Contenance et remplissage ---------- */
/** Contenance totale d'un contenant (litres) : celle du bagage relié, sinon celle indiquée */
export function boxCapacity(box, bags = []) {
  const bag = box.luggage_id && bags.find((b) => b.id === box.luggage_id);
  if (bag && bagVolume(bag) > 0) return bagVolume(bag);
  const v = Number(box.volume);
  return v > 0 ? v : null;
}
/** Volume occupé dans un contenant : ses affaires, plus la place prise par ses sous-contenants */
export function boxOccupied(items, id, bags = [], guard = 0) {
  if (guard > 20) return 0;
  return items.filter((i) => i.parent_id === id && i.id !== id).reduce((s, i) => {
    if (!i.is_box) return s + itemVolume(i)[0];
    return s + (boxCapacity(i, bags) ?? boxOccupied(items, i.id, bags, guard + 1));
  }, 0);
}
/** { used, cap, pct } ou null si la contenance est inconnue */
export function boxFill(items, box, bags = []) {
  const cap = boxCapacity(box, bags);
  if (!cap) return null;
  const used = boxOccupied(items, box.id, bags);
  return { used, cap, useful: cap * FILL, pct: Math.round((used / (cap * FILL)) * 100) };
}
const fillWord = (f) => (f.pct > 100 ? 'trop plein' : f.pct >= 90 ? 'presque plein' : f.pct === 0 ? 'vide' : `${f.pct} %`);
const BOX_ICON = 'mdi:package-variant';
const BOX_COLOR = '#A8A29E';
const CAT_COLORS = { vetements: '#F29CB8', chaussures: '#C9A27E', toilette: '#7EC4EE', electronique: '#A99BE8', documents: '#F5C451', sante: '#F08A75', accessoires: '#7FD1B2', 'plein-air': '#5DB37E', bebe: '#FFB38A', nourriture: '#E8D07A', loisirs: '#B39DDB', taille: '#A8A29E', autre: '#8F8780' };
const catColor = (i) => CAT_COLORS[(typeOf(i.type_id) || guessType(i.text))?.cat || 'autre'];

/* ---------- L'arbre des contenants ---------- */
const byPos = (a, b) => (a.position ?? 0) - (b.position ?? 0);
/** Contenant parent réel : il doit encore exister dans cette valise, sinon l'affaire est « à ranger » */
export function parentOf(i, boxIds) { return i.parent_id && boxIds.has(i.parent_id) && i.parent_id !== i.id ? i.parent_id : null; }
export function descendants(items, id) {
  const out = new Set();
  const walk = (pid) => items.forEach((i) => { if (i.parent_id === pid && !out.has(i.id)) { out.add(i.id); walk(i.id); } });
  walk(id);
  return out;
}
const boxIdsOf = (items) => new Set(items.filter((i) => i.is_box).map((i) => i.id));
/** Nombre d'affaires (quantités comprises) dans un contenant, y compris dans ses sous-contenants */
export function countIn(items, id) {
  let n = 0;
  descendants(items, id).forEach((d) => { const i = items.find((x) => x.id === d); if (i && !i.is_box) n += Math.max(1, Number(i.qty) || 1); });
  return n;
}
export const affaires = (n) => (n ? `${n} affaire${n > 1 ? 's' : ''}` : 'Vide');
export function boxPath(items, id) {
  const names = [];
  let cur = items.find((i) => i.id === id), guard = 0;
  while (cur && guard++ < 20) { names.unshift(cur.text); cur = cur.parent_id ? items.find((i) => i.id === cur.parent_id && i.is_box) : null; }
  return names.join(' › ');
}

export function BoxFace({ box, size = 34 }) {
  const c = box.color || BOX_COLOR;
  return (
    <span className="lg-face" style={{ width: size, height: size, background: c, color: inkFor(c) }} aria-hidden="true">
      <DayIcon icon={box.icon || BOX_ICON} color={inkFor(c)} size={size * 0.56} fallback={box.text || box.name} />
    </span>
  );
}

/** Choisir un contenant : l'arbre dessiné, chaque niveau décalé sous son parent */
export function BoxPicker({ items, value, onChange, exclude = [] }) {
  const ids = boxIdsOf(items);
  const banned = new Set(exclude.flatMap((id) => [id, ...descendants(items, id)]));
  const rows = [];
  const walk = (pid, depth) => items.filter((i) => i.is_box && parentOf(i, ids) === pid).sort(byPos).forEach((b) => {
    rows.push(
      <button key={b.id} type="button" role="radio" aria-checked={value === b.id} disabled={banned.has(b.id)} className="bp-row" style={{ '--d': depth, '--c': b.color || BOX_COLOR }} onClick={() => onChange(b.id)}>
        <BoxFace box={b} size={30} />
        <span className="grow"><b>{b.text}</b><small className="muted"> · {affaires(countIn(items, b.id))}</small></span>
        {value === b.id && <Icon name="check" size={18} stroke={2.6} />}
      </button>,
    );
    walk(b.id, depth + 1);
  });
  walk(null, 0);
  return (
    <div className="bp" role="radiogroup" aria-label="Contenant">
      <button type="button" role="radio" aria-checked={!value} className="bp-row loose" style={{ '--d': 0 }} onClick={() => onChange(null)}>
        <span className="lg-face bp-none" style={{ width: 30, height: 30 }} aria-hidden="true"><Icon name="M4 8h16v12H4zM9 8V5h6v3" size={16} /></span>
        <span className="grow"><b>Pas encore rangé</b></span>
        {!value && <Icon name="check" size={18} stroke={2.6} />}
      </button>
      {rows}
      {!rows.length && <p className="muted small" style={{ margin: '4px 2px 0' }}>Aucun contenant pour l’instant : crée-en un dans l’affichage « Rangement ».</p>}
    </div>
  );
}

/* ---------- Créer ou modifier un contenant ---------- */
export function BoxSheet({ trip, owner = null, box, parent = null, onClose, onCreated }) {
  const bags = useStore((s) => s.luggage);
  const packing = useStore((s) => s.packing);
  const items = packing.filter((i) => i.trip_id === trip.id && (i.owner || null) === (owner || null));
  const [f, setF] = useState(() => box ? { text: box.text, color: box.color || BOX_COLOR, icon: box.icon || null, luggage_id: box.luggage_id || null, parent_id: box.parent_id || null, volume: box.volume ?? '' }
    : { text: '', color: '#7EC4EE', icon: null, luggage_id: null, parent_id: parent, volume: '' });
  const linkedBag = f.luggage_id && bags.find((b) => b.id === f.luggage_id);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [picker, setPicker] = useState(false);
  const [newBag, setNewBag] = useState(false);
  const fromBag = (b) => set({ text: b.name, color: b.color, icon: b.icon || bagType(b.kind).icon, luggage_id: b.id, volume: '' });
  async function save(e) {
    e.preventDefault();
    if (!f.text.trim()) { toast('Donne un nom au contenant.'); return; }
    const vol = Number(String(f.volume).replace(',', '.'));
    const row = { text: f.text.trim(), color: f.color, icon: f.icon || null, luggage_id: f.luggage_id || null, parent_id: f.parent_id || null, ...(getState().packVolumeAvailable ? { volume: !linkedBag && vol > 0 ? vol : null } : {}) };
    haptic('success');
    if (box) await update('packing', box.id, row);
    else {
      const all = getState().packing.filter((i) => i.trip_id === trip.id);
      const r = await insert('packing', { ...row, trip_id: trip.id, is_box: true, done: false, section: null, position: Math.max(0, ...all.map((i) => i.position || 0)) + 1, ...(owner ? { owner } : {}) });
      onCreated?.(r);
    }
    onClose();
  }
  async function del() {
    const up = box.parent_id && items.find((i) => i.id === box.parent_id);
    const n = items.filter((i) => i.parent_id === box.id).length;
    if (!await ask(n ? `Supprimer « ${box.text} » ? Ce qu’il contient sera remis ${up ? `dans « ${up.text} »` : 'dans « À ranger »'}.` : `Supprimer « ${box.text} » ?`)) return;
    items.filter((i) => i.parent_id === box.id).forEach((i) => update('packing', i.id, { parent_id: box.parent_id || null }));
    await remove('packing', box.id);
    onClose();
  }
  const title = box ? 'Modifier le contenant' : 'Nouveau contenant';
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{title}</b><span />
        </div>
        <div className="q-sec">
          <span className="q-lab">Nom</span>
          <div className="task-title-row">
            <button type="button" className="task-big-pill" style={{ background: f.color, border: 'none' }} onClick={() => setPicker(true)} aria-label="Choisir une icône">
              <DayIcon icon={f.icon || BOX_ICON} color={inkFor(f.color)} size={30} fallback={f.text || 'C'} />
            </button>
            <input className="q-title grow" value={f.text} onChange={(e) => set({ text: e.target.value, luggage_id: box ? f.luggage_id : null })} placeholder="Trousse de toilette" aria-label="Nom du contenant" autoFocus={!box} />
          </div>
        </div>
        {!box && (
          <div className="q-sec">
            <span className="q-lab">Mes bagages</span>
            <div className="q-chips">
              {bags.map((b) => <button key={b.id} type="button" className={f.luggage_id === b.id ? 'on' : ''} onClick={() => fromBag(b)}><span className="dot" style={{ width: 9, height: 9, background: b.color }} />{b.name}</button>)}
              <button type="button" onClick={() => setNewBag(true)}><Icon name="plus" size={14} stroke={2.4} />Enregistrer un bagage</button>
            </div>
            <span className="q-lab" style={{ marginTop: 10 }}>Contenants courants</span>
            <div className="q-chips">
              {BOX_PRESETS.map((p) => <button key={p.name} type="button" className={f.text === p.name ? 'on' : ''} onClick={() => set({ text: p.name, icon: p.icon, color: p.color, luggage_id: null, volume: p.vol })}><span className="dot" style={{ width: 9, height: 9, background: p.color }} />{p.name}</button>)}
            </div>
          </div>
        )}
        <div className="q-sec">
          <span className="q-lab">Contenance</span>
          {linkedBag ? <p className="muted small" style={{ margin: 0 }}>{litres(bagVolume(linkedBag))}, d’après les dimensions de « {linkedBag.name} ». Ratio compte {Math.round(FILL * 100)} % de place vraiment utilisable.</p> : <>
            <div className="q-chips">{CAP_CHOICES.map((n) => <button key={n} type="button" className={Number(f.volume) === n ? 'on' : ''} onClick={() => set({ volume: n })}>{n} L</button>)}</div>
            <label className="bx-cap"><input className="input" inputMode="decimal" value={f.volume} onChange={(e) => set({ volume: e.target.value.replace(/[^0-9.,]/g, '') })} placeholder="Autre" aria-label="Contenance en litres" /><span>litres</span></label>
            <small className="muted">Facultatif : sert à calculer le pourcentage de remplissage.</small>
          </>}
        </div>
        <div className="q-sec">
          <span className="q-lab">Rangé dans</span>
          <BoxPicker items={items} value={f.parent_id} onChange={(parent_id) => set({ parent_id })} exclude={box ? [box.id] : []} />
        </div>
        <div className="q-sec">
          <Swatches value={f.color} onChange={(color) => set({ color })} />
        </div>
        {box && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer le contenant</button>}
        <Foot label={box ? 'Enregistrer' : 'Ajouter le contenant'} color={f.color} onColor={inkFor(f.color)} missing={!f.text.trim() ? 'Donne un nom au contenant pour l’ajouter.' : null} />
      </form>
      {picker && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(false)} />}
      {newBag && <BagSheet bag={null} onClose={() => setNewBag(false)} />}
    </Sheet>
  );
}

/* ---------- Ranger une ou plusieurs affaires : on touche le contenant voulu ---------- */
function MoveSheet({ trip, owner, items, ids, onClose, onEdit, onMove }) {
  const [creating, setCreating] = useState(false);
  const one = ids.length === 1 ? items.find((i) => i.id === ids[0]) : null;
  const current = one ? one.parent_id || null : undefined;
  const title = one ? `Ranger « ${one.text} »` : `Ranger ${ids.length} affaires`;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{title}</b><span />
        </div>
        <span className="q-why" style={{ textAlign: 'left' }}>Touche le contenant où {one ? 'la' : 'les'} ranger.</span>
        <BoxPicker items={items} value={current} exclude={ids.filter((id) => items.find((i) => i.id === id)?.is_box)} onChange={(target) => { onMove(ids, target); onClose(); }} />
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button type="button" className="btn" onClick={() => setCreating(true)}><Icon name="plus" size={17} stroke={2.4} />Nouveau contenant</button>
          {one && onEdit && <button type="button" className="btn" onClick={() => { onClose(); onEdit(one); }}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={16} />Modifier {one.is_box ? 'le contenant' : 'l’affaire'}</button>}
        </div>
      </div>
      {creating && <BoxSheet trip={trip} owner={owner} onClose={() => setCreating(false)} onCreated={(r) => { if (r?.id) { onMove(ids, r.id); onClose(); } }} />}
    </Sheet>
  );
}

/* ---------- Glisser une affaire (ou un contenant) dans un contenant ---------- */
function useBoxDrag(items, onDrop) {
  const d = useRef(null);
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const clear = () => document.querySelectorAll('.bx-drop').forEach((e) => e.classList.remove('bx-drop'));
  function finish(ok) {
    const s = d.current;
    if (!s) return;
    d.current = null;
    cancelAnimationFrame(s.raf);
    s.ghost.remove();
    s.row.classList.remove('bx-lifted');
    clear();
    if (ok && s.target !== undefined) onDrop(s.id, s.target || null);
  }
  useEffect(() => () => finish(false), []);
  return (id) => ({
    onPointerDown(e) {
      if (e.button) return;
      e.preventDefault();
      e.currentTarget.setPointerCapture?.(e.pointerId);
      const row = e.currentTarget.closest('[data-drag]');
      const r = row.getBoundingClientRect();
      const ghost = row.cloneNode(true);
      ghost.classList.add('bx-ghost');
      Object.assign(ghost.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px` });
      document.body.appendChild(ghost);
      row.classList.add('bx-lifted');
      const s = { id, row, ghost, dx: e.clientX - r.left, dy: e.clientY - r.top, y: e.clientY, target: undefined, banned: new Set([id, ...descendants(itemsRef.current, id)]) };
      const tick = () => {
        if (d.current !== s) return;
        if (s.y < 110) window.scrollBy(0, -10); else if (s.y > window.innerHeight - 150) window.scrollBy(0, 10);
        s.raf = requestAnimationFrame(tick);
      };
      d.current = s;
      s.raf = requestAnimationFrame(tick);
      haptic('heavy');
    },
    onPointerMove(e) {
      const s = d.current;
      if (!s) return;
      s.y = e.clientY;
      s.ghost.style.left = `${e.clientX - s.dx}px`;
      s.ghost.style.top = `${e.clientY - s.dy}px`;
      const box = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-box]');
      let t = box ? box.dataset.box : undefined;
      if (t && s.banned.has(t)) t = undefined;
      if (t !== s.target) { clear(); if (t !== undefined) { box.classList.add('bx-drop'); haptic(); } s.target = t; }
    },
    onPointerUp() { finish(true); },
    onPointerCancel() { finish(false); },
  });
}

/* ---------- La vue Rangement ---------- */
export function BoxesBoard({ trip, owner = null, items, onAddItem, onEditItem }) {
  const ok = useStore((s) => s.packBoxesAvailable);
  const bags = useStore((s) => s.luggage);
  const [sel, setSel] = useState(null); // Set d'ids en mode sélection
  const [move, setMove] = useState(null); // ids à ranger
  const [boxSheet, setBoxSheet] = useState(null); // { box } | { parent }
  const ids = boxIdsOf(items);
  const kids = (pid) => items.filter((i) => parentOf(i, ids) === pid).sort(byPos);
  function moveTo(list, target) {
    const all = getState().packing;
    if (target && list.some((m) => m === target || descendants(all, m).has(target))) { toast('Un contenant ne peut pas aller dans lui-même.'); return; }
    const todo = list.filter((m) => (all.find((i) => i.id === m)?.parent_id || null) !== (target || null));
    if (!todo.length) return;
    haptic('success');
    todo.forEach((m) => update('packing', m, { parent_id: target || null }));
    const name = target ? items.find((i) => i.id === target)?.text : null;
    toast(name ? `Rangé${todo.length > 1 ? 's' : ''} dans « ${name} ».` : 'Remis dans « À ranger ».');
    setSel(null);
  }
  const drag = useBoxDrag(items, (id, target) => moveTo([id], target));
  if (!ok) return <p className="banner soft" style={{ margin: 0 }}>Pour ranger tes affaires dans des contenants, lance la migration 040_valise_contenants.sql dans Supabase.</p>;

  const selecting = !!sel;
  const toggle = (id) => setSel((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const loose = kids(null).filter((i) => !i.is_box);
  const top = kids(null).filter((i) => i.is_box);

  const row = (i) => (
    <div key={i.id} className={'bx-row' + (selecting && sel.has(i.id) ? ' picked' : '')} data-drag data-id={i.id}>
      {selecting ? <span className="bx-sel" aria-hidden="true">{sel.has(i.id) && <Icon name="check" size={14} stroke={3} />}</span>
        : <i className="bv-dot" style={{ background: catColor(i) }} aria-hidden="true" />}
      <button type="button" className="bx-main" onClick={() => (selecting ? toggle(i.id) : setMove([i.id]))} aria-pressed={selecting ? sel.has(i.id) : undefined}
        aria-label={selecting ? `${sel.has(i.id) ? 'Retirer de la sélection' : 'Sélectionner'} ${i.text}` : `Ranger ${i.text}`}>
        <span className={i.done ? 'bx-done' : ''}>{i.text}{Number(i.qty) > 1 ? <b className="pk-qty"> ×{i.qty}</b> : null}</span>
      </button>
      {!selecting && <DragHandle handlers={drag(i.id)} label={i.text} />}
    </div>
  );

  const boxCard = (box) => {
    const inner = kids(box.id);
    const things = inner.filter((i) => !i.is_box), boxes = inner.filter((i) => i.is_box);
    const fill = boxFill(items, box, bags);
    return (
      <section key={box.id} className="bx-box" data-box={box.id} data-drag data-id={box.id} style={{ '--c': box.color || BOX_COLOR }} aria-label={box.text}>
        <header className="bx-head">
          <BoxFace box={box} size={34} />
          <button type="button" className="bx-title" onClick={() => (selecting ? toggle(box.id) : setMove([box.id]))} aria-label={selecting ? `Sélectionner ${box.text}` : `Ranger ou modifier ${box.text}`}>
            <b>{box.text}</b><small>{affaires(countIn(items, box.id))}{fill ? ` · ${litres(fill.used)} sur ${litres(fill.useful)}` : ''}</small>
          </button>
          {fill && <span className={'bx-pct' + (fill.pct > 100 ? ' over' : '')}>{fillWord(fill)}</span>}
          {selecting ? <span className={'bx-sel' + (sel.has(box.id) ? ' on' : '')} aria-hidden="true">{sel.has(box.id) && <Icon name="check" size={14} stroke={3} />}</span>
            : <DragHandle handlers={drag(box.id)} label={box.text} />}
        </header>
        {fill && <span className={'bx-gauge' + (fill.pct > 100 ? ' over' : '')} role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.min(100, fill.pct)} aria-label={`${box.text} rempli à ${fill.pct} %`}><i style={{ width: `${Math.min(100, fill.pct)}%` }} /></span>}
        {fill && fill.pct > 100 && <small className="bx-warn">Il manque {litres(fill.used - fill.useful)} : sors une affaire ou prends un contenant plus grand.</small>}
        <div className="bx-body">
          {things.map(row)}
          {boxes.map(boxCard)}
          {!inner.length && <p className="bx-empty">Vide : fais glisser une affaire ici.</p>}
          {!selecting && (
            <div className="bx-adds">
              <button type="button" className="bx-add" onClick={() => onAddItem(box.id)}><Icon name="plus" size={15} stroke={2.4} />Affaire</button>
              <button type="button" className="bx-add" onClick={() => setBoxSheet({ parent: box.id })}><Icon name="plus" size={15} stroke={2.4} />Contenant</button>
            </div>
          )}
        </div>
      </section>
    );
  };

  const need = items.filter((i) => !i.is_box).reduce((t, i) => t + itemVolume(i)[0], 0);
  const rec = !top.length && need > 0 ? recommend(need, [...bags].sort((a, b) => bagVolume(a) - bagVolume(b))) : null;
  async function takeBags(list) {
    haptic('success');
    const all = getState().packing.filter((i) => i.trip_id === trip.id);
    let pos = Math.max(0, ...all.map((i) => i.position || 0));
    for (const b of list) await insert('packing', { text: b.name, color: b.color, icon: b.icon || bagType(b.kind).icon, luggage_id: b.id, parent_id: null, trip_id: trip.id, is_box: true, done: false, section: null, position: ++pos, ...(owner ? { owner } : {}) });
    toast(list.length > 1 ? 'Bagages ajoutés : range tes affaires dedans.' : `« ${list[0].name} » ajouté : range tes affaires dedans.`);
  }
  return (
    <section className="bx">
      {!top.length && need > 0 && (
        <div className="bx-rec">
          <span className="q-lab">Meilleur contenant pour {litres(need)} d’affaires</span>
          {rec?.enough ? <>
            <div className="bx-rec-bags">{rec.bags.map((b) => <span key={b.id} className="row" style={{ gap: 8 }}><BoxFace box={{ ...b, text: b.name, icon: b.icon || bagType(b.kind).icon }} size={30} /><b>{b.name}</b><small className="muted">{litres(bagVolume(b))}</small></span>)}</div>
            <span className="bx-gauge" aria-hidden="true"><i style={{ width: `${Math.min(100, rec.fill * 100)}%` }} /></span>
            <small className="muted">{rec.bags.length > 1 ? 'Ensemble, ils seraient remplis' : 'Il serait rempli'} à {Math.round(rec.fill * 100)} %.</small>
            <button type="button" className="btn" onClick={() => takeBags(rec.bags)}>{rec.bags.length > 1 ? `Prendre ces ${rec.bags.length} bagages` : `Prendre « ${rec.bags[0].name} »`}</button>
          </> : rec ? <small>Même tous ensemble, tes bagages manquent de {litres(rec.missing)}. Enregistre un bagage plus grand ou retire des affaires.</small>
            : <small className="muted">Enregistre tes bagages (bouton « Ajouter un contenant » › Enregistrer un bagage) : Ratio te dira lequel prendre.</small>}
        </div>
      )}
      <p className="muted small" style={{ margin: 0 }}>Fais glisser une affaire par ≡ dans un contenant, ou touche-la pour choisir où la ranger. Un contenant se range aussi dans un autre.</p>
      <div className="bx-tray" data-box="">
        <div className="between">
          <span className="q-lab">À ranger · {loose.reduce((n, i) => n + Math.max(1, Number(i.qty) || 1), 0)}</span>
          {items.some((i) => !i.is_box) && <button type="button" className="ag-chip" onClick={() => setSel(selecting ? null : new Set())} aria-pressed={selecting}>{selecting ? 'Annuler' : 'Choisir plusieurs'}</button>}
        </div>
        {loose.map(row)}
        {!loose.length && <p className="bx-empty">{items.some((i) => !i.is_box) ? 'Tout est rangé.' : 'Rien à ranger pour l’instant.'}</p>}
      </div>
      {top.map(boxCard)}
      {!selecting && <button type="button" className="bx-new" onClick={() => setBoxSheet({})}><Icon name="plus" size={18} stroke={2.4} />Ajouter un contenant<small className="muted">valise, sac, trousse, pochette…</small></button>}
      {selecting ? (
        <button className="q-fab" disabled={!sel.size} onClick={() => setMove([...sel])}>
          <Icon name="M4 8h16v12H4zM9 8V5h6v3" size={20} />{sel.size ? `Ranger ${sel.size} élément${sel.size > 1 ? 's' : ''}` : 'Touche des affaires'}
        </button>
      ) : (
        <button className="q-fab" onClick={() => { haptic(); onAddItem(null); }}><Icon name="plus" size={20} stroke={2.4} />Objet</button>
      )}
      {move && <MoveSheet trip={trip} owner={owner} items={items} ids={move} onClose={() => setMove(null)} onMove={moveTo}
        onEdit={(it) => (it.is_box ? setBoxSheet({ box: it }) : onEditItem(it.id))} />}
      {boxSheet && <BoxSheet trip={trip} owner={owner} box={boxSheet.box} parent={boxSheet.parent || null} onClose={() => setBoxSheet(null)} />}
    </section>
  );
}
