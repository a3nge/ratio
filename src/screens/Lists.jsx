import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useStore, insert, update, toast } from '../lib/store.js';
import { usePrefs, listColorOf } from '../lib/prefs.js';
import { haptic } from '../lib/haptics.js';
import { go, href } from '../lib/router.js';
import { inkFor } from '../lib/colors.js';
import { KINDS, kindOf, summary } from '../lib/lists.js';
import { Icon, Grain, Swatches } from '../components/ui.jsx';

export default function Lists({ query }) {
  const rawLists = useStore((s) => s.lists);
  const prefsC = usePrefs();
  const lists = useMemo(() => rawLists.map((l) => (listColorOf(l, prefsC) === l.color ? l : { ...l, color: listColorOf(l, prefsC) })), [rawLists, prefsC]);
  const items = useStore((s) => s.list_items);
  const me = useStore((s) => s.session?.user?.id);
  const members = useStore((s) => s.list_members);
  const [filter, setFilter] = useState(query.type || 'toutes');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState(query.type && query.type !== 'toutes' ? query.type : 'todo');
  const [color, setColor] = useState('#FCCCDC');

  const [arranging, setArranging] = useState(false);
  const [order, setOrder] = useState(null); // ids pendant un glisser-déposer
  const grid = useRef(null);
  const drag = useRef(null);

  const sorted = [...lists].sort((a, b) => a.position - b.position);
  const filtered = sorted.filter((l) => filter === 'toutes' || l.kind === filter);
  const shown = order ? order.map((id) => filtered.find((l) => l.id === id)).filter(Boolean) : filtered;

  /* ---------- Réorganisation en grille : la carte suit le doigt, les autres se décalent ---------- */
  function place() {
    const d = drag.current;
    if (!d) return;
    const g = grid.current.getBoundingClientRect();
    const x = d.x - g.left - d.dx - d.el.offsetLeft;
    const y = d.y - g.top - d.dy - d.el.offsetTop;
    d.el.style.transform = `translate(${x}px, ${y}px) scale(1.04)`;
  }
  useLayoutEffect(place, [order]);

  function down(e, id) {
    if (!arranging || (e.button && e.button !== 0)) return;
    const el = e.currentTarget;
    const r = el.getBoundingClientRect();
    el.setPointerCapture?.(e.pointerId);
    drag.current = { id, el, dx: e.clientX - r.left, dy: e.clientY - r.top, x: e.clientX, y: e.clientY };
    el.classList.add('dragging');
    setOrder(filtered.map((l) => l.id));
    haptic();
  }
  function move(e) {
    const d = drag.current;
    if (!d) return;
    d.x = e.clientX; d.y = e.clientY;
    place();
    const cards = [...grid.current.querySelectorAll(':scope > .list-card')];
    const over = cards.find((c) => {
      if (c === d.el) return false;
      const r = c.getBoundingClientRect();
      return e.clientX > r.left && e.clientX < r.right && e.clientY > r.top && e.clientY < r.bottom;
    });
    if (over) {
      setOrder((cur) => {
        const ids = [...cur];
        const from = ids.indexOf(d.id), to = ids.indexOf(over.dataset.id);
        if (from < 0 || to < 0 || from === to) return cur;
        ids.splice(from, 1);
        ids.splice(to, 0, d.id);
        haptic();
        return ids;
      });
    }
  }
  function up() {
    const d = drag.current;
    if (!d) return;
    drag.current = null;
    d.el.classList.remove('dragging');
    d.el.style.transform = '';
    // Les listes masquées par le filtre gardent leur place : on ne permute que les emplacements visibles
    const ids = order || [];
    const slots = sorted.map((l, n) => (ids.includes(l.id) ? n : -1)).filter((n) => n >= 0);
    const next = [...sorted];
    slots.forEach((slot, n) => { next[slot] = sorted.find((l) => l.id === ids[n]); });
    next.forEach((l, n) => { if (l.position !== n) update('lists', l.id, { position: n }); });
    setOrder(null);
  }

  async function create(e) {
    e.preventDefault();
    if (!name.trim()) { toast('Donne un nom à la liste.'); return; }
    const l = await insert('lists', { name: name.trim(), kind, color, position: lists.length });
    setCreating(false);
    setName('');
    go('/liste/' + l.id);
  }

  return (
    <main className="screen" style={{ gap: 16 }}>
      <header className="between">
        <h1 style={{ fontSize: 34 }}>Listes</h1>
        <button className="btn primary" onClick={() => setCreating((v) => !v)} aria-expanded={creating}>
          <Icon name={creating ? 'close' : 'plus'} size={18} stroke={2} />{creating ? 'Fermer' : 'Nouvelle liste'}
        </button>
      </header>

      {creating && (
        <form className="sheet" onSubmit={create}>
          <h2>Nouvelle liste</h2>
          <label className="field">
            <span className="field-label">Nom</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Courses de la semaine, Bricolage…" autoFocus />
          </label>
          <div className="field">
            <span className="field-label">Type</span>
            <div className="chips" role="group" aria-label="Type de liste" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {KINDS.map((k) => <button type="button" key={k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.label}</button>)}
            </div>
          </div>
          <Swatches value={color} onChange={setColor} />
          <button className="btn primary block">Créer la liste</button>
        </form>
      )}

      <div className="row" style={{ gap: 8, alignItems: 'center' }}>
      <div className="chips grow" role="group" aria-label="Filtrer les listes" style={{ minWidth: 0 }}>
        {[{ id: 'toutes', plural: 'Toutes' }, ...KINDS].map((k) => (
          <button key={k.id} aria-pressed={filter === k.id} onClick={() => setFilter(k.id)}>{k.plural}</button>
        ))}
      </div>
      {shown.length > 1 && (
        <button className={'icon-btn' + (arranging ? ' on' : '')} aria-pressed={arranging} aria-label={arranging ? 'Terminer la réorganisation' : 'Réorganiser les listes'}
          onClick={() => { haptic(); setArranging((v) => !v); }}>
          <Icon name={arranging ? 'M5 12l5 5L20 7' : 'M4 7h16M4 12h16M4 17h16'} size={20} />
        </button>
      )}
      </div>
      {arranging && <p className="banner" style={{ margin: 0 }}>Fais glisser les listes pour changer leur ordre, puis touche ✓.</p>}

      <div ref={grid} className={'list-grid' + (arranging ? ' arranging' : '')}>
        {shown.map((l) => {
          const all = items.filter((i) => i.list_id === l.id);
          const its = all.filter((i) => !i.parent_id);
          const ink = inkFor(l.color);
          const mine = !me || !l.user_id || l.user_id === me;
          const shared = !mine || members.some((m) => m.list_id === l.id);
          return (
            <a key={l.id} data-id={l.id} className="list-card" href={href('/liste/' + l.id)}
              onClick={(e) => { if (arranging) e.preventDefault(); }}
              onPointerDown={(e) => down(e, l.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              aria-roledescription={arranging ? 'carte déplaçable' : undefined} style={{ background: `linear-gradient(150deg, ${l.color}E6, ${l.color})`, color: ink }}>
              <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
              <span style={{ position: 'relative', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                {kindOf(l.kind).label}
                {shared && <><Icon name="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5" size={13} stroke={2.2} /><span className="sr-only">partagée</span></>}
              </span>
              {its.some((i) => !i.done) && <span className="count" aria-hidden="true">{its.filter((i) => !i.done).length}</span>}
              <span style={{ position: 'relative' }}>
                <span className="name" style={{ display: 'block' }}>{l.name}</span>
                <span style={{ display: 'block', fontSize: 12, marginTop: 2 }}>{summary(l.kind, all)}</span>
                {its.length > 0 && <span className="progress" aria-hidden="true"><i style={{ width: `${(its.filter((i) => i.done).length / its.length) * 100}%` }} /></span>}
              </span>
            </a>
          );
        })}
      </div>
      {!shown.length && <p className="empty">Aucune liste ici. Crée-en une avec « Nouvelle liste ».</p>}
    </main>
  );
}
