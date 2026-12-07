import { useEffect, useMemo, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { useStore, insert, update, remove, removeWhere, getState, toast } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { kindOf, formatPrice, priceTotal, hasPrices, hasTasks, durationLabel, durationTotal, dueInfo } from '../lib/lists.js';
import { guessAisle } from '../lib/aisles.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { BackButton, Icon, Swatches, Grain } from '../components/ui.jsx';
import { GroupPicker, PriceField, DurationField, DueField } from '../components/ListParts.jsx';

const priceOf = (i) => ({ min: i.price_min ?? null, max: i.price_max ?? null, approx: !!i.price_approx });
const priceRow = (p) => ({ price_min: p.min, price_max: p.max ?? p.min, price_approx: !!p.approx && p.min != null });
const accentText = (c) => (c === '#702F3B' || c === '#4A1F28' ? 'var(--pink)' : c);
const EMPTY = { text: '', detail: '', price: { min: null, max: null, approx: false }, duration: null, due: '' };

/** Champs d'un élément, communs à l'ajout et à la modification */
function ItemFields({ list, groups, f, set, section, onSection, inputRef, onEnter }) {
  const k = kindOf(list.kind);
  return (
    <>
      <label className="field"><span className="field-label">{list.kind === 'chansons' ? 'Titre' : list.kind === 'todo' ? 'Tâche' : 'Élément'}</span>
        <input ref={inputRef} className="input big-input" value={f.text} enterKeyHint="done"
          onChange={(e) => set({ text: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); } }}
          placeholder={list.kind === 'chansons' ? 'Titre de la chanson' : list.kind === 'courses' ? 'Lait, pommes, pain…' : list.kind === 'todo' ? 'Appeler le plombier…' : 'Nouvel élément'} />
      </label>
      {hasPrices(list.kind)
        ? <PriceField value={f.price} onChange={(price) => set({ price })} />
        : <label className="field"><span className="field-label">{k.detail} (facultatif)</span>
            <input className="input" value={f.detail} onChange={(e) => set({ detail: e.target.value })} /></label>}
      {hasTasks(list.kind) && (
        <>
          <DurationField value={f.duration} onChange={(duration) => set({ duration })} />
          <DueField value={f.due} onChange={(due) => set({ due })} />
        </>
      )}
      <GroupPicker groups={groups} value={section} label={k.section + (list.kind === 'courses' ? ' (choisi automatiquement)' : '')} accent={list.color}
        onChange={onSection} />
    </>
  );
}

/** Champs → ligne de la base (les colonnes de 011 ne sont envoyées que si elles servent) */
function toRow(list, f, item) {
  const row = { text: f.text.trim(), detail: hasPrices(list.kind) ? item?.detail ?? null : f.detail.trim() || null };
  if (hasPrices(list.kind)) Object.assign(row, priceRow(f.price));
  if (hasTasks(list.kind) || item?.duration_minutes != null || item?.due_date) {
    if (f.duration != null || item?.duration_minutes != null) row.duration_minutes = hasTasks(list.kind) ? f.duration : null;
    if (f.due || item?.due_date) row.due_date = hasTasks(list.kind) ? f.due || null : null;
  }
  return row;
}

/** Feuille qui monte du bas de l'écran (centrée sur ordinateur) */
function Sheet({ title, onClose, children }) {
  const overlay = useRef(null);
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    // Clavier de l'iPhone : la feuille remonte au-dessus au lieu d'être recouverte
    const vv = window.visualViewport;
    const fit = () => {
      const el = overlay.current;
      if (!el || !vv) return;
      const kb = Math.max(0, window.innerHeight - vv.height - vv.offsetTop);
      el.style.paddingBottom = kb ? kb + 'px' : '';
      el.style.top = vv.offsetTop ? vv.offsetTop + 'px' : '';
      el.firstElementChild.style.maxHeight = kb ? `${vv.height - 16}px` : '';
    };
    vv?.addEventListener('resize', fit);
    vv?.addEventListener('scroll', fit);
    return () => {
      document.body.style.overflow = prev;
      vv?.removeEventListener('resize', fit);
      vv?.removeEventListener('scroll', fit);
    };
  }, []);
  return (
    <div ref={overlay} className="overlay" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose(); } }}>
      <div className="bottom-sheet" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <span className="grabber" aria-hidden="true" />
        {children}
      </div>
    </div>
  );
}

