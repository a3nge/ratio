import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, removeWhere } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { kindOf } from '../lib/lists.js';
import { inkFor } from '../lib/colors.js';
import { BackButton, Icon, Swatches } from '../components/ui.jsx';

export default function ListDetail({ id }) {
  const list = useStore((s) => s.lists.find((l) => l.id === id));
  const all = useStore((s) => s.list_items);
  const [text, setText] = useState('');
  const [detail, setDetail] = useState('');
  const [section, setSection] = useState('');
  const [settings, setSettings] = useState(false);

  const items = useMemo(() => all.filter((i) => i.list_id === id).sort((a, b) => a.position - b.position), [all, id]);
  const sections = useMemo(() => {
    const order = [];
    items.forEach((i) => { const s = i.section || ''; if (!order.includes(s)) order.push(s); });
    return order.sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0));
  }, [items]);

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

  async function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await insert('list_items', {
      list_id: id, text: text.trim(), detail: detail.trim() || null, section: section.trim() || null,
      done: false, position: (items.at(-1)?.position ?? 0) + 1,
    });
    setText('');
    setDetail('');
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
        <div className="row" style={{ gap: 10 }}>
          <span style={{ fontSize: 14, fontWeight: 600 }}>{done} / {items.length}</span>
          <span className="grow" style={{ height: 6, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
            <span style={{ display: 'block', height: '100%', width: `${(done / items.length) * 100}%`, background: accent, borderRadius: 3 }} />
          </span>
          <button className="link" onClick={clearDone} disabled={!done} style={{ opacity: done ? 1 : 0.5 }}>Retirer les cochés</button>
        </div>
      )}

      <section className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
        {sections.map((s) => (
          <div key={s || '_'}>
            {s && <p className="section-title" style={{ color: accent === '#702F3B' || accent === '#4A1F28' ? 'var(--pink)' : accent }}>{s}</p>}
            {items.filter((i) => (i.section || '') === s).map((i) => (
              <div key={i.id} className={'check-row' + (i.done ? ' done' : '')} style={{ borderBottom: '1px solid var(--line-soft)' }}>
                <label className="row grow" style={{ gap: 12, minHeight: 46 }}>
                  <input type="checkbox" checked={i.done} onChange={() => update('list_items', i.id, { done: !i.done })} style={{ accentColor: accent === '#702F3B' ? '#FCCCDC' : accent }} />
                  <span className="txt grow">{i.text}</span>
                  {i.detail && <span className="muted small">{i.detail}</span>}
                </label>
                <button className="icon-btn ghost" aria-label={`Retirer ${i.text}`} onClick={() => remove('list_items', i.id)} style={{ color: 'var(--faint)', marginRight: -10 }}>
                  <Icon name="close" size={16} />
                </button>
              </div>
            ))}
          </div>
        ))}
        {!items.length && <p className="muted" style={{ margin: 0, padding: '14px 0' }}>Liste vide : ajoute un premier élément ci-dessous.</p>}
      </section>

      <form className="sheet" onSubmit={add} style={{ gap: 10 }}>
        <label className="field">
          <span className="field-label">Ajouter</span>
          <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder={list.kind === 'chansons' ? 'Titre de la chanson' : 'Nouvel élément'} />
        </label>
        <div className="row" style={{ gap: 8 }}>
          <label className="field grow">
            <span className="field-label">{k.detail} (facultatif)</span>
            <input className="input" value={detail} onChange={(e) => setDetail(e.target.value)} />
          </label>
          <label className="field grow">
            <span className="field-label">{k.section} (facultatif)</span>
            <input className="input" list={'sections-' + id} value={section} onChange={(e) => setSection(e.target.value)} />
            <datalist id={'sections-' + id}>{sections.filter(Boolean).map((s) => <option key={s} value={s} />)}</datalist>
          </label>
        </div>
        <button className="btn block" style={{ background: accent, color: inkFor(accent), borderColor: 'transparent' }}>
          <Icon name="plus" size={18} stroke={2} />Ajouter
        </button>
      </form>
    </main>
  );
}
