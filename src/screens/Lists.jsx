import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { TypeIcon } from '../components/ListFields.jsx';
import { FolderCard, FolderSheet, FolderShareSheet, MoveSheet, CreateChooser, SmartStrip, SmartSheet, FOLDER_ICON } from '../components/ListFolders.jsx';
import { childFolders, folderPath, moveList, createFolder } from '../lib/folders.js';
import { useSmart, hideBuiltin } from '../lib/smartLists.js';
import { useStore, insert, update, toast } from '../lib/store.js';
import { usePrefs, listColorOf, personalList, setPrefs } from '../lib/prefs.js';
import Sheet from '../components/Sheet.jsx';
import ColorField from '../components/ColorField.jsx';
import { haptic } from '../lib/haptics.js';
import { go, href } from '../lib/router.js';
import { inkFor } from '../lib/colors.js';
import { summary } from '../lib/lists.js';
import { useAllTypes, typeRefOf, resolveType, listColumns, isStatusMode, statusOf } from '../lib/listTypes.js';
import { Icon, Grain, Swatches } from '../components/ui.jsx';
import { DayIcon, IconPicker } from '../components/DayParts.jsx';
import { Foot } from '../components/Quick.jsx';

/** Résumé de la carte : statuts pour les listes à statuts, sinon le résumé habituel */
function cardSummary(l, t, all) {
  const its = all.filter((i) => !i.parent_id);
  if (!its.length) return 'Liste vide';
  if (isStatusMode(t)) {
    const c = t.statuses.map((x) => [x, its.filter((i) => statusOf(i, t).id === x.id).length]).filter(([, n]) => n);
    return c.slice(-2).map(([x, n]) => `${n} ${x.label.toLowerCase()}`).join(' · ');
  }
  if (['todo', 'achats', 'courses', 'chansons'].includes(t.key)) return summary(l.kind, all);
  const left = its.filter((i) => !i.done).length;
  return `${left} ${t.item || 'élément'}${left > 1 ? 's' : ''} sur ${its.length}`;
}