/** Ajout d'éléments : la feuille reste ouverte pour en ajouter plusieurs d'affilée */
function AddSheet({ list, items, groups, onClose }) {
  const [f, setF] = useState(EMPTY);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [section, setSection] = useState(items.at(-1)?.section || '');
  const [manual, setManual] = useState(false);
  const [added, setAdded] = useState(0);
  const inputRef = useRef(null);
  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 350); }, []);

  function setText(p) {
    set(p);
    if (list.kind === 'courses' && !manual && p.text != null) {
      const g = guessAisle(p.text);
      if (g) setSection(g);
    }
  }
  async function add(e) {
    e?.preventDefault();
    if (!f.text.trim()) { inputRef.current?.focus(); return; }
    const all = getState().list_items.filter((i) => i.list_id === list.id);
    await insert('list_items', { ...toRow(list, f), list_id: list.id, section: section || null, done: false, position: Math.max(0, ...all.map((i) => i.position)) + 1 });
    haptic();
    setAdded((n) => n + 1);
    setF({ ...EMPTY, due: f.due }); // la date limite reste pour la tâche suivante
    setManual(false);
    inputRef.current?.focus();
  }
  return (
    <Sheet title="Ajouter à la liste" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={add}>
        <div className="between">
          <button type="button" className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>{added ? 'Terminé' : 'Annuler'}</button>
          <b>{added ? `${added} ajouté${added > 1 ? 's' : ''}` : 'Ajouter'}</b>
          <button className="btn primary" style={{ height: 40, background: list.color, color: inkFor(list.color) }}>Ajouter</button>
        </div>
        <ItemFields list={list} groups={groups} f={f} set={setText} section={section} inputRef={inputRef}
          onSection={(g) => { setSection(g); setManual(true); }} />
      </form>
    </Sheet>
  );
}

/** Modification d'un élément */
function EditSheet({ item, list, groups, onClose }) {
  const [f, setF] = useState(() => ({ text: item.text, detail: item.detail || '', price: priceOf(item), duration: item.duration_minutes ?? null, due: item.due_date || '' }));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [section, setSection] = useState(item.section || '');
  async function save(e) {
    e?.preventDefault();
    if (!f.text.trim()) { toast('Le texte ne peut pas être vide.'); return; }
    await update('list_items', item.id, { ...toRow(list, f, item), section: section || null });
    haptic();
    onClose();
  }
  return (
    <Sheet title={`Modifier ${item.text}`} onClose={onClose}>
      <form className="stack item-editor" style={{ gap: 14 }} onSubmit={save}>
        <div className="between">
          <button type="button" className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>Modifier</b>
          <button className="btn primary" style={{ height: 40, background: list.color, color: inkFor(list.color) }}>Enregistrer</button>
        </div>
        <ItemFields list={list} groups={groups} f={f} set={set} section={section} onSection={(g) => setSection(g)} />
        <button type="button" className="btn danger block" onClick={async () => { await remove('list_items', item.id); onClose(); }}>
          <Icon name="trash" size={18} />Supprimer
        </button>
      </form>
    </Sheet>
  );
}

