/* Dossiers et listes intelligentes : cartes, feuilles de création, de déplacement et de partage. */
import { useState } from 'react';
import Sheet from './Sheet.jsx';
import { Icon, Swatches } from './ui.jsx';
import { DayIcon, IconPicker } from './DayParts.jsx';
import { Foot } from './Quick.jsx';
import { TypeIcon } from './ListFields.jsx';
import { useStore, toast, update } from '../lib/store.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { useLiveError, FieldError, checkEmail } from './LiveError.jsx';
import { childFolders, createFolder, moveList, moveFolder, deleteFolder, shareFolder, unshareFolder, subtreeIds } from '../lib/folders.js';
import { RULE_FIELDS, ruleField, matches, saveSmart, deleteSmart, hideBuiltin, ruleText } from '../lib/smartLists.js';
import { useAllTypes, typeOfList } from '../lib/listTypes.js';
import { useTags } from '../lib/tags.js';

export const FOLDER_ICON = 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z';
const SHARE_ICON = 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5';

/** Carte d'un dossier */
export function FolderCard({ folder, folders, lists, items, onOpen, dropTarget, dataId, ...rest }) {
  const ids = subtreeIds(folders, folder.id);
  const inside = lists.filter((l) => ids.includes(l.folder_id));
  const direct = lists.filter((l) => l.folder_id === folder.id).length;
  const subs = childFolders(folders, folder.id).length;
  const left = items.filter((i) => !i.parent_id && !i.done && inside.some((l) => l.id === i.list_id)).length;
  const c = folder.color;
  const shared = (folder.share_emails || []).length > 0 || inside.some((l) => l.__shared);
  return (
    <button type="button" className={'list-card folder2' + (dropTarget ? ' drop' : '')} data-folder={folder.id} data-id={dataId} onClick={onOpen} {...rest} style={{ '--c': c || '#8D8D93' }}
      aria-label={`Dossier ${folder.name} : ${direct} liste${direct > 1 ? 's' : ''}${subs ? `, ${subs} dossier${subs > 1 ? 's' : ''}` : ''}`}>
      <span className="folder2-tab" aria-hidden="true" />
      <span className="folder2-k">
        {folder.icon ? <DayIcon icon={folder.icon} color="currentColor" size={15} fallback={folder.name} /> : <Icon name={FOLDER_ICON} size={14} />}
        {shared ? 'Partagé' : 'Dossier'}
        {shared && <Icon name={SHARE_ICON} size={13} stroke={2.2} />}
      </span>
      {left > 0 && <span className="count" aria-hidden="true">{left}</span>}
      <span style={{ position: 'relative' }}>
        <span className="name" style={{ display: 'block' }}>{folder.name}</span>
        <span className="folder2-s">{direct} liste{direct > 1 ? 's' : ''}{subs ? ` · ${subs} dossier${subs > 1 ? 's' : ''}` : ''}</span>
        <span className="folder-dots" aria-hidden="true">{inside.slice(0, 6).map((l) => <i key={l.id} style={{ background: l.color }} />)}</span>
      </span>
    </button>
  );
}

