import { useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { inkFor } from '../lib/colors.js';
import { BackButton, Swatches, Grain, Icon } from '../components/ui.jsx';

export default function Categories() {
  const categories = useStore((s) => s.categories);
  const events = useStore((s) => s.events);
  const [editing, setEditing] = useState(null); // id de la catégorie modifiée, ou null
  const [name, setName] = useState('');
  const [color, setColor] = useState('#C76B86');

  const sorted = [...categories].sort((a, b) => a.position - b.position);

  function edit(c) {
    setEditing(c.id);
    setName(c.name);
    setColor(c.color);
    window.scrollTo({ top: document.body.scrollHeight, behavior: 'smooth' });
  }
  function reset() {
    setEditing(null);
    setName('');
    setColor('#C76B86');
  }
  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) { toast('Donne un nom à la catégorie.'); return; }
    if (editing) await update('categories', editing, { name: name.trim(), color });
    else await insert('categories', { name: name.trim(), color, position: categories.length });
    reset();
  }
  async function del() {
    const c = categories.find((x) => x.id === editing);
    if (!window.confirm(`Supprimer la catégorie « ${c.name} » ? Ses événements resteront, sans catégorie.`)) return;
    await remove('categories', editing);
    reset();
  }

  return (
    <main className="screen no-tabs" style={{ gap: 14 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/calendriers" />
        <h1 style={{ fontSize: 30 }}>Catégories</h1>
      </header>

      <div className="card-rows">
        {sorted.map((c) => {
          const n = events.filter((e) => e.category_id === c.id).length;
          return (
            <button key={c.id} className="item-row" onClick={() => edit(c)}
              style={{ width: '100%', border: 'none', background: 'transparent', textAlign: 'left', padding: 0 }}
              aria-label={`Modifier ${c.name}`}>
              <span aria-hidden="true" style={{ width: 24, height: 24, borderRadius: 8, background: c.color }} />
              <span className="grow" style={{ fontWeight: 500 }}>{c.name}</span>
              <span className="muted small">{n} événement{n > 1 ? 's' : ''}</span>
            </button>
          );
        })}
        {!sorted.length && <p className="muted" style={{ margin: 0, padding: '14px 0' }}>Aucune catégorie pour l’instant.</p>}
      </div>

      <form className="sheet" onSubmit={submit}>
        <div className="between">
          <h2>{editing ? 'Modifier la catégorie' : 'Nouvelle catégorie'}</h2>
          <span className="chip pop" style={{ background: color, color: inkFor(color) }}><Grain />{name || 'Aperçu'}</span>
        </div>
        <label className="field">
          <span className="field-label">Nom</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Famille, Sport, Études…" />
        </label>
        <Swatches value={color} onChange={setColor} />
        <button className="btn primary block">{editing ? 'Enregistrer' : 'Créer la catégorie'}</button>
        {editing && (
          <div className="between">
            <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={reset}>Annuler</button>
            <button type="button" className="btn danger" onClick={del}><Icon name="trash" size={18} />Supprimer</button>
          </div>
        )}
      </form>
    </main>
  );
}