/** Ligne d'un élément : titre sur toute la largeur, détails en dessous */
function ItemRow({ i, list, onEdit, dragProps }) {
  const meta = [];
  const detail = hasPrices(list.kind) ? formatPrice(i) : i.detail;
  if (detail) meta.push(<span key="d" className="meta-text">{detail}</span>);
  if (i.duration_minutes > 0) meta.push(<span key="t" className="meta-chip"><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={12} />{durationLabel(i.duration_minutes)}</span>);
  const due = !i.done ? dueInfo(i.due_date) : null;
  if (due) meta.push(<span key="u" className={'meta-chip due ' + due.tone}><Icon name="calendar" size={12} />{due.text}</span>);
  const accent = list.color;
  return (
    <div data-id={i.id} className={'drag-row check-row item-row2' + (i.done ? ' done' : '')}>
      <input type="checkbox" checked={i.done} aria-label={`${i.done ? 'Décocher' : 'Cocher'} ${i.text}`}
        onChange={() => { haptic(); update('list_items', i.id, { done: !i.done }); }} style={{ accentColor: accent === '#702F3B' ? '#FCCCDC' : accent }} />
      <button className="item-main" onClick={onEdit} aria-label={`Modifier ${i.text}`}>
        <span className="txt">{i.text}</span>
        {meta.length > 0 && <span className="item-metas">{meta}</span>}
      </button>
      <span className="drag-handle" role="button" tabIndex={-1} aria-label={`Déplacer ${i.text}`} {...dragProps}>
        <Icon name="M5 9h14M5 15h14" size={18} />
      </span>
    </div>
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
  const [adding, setAdding] = useState(false);
  const [editing, setEditing] = useState(null);
  const [settings, setSettings] = useState(false);
  const [hideDone, setHideDone] = useState(false);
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
  const ink = inkFor(accent);
  const done = items.filter((i) => i.done).length;
  const total = hasPrices(list.kind) ? priceTotal(items) : null;
  const time = hasTasks(list.kind) ? durationTotal(items) : '';
  const late = hasTasks(list.kind) ? items.filter((i) => !i.done && dueInfo(i.due_date)?.tone === 'late').length : 0;
  const pct = items.length ? Math.round((done / items.length) * 100) : 0;
  const editItem = editing && items.find((i) => i.id === editing);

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

  const visible = hideDone ? items.filter((i) => !i.done) : items;
  const sectionsShown = [...(visible.some((i) => !i.section) ? [''] : []), ...groups.filter((g) => visible.some((i) => i.section === g))];

  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between list-topbar">
        <BackButton to="/listes" />
        <div className="row" style={{ gap: 8 }}>
          <button className={'icon-btn' + (settings ? ' on' : '')} aria-expanded={settings} aria-label="Réglages de la liste" onClick={() => setSettings((v) => !v)}>
            <Icon name="M4 7h10M18 7h2M4 17h4M12 17h8M16 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" size={20} />
          </button>
          <button className="icon-btn add-btn" aria-label="Ajouter un élément" onClick={() => { haptic(); setAdding(true); }}
            style={{ background: accent, color: ink, borderColor: 'transparent' }}>
            <Icon name="plus" size={22} stroke={2.2} />
          </button>
        </div>
      </header>

      <section className="pop list-hero" style={{ background: `radial-gradient(130% 120% at 100% 0%, #E4DDD3 0%, ${accent} 60%)`, color: ink }}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        <span className="caps" style={{ color: ink, opacity: 0.8 }}>{k.label}</span>
        <h1>{list.name}</h1>
        <div className="list-hero-foot">
          <span className="list-ring" style={{ '--p': pct, '--ink': ink }} aria-hidden="true"><b>{pct}%</b></span>
          <span className="grow">
            <b>{items.length ? `${done} sur ${items.length}` : 'Liste vide'}</b>
            <span>{[time && `≈ ${time} restantes`, total && `Total ${total}`, late && `${late} en retard`].filter(Boolean).join(' · ') || (items.length ? `${items.length - done} restant${items.length - done > 1 ? 's' : ''}` : 'Touche + pour commencer')}</span>
          </span>
        </div>
      </section>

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

      {done > 0 && (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" style={{ height: 36, fontSize: 13 }} aria-pressed={hideDone} onClick={() => setHideDone((v) => !v)}>
            {hideDone ? `Afficher les cochés (${done})` : 'Masquer les cochés'}
          </button>
          <button className="link" onClick={clearDone} style={{ marginLeft: 'auto' }}>Retirer les cochés</button>
        </div>
      )}

      {sectionsShown.map((s) => {
        const its = visible.filter((i) => (i.section || '') === s);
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
              {its.map((i) => (
                <ItemRow key={i.id} i={i} list={list} onEdit={() => setEditing(i.id)}
                  dragProps={{
                    onPointerDown: (e) => dnd.onPointerDown(e, i.id, containers.current[s]),
                    onPointerMove: dnd.onPointerMove, onPointerUp: dnd.onPointerUp, onPointerCancel: dnd.onPointerUp,
                  }} />
              ))}
            </div>
          </section>
        );
      })}
      {!items.length && (
        <button className="empty list-empty" onClick={() => setAdding(true)}>
          <span className="add-circle" style={{ background: accent, color: ink }}><Icon name="plus" size={22} stroke={2.2} /></span>
          Ajoute un premier élément
        </button>
      )}
      {items.length > 1 && <p className="muted small" style={{ margin: '-4px 0 0' }}>Touche un élément pour le modifier, fais-le glisser par ≡ pour le déplacer.</p>}

      {adding && <AddSheet list={list} items={items} groups={groups} onClose={() => setAdding(false)} />}
      {editItem && <EditSheet item={editItem} list={list} groups={groups} onClose={() => setEditing(null)} />}
    </main>
  );
}
