import { ask } from '../lib/ask.js';
import { useState } from 'react';
import { useStore, insert, update, remove, removeWhere, toast } from '../lib/store.js';
import { inkFor, shadeOf } from '../lib/colors.js';
import { BackButton, Swatches, Grain, Icon } from '../components/ui.jsx';

/**
 * Catégories et sous-catégories d'événements.
 * Une sous-catégorie (ex. Travail → Réunions) prend par défaut une nuance de la couleur de sa catégorie.
 */
export default function Categories() {
  const categories = useStore((s) => s.categories);
  const events = useStore((s) => s.events);
  const [editing, setEditing] = useState(null); // id modifié, ou null
  const [parent, setParent] = useState(''); // '' = catégorie principale
  const [name, setName] = useState('');
  const [color, setColor] = useState('#C76B86');
  const [open, setOpen] = useState(false);

  const tops = categories.filter((c) => !c.parent_id).sort((a, b) => a.position - b.position);
  const subsOf = (id) => categories.filter((c) => c.parent_id === id).sort((a, b) => a.position - b.position);
  const count = (id) => events.filter((e) => e.category_id === id).length;
  const parentCat = parent ? categories.find((c) => c.id === parent) : null;

  function show() {
    setOpen(true);
    setTimeout(() => document.getElementById('cat-form')?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }
  function edit(c) {
    setEditing(c.id);
    setParent(c.parent_id || '');
    setName(c.name);
    setColor(c.color);
    show();
  }
  function addSub(p) {
    setEditing(null);
    setParent(p.id);
    setName('');
    setColor(shadeOf(p.color, subsOf(p.id).length));
    show();
  }
  function addTop() {
    setEditing(null);
    setParent('');
    setName('');
    setColor('#C76B86');
    show();
  }
  function reset() {
    setEditing(null);
    setParent('');
    setName('');
    setColor('#C76B86');
    setOpen(false);
  }
  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) { toast('Donne un nom.'); return; }
    if (editing) {
      const row = { name: name.trim(), color };
      const current = categories.find((c) => c.id === editing);
      // parent_id : colonne de 014_sous_categories.sql, envoyée seulement si elle change
      if ((current.parent_id || '') !== parent) {
        if (!current.parent_id && subsOf(editing).length) { toast('Cette catégorie a des sous-catégories : elle doit rester principale.'); return; }
        row.parent_id = parent || null;
      }
      await update('categories', editing, row);
    } else {
      const row = { name: name.trim(), color, position: parent ? subsOf(parent).length : tops.length };
      if (parent) row.parent_id = parent;
      await insert('categories', row);
    }
    reset();
  }
  async function del() {
    const c = categories.find((x) => x.id === editing);
    const subs = subsOf(c.id);
    if (c.parent_id) {
      const p = categories.find((x) => x.id === c.parent_id);
      if (!await ask(`Supprimer la sous-catégorie « ${c.name} » ? Ses événements passeront dans « ${p?.name} ».`)) return;
      await Promise.all(events.filter((e) => e.category_id === c.id).map((e) => update('events', e.id, { category_id: c.parent_id })));
    } else if (!await ask(`Supprimer « ${c.name} »${subs.length ? ` et ses ${subs.length} sous-catégorie${subs.length > 1 ? 's' : ''}` : ''} ? Les événements resteront, sans catégorie.`)) return;
    await removeWhere('categories', (x) => x.parent_id === c.id);
    await remove('categories', c.id);
    reset();
  }

  const Row = ({ c, sub }) => {
    const n = count(c.id) + (sub ? 0 : subsOf(c.id).reduce((k, x) => k + count(x.id), 0));
    return (
      <button className={'item-row cat-row' + (sub ? ' sub' : '')} onClick={() => edit(c)} aria-label={`Modifier ${c.name}`}>
        <span aria-hidden="true" className="cat-swatch" style={{ background: c.color }} />
        <span className="grow" style={{ fontWeight: sub ? 500 : 600 }}>{c.name}</span>
        <span className="muted small">{n} événement{n > 1 ? 's' : ''}</span>
      </button>
    );
  };

  return (
    <main className="screen no-tabs" style={{ gap: 14 }}>
      <header className="between">
        <div className="row" style={{ gap: 8 }}>
          <BackButton to="/calendriers" />
          <h1 style={{ fontSize: 30 }}>Catégories</h1>
        </div>
        <button className="q-fab" onClick={addTop}><Icon name="plus" size={20} stroke={2.4} />Catégorie</button>
      </header>
      <p className="muted small" style={{ margin: 0 }}>Touche une catégorie pour la modifier. Ajoute des sous-catégories pour ranger plus finement (ex. Travail → Réunions).</p>

      {tops.map((c) => (
        <section key={c.id} className="card-rows cat-card">
          <Row c={c} />
          {subsOf(c.id).map((x) => <Row key={x.id} c={x} sub />)}
          <button className="link add-sub" onClick={() => addSub(c)} style={{ marginLeft: 34 }}>
            <Icon name="plus" size={14} stroke={2.2} />Sous-catégorie
          </button>
        </section>
      ))}
      {!tops.length && <p className="muted">Aucune catégorie pour l’instant.</p>}

      {open && (
        <form id="cat-form" className="sheet" onSubmit={submit}>
          <div className="between">
            <h2>{editing ? 'Modifier' : parent ? 'Nouvelle sous-catégorie' : 'Nouvelle catégorie'}</h2>
            <span className="chip pop" style={{ background: color, color: inkFor(color) }}><Grain />{name || 'Aperçu'}</span>
          </div>
          <label className="field">
            <span className="field-label">Nom</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} autoFocus
              placeholder={parent ? 'Réunions, Sport, Amis…' : 'Famille, Sport, Études…'} />
          </label>
          <div className="field">
            <span className="field-label">Range dans</span>
            <div className="chips" role="radiogroup" aria-label="Catégorie parente" style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
              <button type="button" role="radio" aria-checked={!parent} aria-pressed={!parent} onClick={() => setParent('')}>Catégorie principale</button>
              {tops.filter((t) => t.id !== editing).map((t) => (
                <button type="button" key={t.id} role="radio" aria-checked={parent === t.id} aria-pressed={parent === t.id}
                  onClick={() => { setParent(t.id); if (!editing) setColor(shadeOf(t.color, subsOf(t.id).length)); }}>
                  <span aria-hidden="true" className="dot" style={{ width: 8, height: 8, background: t.color, marginRight: 6, display: 'inline-block' }} />{t.name}
                </button>
              ))}
            </div>
          </div>
          {parentCat && (
            <div className="field">
              <span className="field-label">Nuances de « {parentCat.name} »</span>
              <div className="swatches" style={{ gridTemplateColumns: 'repeat(6, minmax(0, 1fr))' }}>
                {[0, 1, 2, 3, 4, 5].map((i) => {
                  const c = shadeOf(parentCat.color, i);
                  return <button type="button" key={c} className={'swatch' + (color === c ? ' on' : '')} aria-label={`Nuance ${i + 1}`} aria-pressed={color === c} onClick={() => setColor(c)} style={{ background: c }} />;
                })}
              </div>
            </div>
          )}
          <Swatches value={color} onChange={setColor} />
          <div className="q-foot"><button className="btn primary block q-main">{editing ? 'Enregistrer' : 'Créer la catégorie'}</button></div>
          <div className="between">
            <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={reset}>Annuler</button>
            {editing && <button type="button" className="btn danger" onClick={del}><Icon name="trash" size={18} />Supprimer</button>}
          </div>
        </form>
      )}
    </main>
  );
}
