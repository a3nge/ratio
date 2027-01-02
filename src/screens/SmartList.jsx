/* Une liste intelligente : les éléments de toutes tes listes qui suivent ses règles, regroupés par liste. */
import { useState } from 'react';
import { useStore, toast } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { ask } from '../lib/ask.js';
import { BackButton, Icon } from '../components/ui.jsx';
import { StatusPill } from '../components/ListFields.jsx';
import { SmartSheet } from '../components/ListFolders.jsx';
import PdfSheet from '../components/PdfSheet.jsx';
import { useSmart, matches, ruleText, deleteSmart, hideBuiltin, optsOf } from '../lib/smartLists.js';
import { isStatusMode } from '../lib/listTypes.js';
import { toggleDone, advanceStatus, metasOf } from './ListDetail.jsx';

export default function SmartList({ id }) {
  const smart = useSmart().find((s) => s.id === id);
  const items = useStore((s) => s.list_items);
  const ok = useStore((s) => s.listFoldersAvailable);
  const [edit, setEdit] = useState(false);
  const [pdf, setPdf] = useState(false);
  if (!smart) return <main className="screen no-tabs"><header className="row"><BackButton to="/listes" /></header><p className="empty">Cette liste intelligente n’existe plus.</p></main>;
  const found = matches(smart);
  const opts = optsOf(smart);
  const flat = opts.sort !== 'list';
  const byList = [];
  found.forEach((m) => { let g = byList.find((x) => x.list.id === m.list.id); if (!g) { g = { list: m.list, type: m.type, rows: [] }; byList.push(g); } g.rows.push(m.item); });
  async function del() {
    if (smart.builtin) { if (!ok) { toast('Lance la migration 039_listes_refonte.sql pour masquer cette liste.'); return; } await hideBuiltin(smart, true); toast('Liste masquée. Tu peux la réafficher depuis Listes › Réglages.'); go('/listes'); return; }
    if (!await ask(`Supprimer la liste intelligente « ${smart.name} » ? Les éléments restent dans leurs listes.`, { ok: 'Supprimer', danger: true })) return;
    await deleteSmart(smart);
    go('/listes');
  }
  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="between">
        <BackButton to="/listes" />
        <div className="row" style={{ gap: 8 }}>
          <button className="ag-chip" aria-label="Exporter en PDF" onClick={() => setPdf(true)}><Icon name="M7 3h7l5 5v13H7zM14 3v5h5M10 14h6M10 17h4" size={16} />PDF</button>
          <button className="ag-chip" onClick={() => (ok ? setEdit(true) : toast('Lance la migration 039_listes_refonte.sql pour modifier les listes intelligentes.'))}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={15} />Modifier</button>
        </div>
      </header>
      <div className="stack" style={{ gap: 6 }}>
        <span className="caps" style={{ color: smart.color }}>Liste intelligente</span>
        <h1 style={{ fontSize: 32 }}>{smart.name}</h1>
        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{smart.rules.map((r, i) => <span key={i} className="meta-chip">{i > 0 && opts.match === 'any' ? 'ou ' : ''}{ruleText(r)}</span>)}</div>
        <p className="muted small" style={{ margin: 0 }}>{found.length} élément{found.length > 1 ? 's' : ''} pris dans {byList.length} liste{byList.length > 1 ? 's' : ''}. Cocher ici coche dans la vraie liste.</p>
      </div>
      {flat && found.length > 0 && (
        <section className="group-card">
          {found.map(({ item: i, list, type }) => <Row key={i.id} i={i} list={list} type={type} items={items} showList />)}
        </section>
      )}
      {!flat && byList.map((g) => (
        <section key={g.list.id} className="group-card">
          <header className="group-head">
            <span className="dot" style={{ width: 8, height: 8, background: g.list.color }} aria-hidden="true" />
            <h2><a href={href('/liste/' + g.list.id)} style={{ color: 'inherit' }}>{g.list.name}</a></h2>
            <span className="muted small">{g.rows.length}</span>
          </header>
          {g.rows.map((i) => <Row key={i.id} i={i} list={g.list} type={g.type} items={items} />)}
        </section>
      ))}
      {!found.length && <p className="empty">Rien pour l’instant : aucun élément ne suit ces règles.</p>}
      <button type="button" className="q-danger" style={{ alignSelf: 'flex-start' }} onClick={del}><Icon name={smart.builtin ? 'M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4' : 'trash'} size={17} />{smart.builtin ? 'Masquer cette liste' : 'Supprimer cette liste intelligente'}</button>
      {pdf && <PdfSheet what={`La liste intelligente « ${smart.name} »`} build={() => import('../lib/listPdf.js').then((m) => m.buildSmartPdf(smart))} onClose={() => setPdf(false)} />}
      {edit && <SmartSheet smart={smart} onClose={() => setEdit(false)} onSaved={(r) => { if (smart.builtin && r?.id) go('/listes/intelligente/' + r.id); }} />}
    </main>
  );
}

function Row({ i, list, type, items, showList }) {
  const pill = isStatusMode(type);
  const meta = metasOf(i, list, items.filter((x) => x.list_id === list.id), type);
  return (
    <div className={'check-row item-row2' + (i.done ? ' done' : '')}>
      {!pill && <input type="checkbox" checked={i.done} aria-label={`${i.done ? 'Décocher' : 'Cocher'} ${i.text}`} onChange={() => toggleDone(i, items, type)} style={{ accentColor: list.color }} />}
      <button className="item-main" onClick={() => go('/element/' + i.id)} aria-label={`Voir ${i.text}`}>
        <span className="txt">{i.text}</span>
        {(showList || meta.length > 0) && <span className="item-metas">{showList && <span className="smart-from"><span className="dot" style={{ width: 7, height: 7, background: list.color }} aria-hidden="true" />{list.name}</span>}{meta}</span>}
      </button>
      {pill && <StatusPill item={i} type={type} onNext={() => advanceStatus(i, type)} />}
    </div>
  );
}
