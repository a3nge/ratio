/* Dossiers et listes intelligentes : cartes, feuilles de création, de déplacement et de partage. */
import { isSharedRow, saveLook } from '../lib/store.js';
import { useState } from 'react';
import Sheet from './Sheet.jsx';
import { Icon, Swatches, Toggle, DateInput } from './ui.jsx';
import { DayIcon, IconPicker, NameLook } from './DayParts.jsx';
import { Foot } from './Quick.jsx';
import { TypeIcon } from './ListFields.jsx';
import { useStore, toast, update } from '../lib/store.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { useLiveError, FieldError, checkEmail } from './LiveError.jsx';
import { childFolders, createFolder, moveList, moveFolder, deleteFolder, shareFolder, unshareFolder, subtreeIds } from '../lib/folders.js';
import { RULE_FIELDS, RULE_GROUPS, ruleField, matches, saveSmart, deleteSmart, hideBuiltin, ruleText, customFields, customFamily, valuesOf, ruleComplete, NO_VALUE, HAS_OPTS, SORTS, optsOf } from '../lib/smartLists.js';
import { useAllTypes, typeOfList, durText } from '../lib/listTypes.js';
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
    if (folder) {
      if (isSharedRow('list_folders', folder)) { await update('list_folders', folder.id, { name: name.trim() }); await saveLook('list_folders', folder, { color, icon }); }
      else await update('list_folders', folder.id, { name: name.trim(), color, icon });
    }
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
        <NameLook label="Nom du dossier" value={name} onName={setName} placeholder="Courses, maison, travail…" autoFocus={!folder}
          icon={icon} color={color} onLook={(p) => { if ('icon' in p) setIcon(p.icon); if (p.color) setColor(p.color); }} />
        {folder && isSharedRow('list_folders', folder) && <small className="muted">Dossier partagé : ton icône et ta couleur ne sont que pour toi.</small>}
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

/** Créer ou modifier une liste intelligente : règles précises, options d'affichage, nombre de résultats en direct */
const SPARK = 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z';
const chipsRow = { flexWrap: 'wrap', marginRight: 0, paddingRight: 0 };
function Multi({ options, values, onChange, render }) {
  const flip = (v) => onChange(values.includes(v) ? values.filter((x) => x !== v) : [...values, v]);
  return (
    <div className="chips" style={chipsRow}>
      {options.map((o) => <button key={o.id} type="button" aria-pressed={values.includes(o.id)} onClick={() => flip(o.id)} style={{ gap: 6 }}>{render ? render(o) : o.label}</button>)}
      {!options.length && <span className="muted small">Rien à choisir pour l’instant.</span>}
    </div>
  );
}
function Days({ value, onChange, presets = [1, 3, 7, 14, 30] }) {
  return (
    <div className="row" style={{ gap: 6, flexWrap: 'wrap', alignItems: 'center' }}>
      <div className="chips" style={chipsRow}>{presets.map((n) => <button key={n} type="button" aria-pressed={Number(value) === n} onClick={() => onChange(n)}>{n} j</button>)}</div>
      <label className="rule-num"><input className="input" inputMode="numeric" value={value ?? ''} aria-label="Nombre de jours" onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 4))} /><span>jours</span></label>
    </div>
  );
}
function NumIn({ value, onChange, unit, label }) {
  return <label className="rule-num"><input className="input" inputMode="decimal" value={value ?? ''} aria-label={label} placeholder="0" onChange={(e) => onChange(e.target.value.replace(',', '.').replace(/[^0-9.]/g, ''))} />{unit && <span>{unit}</span>}</label>;
}

