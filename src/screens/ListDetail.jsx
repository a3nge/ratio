import { useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useStore, insert, update, remove, removeWhere, getState } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { kindOf, formatPrice, priceTotal, hasPrices } from '../lib/lists.js';
import { guessAisle } from '../lib/aisles.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { BackButton, Icon, Swatches } from '../components/ui.jsx';
import { GroupPicker, PriceField } from '../components/ListParts.jsx';

const accentText = (c) => (c === '#702F3B' || c === '#4A1F28' ? 'var(--pink)' : c);
const priceOf = (i) => ({ min: i.price_min ?? null, max: i.price_max ?? null, approx: !!i.price_approx });
const priceRow = (p) => ({ price_min: p.min, price_max: p.max ?? p.min, price_approx: !!p.approx && p.min != null });

/** Modification d'un élément (texte, détail ou prix, groupe) */
function ItemEditor({ item, list, groups, onDone }) {
  const k = kindOf(list.kind);
  const [text, setText] = useState(item.text);
  const [detail, setDetail] = useState(item.detail || '');
  const [section, setSection] = useState(item.section || '');
  const [price, setPrice] = useState(priceOf(item));

  async function save(e) {
    e.preventDefault();
    if (!text.trim()) return;
    const patch = { text: text.trim(), detail: detail.trim() || null, section: section || null };
    if (hasPrices(list.kind)) Object.assign(patch, priceRow(price));
    await update('list_items', item.id, patch);
    haptic();
    onDone();
  }
  return (
    <form className="sheet item-editor" onSubmit={save} style={{ margin: '6px 0 10px' }}>
      <label className="field"><span className="field-label">Élément</span>
        <input className="input" value={text} onChange={(e) => setText(e.target.value)} autoFocus /></label>
      {hasPrices(list.kind)
        ? <PriceField value={price} onChange={setPrice} />
        : <label className="field"><span className="field-label">{k.detail} (facultatif)</span>
            <input className="input" value={detail} onChange={(e) => setDetail(e.target.value)} /></label>}
      <GroupPicker groups={groups} value={section} onChange={(g) => setSection(g)} label={k.section} accent={list.color} />
      <div className="row" style={{ gap: 8 }}>
        <button className="btn primary grow">Enregistrer</button>
        <button type="button" className="btn" onClick={onDone}>Annuler</button>
        <button type="button" className="icon-btn" aria-label={`Supprimer ${item.text}`} onClick={async () => { await remove('list_items', item.id); onDone(); }} style={{ color: '#F2A7B5' }}>
          <Icon name="trash" size={18} />
        </button>
      </div>
    </form>
  );
}

/** Réorganisation par glisser-déposer (poignée ≡), à la souris comme au doigt */
function useDragSort(onDrop) {
  const drag = useRef(null);

  function onPointerDown(e, id, container) {
    if (e.button && e.button !== 0) return;
    const rows = [...container.querySelectorAll(':scope > .drag-row')];
    const idx = rows.findIndex((r) => r.dataset.id === id);
    if (idx < 0) return;
    e.preventDefault();
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const rects = rows.map((r) => r.getBoundingClientRect());
    drag.current = { id, rows, rects, idx, target: idx, startY: e.clientY, el: rows[idx] };
    rows[idx].classList.add('dragging');
    rows.forEach((r, i) => { if (i !== idx) r.style.transition = 'transform .25s cubic-bezier(.32,.72,0,1)'; });
    haptic();
  }
  function onPointerMove(e) {
    const d = drag.current;
    if (!d) return;
    const dy = e.clientY - d.startY;
    d.el.style.transform = `translateY(${dy}px) scale(1.02)`;
    const center = d.rects[d.idx].top + d.rects[d.idx].height / 2 + dy;
    let target = d.idx;
    d.rects.forEach((r, i) => {
      const mid = r.top + r.height / 2;
      if (i < d.idx && center < mid) target = Math.min(target, i);
      if (i > d.idx && center > mid) target = Math.max(target, i);
    });
    if (target !== d.target) haptic();
    d.target = target;
    const h = d.rects[d.idx].height;
    d.rows.forEach((r, i) => {
      if (i === d.idx) return;
      let shift = 0;
      if (d.idx < target && i > d.idx && i <= target) shift = -h;
      if (d.idx > target && i < d.idx && i >= target) shift = h;
      r.style.transform = shift ? `translateY(${shift}px)` : '';
    });
  }
  function onPointerUp() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    const ids = d.rows.map((r) => r.dataset.id);
    const [moved] = ids.splice(d.idx, 1);
    ids.splice(d.target, 0, moved);
    flushSync(() => { if (d.target !== d.idx) onDrop(ids); });
    d.rows.forEach((r) => { r.style.transition = 'none'; r.style.transform = ''; r.classList.remove('dragging'); });
    requestAnimationFrame(() => d.rows.forEach((r) => { r.style.transition = ''; }));
  }
  return { onPointerDown, onPointerMove, onPointerUp };
}

