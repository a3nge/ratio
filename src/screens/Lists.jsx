import { useState } from 'react';
import { useStore, insert, toast } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { inkFor } from '../lib/colors.js';
import { KINDS, kindOf, summary } from '../lib/lists.js';
import { Icon, Grain, Swatches } from '../components/ui.jsx';

export default function Lists({ query }) {
  const lists = useStore((s) => s.lists);
  const items = useStore((s) => s.list_items);
  const [filter, setFilter] = useState(query.type || 'toutes');
  const [creating, setCreating] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState(query.type && query.type !== 'toutes' ? query.type : 'todo');
  const [color, setColor] = useState('#FCCCDC');

  const shown = [...lists].sort((a, b) => a.position - b.position).filter((l) => filter === 'toutes' || l.kind === filter);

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

      <div className="chips" role="group" aria-label="Filtrer les listes">
        {[{ id: 'toutes', plural: 'Toutes' }, ...KINDS].map((k) => (
          <button key={k.id} aria-pressed={filter === k.id} onClick={() => setFilter(k.id)}>{k.plural}</button>
        ))}
      </div>

      <div className="list-grid">
        {shown.map((l) => {
          const all = items.filter((i) => i.list_id === l.id);
          const its = all.filter((i) => !i.parent_id);
          const ink = inkFor(l.color);
          return (
            <a key={l.id} className={'list-card' + (l.cover ? ' has-cover ' + (ink === '#1A1214' ? 'ink-dark' : 'ink-light') : '')} href={href('/liste/' + l.id)} style={{ background: `linear-gradient(150deg, ${l.color}E6, ${l.color})`, color: ink }}>
              <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
              {l.cover && <span className="cover" aria-hidden="true" style={{ backgroundImage: `url(${l.cover})` }} />}
              <span style={{ position: 'relative', fontSize: 12, fontWeight: 600 }}>{kindOf(l.kind).label}</span>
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