function RuleValue({ r, f, set, ctx }) {
  const op = r.op, vals = valuesOf(r), fam = r.field === 'custom' ? customFamily(f.cf?.kind) : null;
  if (NO_VALUE.includes(op)) return null;
  const multi = (options, render) => <Multi options={options} values={vals} onChange={(v) => set({ values: v, value: undefined })} render={render} />;
  const range = (el) => (op === 'between' ? <div className="row rule-range">{el('value')}<span className="muted small">et</span>{el('value2')}</div> : el('value'));
  if (r.field === 'tag') return multi(ctx.tags.map((t) => ({ id: t.name, label: '#' + t.name, color: t.color })), (o) => <><span className="dot" style={{ width: 8, height: 8, background: o.color || 'currentColor' }} aria-hidden="true" />{o.label}</>);
  if (r.field === 'status') return multi(ctx.statusLabels.map((l) => ({ id: l, label: l })));
  if (r.field === 'has') return multi(HAS_OPTS.map(([id, label]) => ({ id, label: label.replace(/^(un |une |des )/, '') })));
  if (r.field === 'list') return multi(ctx.lists.map((l) => ({ id: l.id, label: l.name, color: l.color })), (o) => <><span className="dot" style={{ width: 8, height: 8, background: o.color }} aria-hidden="true" />{o.label}</>);
  if (r.field === 'type') return multi(ctx.types.map((t) => ({ id: t.ref, label: t.name })));
  if (fam === 'choice') return multi(f.cf.options.map((o) => ({ id: o.id, label: o.label })));
  if (['within', 'last', 'older'].includes(op)) return <Days value={r.value} onChange={(v) => set({ value: v })} />;
  if (r.field === 'due' || fam === 'date') return range((k) => <DateInput key={k} value={r[k]} label={k === 'value' ? 'Date' : 'Seconde date'} onChange={(v) => set({ [k]: v })} />);
  if (r.field === 'text' || r.field === 'detail' || fam === 'text') return <input className="input" value={r.value ?? ''} placeholder="Mot ou expression" onChange={(e) => set({ value: e.target.value })} />;
  const kind = r.field === 'custom' ? f.cf?.kind : r.field;
  const unit = kind === 'price' ? '€' : kind === 'duration' ? 'min' : kind === 'rating' ? '★' : '';
  return (
    <div className="stack" style={{ gap: 6 }}>
      {range((k) => <NumIn key={k} value={r[k]} unit={unit} label={k === 'value' ? 'Valeur' : 'Seconde valeur'} onChange={(v) => set({ [k]: v })} />)}
      {kind === 'duration' && op !== 'between' && <div className="chips" style={chipsRow}>{[15, 30, 60, 120].map((n) => <button key={n} type="button" aria-pressed={Number(r.value) === n} onClick={() => set({ value: n })}>{durText(n)}</button>)}</div>}
      {kind === 'rating' && op !== 'between' && <div className="chips" style={chipsRow}>{[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" aria-pressed={Number(r.value) === n} onClick={() => set({ value: n })}>{'★'.repeat(n)}</button>)}</div>}
    </div>
  );
}

const upgradeRule = (r) => {
  const op = r.field === 'tag' ? ({ is: 'any', not: 'none' }[r.op] || r.op) : (r.field === 'status' || r.field === 'type') && r.op === 'is' ? 'in' : r.op;
  return { ...r, op, ...(['in', 'notin', 'any', 'all', 'none'].includes(op) && !Array.isArray(r.values) ? { values: valuesOf(r), value: undefined } : {}) };
};
export function SmartSheet({ smart, onClose, onSaved }) {
  const types = useAllTypes();
  const tags = useTags();
  const folders = useStore((s) => s.list_folders);
  const lists = useStore((s) => s.lists);
  useStore((s) => s.list_items);
  const customs = customFields();
  const o0 = optsOf(smart ? smart : { scope: { done: 'hide' } });
  const [name, setName] = useState(smart?.name || '');
  const [rules, setRules] = useState(smart?.rules?.length ? smart.rules.map(upgradeRule) : [{ field: 'tag', op: 'any', values: [] }]);
  const [opts, setOpts] = useState(o0);
  const [color, setColor] = useState(smart?.color || '#7EC4EE');
  const [icon, setIcon] = useState(smart?.icon || SPARK);
  const [picker, setPicker] = useState(false);
  const [more, setMore] = useState(!!smart && (o0.sort !== 'list' || o0.limit || o0.subs || o0.done !== 'show'));
  const setO = (p) => setOpts({ ...opts, ...p });
  const scope = { ...(smart?.scope?.type_ref ? { type_ref: smart.scope.type_ref } : {}), match: opts.match, folder_ids: opts.folders, done: opts.done, sort: opts.sort, desc: opts.desc, limit: opts.limit || null, subs: opts.subs };
  const okRules = rules.filter(ruleComplete);
  const preview = matches({ rules: okRules, scope });
  const setRule = (i, p) => setRules(rules.map((r, j) => (j === i ? { ...r, ...p } : r)));
  const statusLabels = [...new Set(['À faire', 'Terminé', ...types.filter((t) => t.mode === 'status').flatMap((t) => t.statuses.map((x) => x.label))])];
  const ctx = { tags, statusLabels, lists: [...lists].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)), types };
  function pickField(i, v) {
    const [id, key] = v.split('::');
    const nf = ruleField(id, key);
    setRule(i, { field: id, key: key || undefined, op: nf.ops[0][0], value: undefined, value2: undefined, values: undefined });
  }
  async function submit(e) {
    e.preventDefault();
    if (!name.trim() || !okRules.length) return;
    const row = { name: name.trim(), rules: okRules, scope, color, icon: icon || SPARK };
    const saved = await saveSmart(smart?.builtin ? null : smart, row);
    if (smart?.builtin) await hideBuiltin(smart, true);
    haptic();
    onSaved?.(saved);
    onClose();
  }
  const listNames = [...new Set(preview.map((p) => p.list.name))];
  return (
    <Sheet title={smart ? 'Liste intelligente' : 'Nouvelle liste intelligente'} onClose={onClose}>
      <form className="stack" style={{ gap: 16 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{smart ? 'Liste intelligente' : 'Nouvelle liste intelligente'}</b><span /></div>
        <NameLook label="Nom de la liste intelligente" value={name} onName={setName} placeholder="Week-end, urgent, à acheter…" autoFocus={!smart}
          icon={icon} color={color} onLook={(p) => { if ('icon' in p) setIcon(p.icon); if (p.color) setColor(p.color); }} />

        <div className="field"><span className="field-label">Règles</span>
          {rules.length > 1 && (
            <div className="segmented light" role="radiogroup" aria-label="Combinaison des règles" style={{ marginBottom: 8 }}>
              <button type="button" role="radio" aria-checked={opts.match === 'all'} onClick={() => setO({ match: 'all' })}>Toutes les règles</button>
              <button type="button" role="radio" aria-checked={opts.match === 'any'} onClick={() => setO({ match: 'any' })}>Au moins une</button>
            </div>
          )}
          <div className="stack" style={{ gap: 8 }}>
            {rules.map((r, i) => {
              const f = ruleField(r.field, r.key);
              const done = ruleComplete(r);
              return (
                <div key={i} className={'rule-card' + (done ? '' : ' todo')}>
                  {i > 0 && <span className="rule-join">{opts.match === 'any' ? 'ou' : 'et'}</span>}
                  <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                    <select className="input rule-sel" value={r.field === 'custom' ? 'custom::' + r.key : r.field} aria-label="Critère" onChange={(e) => pickField(i, e.target.value)}>
                      {RULE_GROUPS.map(([g, gl]) => {
                        const opts2 = g === 'custom' ? customs.map((c) => ({ v: 'custom::' + c.key, l: c.label + (c.types.length === 1 ? ` (${c.types[0]})` : '') })) : RULE_FIELDS.filter((x) => x.group === g).map((x) => ({ v: x.id, l: x.label }));
                        return opts2.length ? <optgroup key={g} label={gl}>{opts2.map((x) => <option key={x.v} value={x.v}>{x.l}</option>)}</optgroup> : null;
                      })}
                    </select>
                    {rules.length > 1 && <button type="button" className="icon-btn" aria-label="Retirer cette règle" onClick={() => setRules(rules.filter((_, j) => j !== i))}><Icon name="close" size={15} /></button>}
                    <select className="input rule-sel rule-op" value={r.op} aria-label="Condition" onChange={(e) => setRule(i, { op: e.target.value })}>
                      {f.ops.map(([id, l]) => <option key={id} value={id}>{l}</option>)}
                    </select>
                  </div>
                  <RuleValue r={r} f={f} set={(p) => setRule(i, p)} ctx={ctx} />
                  {done ? <span className="rule-says small">{ruleText(r)}</span> : <span className="rule-says small muted">Choisis une valeur pour que la règle compte.</span>}
                </div>
              );
            })}
          </div>
          <button type="button" className="btn" style={{ alignSelf: 'flex-start', marginTop: 8 }} onClick={() => setRules([...rules, { field: 'due', op: 'within', value: 7 }])}><Icon name="plus" size={17} stroke={2.2} />Ajouter une règle</button>
        </div>

        <div className="field"><span className="field-label">Chercher dans</span>
          <div className="chips" style={chipsRow}>
            <button type="button" aria-pressed={!opts.folders.length} onClick={() => setO({ folders: [] })}>Toutes les listes</button>
            {folders.map((f) => <button key={f.id} type="button" aria-pressed={opts.folders.includes(f.id)} onClick={() => setO({ folders: opts.folders.includes(f.id) ? opts.folders.filter((x) => x !== f.id) : [...opts.folders, f.id] })} style={{ gap: 6 }}><Icon name={FOLDER_ICON} size={14} />{f.name}</button>)}
          </div>
        </div>

        <button type="button" className="rule-more" aria-expanded={more} onClick={() => setMore(!more)}>
          <span className="grow">Affichage<small>{[SORTS.find(([k]) => k === opts.sort)?.[1], opts.done === 'hide' ? 'sans les terminés' : opts.done === 'only' ? 'terminés seulement' : 'avec les terminés', opts.limit ? `${opts.limit} max` : null, opts.subs ? 'sous-tâches comprises' : null].filter(Boolean).join(' · ')}</small></span>
          <Icon name={more ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} size={18} />
        </button>
        {more && (
          <div className="stack rule-opts" style={{ gap: 14 }}>
            <div className="field"><span className="field-label">Éléments terminés</span>
              <div className="segmented light" role="radiogroup" aria-label="Éléments terminés">
                {[['hide', 'Masquer'], ['show', 'Afficher'], ['only', 'Seulement eux']].map(([k, l]) => <button key={k} type="button" role="radio" aria-checked={opts.done === k} onClick={() => setO({ done: k })}>{l}</button>)}
              </div>
            </div>
            <div className="field"><span className="field-label">Trier</span>
              <div className="row" style={{ gap: 6 }}>
                <select className="input rule-sel" value={opts.sort} aria-label="Trier par" onChange={(e) => setO({ sort: e.target.value })}>{SORTS.map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
                {opts.sort !== 'list' && opts.sort !== 'position' && (
                  <select className="input rule-sel" value={opts.desc ? 'd' : 'a'} aria-label="Sens du tri" onChange={(e) => setO({ desc: e.target.value === 'd' })}>
                    <option value="a">{opts.sort === 'name' ? 'De A à Z' : opts.sort === 'price' ? 'Moins cher d’abord' : opts.sort === 'created' ? 'Plus ancien d’abord' : 'Plus proche d’abord'}</option>
                    <option value="d">{opts.sort === 'name' ? 'De Z à A' : opts.sort === 'price' ? 'Plus cher d’abord' : opts.sort === 'created' ? 'Plus récent d’abord' : 'Plus lointain d’abord'}</option>
                  </select>
                )}
              </div>
              {opts.sort !== 'list' && <span className="muted small">Les éléments s’affichent en une seule liste, avec le nom de leur liste.</span>}
            </div>
            <div className="field"><span className="field-label">Nombre d’éléments</span>
              <div className="chips" style={chipsRow}>{[0, 3, 5, 10, 20, 50].map((n) => <button key={n} type="button" aria-pressed={opts.limit === n} onClick={() => setO({ limit: n })}>{n ? `${n} max` : 'Tous'}</button>)}</div>
            </div>
            <Toggle checked={opts.subs} onChange={(v) => setO({ subs: v })} label="Inclure les sous-tâches" />
          </div>
        )}

        <div className="smart-preview" aria-live="polite"><b>{preview.length}</b> élément{preview.length > 1 ? 's' : ''} correspond{preview.length > 1 ? 'ent' : ''}{preview.length ? ' : ' + listNames.slice(0, 3).join(', ') + (listNames.length > 3 ? '…' : '') : ''}</div>
        <Foot label={smart ? 'Enregistrer' : 'Créer la liste intelligente'} missing={!name.trim() ? 'Donne un nom à la liste intelligente.' : !okRules.length ? 'Complète au moins une règle.' : null} />
      </form>
      {picker && <IconPicker value={/^M[\d.\s-]/.test(icon) ? null : icon} color={color} onPick={(v) => setIcon(v)} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}
export { ruleText, deleteSmart, hideBuiltin, typeOfList };