export default function ListDetail({ id }) {
  const list = useStore((s) => s.lists.find((l) => l.id === id));
  const all = useStore((s) => s.list_items);
  const [text, setText] = useState('');
  const [detail, setDetail] = useState('');
  const [price, setPrice] = useState({ min: null, max: null, approx: false });
  const [showPrice, setShowPrice] = useState(false);
  const [section, setSection] = useState(null); // null = pas encore choisi
  const [manual, setManual] = useState(false);
  const [editing, setEditing] = useState(null);
  const [settings, setSettings] = useState(false);
  const inputRef = useRef(null);
  const containers = useRef({});

  const items = useMemo(() => all.filter((i) => i.list_id === id).sort((a, b) => a.position - b.position), [all, id]);
  const groups = useMemo(() => {
    const out = [];
    items.forEach((i) => { if (i.section && !out.includes(i.section)) out.push(i.section); });
    return out;
  }, [items]);

  // Réordonne : les éléments d'un groupe prennent les places qu'ils occupaient, dans le nouvel ordre
  const dnd = useDragSort((ids) => {
    const current = getState().list_items.filter((i) => i.list_id === id).sort((a, b) => a.position - b.position);
    const slots = current.map((i, n) => (ids.includes(i.id) ? n : -1)).filter((n) => n >= 0);
    const order = [...current];
    slots.forEach((slot, n) => { order[slot] = current.find((i) => i.id === ids[n]); });
    order.forEach((it, n) => { if (it.position !== n + 1) update('list_items', it.id, { position: n + 1 }); });
  });

  if (!list) {
    return (
      <main className="screen">
        <p className="empty">Cette liste n’existe plus.</p>
        <a className="btn" href={href('/listes')}>Toutes les listes</a>
      </main>
    );
  }
  const k = kindOf(list.kind);
  const accent = list.color;
  const done = items.filter((i) => i.done).length;
  const total = hasPrices(list.kind) ? priceTotal(items) : null;
  const lastUsed = items.at(-1)?.section || '';
  const currentSection = section ?? lastUsed;

  function onText(v) {
    setText(v);
    if (list.kind === 'courses' && !manual) {
      const g = guessAisle(v);
      if (g) setSection(g);
    }
  }

  async function add(e) {
    e.preventDefault();
    if (!text.trim()) { inputRef.current?.focus(); return; }
    const row = {
      list_id: id, text: text.trim(), detail: detail.trim() || null, section: currentSection || null,
      done: false, position: Math.max(0, ...items.map((i) => i.position)) + 1,
    };
    if (hasPrices(list.kind) && showPrice) Object.assign(row, priceRow(price));
    await insert('list_items', row);
    haptic();
    setText('');
    setDetail('');
    setPrice({ min: null, max: null, approx: false });
    setManual(false);
    setSection(currentSection); // le groupe reste sélectionné pour l'élément suivant
    inputRef.current?.focus();
  }

  async function clearDone() {
    if (!done) return;
    if (!window.confirm(`Retirer les ${done} élément${done > 1 ? 's' : ''} coché${done > 1 ? 's' : ''} ?`)) return;
    await removeWhere('list_items', (i) => i.list_id === id && i.done);
  }
  async function delList() {
    if (!window.confirm(`Supprimer la liste « ${list.name} » et son contenu ?`)) return;
    await remove('lists', id);
    go('/listes');
  }

  const sectionsShown = [...(items.some((i) => !i.section) ? [''] : []), ...groups];

  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/listes" />
        <div className="grow">
          <p className="eyebrow">{k.label}</p>
          <h1 style={{ fontSize: 28 }}>{list.name}</h1>
        </div>
        <button className={'icon-btn' + (settings ? ' on' : '')} aria-expanded={settings} aria-label="Réglages de la liste" onClick={() => setSettings((v) => !v)}>
          <Icon name="M4 7h10M18 7h2M4 17h4M12 17h8M16 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" size={20} />
        </button>
      </header>

      {settings && (
        <div className="sheet">
          <label className="field">
            <span className="field-label">Nom de la liste</span>
            <input className="input" defaultValue={list.name} onBlur={(e) => e.target.value.trim() && update('lists', id, { name: e.target.value.trim() })} />
          </label>
          <Swatches value={list.color} onChange={(c) => update('lists', id, { color: c })} />
          <button className="btn danger block" onClick={delList}><Icon name="trash" size={18} />Supprimer la liste</button>
        </div>
      )}

      {items.length > 0 && (
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{done} / {items.length}</span>
          <span className="grow" style={{ minWidth: 80, height: 6, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${(done / items.length) * 100}%`, background: accent, borderRadius: 3, transition: 'width .5s var(--ios)' }} />
          </span>
          {total && <span className="pill" style={{ background: 'var(--surface)', color: 'var(--text)', fontSize: 13 }}>Total : {total}</span>}
          <button className="link" onClick={clearDone} disabled={!done} style={{ opacity: done ? 1 : 0.5 }}>Retirer les cochés</button>
        </div>
      )}

      {sectionsShown.map((s) => {
        const its = items.filter((i) => (i.section || '') === s);
        return (
          <section key={s || '_'} className="group-card">
            {(s || groups.length > 0) && (
              <header className="group-head">
                <span className="dot" style={{ width: 8, height: 8, background: s ? accent : 'var(--faint)' }} aria-hidden="true" />
                <h2 style={{ color: s ? accentText(accent) : 'var(--muted)' }}>{s || 'Sans groupe'}</h2>
                <span className="muted small">{its.filter((i) => !i.done).length}</span>
              </header>
            )}
            <div ref={(el) => { containers.current[s] = el; }}>
              {its.map((i) => (editing === i.id
                ? <ItemEditor key={i.id} item={i} list={list} groups={groups} onDone={() => setEditing(null)} />
                : (
                  <div key={i.id} data-id={i.id} className={'drag-row check-row' + (i.done ? ' done' : '')}>
                    <input type="checkbox" checked={i.done} aria-label={`${i.done ? 'Décocher' : 'Cocher'} ${i.text}`}
                      onChange={() => update('list_items', i.id, { done: !i.done })} style={{ accentColor: accent === '#702F3B' ? '#FCCCDC' : accent }} />
                    <button className="item-main" onClick={() => setEditing(i.id)} aria-label={`Modifier ${i.text}`}>
                      <span className="txt">{i.text}</span>
                      {(hasPrices(list.kind) ? formatPrice(i) : i.detail) && (
                        <span className="item-meta">{hasPrices(list.kind) ? formatPrice(i) : i.detail}</span>
                      )}
                    </button>
                    <span className="drag-handle" role="button" tabIndex={-1} aria-label={`Déplacer ${i.text}`}
                      onPointerDown={(e) => dnd.onPointerDown(e, i.id, containers.current[s])}
                      onPointerMove={dnd.onPointerMove} onPointerUp={dnd.onPointerUp} onPointerCancel={dnd.onPointerUp}>
                      <Icon name="M5 9h14M5 15h14" size={18} />
                    </span>
                  </div>
                )))}
            </div>
          </section>
        );
      })}
      {!items.length && <p className="empty">Liste vide : ajoute un premier élément ci-dessous.</p>}
      {items.length > 1 && <p className="muted small" style={{ margin: '-4px 0 0' }}>Touche un élément pour le modifier, fais-le glisser par ≡ pour le déplacer.</p>}

      <form className="sheet" onSubmit={add} style={{ gap: 12 }}>
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <label className="field grow">
            <span className="field-label">Ajouter</span>
            <input ref={inputRef} className="input" value={text} onChange={(e) => onText(e.target.value)}
              placeholder={list.kind === 'chansons' ? 'Titre de la chanson' : list.kind === 'courses' ? 'Lait, pommes, pain…' : 'Nouvel élément'} />
          </label>
          <button className="icon-btn" aria-label="Ajouter l’élément" style={{ background: accent, color: inkFor(accent), border: 'none', width: 46, height: 46 }}>
            <Icon name="plus" size={20} stroke={2.2} />
          </button>
        </div>
        <GroupPicker groups={groups} value={currentSection} label={k.section + (list.kind === 'courses' ? ' (choisi automatiquement)' : '')} accent={accent}
          onChange={(g) => { setSection(g); setManual(true); }} />
        {hasPrices(list.kind) ? (
          showPrice
            ? <PriceField value={price} onChange={setPrice} />
            : <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setShowPrice(true)}>+ Ajouter un prix</button>
        ) : (
          <label className="field"><span className="field-label">{k.detail} (facultatif)</span>
            <input className="input" value={detail} onChange={(e) => setDetail(e.target.value)} /></label>
        )}
      </form>
    </main>
  );
}