/** Créer ou modifier un dossier */
export function FolderSheet({ folder, parentId = null, onClose, onCreated }) {
  const [name, setName] = useState(folder?.name || '');
  const [color, setColor] = useState(folder?.color || '#8DB051');
  const [icon, setIcon] = useState(folder?.icon || null);
  const [pick, setPick] = useState(false);
  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    if (folder) await update('list_folders', folder.id, { name: name.trim(), color, icon });
    else { const f = await createFolder({ name: name.trim(), color, icon, parent_id: parentId }); onCreated?.(f); }
    haptic();
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer le dossier « ${folder.name} » ? Ses listes et sous-dossiers remontent d’un niveau, rien n’est effacé.`, { ok: 'Supprimer le dossier', danger: true })) return;
    await deleteFolder(folder);
    onClose(true);
  }
  return (
    <Sheet title={folder ? 'Dossier' : 'Nouveau dossier'} onClose={() => onClose()}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => onClose()}><Icon name="close" size={18} /></button><b>{folder ? 'Dossier' : 'Nouveau dossier'}</b><span /></div>
        <span className="field-label" style={{ marginBottom: -10 }}>Nom du dossier</span>
        <input className="q-title" value={name} onChange={(e) => setName(e.target.value)} placeholder="Courses, maison, travail…" aria-label="Nom du dossier" autoFocus={!folder} />
        <div className="field"><span className="field-label">Icône</span>
          <div className="row" style={{ gap: 10 }}>
            <button type="button" className="icon-choice" style={{ background: color, color: inkFor(color) }} onClick={() => setPick(true)} aria-label="Choisir l’icône du dossier">
              {icon ? <DayIcon icon={icon} color={inkFor(color)} size={26} fallback={name} /> : <Icon name={FOLDER_ICON} size={24} />}
            </button>
            {icon && <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={() => setIcon(null)}>Retirer l’icône</button>}
          </div>
        </div>
        {pick && <IconPicker value={icon} color={color} onPick={setIcon} onClose={() => setPick(false)} />}
        <Swatches value={color} onChange={setColor} />
        {folder && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer le dossier</button>}
        <Foot label={folder ? 'Enregistrer' : 'Créer le dossier'} color={color} onColor={inkFor(color)} missing={!name.trim() ? 'Donne un nom au dossier.' : null} />
      </form>
    </Sheet>
  );
}

/** Déplacer une liste (ou un dossier) vers un dossier : arborescence, création sur place */
export function MoveSheet({ list, folder, onClose }) {
  const folders = useStore((s) => s.list_folders);
  const current = list ? (list.folder_id || null) : (folder.parent_id || null);
  const [target, setTarget] = useState(current);
  const [newName, setNewName] = useState('');
  const banned = folder ? subtreeIds(folders, folder.id) : [];
  const tree = [];
  const walk = (pid, depth) => childFolders(folders, pid).forEach((f) => { if (!banned.includes(f.id)) { tree.push({ f, depth }); walk(f.id, depth + 1); } });
  walk(null, 0);
  async function create() {
    if (!newName.trim()) return;
    const f = await createFolder({ name: newName.trim(), color: '#8DB051', parent_id: null });
    setNewName('');
    if (f?.id) setTarget(f.id);
  }
  async function submit(e) {
    e.preventDefault();
    if (list) await moveList(list, target);
    else await moveFolder(folder, target);
    const name = target ? folders.find((f) => f.id === target)?.name : null;
    toast(name ? `Rangé dans « ${name} ».` : 'Rangé à la racine des listes.');
    haptic();
    onClose();
  }
  const what = list ? list.name : folder.name;
  const tName = target ? folders.find((f) => f.id === target)?.name : null;
  return (
    <Sheet title={`Déplacer « ${what} »`} onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Déplacer « {what} »</b><span /></div>
        <p className="muted small" style={{ margin: 0 }}>Choisis un dossier. {list ? 'La liste garde son type et son contenu.' : 'Le dossier garde ses listes.'}</p>
        <div className="card-rows" role="radiogroup" aria-label="Dossier">
          <button type="button" role="radio" aria-checked={!target} className="item-row" onClick={() => setTarget(null)}>
            <Icon name="M4 11l8-7 8 7v9h-5v-6H9v6H4z" size={18} /><span className="grow">Aucun dossier (à la racine)</span><span className={'radio' + (!target ? ' on' : '')} aria-hidden="true" />
          </button>
          {tree.map(({ f, depth }) => (
            <button key={f.id} type="button" role="radio" aria-checked={target === f.id} className="item-row" style={{ paddingLeft: 14 + depth * 22 }} onClick={() => setTarget(f.id)}>
              <span style={{ color: f.color || 'var(--muted)', display: 'flex' }}><Icon name={FOLDER_ICON} size={18} /></span>
              <span className="grow">{f.name}{(f.share_emails || []).length ? <span className="muted small"> · partagé</span> : null}</span>
              <span className={'radio' + (target === f.id ? ' on' : '')} aria-hidden="true" />
            </button>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <input className="input grow" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Nouveau dossier…" aria-label="Nom du nouveau dossier"
            onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); create(); } }} />
          <button type="button" className="btn" onClick={create} disabled={!newName.trim()}>Créer</button>
        </div>
        <Foot label={tName ? `Ranger dans « ${tName} »` : 'Ranger à la racine'} missing={target === current ? 'C’est déjà là : choisis un autre dossier.' : null} />
      </form>
    </Sheet>
  );
}

/** Partager tout un dossier */
export function FolderShareSheet({ folder, onClose }) {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const err = useLiveError(email, checkEmail);
  const available = useStore((s) => s.sharingAvailable);
  async function add(e) {
    e.preventDefault();
    if (!email.trim() || checkEmail(email)) return;
    setBusy(true);
    try { await shareFolder(folder, email); toast(`Dossier partagé avec ${email.trim()}.`); setEmail(''); } catch (ex) { toast(ex.message || 'Impossible de partager ce dossier.'); }
    setBusy(false);
  }
  return (
    <Sheet title="Partager le dossier" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={add}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Partager « {folder.name} »</b><span /></div>
        <p className="muted small" style={{ margin: 0 }}>La personne voit toutes les listes du dossier, ses sous-dossiers compris, et celles que tu y rangeras ensuite. Elle peut ajouter, cocher et modifier les éléments.</p>
        {available === false && <p className="banner" style={{ margin: 0 }}>Le partage demande la migration 021_listes_partagees.sql.</p>}
        {(folder.share_emails || []).length > 0 && (
          <div className="card-rows">
            {folder.share_emails.map((m) => (
              <div key={m} className="item-row"><span className="avatar-dot" aria-hidden="true">{m.charAt(0).toUpperCase()}</span><span className="grow ellipsis">{m}</span>
                <button type="button" className="link" style={{ color: '#F2A7B5' }} onClick={async () => { if (await ask(`Ne plus partager « ${folder.name} » avec ${m} ?`, { ok: 'Arrêter le partage', danger: true })) unshareFolder(folder, m); }}>Retirer</button></div>
            ))}
          </div>
        )}
        <label className="field"><span className="field-label">Adresse e-mail d’un compte Ratio</span>
          <input className="input" type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!err} />
          <FieldError msg={err} />
        </label>
        <Foot label={busy ? 'Partage…' : 'Partager le dossier'} missing={!email.trim() ? 'Indique l’adresse e-mail de la personne.' : null} />
      </form>
    </Sheet>
  );
}

/** Que créer ? Liste, dossier ou liste intelligente */
export function CreateChooser({ onPick, onClose, inFolder }) {
  const opt = (id, icon, title, sub) => (
    <button type="button" className="chooser-row" onClick={() => { haptic(); onPick(id); }}>
      <span className="settings-ico"><Icon name={icon} size={18} /></span>
      <span className="grow"><b style={{ display: 'block' }}>{title}</b><span className="muted small">{sub}</span></span><Icon name="right" size={16} />
    </button>
  );
  return (
    <Sheet title="Créer" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Créer</b><span /></div>
        <div className="card-rows">
          {opt('liste', 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01', 'Liste', inFolder ? 'Dans ce dossier' : 'Courses, à faire, bucket list…')}
          {opt('dossier', FOLDER_ICON, inFolder ? 'Sous-dossier' : 'Dossier', 'Pour ranger plusieurs listes')}
          {!inFolder && opt('intelligente', 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z', 'Liste intelligente', 'Se remplit seule à partir de toutes tes listes')}
        </div>
      </div>
    </Sheet>
  );
}

/** Bandeau des listes intelligentes */
export function SmartStrip({ smart, onOpen }) {
  const shown = smart.filter((s) => !s.hidden);
  if (!shown.length) return null;
  return (
    <div className="smart-strip" role="list" aria-label="Listes intelligentes">
      {shown.map((s) => {
        const n = matches(s).length;
        return (
          <button key={s.id} type="button" role="listitem" className={'smart-tile' + (n ? '' : ' empty')} style={{ '--c': s.color || '#7EC4EE' }} onClick={() => onOpen(s)} aria-label={`${s.name} : ${n} élément${n > 1 ? 's' : ''}`}>
            <span className="smart-ico"><TypeIcon icon={s.icon || 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z'} size={15} /></span>
            <b>{n}</b><span>{s.name}</span>
          </button>
        );
      })}
    </div>
  );
}

/** Créer ou modifier une liste intelligente : règles simples, nombre de résultats en direct */
export function SmartSheet({ smart, onClose, onSaved }) {
  const types = useAllTypes();
  const tags = useTags();
  const folders = useStore((s) => s.list_folders);
  useStore((s) => s.list_items);
  const [name, setName] = useState(smart?.name || '');
  const [rules, setRules] = useState(smart?.rules?.length ? smart.rules.map((r) => ({ ...r })) : [{ field: 'tag', op: 'is', value: '' }]);
  const [scope, setScope] = useState(smart?.scope || {});
  const [color, setColor] = useState(smart?.color || '#7EC4EE');
  const [icon, setIcon] = useState(smart?.icon || 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z');
  const [picker, setPicker] = useState(false);
  const preview = matches({ rules: rules.filter(complete), scope });
  const setRule = (i, p) => setRules(rules.map((r, j) => (j === i ? { ...r, ...p } : r)));
  function complete(r) {
    if (['late', 'today', 'set', 'done', 'open'].includes(r.op)) return true;
    return r.value != null && r.value !== '';
  }
  const statusLabels = [...new Set(types.filter((t) => t.mode === 'status').flatMap((t) => t.statuses.map((s) => s.label)))];
  async function submit(e) {
    e.preventDefault();
    if (!name.trim() || !rules.some(complete)) return;
    const row = { name: name.trim(), rules: rules.filter(complete), scope, color, icon: icon || 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z' };
    const saved = await saveSmart(smart?.builtin ? null : smart, row);
    if (smart?.builtin) await hideBuiltin(smart, true);
    haptic();
    onSaved?.(saved);
    onClose();
  }
  return (
    <Sheet title={smart ? 'Liste intelligente' : 'Nouvelle liste intelligente'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{smart ? 'Liste intelligente' : 'Nouvelle liste intelligente'}</b><span /></div>
        <span className="field-label" style={{ marginBottom: -10 }}>Nom de la liste intelligente</span>
        <div className="task-title-row">
          <button type="button" className="task-big-pill" style={{ background: color, border: 'none' }} onClick={() => setPicker(true)} aria-label="Changer l’icône">
            <TypeIcon icon={icon} color={inkFor(color)} size={28} fallback={name || 'L'} />
          </button>
          <input className="q-title grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="Week-end, urgent, à acheter…" aria-label="Nom" autoFocus={!smart} />
        </div>
        <button type="button" className="link" style={{ alignSelf: 'flex-start', marginTop: -6 }} onClick={() => setPicker(true)}>Changer l’icône</button>
        <div className="field"><span className="field-label">Afficher les éléments qui…</span>
          <div className="stack" style={{ gap: 8 }}>
            {rules.map((r, i) => {
              const f = ruleField(r.field);
              return (
                <div key={i} className="rule-card">
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <select className="input rule-sel" value={r.field} aria-label="Critère" onChange={(e) => { const nf = ruleField(e.target.value); setRule(i, { field: nf.id, op: nf.ops[0][0], value: '' }); }}>
                      {RULE_FIELDS.map((x) => <option key={x.id} value={x.id}>{x.label}</option>)}
                    </select>
                    <select className="input rule-sel" value={r.op} aria-label="Condition" onChange={(e) => setRule(i, { op: e.target.value })}>
                      {f.ops.map(([id, l]) => <option key={id} value={id}>{l}</option>)}
                    </select>
                    {rules.length > 1 && <button type="button" className="icon-btn" aria-label="Retirer cette règle" onClick={() => setRules(rules.filter((_, j) => j !== i))}><Icon name="close" size={15} /></button>}
                  </div>
                  {r.field === 'tag' && (
                    <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                      {tags.map((t) => <button key={t.name} type="button" className="tag-chip tag-opt" aria-pressed={r.value === t.name} style={{ '--c': t.color, outline: r.value === t.name ? '2px solid var(--text)' : 'none' }} onClick={() => setRule(i, { value: t.name })}>#{t.name}</button>)}
                      {!tags.length && <span className="muted small">Aucune étiquette pour l’instant.</span>}
                    </div>
                  )}
                  {r.field === 'status' && r.op === 'is' && (
                    <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>{statusLabels.map((l) => <button key={l} type="button" aria-pressed={r.value === l} onClick={() => setRule(i, { value: l })}>{l}</button>)}</div>
                  )}
                  {r.field === 'due' && r.op === 'within' && (
                    <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>{[3, 7, 14, 30].map((n) => <button key={n} type="button" aria-pressed={Number(r.value) === n} onClick={() => setRule(i, { value: n })}>{n} jours</button>)}</div>
                  )}
                  {r.field === 'type' && (
                    <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>{types.map((t) => <button key={t.ref} type="button" aria-pressed={r.value === t.ref} onClick={() => setRule(i, { value: t.ref })}>{t.name}</button>)}</div>
                  )}
                  {r.field === 'price' && <input className="input" inputMode="decimal" value={r.value ?? ''} placeholder="Montant en €" onChange={(e) => setRule(i, { value: e.target.value.replace(',', '.').replace(/[^0-9.]/g, '') })} />}
                  {r.field === 'text' && <input className="input" value={r.value ?? ''} placeholder="Mot à chercher" onChange={(e) => setRule(i, { value: e.target.value })} />}
                </div>
              );
            })}
          </div>
          <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setRules([...rules, { field: 'due', op: 'within', value: 7 }])}><Icon name="plus" size={17} stroke={2.2} />Ajouter une règle</button>
        </div>
        <div className="field"><span className="field-label">Chercher dans</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
            <button type="button" aria-pressed={!scope.folder_id} onClick={() => setScope({})}>Toutes les listes</button>
            {folders.map((f) => <button key={f.id} type="button" aria-pressed={scope.folder_id === f.id} onClick={() => setScope({ folder_id: f.id })} style={{ gap: 6 }}><Icon name={FOLDER_ICON} size={14} />{f.name}</button>)}
          </div>
        </div>
        <Swatches value={color} onChange={setColor} />
        <div className="smart-preview" aria-live="polite"><b>{preview.length}</b> élément{preview.length > 1 ? 's' : ''} correspond{preview.length > 1 ? 'ent' : ''}{preview.length ? ' : ' + [...new Set(preview.map((p) => p.list.name))].slice(0, 3).join(', ') + (new Set(preview.map((p) => p.list.name)).size > 3 ? '…' : '') : ''}</div>
        <Foot label={smart ? 'Enregistrer' : 'Créer la liste intelligente'} missing={!name.trim() ? 'Donne un nom à la liste intelligente.' : !rules.some(complete) ? 'Complète au moins une règle.' : null} />
      </form>
      {picker && <IconPicker value={/^M[\d.\s-]/.test(icon) ? null : icon} color={color} onPick={(v) => setIcon(v)} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}
export { ruleText, deleteSmart, hideBuiltin, typeOfList };