export default function Lists({ query }) {
  const rawLists = useStore((s) => s.lists);
  const prefsC = usePrefs();
  const lists = useMemo(() => rawLists.map((l) => personalList(l, prefsC)), [rawLists, prefsC]);
  const items = useStore((s) => s.list_items);
  const me = useStore((s) => s.session?.user?.id);
  const members = useStore((s) => s.list_members);
  const [filter, setFilter] = useState(query.type || 'toutes');
  const [creating, setCreating] = useState(false);
  const [folderEdit, setFolderEdit] = useState(false);
  const [folderIcon, setFolderIcon] = useState(false);
  const [name, setName] = useState('');
  const [kind, setKind] = useState(query.type && query.type !== 'toutes' ? query.type : 'todo');
  const [menu, setMenu] = useState(false);
  const types = useAllTypes();
  const typed = useStore((s) => s.listTypesAvailable);
  const [color, setColor] = useState('#FCCCDC');
  const fOk = useStore((s) => s.listFoldersAvailable);
  const folders = useStore((s) => s.list_folders);
  const cur = fOk && query.dossier && folders.some((f) => f.id === query.dossier) ? query.dossier : null;
  const curFolder = cur ? folders.find((f) => f.id === cur) : null;
  const smart = useSmart();
  const [chooser, setChooser] = useState(false);
  const [folderSheet, setFolderSheet] = useState(null); // 'new' | dossier
  const [shareFolderOpen, setShareFolderOpen] = useState(false);
  const [moveFolderOpen, setMoveFolderOpen] = useState(false);
  const [smartNew, setSmartNew] = useState(false);
  const [dropFolder, setDropFolder] = useState(null);

  // Une seule fois : le dossier automatique « Courses » devient un vrai dossier
  useEffect(() => {
    if (!fOk || prefsC.coursesFolderMoved) return;
    const mineCourses = rawLists.filter((l) => l.kind === 'courses' && !l.folder_id && (!me || !l.user_id || l.user_id === me));
    setPrefs({ coursesFolderMoved: true });
    if (!mineCourses.length) return;
    (async () => {
      const f = folders.find((x) => x.name === 'Courses' && !x.parent_id) || await createFolder({ name: 'Courses', color: prefsC.coursesFolder?.color || '#8DB051', icon: prefsC.coursesFolder?.icon || null });
      if (f?.id) for (const l of mineCourses) await moveList(l, f.id);
    })();
  }, [fOk]); // eslint-disable-line react-hooks/exhaustive-deps

  const [arranging, setArranging] = useState(false);
  const [order, setOrder] = useState(null); // ids pendant un glisser-déposer
  const grid = useRef(null);
  const drag = useRef(null);

  const sorted = [...lists].sort((a, b) => a.position - b.position);
  // Les listes de courses vont toutes seules dans un dossier « Courses » (plus d'onglet en haut)
  const courses = fOk ? [] : sorted.filter((l) => l.kind === 'courses');
  const inFolder = !fOk && filter === 'courses';
  const filtered = fOk
    ? sorted.filter((l) => (filter === 'toutes' ? (l.folder_id && folders.some((f) => f.id === l.folder_id) ? l.folder_id : null) === cur : typeRefOf(l) === filter))
    : sorted.filter((l) => (inFolder ? l.kind === 'courses' : (filter === 'toutes' ? l.kind !== 'courses' : typeRefOf(l) === filter)));
  const folderAt = filter === 'toutes' && courses.length ? Math.max(0, sorted.filter((l) => l.kind !== 'courses' && l.position < courses[0].position).length) : -1;
  const subFolders = fOk && filter === 'toutes' ? childFolders(folders, cur) : [];
  // Dossiers et listes rangés ensemble, dans l'ordre choisi (gardé par dossier, dans tes préférences)
  const mixKey = cur || 'root';
  const mixable = fOk && filter === 'toutes';
  const natural = mixable ? [...subFolders.map((f) => 'f:' + f.id), ...filtered.map((l) => l.id)] : filtered.map((l) => l.id);
  const savedMix = mixable ? (prefsC.listOrder?.[mixKey] || []) : [];
  const naturalSorted = savedMix.length
    ? natural.map((t, i) => [t, savedMix.indexOf(t) >= 0 ? savedMix.indexOf(t) : savedMix.length + i]).sort((a, b) => a[1] - b[1]).map((x) => x[0])
    : natural;
  const tokens = order ? order.filter((t) => natural.includes(t)) : naturalSorted;
  const shown = tokens.filter((t) => !t.startsWith('f:')).map((id) => filtered.find((l) => l.id === id)).filter(Boolean);

  // Carte-dossier des listes de courses
  const courseLeft = items.filter((i) => courses.some((c) => c.id === i.list_id) && !i.parent_id && !i.done).length;
  const folderPref = prefsC.coursesFolder || {};
  const fColor = folderPref.color || null;
  const fInk = fColor ? inkFor(fColor) : 'var(--text)';
  const folderCard = courses.length ? (
    <button key="dossier-courses" type="button" className="list-card folder-card" onClick={() => { haptic(); setFilter('courses'); setKind('courses'); }} aria-label={`Dossier Courses : ${courses.length} liste${courses.length > 1 ? 's' : ''}`}
      style={fColor ? { background: `linear-gradient(150deg, ${fColor}E6, ${fColor})`, color: fInk, '--tile': fColor } : undefined}>
      {fColor && <Grain blend={fInk === '#1A1214' ? 'multiply' : 'overlay'} />}
      <span className="folder-tab" aria-hidden="true" style={fColor ? { background: fInk, opacity: 0.35 } : undefined} />
      <span style={{ position: 'relative', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 6 }}>
        {folderPref.icon ? <DayIcon icon={folderPref.icon} color={fColor ? fInk : 'currentColor'} size={18} fallback="Courses" /> : <Icon name="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" size={16} />}Dossier
      </span>
      {courseLeft > 0 && <span className="count" aria-hidden="true">{courseLeft}</span>}
      <span style={{ position: 'relative' }}>
        <span className="name" style={{ display: 'block' }}>Courses</span>
        <span style={{ display: 'block', fontSize: 12, marginTop: 2 }}>{courses.length} liste{courses.length > 1 ? 's' : ''}</span>
        <span className="folder-dots" aria-hidden="true">{courses.slice(0, 6).map((c) => <i key={c.id} style={{ background: c.color }} />)}</span>
      </span>
    </button>
  ) : null;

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
    setOrder(tokens);
    haptic();
  }
  function move(e) {
    const d = drag.current;
    if (!d) return;
    d.x = e.clientX; d.y = e.clientY;
    place();
    // Ranger dans un dossier : il faut viser le cœur de la carte ; ses bords servent à se placer avant ou après
    const fold = d.id.startsWith('f:') ? null : [...grid.current.querySelectorAll(':scope > [data-folder]')].find((c) => {
      const r = c.getBoundingClientRect();
      const mx = r.width * 0.22, my = r.height * 0.22;
      return e.clientX > r.left + mx && e.clientX < r.right - mx && e.clientY > r.top + my && e.clientY < r.bottom - my;
    });
    const fid = fold?.dataset.folder || null;
    if (fid !== d.folder) { d.folder = fid; setDropFolder(fid); if (fid) haptic(); }
    if (fid) return;
    const cards = [...grid.current.querySelectorAll(':scope > [data-id]')];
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
    if (d.folder) {
      const l = lists.find((x) => x.id === d.id);
      const f = folders.find((x) => x.id === d.folder);
      setDropFolder(null); setOrder(null);
      if (l && f) { moveList(l, f.id); toast(`« ${l.name} » rangée dans « ${f.name} ».`); }
      return;
    }
    if (mixable && order) {
      setPrefs({ listOrder: { ...(prefsC.listOrder || {}), [mixKey]: order } });
      order.filter((t) => t.startsWith('f:')).forEach((t, n) => { const f = folders.find((x) => 'f:' + x.id === t); if (f && (f.position ?? 0) !== n) update('list_folders', f.id, { position: n }); });
    }
    // Les listes masquées par le filtre gardent leur place : on ne permute que les emplacements visibles
    const ids = (order || []).filter((t) => !t.startsWith('f:'));
    const slots = sorted.map((l, n) => (ids.includes(l.id) ? n : -1)).filter((n) => n >= 0);
    const next = [...sorted];
    slots.forEach((slot, n) => { next[slot] = sorted.find((l) => l.id === ids[n]); });
    next.forEach((l, n) => { if (l.position !== n) update('lists', l.id, { position: n }); });
    setOrder(null);
  }

  async function create(e, icon) {
    e.preventDefault();
    if (!name.trim()) { toast('Donne un nom à la liste.'); return; }
    const t = resolveType(kind);
    const cols = listColumns(t);
    const row = { name: name.trim(), kind: cols.kind, color, position: lists.length };
    if (typed && cols.type_ref) row.type_ref = cols.type_ref;
    if (typed && t.key === 'bucket') row.group_by = 'field:categorie';
    if (cur) row.folder_id = cur;
    if (icon) row.icon = icon;
    const l = await insert('lists', row);
    if (cur && l?.id) await moveList(l, cur);
    setCreating(false);
    setName('');
    go('/liste/' + l.id);
  }

  return (
    <main className="screen" style={{ gap: 16 }}>
      {curFolder && (
        <nav className="crumb" aria-label="Chemin">
          <a href={href('/listes')}><Icon name="left" size={18} />Listes</a>
          {folderPath(folders, cur).slice(0, -1).map((f) => <span key={f.id}><span aria-hidden="true">›</span><a href={href('/listes?dossier=' + f.id)}>{f.name}</a></span>)}
        </nav>
      )}
      <header className="between">
        {curFolder
          ? <h1 style={{ fontSize: 30, display: 'flex', gap: 10, alignItems: 'center', minWidth: 0 }}><span style={{ color: curFolder.color || 'var(--muted)', display: 'flex', flex: 'none' }}><Icon name={FOLDER_ICON} size={26} /></span><span className="ellipsis">{curFolder.name}</span></h1>
          : <h1 style={{ fontSize: 34 }}>Listes</h1>}
        <div className="row" style={{ gap: 8 }}>
        {curFolder && <button className="ag-chip" onClick={() => setFolderSheet(curFolder)}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={15} />Modifier</button>}
        {!curFolder && <button className="ag-chip" aria-haspopup="dialog" onClick={() => setMenu(true)}><Icon name="M4 7h10M18 7h2M4 17h4M12 17h8M16 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" size={16} />Réglages</button>}
        {shown.length + subFolders.length > 1 && !inFolder && !curFolder && (
          <button className={'ag-chip' + (arranging ? ' on' : '')} aria-pressed={arranging}
            onClick={() => { haptic(); setArranging((v) => !v); }}>
            <Icon name={arranging ? 'M5 12l5 5L20 7' : 'M4 7h16M4 12h16M4 17h16'} size={16} />{arranging ? 'Terminé' : 'Réorganiser'}
          </button>
        )}
        </div>
      </header>
      {menu && (
        <Sheet title="Réglages des listes" onClose={() => setMenu(false)}>
          <div className="stack" style={{ gap: 12 }}>
            <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setMenu(false)}><Icon name="close" size={18} /></button><b>Réglages des listes</b><span /></div>
            <div className="card-rows">
              <a className="item-row" href={href('/listes/types')}><span className="settings-ico"><Icon name="M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v7H4zM13 14h7v7h-7z" size={18} /></span><span className="grow"><b style={{ display: 'block' }}>Types de listes</b><span className="muted small">Champs, noms des champs, statuts</span></span><Icon name="right" size={16} /></a>
              <a className="item-row" href={href('/listes/etiquettes')}><span className="settings-ico"><Icon name="M4 4h7l9 9-7 7-9-9zM8 8h.01" size={18} /></span><span className="grow"><b style={{ display: 'block' }}>Étiquettes</b><span className="muted small">Communes à toutes les listes</span></span><Icon name="right" size={16} /></a>
              <a className="item-row" href={href('/reglages/r-listes')}><span className="settings-ico"><Icon name="gear" size={18} /></span><span className="grow"><b style={{ display: 'block', fontWeight: 600 }}>Rubrique Listes</b><span className="muted small">Barre de rubriques, module d’accueil, grain</span></span><Icon name="right" size={16} /></a>
            </div>
            {smart.some((x) => x.hidden) && (
              <div className="field"><span className="field-label">Listes intelligentes masquées</span>
                <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{smart.filter((x) => x.hidden).map((x) => <button key={x.id} type="button" className="ag-chip" onClick={() => hideBuiltin(x, false)}><Icon name="plus" size={14} stroke={2.4} />{x.name}</button>)}</div>
              </div>
            )}
            {!typed && <p className="muted small" style={{ margin: 0 }}>Pour enregistrer tes types, champs, étiquettes, dossiers et listes intelligentes, lance la migration 039_listes_refonte.sql dans Supabase.</p>}
          </div>
        </Sheet>
      )}
      <button className="q-fab" onClick={() => (fOk ? setChooser(true) : setCreating(true))}><Icon name="plus" size={20} stroke={2.4} />{fOk ? 'Créer' : 'Liste'}</button>
      {chooser && <CreateChooser inFolder={!!cur} onClose={() => setChooser(false)} onPick={(k) => { setChooser(false); if (k === 'liste') setCreating(true); if (k === 'dossier') setFolderSheet('new'); if (k === 'intelligente') setSmartNew(true); }} />}
      {folderSheet && <FolderSheet folder={folderSheet === 'new' ? null : folderSheet} parentId={cur} onClose={(gone) => { setFolderSheet(null); if (gone === true) go(curFolder?.parent_id ? '/listes?dossier=' + curFolder.parent_id : '/listes'); }} />}
      {shareFolderOpen && curFolder && <FolderShareSheet folder={curFolder} onClose={() => setShareFolderOpen(false)} />}
      {moveFolderOpen && curFolder && <MoveSheet folder={curFolder} onClose={() => setMoveFolderOpen(false)} />}
      {smartNew && <SmartSheet onClose={() => setSmartNew(false)} onSaved={(r) => r?.id && go('/listes/intelligente/' + r.id)} />}

      {creating && (
        <NewListSheet types={types} typed={typed} name={name} setName={setName} kind={kind} setKind={setKind} color={color} setColor={setColor} onSubmit={create} onClose={() => setCreating(false)} />
      )}

      {inFolder ? (
        <div className="row folder-head">
          <button className="icon-btn" aria-label="Retour à toutes les listes" onClick={() => setFilter('toutes')}><Icon name="left" size={18} /></button>
          <span className="grow"><b style={{ fontSize: 20, fontFamily: 'var(--display)' }}>Courses</b><span className="muted small" style={{ display: 'block' }}>Dossier automatique : toutes tes listes de courses</span></span>
          <button className="icon-btn" aria-label="Couleur et icône du dossier" onClick={() => setFolderEdit(true)}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={18} /></button>
        </div>
      ) : null}
      {curFolder && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <button className={'ag-chip' + ((curFolder.share_emails || []).length ? ' on' : '')} onClick={() => setShareFolderOpen(true)}><Icon name="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5" size={15} />{(curFolder.share_emails || []).length ? `Partagé · ${curFolder.share_emails.length}` : 'Partager le dossier'}</button>
          <button className="ag-chip" onClick={() => setMoveFolderOpen(true)}><Icon name={FOLDER_ICON} size={15} />Déplacer</button>
          {shown.length > 1 && (
            <button className={'ag-chip' + (arranging ? ' on' : '')} aria-pressed={arranging} onClick={() => { haptic(); setArranging((v) => !v); }}>
              <Icon name={arranging ? 'M5 12l5 5L20 7' : 'M4 7h16M4 12h16M4 17h16'} size={16} />{arranging ? 'Terminé' : 'Réorganiser'}
            </button>
          )}
        </div>
      )}
      {fOk && !cur && filter === 'toutes' && <SmartStrip smart={smart} onOpen={(x) => go('/listes/intelligente/' + x.id)} />}
      <div className="row" style={{ gap: 8, alignItems: 'center', display: inFolder || curFolder ? 'none' : undefined }}>
      <div className="chips grow" role="group" aria-label="Filtrer les listes" style={{ minWidth: 0 }}>
        {[{ ref: 'toutes', name: 'Toutes' }, ...types.filter((t) => (fOk || t.ref !== 'courses') && sorted.some((l) => typeRefOf(l) === t.ref))].map((t) => (
          <button key={t.ref} aria-pressed={filter === t.ref} onClick={() => setFilter(t.ref)}>{t.name}</button>
        ))}
      </div>
      </div>
      {arranging && <p className="banner" style={{ margin: 0 }}>Fais glisser les listes{fOk ? ' et les dossiers' : ''} pour changer leur ordre{fOk ? ' ; pour ranger une liste dans un dossier, lâche-la au centre du dossier' : ''}, puis touche ✓.</p>}

      <div ref={grid} className={'list-grid' + (arranging ? ' arranging' : '')}>
        {(mixable ? tokens.map((t) => (t.startsWith('f:') ? { __folder: subFolders.find((f) => 'f:' + f.id === t) } : filtered.find((l) => l.id === t))).filter((x) => x && (!('__folder' in x) || x.__folder))
          : shown.flatMap((l, idx) => [idx === folderAt ? folderCard : null, l]).concat(folderAt >= shown.length ? [folderCard] : []).filter(Boolean)).map((l) => {
          if (l === folderCard) return l;
          if (l.__folder) {
            const f = l.__folder;
            return <FolderCard key={f.id} folder={f} folders={folders} lists={lists} items={items} dataId={'f:' + f.id} dropTarget={dropFolder === f.id}
              onPointerDown={(e) => down(e, 'f:' + f.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              onOpen={() => { if (!arranging) { haptic(); go('/listes?dossier=' + f.id); } }} />;
          }
          const all = items.filter((i) => i.list_id === l.id);
          const its = all.filter((i) => !i.parent_id);
          const ink = inkFor(l.color);
          const lt = types.find((t) => t.ref === typeRefOf(l)) || resolveType(typeRefOf(l));
          const mine = !me || !l.user_id || l.user_id === me;
          const shared = !mine || members.some((m) => m.list_id === l.id);
          return (
            <a key={l.id} data-id={l.id} className="list-card" href={href('/liste/' + l.id)}
              onClick={(e) => { if (arranging) e.preventDefault(); }}
              onPointerDown={(e) => down(e, l.id)} onPointerMove={move} onPointerUp={up} onPointerCancel={up}
              aria-roledescription={arranging ? 'carte déplaçable' : undefined} style={{ background: `linear-gradient(150deg, ${l.color}E6, ${l.color})`, color: ink, '--tile': l.color }}>
              <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
              <span style={{ position: 'relative', fontSize: 12, fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: 5 }}>
                {l.icon && <DayIcon icon={l.icon} color={ink} size={18} fallback={l.name} />}
                {lt.name}
                {shared && <><Icon name="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5" size={13} stroke={2.2} /><span className="sr-only">partagée</span></>}
              </span>
              {its.some((i) => !i.done) && <span className="count" aria-hidden="true">{its.filter((i) => !i.done).length}</span>}
              <span style={{ position: 'relative' }}>
                <span className="name" style={{ display: 'block' }}>{l.name}</span>
                <span style={{ display: 'block', fontSize: 12, marginTop: 2 }}>{cardSummary(l, lt, all)}</span>
                {its.length > 0 && <span className="progress" aria-hidden="true"><i style={{ width: `${(its.filter((i) => i.done).length / its.length) * 100}%` }} /></span>}
              </span>
            </a>
          );
        })}
      </div>
      {folderEdit && (
        <Sheet title="Dossier Courses" onClose={() => setFolderEdit(false)}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="between">
              <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={() => { setPrefs({ coursesFolder: null }); setFolderEdit(false); }}>D’origine</button>
              <b>Dossier Courses</b>
              <button type="button" className="q-x" aria-label="Fermer" onClick={() => setFolderEdit(false)}><Icon name="close" size={18} /></button>
            </div>
            <div className="field">
              <span className="field-label">Icône</span>
              <button type="button" className="icon-choice" onClick={() => setFolderIcon(true)} style={{ background: fColor || 'var(--surface-2)', color: fColor ? fInk : 'var(--text)' }} aria-label="Choisir l’icône du dossier">
                {folderPref.icon ? <DayIcon icon={folderPref.icon} color={fColor ? fInk : 'currentColor'} size={26} fallback="Courses" /> : <Icon name="M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" size={24} />}
              </button>
            </div>
            <ColorField label="Couleur du dossier" value={fColor || '#3A3335'} onChange={(c) => setPrefs({ coursesFolder: { ...folderPref, color: c } })} />
          </div>
          {folderIcon && <IconPicker value={folderPref.icon} color={fColor || '#FCCCDC'} onPick={(icon) => setPrefs({ coursesFolder: { ...folderPref, icon } })} onClose={() => setFolderIcon(false)} />}
        </Sheet>
      )}
      {!shown.length && !subFolders.length && <p className="empty">{curFolder ? 'Ce dossier est vide. Crée une liste ici avec « Créer », ou range-en une avec « Déplacer vers… » depuis ses réglages.' : `Aucune liste ici. Crée-en une avec le bouton « ${fOk ? 'Créer' : 'Liste'} » en bas.`}</p>}
    </main>
  );
}

const KIND_INFO = {
  todo: ['M4 12.5l5 5L20 6.5', 'Tâches, avec durée et date limite'],
  courses: ['M3 4h2l2.4 11h10.6l2-8H6.2M9 19.5h.01M17 19.5h.01', 'Rangée par rayon, quantités'],
  achats: ['M5 8h14l-1 12H6L5 8zM9 8V6.5a3 3 0 0 1 6 0V8', 'Idées, prix et liens'],
  chansons: ['M9 18V5l11-2v13M6.5 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17.5 13.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', 'Titres et artistes'],
  autre: ['M5 6h14M5 12h14M5 18h9', 'Une liste simple'],
};

/** Nouvelle liste : nom en grand, types expliqués, 6 couleurs et « Autre… », bouton en bas */
/** Type deviné depuis le nom (valeur par défaut intelligente, tant qu'on n'a pas choisi soi-même) */
function guessKind(name) {
  const n = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  if (/course|supermarche|marche|epicerie|carrefour|leclerc|lidl|monoprix|picard|frigo/.test(n)) return 'courses';
  if (/chanson|musique|playlist|morceau|karaoke|titres/.test(n)) return 'chansons';
  if (/recette|cuisine|plat|dessert|gateau/.test(n)) return 'recettes';
  if (/bucket|avant (30|40|50)|envies? de|a voir|a vivre|films? a|series? a|voyages? a faire/.test(n)) return 'bucket';
  if (/achat|acheter|cadeau|wish|noel|anniv|deco|vetement|shopping/.test(n)) return 'achats';
  if (/faire|todo|tache|projet|demarche|admin|menage|travail|boulot/.test(n)) return 'todo';
  return null;
}
function NewListSheet({ types, typed, name, setName, kind, setKind, color, setColor, onSubmit, onClose }) {
  const [picked, setPicked] = useState(false);
  const [icon, setIcon] = useState(null);
  const [picker, setPicker] = useState(false);
  const iconsOk = useStore((s) => s.listIconsAvailable);
  const touchedColor = useRef(false);
  const onName = (v) => { setName(v); if (!picked) { const g = guessKind(v); if (g && (typed || ['todo', 'achats', 'courses', 'chansons', 'autre'].includes(g))) { setKind(g); const t = types.find((x) => x.ref === g); if (t && !touchedColor.current) setColor(t.color); } } };
  const ink = inkFor(color);
  const usable = types.filter((t) => typed || ['todo', 'achats', 'courses', 'chansons', 'autre'].includes(t.key));
  const cur = types.find((t) => t.ref === kind) || types[0];
  return (
    <Sheet title="Nouvelle liste" onClose={onClose}>
      <form className="stack" style={{ gap: 18 }} onSubmit={(e) => onSubmit(e, iconsOk ? icon : null)}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Nouvelle liste</b><span />
        </div>
        <div className="q-sec">
          <label className="q-lab" htmlFor="nl-name">Nom</label>
          <div className="task-title-row">
            <button type="button" className="task-big-pill" style={{ background: color, border: 'none' }} onClick={() => (iconsOk ? setPicker(true) : null)} aria-label={iconsOk ? (icon ? 'Changer l’icône' : 'Choisir une icône') : `Liste ${cur.name}`}>
              {icon ? <DayIcon icon={icon} color={ink} size={28} fallback={name || 'L'} /> : <TypeIcon icon={cur.icon} color={ink} size={26} fallback={cur.name} />}
            </button>
            <input id="nl-name" className="q-title grow" value={name} onChange={(e) => onName(e.target.value)} placeholder="Courses de la semaine" enterKeyHint="done"
              onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
          </div>
          {iconsOk && <button type="button" className="link nl-icon-link" onClick={() => setPicker(true)}>{icon ? 'Changer l’icône' : 'Choisir une icône'}</button>}
        </div>
        <div className="q-sec">
          <span className="q-lab">Type de liste</span>
          <div className="nl-types" role="radiogroup" aria-label="Type de liste">
            {usable.map((t) => (
              <button type="button" key={t.ref} role="radio" aria-checked={kind === t.ref} className="nl-type" style={{ '--c': t.color }} onClick={() => { haptic(); setKind(t.ref); setPicked(true); if (!touchedColor.current) setColor(t.color); }}>
                <span className="nl-type-ico" aria-hidden="true"><TypeIcon icon={t.icon} color={inkFor(t.color)} size={18} fallback={t.name} /></span>
                <span className="grow"><b>{t.name}</b><small>{t.desc}</small></span>
                <span className="nl-radio" aria-hidden="true">{kind === t.ref && <Icon name="check" size={14} stroke={3} />}</span>
              </button>
            ))}
          </div>
        </div>
        <Swatches value={color} onChange={(c) => { setColor(c); touchedColor.current = true; }} />
        <Foot label={name.trim() ? `Créer « ${name.trim()} »` : 'Créer la liste'} color={color} onColor={ink} missing={!name.trim() ? 'Donne un nom à la liste pour la créer.' : null} />
      </form>
      {picker && <IconPicker value={icon} color={color} onPick={(v) => setIcon(v)} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}
