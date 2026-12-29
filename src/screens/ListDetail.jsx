import { ask } from '../lib/ask.js';
import { tagColor as tagColorOf } from '../lib/tags.js';
import { isPJ } from '../lib/design.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import PdfSheet from '../components/PdfSheet.jsx';
import { useDragSort } from '../lib/dragSort.js';
import { useStore, insert, update, remove, removeWhere, getState, toast, shareList, unshareList, readLocalPrefs } from '../lib/store.js';
import { ShareSheet, Faces } from '../components/People.jsx';
import { DayIcon, IconPicker } from '../components/DayParts.jsx';
import { usePersonalList, usePrefs, setPrefs } from '../lib/prefs.js';
import { go, href } from '../lib/router.js';
import { kindOf, formatPrice, priceTotal, durationLabel, durationTotal, dueInfo, childrenOf, taskMinutes, normalizeLink, linkInfo, linkInput } from '../lib/lists.js';
import { fileToCover } from '../lib/image.js';
import { guessAisle, aisleContext, aisleKey } from '../lib/aisles.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { BackButton, Icon, Swatches, Grain, Toggle, DragHandle } from '../components/ui.jsx';
import { GroupPicker, PriceField, DurationField, DueField } from '../components/ListParts.jsx';
import { FieldInput, TagPicker, TagChip, StatusPill, StatusPicker, TypeIcon } from '../components/ListFields.jsx';
import { MoveSheet, FOLDER_ICON } from '../components/ListFolders.jsx';
import { useListType, useAllTypes, activeFields, fieldOf, hasNative, lineFields, supportsSubtasks, usesAisles, isStatusMode, statusOf, nextStatus, isLastStatus, valueText, choiceOf, listColumns, typeOfList } from '../lib/listTypes.js';

const priceOf = (i) => ({ min: i.price_min ?? null, max: i.price_max ?? null, approx: !!i.price_approx });
const priceRow = (p) => ({ price_min: p.min, price_max: p.max ?? p.min, price_approx: !!p.approx && p.min != null });
const accentText = (c) => (c === '#702F3B' || c === '#4A1F28' ? 'var(--pink)' : c);
const CLOCK = 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z';
const EMPTY = { text: '', detail: '', price: { min: null, max: null, approx: false }, duration: null, due: '', link: '', cover: null, fields: {}, tags: [], status: null };
export const LINK_ICON = 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1';
const MAIL_ICON = 'M4 6h16v12H4zM4 7l8 6 8-6';

/** Photo de couverture d'un élément : à gauche de sa case, derrière le texte, en fondu */
function CoverField({ value, onChange, label = 'Photo de couverture' }) {
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { onChange(await fileToCover(file)); haptic(); } catch (err) { toast(err.message || 'Impossible de lire cette photo.'); }
    setBusy(false);
  }
  return (
    <div className="field">
      <span className="field-label">{label} (facultatif)</span>
      <div className="cover-picker">
        {value
          ? <span className="cover-thumb" style={{ backgroundImage: `url(${value})` }} aria-label="Couverture choisie" role="img" />
          : <span className="cover-thumb empty" aria-hidden="true"><Icon name="M4 6h16v12H4zM4 15l4-4 4 4 3-3 5 5M15 9h.01" size={22} /></span>}
        <div className="stack grow" style={{ gap: 6 }}>
          <button type="button" className="btn" disabled={busy} onClick={() => input.current?.click()}>
            {busy ? 'Préparation…' : value ? 'Changer la photo' : 'Choisir une photo'}
          </button>
          {value && <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={() => onChange(null)}>Retirer la photo</button>}
        </div>
        <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
      </div>
    </div>
  );
}

const itemNoun = (list, type) => (list.kind === 'chansons' ? 'Titre' : list.kind === 'todo' ? 'Tâche' : type.item ? type.item.charAt(0).toUpperCase() + type.item.slice(1) : 'Élément');
const placeholderOf = (list, type) => (list.kind === 'chansons' ? 'Titre de la chanson' : list.kind === 'courses' ? 'Lait, pommes x6, farine…' : list.kind === 'todo' ? 'Appeler le plombier…' : type.key === 'bucket' ? 'Voir les aurores boréales…' : type.key === 'recettes' ? 'Curry de lentilles…' : 'Nouvel élément');

function LinkField({ label, value, onChange }) {
  return (
    <label className="field"><span className="field-label">{label} : site web ou adresse e-mail</span>
      <span className="link-input">
        <Icon name={/@/.test(value) && !/\//.test(value) ? MAIL_ICON : LINK_ICON} size={17} />
        <input className="input" value={value} onChange={(e) => onChange(e.target.value)} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
          placeholder="exemple.fr ou prenom@mail.fr" aria-invalid={normalizeLink(value) === false} />
      </span>
      {normalizeLink(value) === false && <span className="field-err" role="alert">⚠︎ Ce n’est ni une adresse web ni une adresse e-mail valide.</span>}
    </label>
  );
}

/** Saisie d'un champ du type (natif ou perso) */
function OneField({ field, f, set, kidsMinutes, courses }) {
  const setField = (v) => set({ fields: { ...f.fields, [field.id]: v } });
  if (!field.native) return <FieldInput field={field} value={f.fields?.[field.id]} onChange={setField} />;
  switch (field.id) {
    case 'detail': return (
      <label className="field"><span className="field-label">{field.label}</span>
        <input className="input" value={f.detail} onChange={(e) => set({ detail: e.target.value })} placeholder={courses ? '×2, 500 g…' : ''} /></label>
    );
    case 'price': return <PriceField label={field.label} value={f.price} onChange={(price) => set({ price })} />;
    case 'duration': return kidsMinutes != null ? (
      <div className="field"><span className="field-label">{field.label}</span>
        <p className="computed"><Icon name={CLOCK} size={15} />{kidsMinutes ? durationLabel(kidsMinutes) : 'Aucune durée'} · somme des sous-tâches</p></div>
    ) : <DurationField label={field.label} value={f.duration} onChange={(duration) => set({ duration })} />;
    case 'due': return <DueField label={field.label} value={f.due} onChange={(due) => set({ due })} />;
    case 'link': return <LinkField label={field.label} value={f.link} onChange={(link) => set({ link })} />;
    case 'cover': return <CoverField label={field.label} value={f.cover} onChange={(cover) => set({ cover })} />;
    default: return null;
  }
}

/** Champs d'un élément, communs à l'ajout et à la modification */
function ItemFields({ list, type, groups, f, set, section, onSection, inputRef, onEnter, parent = null, kidsMinutes = null }) {
  const typed = useStore((s) => s.listTypesAvailable);
  const grouping = !list.group_by;
  return (
    <>
      <label className="field"><span className="field-label">{parent ? `Sous-tâche de « ${parent.text} »` : itemNoun(list, type)}</span>
        <input ref={inputRef} className="input big-input" value={f.text} enterKeyHint="done"
          onChange={(e) => set({ text: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); } }}
          placeholder={placeholderOf(list, type)} />
      </label>
      {typed && isStatusMode(type) && !parent && <StatusPicker type={type} value={f.status} onChange={(status) => set({ status })} />}
      {activeFields(type).map((fd) => <OneField key={fd.id} field={fd} f={f} set={set} kidsMinutes={kidsMinutes} courses={usesAisles(type)} />)}
      {typed && <TagPicker value={f.tags} onChange={(tags) => set({ tags })} />}
      {!parent && grouping && (
        <GroupPicker groups={groups} value={section} label={kindOf(list.kind).section + (usesAisles(type) ? ' (choisi automatiquement)' : '')} accent={list.color}
          onChange={onSection} />
      )}
    </>
  );
}

/** Champs → ligne de la base : on n'écrit que les colonnes utiles (et seulement si la migration est faite) */
function toRow(list, type, f, item) {
  const typed = getState().listTypesAvailable;
  const row = { text: f.text.trim() };
  if (hasNative(type, 'detail')) row.detail = f.detail.trim() || null;
  else if (!item) row.detail = null;
  if (hasNative(type, 'price')) Object.assign(row, priceRow(f.price));
  const link = normalizeLink(f.link);
  if (hasNative(type, 'link') && (link || item?.link)) row.link = link || null; // colonnes de 013_couvertures_liens.sql
  if (hasNative(type, 'cover') && (f.cover || item?.cover)) row.cover = f.cover || null;
  if (hasNative(type, 'duration') && (f.duration != null || item?.duration_minutes != null)) row.duration_minutes = f.duration;
  if (hasNative(type, 'due') && (f.due || item?.due_date)) row.due_date = f.due || null;
  if (typed) {
    const clean = Object.fromEntries(Object.entries(f.fields || {}).filter(([, v]) => v != null && v !== ''));
    if (Object.keys(clean).length || (item && Object.keys(item.fields || {}).length)) row.fields = { ...(item?.fields || {}), ...Object.fromEntries(Object.keys(f.fields || {}).map((k) => [k, clean[k] ?? null])) };
    if ((f.tags || []).length || (item?.tags || []).length) row.tags = f.tags || [];
    if (isStatusMode(type) && !item?.parent_id) {
      const st = type.statuses.find((x) => x.id === f.status) || (item ? statusOf(item, type) : type.statuses[0]);
      row.status = st.id;
      row.done = isLastStatus(type, st.id);
    }
  }
  return row;
}

/** Retient le rayon choisi pour un article : la prochaine fois, il ira directement là */
function rememberAisle(text, section) {
  const key = aisleKey(text);
  if (!key) return;
  const st = getState();
  const mem = { ...((st.profile?.prefs || readLocalPrefs()).aisleMemory || {}) };
  delete mem[key];
  mem[key] = section;
  const keys = Object.keys(mem);
  for (const k of keys.slice(0, Math.max(0, keys.length - 600))) delete mem[k];
  setPrefs({ aisleMemory: mem });
}

/** « Œufs x12 » → texte « Œufs », quantité « ×12 » (listes de courses) */
export function splitQty(text) {
  const m = /^(.*\S)\s*[x×*]\s?(\d+(?:[.,]\d+)?\s?(?:g|kg|l|cl|ml)?)$/i.exec(text.trim());
  return m ? { text: m[1], qty: '×' + m[2].replace(/\s/g, ' ') } : null;
}

/** Ajout d'éléments en série : le champ se vide, le clavier reste ouvert, les ajouts s'affichent au-dessus */
export function AddSheet({ list, items, groups, parent = null, onClose }) {
  const type = useListType(list);
  const typed = useStore((s) => s.listTypesAvailable);
  const [f, setF] = useState(EMPTY);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [section, setSection] = useState(items.at(-1)?.section || '');
  const [manual, setManual] = useState(false);
  const [added, setAdded] = useState([]);
  const [extra, setExtra] = useState({}); // champs facultatifs dépliés
  const [pickGroup, setPickGroup] = useState(false);
  const inputRef = useRef(null);
  const courses = usesAisles(type);
  const grouping = !list.group_by;
  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 350); }, []);

  function setText(p) {
    set(p);
    if (courses && !manual && p.text != null) {
      const st = getState();
      const g = guessAisle(splitQty(p.text)?.text || p.text, aisleContext(st, { ...readLocalPrefs(), ...(st.profile?.prefs || {}) }, list.id));
      if (g) setSection(g);
    }
  }
  async function add(e) {
    e?.preventDefault();
    if (!f.text.trim()) { inputRef.current?.focus(); return; }
    if (normalizeLink(f.link) === false) { toast('Vérifie le lien : site web ou adresse e-mail.'); return; }
    const q = courses && !f.detail.trim() ? splitQty(f.text) : null;
    const ff = q ? { ...f, text: q.text, detail: q.qty } : f;
    const all = getState().list_items.filter((i) => i.list_id === list.id);
    const row = { ...toRow(list, type, ff), list_id: list.id, section: (parent ? parent.section : section) || null, position: Math.max(0, ...all.map((i) => i.position)) + 1 };
    if (row.done == null) row.done = false;
    if (parent) {
      row.parent_id = parent.id; // colonne de 012_sous_taches.sql
      delete row.status; row.done = false;
      if (parent.done) await update('list_items', parent.id, { done: false });
    }
    await insert('list_items', row);
    if (courses && manual && row.section) rememberAisle(row.text, row.section);
    haptic();
    setAdded((a) => [...a, row.text + (row.detail && courses ? ' ' + row.detail : '')]);
    setF({ ...EMPTY, due: f.due, status: f.status, tags: f.tags }); // l'échéance, le statut et les étiquettes restent pour la suivante
    setManual(false);
    inputRef.current?.focus();
  }
  const ex = (id, label, icon) => (
    <button key={id} type="button" aria-pressed={!!extra[id]} onClick={() => setExtra((x) => ({ ...x, [id]: !x[id] }))}><Icon name={icon} size={14} />{label}</button>
  );
  const FICON = { detail: 'M5 4h14v16H5zM8.5 9h7M8.5 13h7', price: 'M17 6.5A7 7 0 1 0 17 17.5M4 10.5h9M4 13.5h9', duration: 'timer', due: 'calendar', link: LINK_ICON, cover: 'M3.5 6.5h17v13h-17zM9 11a1.7 1.7 0 1 0 0 .01M20 16l-5-5-8 8.5' };
  const fields = activeFields(type).filter((fd) => !(parent && !fd.native));
  return (
    <Sheet title={parent ? 'Ajouter une sous-tâche' : 'Ajouter à la liste'} onClose={onClose}>
      <form className="stack q-add" style={{ gap: 12 }} onSubmit={add}>
        <div className="between">
          <span className="q-lab">{parent ? `Sous-tâche de « ${parent.text} »` : `Ajouter à « ${list.name} »`}</span>
          {added.length > 0 && <span className="small" style={{ fontWeight: 700, color: list.color }}>{added.length} ajouté{added.length > 1 ? 's' : ''}</span>}
        </div>
        {added.length > 0 && <div className="q-added" aria-live="polite">{added.slice(-6).map((t, i) => <span key={i}><Icon name="check" size={13} stroke={2.6} />{t}</span>)}</div>}
        <div className="q-addrow">
          <input ref={inputRef} className="input big-input" value={f.text} enterKeyHint="done" aria-label={itemNoun(list, type)}
            onChange={(e) => setText({ text: e.target.value })} placeholder={placeholderOf(list, type)} autoComplete="off" />
          {!parent && courses && section && grouping && (
            <button type="button" className="q-auto" onClick={() => setPickGroup(!pickGroup)} aria-label={`Rayon : ${section}. Changer`}>{section}{!manual && <small> · auto</small>}</button>
          )}
        </div>
        {courses && !parent && <span className="q-why" style={{ textAlign: 'left' }}>Écris « x6 » pour la quantité. Le rayon est choisi pour toi : touche-le pour le changer.</span>}
        {typed && isStatusMode(type) && !parent && <StatusPicker type={type} value={f.status} onChange={(status) => set({ status })} />}
        {(pickGroup || (!courses && !parent && extra.group)) && grouping && (
          <GroupPicker groups={groups} value={section} label={kindOf(list.kind).section} accent={list.color} onChange={(g) => { setSection(g); setManual(true); setPickGroup(false); }} />
        )}
        <div className="q-extras">
          {fields.map((fd) => ex(fd.id, fd.label, FICON[fd.id] || 'M5 6h14M5 12h14M5 18h9'))}
          {typed && !parent && ex('tags', f.tags.length ? `Étiquettes · ${f.tags.length}` : 'Étiquettes', 'M4 4h7l9 9-7 7-9-9zM8 8h.01')}
          {!courses && !parent && grouping && groups.length > 0 && ex('group', kindOf(list.kind).section + (section ? ' · ' + section : ''), 'layers')}
        </div>
        {fields.filter((fd) => extra[fd.id]).map((fd) => <OneField key={fd.id} field={fd} f={f} set={set} courses={courses} />)}
        {extra.tags && <TagPicker value={f.tags} onChange={(tags) => set({ tags })} />}
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="btn" style={{ height: 50, borderRadius: 25, padding: '0 18px' }} onClick={onClose}>{added.length ? 'Terminé' : 'Fermer'}</button>
          <button className="btn primary grow" style={{ height: 50, borderRadius: 25, fontWeight: 800, background: list.color, color: inkFor(list.color), opacity: f.text.trim() ? 1 : 0.5 }}>
            <Icon name="plus" size={18} stroke={2.4} />{parent ? 'Ajouter la sous-tâche' : 'Ajouter'}
          </button>
        </div>
      </form>
    </Sheet>
  );
}

/** Modification d'un élément (et de ses sous-tâches) */
export function EditSheet({ item, list, items, groups, onClose, onAddSub, onDeleted }) {
  const type = useListType(list);
  const [f, setF] = useState(() => ({ text: item.text, detail: item.detail || '', price: priceOf(item), duration: item.duration_minutes ?? null, due: item.due_date || '', link: linkInput(item.link), cover: item.cover || null, fields: { ...(item.fields || {}) }, tags: [...(item.tags || [])], status: item.status || null }));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [section, setSection] = useState(item.section || '');
  const parent = item.parent_id ? items.find((i) => i.id === item.parent_id) : null;
  const kids = childrenOf(items, item.id);
  const canNest = supportsSubtasks(type) && !item.parent_id;

  async function save(e) {
    e?.preventDefault();
    if (!f.text.trim()) { toast('Le texte ne peut pas être vide.'); return; }
    if (normalizeLink(f.link) === false) { toast('Vérifie le lien : site web ou adresse e-mail.'); return; }
    const row = { ...toRow(list, type, f, item) };
    if (!parent) row.section = section || null;
    if (kids.length) {
      delete row.duration_minutes; // la durée vient des sous-tâches
      if (section !== (item.section || '')) kids.forEach((k) => update('list_items', k.id, { section: section || null }));
    }
    await update('list_items', item.id, row);
    if (usesAisles(type) && !parent && section && section !== (item.section || '')) rememberAisle(row.text, section);
    haptic();
    onClose();
  }
  async function del() {
    if (kids.length && !await ask(`Supprimer « ${item.text} » et ses ${kids.length} sous-tâche${kids.length > 1 ? 's' : ''} ?`)) return;
    await removeWhere('list_items', (i) => i.parent_id === item.id);
    await remove('list_items', item.id);
    (onDeleted || onClose)();
  }
  return (
    <Sheet title={`Modifier ${item.text}`} onClose={onClose}>
      <form className="stack item-editor" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{parent ? 'Sous-tâche' : 'Modifier'}</b><span />
        </div>
        <ItemFields list={list} type={type} groups={groups} f={f} set={set} section={section} onSection={(g) => setSection(g)}
          parent={parent} kidsMinutes={kids.length ? taskMinutes(item, items) : null} />
        {canNest && (
          <div className="field">
            <span className="field-label">Sous-tâches{kids.length ? ` · ${kids.filter((k) => k.done).length}/${kids.length} faites` : ''}</span>
            {kids.length > 1 && (
              <Toggle label="Dans l’ordre d’exécution (étapes numérotées)" checked={!!item.ordered}
                onChange={(v) => update('list_items', item.id, { ordered: v })} />
            )}
            <button type="button" className="btn block" onClick={() => onAddSub(item)}><Icon name="plus" size={18} stroke={2} />Ajouter une sous-tâche</button>
          </div>
        )}
        <button type="button" className="btn danger block" onClick={del}>
          <Icon name="trash" size={18} />Supprimer{kids.length ? ' avec les sous-tâches' : ''}
        </button>
      
        <div className="q-foot"><button  className="btn primary q-main" style={{ background: list.color, color: inkFor(list.color) }}>Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

/** Coche une tâche (et toutes ses sous-tâches) ou une sous-tâche (la tâche se coche quand toutes le sont) */
export function toggleDone(i, items, type = null) {
  haptic();
  const done = !i.done;
  const t = type || typeOfList(getState().lists.find((l) => l.id === i.list_id));
  const patch = { done };
  if (isStatusMode(t) && !i.parent_id && getState().listTypesAvailable) patch.status = done ? t.statuses[t.statuses.length - 1].id : t.statuses[0].id;
  update('list_items', i.id, patch);
  const kids = childrenOf(items, i.id);
  kids.forEach((k) => { if (k.done !== done) update('list_items', k.id, { done }); });
  if (i.parent_id) {
    const parent = items.find((p) => p.id === i.parent_id);
    const siblings = childrenOf(items, i.parent_id).map((k) => (k.id === i.id ? { ...k, done } : k));
    const all = siblings.every((k) => k.done);
    if (parent && parent.done !== all) update('list_items', parent.id, { done: all });
  }
}

/** Statut suivant (pastille) ; la dernière étape coche l'élément */
export function advanceStatus(i, type) {
  haptic();
  const n = nextStatus(i, type);
  update('list_items', i.id, { status: n.id, done: isLastStatus(type, n.id) });
}

/** Puces sous le titre : détail, durée, date limite, avancement des sous-tâches */
export function metasOf(i, list, items, type = typeOfList(list)) {
  const meta = [];
  const kids = childrenOf(items, i.id);
  for (const fd of lineFields(type)) {
    if (fd.native) {
      if (fd.id === 'detail' && i.detail) meta.push(<span key="d" className="meta-text">{i.detail}</span>);
      if (fd.id === 'price') { const p = formatPrice(i); if (p) meta.push(<span key="p" className="meta-text">{p}</span>); }
      if (fd.id === 'duration') {
        const min = taskMinutes(i, items);
        if (min > 0) meta.push(<span key="t" className="meta-chip" title={kids.length ? 'Somme des sous-tâches' : undefined}><Icon name={CLOCK} size={12} />{durationLabel(min)}</span>);
      }
      if (fd.id === 'link') { const lk = linkInfo(i.link); if (lk) meta.push(<span key="l" className="meta-chip link-chip"><Icon name={lk.mail ? MAIL_ICON : LINK_ICON} size={12} />{lk.label}</span>); }
      if (fd.id === 'due') { const due = !i.done ? dueInfo(i.due_date) : null; if (due) meta.push(<span key="u" className={'meta-chip due ' + due.tone}><Icon name="calendar" size={12} />{due.text}</span>); }
      continue;
    }
    const v = i.fields?.[fd.id];
    if (v == null || v === '') continue;
    if (fd.kind === 'choice') { const o = choiceOf(fd, v); if (o) meta.push(<span key={fd.id} className="meta-chip choice-chip" style={{ '--c': o.color }}>{o.label}</span>); continue; }
    if (fd.kind === 'rating') { meta.push(<span key={fd.id} className="meta-stars" aria-label={`${fd.label} : ${v} sur 5`}>{'★'.repeat(Number(v))}</span>); continue; }
    const t = valueText(fd, v);
    if (t) meta.push(<span key={fd.id} className="meta-text">{fd.kind === 'longtext' ? t.split('\n')[0] : t}</span>);
  }
  if (kids.length) meta.push(<span key="k" className="meta-chip"><Icon name="M4 6h16M8 12h12M8 18h12M4 12h.01M4 18h.01" size={12} />{kids.filter((k) => k.done).length}/{kids.length}</span>);
  (i.tags || []).forEach((t) => meta.push(<TagChip key={'#' + t} name={t} />));
  return meta;
}

function Row({ i, list, type, items, onEdit, dragProps, sub = false, step = null, next = false }) {
  const meta = metasOf(i, list, items, type);
  const accent = list.color;
  const pill = isStatusMode(type) && !sub && getState().listTypesAvailable;
  return (
    <div className={'check-row item-row2' + (sub ? ' sub-row' : '') + (i.done ? ' done' : '') + (next ? ' next' : '') + (i.cover ? ' has-cover' : '')}>
      {i.cover && <span className="cover" aria-hidden="true" style={{ backgroundImage: `url(${i.cover})` }} />}
      {step != null && <span className="step-num" aria-hidden="true">{step}</span>}
      {!pill && <input type="checkbox" checked={i.done} aria-label={`${i.done ? 'Décocher' : 'Cocher'} ${i.text}`}
        onChange={() => toggleDone(i, items, type)} style={{ accentColor: accent === '#702F3B' ? '#FCCCDC' : accent }} />}
      <button className="item-main" onClick={onEdit} aria-label={`Voir ${i.text}`}>
        <span className="txt">{i.text}</span>
        {(meta.length > 0 || next) && <span className="item-metas">{next && <span className="meta-chip next-chip">Étape suivante</span>}{meta}</span>}
      </button>
      {pill && <StatusPill item={i} type={type} onNext={() => advanceStatus(i, type)} />}
      <DragHandle label={i.text} handlers={dragProps} />
    </div>
  );
}

/** Tâche et ses sous-tâches (déplacées ensemble) */
function TaskBlock({ i, list, type, items, hideDone, onEdit, onAddSub, dnd, containers, dragProps }) {
  const kids = childrenOf(items, i.id);
  const shown = hideDone ? kids.filter((k) => !k.done) : kids;
  const nextId = i.ordered ? kids.find((k) => !k.done)?.id : null;
  const key = 'sub:' + i.id;
  return (
    <div data-id={i.id} className="drag-row task-block">
      <Row i={i} list={list} type={type} items={items} onEdit={() => onEdit(i.id)} dragProps={dragProps} />
      {kids.length > 0 && (
        <div className={'subtasks' + (i.ordered ? ' ordered' : '')}>
          <div className="subtasks-head">
            <span>{i.ordered ? 'Étapes dans l’ordre' : 'Sous-tâches'}</span>
            {kids.length > 1 && (
              <button type="button" className="link" onClick={() => { haptic(); update('list_items', i.id, { ordered: !i.ordered }); }}
                aria-pressed={!!i.ordered}>{i.ordered ? 'Ordre libre' : 'Numéroter l’ordre'}</button>
            )}
          </div>
          <div ref={(el) => { containers.current[key] = el; }}>
            {shown.map((k) => (
              <div key={k.id} data-id={k.id} className="drag-row">
                <Row i={k} list={list} type={type} items={items} sub onEdit={() => onEdit(k.id)} step={i.ordered ? kids.indexOf(k) + 1 : null} next={k.id === nextId}
                  dragProps={{
                    onPointerDown: (e) => dnd.onPointerDown(e, k.id, containers.current[key]),
                    onPointerMove: dnd.onPointerMove, onPointerUp: dnd.onPointerUp, onPointerCancel: dnd.onPointerUp,
                  }} />
              </div>
            ))}
          </div>
          <button type="button" className="link add-sub" onClick={() => onAddSub(i)}><Icon name="plus" size={14} stroke={2.2} />Sous-tâche</button>
        </div>
      )}
    </div>
  );
}

const PEOPLE_ICON = 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5';
const initial = (email) => (email || '?').trim().charAt(0).toUpperCase();
const nameOf = (email) => (email || '').split('@')[0];

/** Partager la liste : inviter par adresse e-mail, voir et retirer les personnes, ou quitter une liste reçue */
function ListShare({ list, owner, members, onClose }) {
  const available = useStore((s) => s.sharingAvailable);
  const me = useStore((s) => s.session?.user?.id);
  const ownerMail = members[0]?.owner_email;
  return (
    <ShareSheet title="Partager la liste" what={`« ${list.name} »`} owner={owner} available={available}
      intro={`Elle verra « ${list.name} » dans ses listes et pourra ajouter, cocher et modifier les éléments.`}
      setupHint="Pour activer le partage, lance la migration 021_listes_partagees.sql dans Supabase (étape I du README)."
      ownerRef={{ id: list.user_id, email: ownerMail }}
      people={members.map((m) => ({ id: m.user_id, email: m.email }))}
      onInvite={(email) => shareList(list.id, email)}
      onRemove={(m) => unshareList(list.id, m.id)}
      onLeave={async () => { if (await unshareList(list.id, me)) { onClose(); go('/listes'); } }}
      onClose={onClose} />
  );
}

/** Clé de regroupement d'un élément selon le réglage de la liste */
export function groupingOf(list, type) {
  const g = list.group_by || '';
  if (g === 'status' && isStatusMode(type)) return { id: 'status', label: 'Statut', keys: type.statuses.map((x) => x.label), keyOf: (i) => statusOf(i, type).label, color: (k) => type.statuses.find((x) => x.label === k)?.color };
  if (g === 'tag') return { id: 'tag', label: 'Étiquette', keys: null, keyOf: (i) => (i.tags || [])[0] || '', color: (k) => (k ? tagColorOf(k) : null) };
  if (g.startsWith('field:')) {
    const fd = fieldOf(type, g.slice(6));
    if (fd && fd.kind === 'choice') return { id: g, label: fd.label, keys: fd.options.map((o) => o.label), keyOf: (i) => choiceOf(fd, i.fields?.[fd.id])?.label || '', color: (k) => fd.options.find((o) => o.label === k)?.color };
  }
  return { id: '', label: kindOf(list.kind).section === 'Rayon' ? 'Rayon' : 'Groupe', keys: null, keyOf: (i) => i.section || '', color: null };
}

/** Choisir le type d'une liste (les champs communs aux deux types sont conservés) */
function TypeSwitch({ list, onClose }) {
  const types = useAllTypes();
  const cur = typeOfList(list);
  async function pick(t) {
    if (t.ref === cur.ref) { onClose(); return; }
    if (!getState().listTypesAvailable && !['todo', 'achats', 'courses', 'chansons', 'autre'].includes(t.key)) { toast('Lance la migration 039_listes_refonte.sql dans Supabase pour utiliser ce type.'); return; }
    const cols = listColumns(t);
    const patch = { kind: cols.kind };
    if (getState().listTypesAvailable) { patch.type_ref = cols.type_ref; patch.group_by = null; }
    await update('lists', list.id, patch);
    toast(`« ${list.name} » est maintenant une liste ${t.name}.`);
    onClose();
  }
  return (
    <Sheet title="Type de liste" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Type de liste</b><span /></div>
        <p className="muted small" style={{ margin: 0 }}>Les champs communs aux deux types sont conservés ; les autres sont gardés de côté.</p>
        <div className="card-rows">
          {types.map((t) => (
            <button key={t.ref} type="button" className="item-row" onClick={() => pick(t)} aria-pressed={t.ref === cur.ref}>
              <span className="type-ico" style={{ '--c': t.color }}><TypeIcon icon={t.icon} color={`color-mix(in oklab, ${t.color} 65%, white)`} size={18} fallback={t.name} /></span>
              <span className="grow"><b style={{ display: 'block' }}>{t.name}</b><span className="muted small">{t.desc}</span></span>
              {t.ref === cur.ref && <Icon name="M5 12l5 5L20 7" size={18} stroke={2.4} />}
            </button>
          ))}
        </div>
        <a className="link" href={href('/listes/types')}>Gérer les types de listes</a>
      </div>
    </Sheet>
  );
}

export default function ListDetail({ id }) {
  const list = usePersonalList(useStore((s) => s.lists.find((l) => l.id === id)));
  const all = useStore((s) => s.list_items);
  const typed = useStore((s) => s.listTypesAvailable);
  useStore((s) => s.list_tags);
  const [adding, setAdding] = useState(false); // false, true, ou la tâche parente d'une sous-tâche
  const [editing, setEditing] = useState(null);
  const [settings, setSettings] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [sharing, setSharing] = useState(false);
  const [typeSwitch, setTypeSwitch] = useState(false);
  const [groupMenu, setGroupMenu] = useState(false);
  const [statusFilter, setStatusFilter] = useState('');
  const [moving, setMoving] = useState(false);
  const [pdf, setPdf] = useState(false);
  const [pdfHide, setPdfHide] = useState(false);
  const fOk = useStore((s) => s.listFoldersAvailable);
  const folders = useStore((s) => s.list_folders);
  const prefsNow = usePrefs();
  const iconsOk = useStore((s) => s.listIconsAvailable);
  const [iconPick, setIconPick] = useState(false);
  const me = useStore((s) => s.session?.user?.id);
  const allMembers = useStore((s) => s.list_members);
  const members = useMemo(() => allMembers.filter((m) => m.list_id === id), [allMembers, id]);
  const containers = useRef({});
  const type = useListType(list || { kind: 'autre' });

  const items = useMemo(() => all.filter((i) => i.list_id === id).sort((a, b) => a.position - b.position), [all, id]);
  const top = useMemo(() => items.filter((i) => !i.parent_id), [items]);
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
  const owner = !me || !list.user_id || list.user_id === me;
  const facePeople = [...(owner ? [] : [{ id: list.user_id, email: members[0]?.owner_email }]), ...members.filter((m) => m.user_id !== me).map((m) => ({ id: m.user_id, email: m.email }))];
  const faces = facePeople;
  const accent = list.color;
  const ink = inkFor(accent);
  const status = typed && isStatusMode(type);
  const done = top.filter((i) => i.done).length;
  const total = hasNative(type, 'price') ? priceTotal(items) : null;
  const time = hasNative(type, 'duration') ? durationTotal(items) : '';
  const late = hasNative(type, 'due') ? top.filter((i) => !i.done && dueInfo(i.due_date)?.tone === 'late').length : 0;
  const pct = top.length ? Math.round((done / top.length) * 100) : 0;
  const editItem = editing && items.find((i) => i.id === editing);
  const grouping = groupingOf(list, type);

  async function clearDone() {
    if (!done) return;
    if (!await ask(done > 1 ? `Retirer les ${done} éléments cochés ?` : 'Retirer l’élément coché ?')) return;
    const gone = new Set(top.filter((i) => i.done).map((i) => i.id));
    await removeWhere('list_items', (i) => i.list_id === id && (gone.has(i.id) || gone.has(i.parent_id) || (i.parent_id && i.done)));
  }
  // Couleur : sur une liste partagée, elle reste personnelle ; sinon elle est enregistrée sur la liste
  function setListColor(c) {
    const own = { ...(prefsNow.listColors || {}) };
    if (faces.length) { own[id] = c; setPrefs({ listColors: own }); return; }
    if (own[id]) { delete own[id]; setPrefs({ listColors: own }); }
    update('lists', id, { color: c });
  }
  async function delList() {
    if (!await ask(`Supprimer la liste « ${list.name} » et son contenu ?`)) return;
    await remove('lists', id);
    go('/listes');
  }

  let visible = hideDone ? top.filter((i) => !i.done) : top;
  if (status && statusFilter) visible = visible.filter((i) => statusOf(i, type).id === statusFilter);
  const keysUsed = [...new Set(visible.map(grouping.keyOf))];
  const ordered = grouping.keys ? [...grouping.keys.filter((k) => keysUsed.includes(k)), ...keysUsed.filter((k) => k && !grouping.keys.includes(k))]
    : (grouping.id === '' ? groups.filter((g) => keysUsed.includes(g)) : keysUsed.filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr')));
  const sectionsShown = [...(keysUsed.includes('') ? [''] : []), ...ordered.filter(Boolean)];
  const groupOptions = [
    { id: '', label: kindOf(list.kind).section === 'Rayon' ? 'Rayon' : 'Groupes' },
    ...(isStatusMode(type) ? [{ id: 'status', label: 'Statut' }] : []),
    { id: 'tag', label: 'Étiquette' },
    ...activeFields(type).filter((fd) => fd.kind === 'choice' && !fd.native).map((fd) => ({ id: 'field:' + fd.id, label: fd.label })),
  ];

  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between list-topbar">
        <BackButton to={list.folder_id && folders.some((f) => f.id === list.folder_id) ? '/listes?dossier=' + list.folder_id : '/listes'} />
        <div className="row" style={{ gap: 8 }}>
          <button className={'ag-chip' + (faces.length ? ' on' : '')} aria-label={faces.length ? `Partagée avec ${faces.length} personne${faces.length > 1 ? 's' : ''} : gérer` : 'Partager la liste'} onClick={() => setSharing(true)}>
            <Icon name={PEOPLE_ICON} size={16} />{faces.length ? `Partagée · ${faces.length}` : 'Partager'}
          </button>
          <button className="ag-chip" aria-label="Exporter la liste en PDF" onClick={() => setPdf(true)}><Icon name="M7 3h7l5 5v13H7zM14 3v5h5M10 14h6M10 17h4" size={16} /><span className="chip-lab">PDF</span></button>
          <button className={'ag-chip' + (settings ? ' on' : '')} aria-expanded={settings} aria-label="Réglages de la liste" onClick={() => setSettings((v) => !v)}>
            <Icon name="M4 7h10M18 7h2M4 17h4M12 17h8M16 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" size={16} /><span className="chip-lab">Réglages</span>
          </button>
        </div>
      </header>

      <section className="pop list-hero" style={{ background: `radial-gradient(130% 120% at 100% 0%, #E4DDD3 0%, ${accent} 60%)`, color: ink, '--tile': accent }}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        <span className="list-hero-top">
          <span className="caps" style={{ color: ink, opacity: 0.8 }}>{type.name}{faces.length ? ' · partagée' : ''}</span>
          <button type="button" className="shared-faces-btn" onClick={() => setSharing(true)} hidden={!faces.length} aria-label="Personnes sur la liste"><Faces people={facePeople} ring={ink} /></button>
        </span>
        <h1 className="list-title">{list.icon && <span className="list-title-icon"><DayIcon icon={list.icon} color={isPJ(prefsNow) ? 'var(--text)' : ink} size={30} fallback={list.name} /></span>}{list.name}</h1>
        <div className="list-hero-foot">
          <span className="list-ring" style={{ '--p': pct, '--ink': ink }} aria-hidden="true"><b>{pct}%</b></span>
          <span className="grow">
            <b>{top.length ? `${done} sur ${top.length}` : 'Liste vide'}</b>
            <span>{[time && `≈ ${time} restantes`, total && `Total ${total}`, late && `${late} en retard`].filter(Boolean).join(' · ') || (top.length ? `${top.length - done} restant${top.length - done > 1 ? 's' : ''}` : 'Touche + pour commencer')}</span>
          </span>
        </div>
      </section>

      {settings && (
        <div className="sheet">
          <label className="field">
            <span className="field-label">Nom de la liste</span>
            <input className="input" defaultValue={list.name} onBlur={(e) => e.target.value.trim() && update('lists', id, { name: e.target.value.trim() })} />
          </label>
          {owner && (
            <div className="field">
              <span className="field-label">Type de liste</span>
              <div className="row" style={{ gap: 8 }}>
                <button type="button" className="btn grow" style={{ justifyContent: 'flex-start' }} onClick={() => setTypeSwitch(true)}>
                  <TypeIcon icon={type.icon} color="currentColor" size={18} fallback={type.name} />{type.name}<Icon name="right" size={16} style={{ marginLeft: 'auto' }} />
                </button>
                <a className="ag-chip" href={href('/listes/type/' + encodeURIComponent(type.ref))}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={15} />Champs</a>
              </div>
            </div>
          )}
          {fOk && owner && (
            <div className="field">
              <span className="field-label">Dossier</span>
              <button type="button" className="btn" style={{ justifyContent: 'flex-start' }} onClick={() => setMoving(true)}>
                <Icon name={FOLDER_ICON} size={17} />{folders.find((f) => f.id === list.folder_id)?.name || 'Aucun dossier'}<span className="muted small" style={{ marginLeft: 'auto' }}>Déplacer vers…</span>
              </button>
            </div>
          )}
          {iconsOk && (
            <div className="field">
              <span className="field-label">Icône</span>
              <div className="row" style={{ gap: 10 }}>
                <button type="button" className="icon-choice" onClick={() => setIconPick(true)} aria-label={list.icon ? 'Changer l’icône' : 'Choisir une icône'}
                  style={{ background: list.color, color: inkFor(list.color) }}>
                  {list.icon ? <DayIcon icon={list.icon} color={inkFor(list.color)} size={26} fallback={list.name} /> : <Icon name="plus" size={20} />}
                </button>
                {list.icon && <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={() => update('lists', id, { icon: null })}>Retirer l’icône</button>}
              </div>
            </div>
          )}
          {iconPick && <IconPicker value={list.icon} color={list.color} onPick={(icon) => update('lists', id, { icon })} onClose={() => setIconPick(false)} />}
          <Swatches value={list.color} onChange={(c) => setListColor(c)} />
          {faces.length > 0 && <p className="muted small" style={{ margin: '-4px 0 0' }}>Liste partagée : cette couleur n’est que pour toi, chacun choisit la sienne.</p>}
          {owner
            ? <button className="btn danger block" onClick={delList}><Icon name="trash" size={18} />Supprimer la liste</button>
            : <button className="btn block" onClick={() => setSharing(true)}><Icon name="logout" size={18} />Quitter la liste…</button>}
        </div>
      )}

      {status && top.length > 0 && (
        <div className="chips" role="group" aria-label="Filtrer par statut">
          <button aria-pressed={!statusFilter} onClick={() => setStatusFilter('')}>Tous</button>
          {type.statuses.map((x) => {
            const n = top.filter((i) => statusOf(i, type).id === x.id).length;
            return <button key={x.id} aria-pressed={statusFilter === x.id} onClick={() => setStatusFilter(statusFilter === x.id ? '' : x.id)}><span className="dot" style={{ background: x.color }} aria-hidden="true" />{x.label} {n}</button>;
          })}
        </div>
      )}

      {(done > 0 || (typed && top.length > 1)) && (
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          {typed && top.length > 1 && (
            <button className="ag-chip" aria-haspopup="dialog" onClick={() => setGroupMenu(true)}><Icon name="layers" size={15} />Grouper : {grouping.label}</button>
          )}
          {done > 0 && !status && (
            <button className="ag-chip" aria-pressed={hideDone} onClick={() => setHideDone((v) => !v)}>
              {hideDone ? `Afficher les cochés (${done})` : 'Masquer les cochés'}
            </button>
          )}
          {done > 0 && <button className="link" onClick={clearDone} style={{ marginLeft: 'auto' }}>{status ? 'Retirer les terminés' : 'Retirer les cochés'}</button>}
        </div>
      )}

      {sectionsShown.map((s) => {
        const its = visible.filter((i) => grouping.keyOf(i) === s);
        const c = grouping.color ? grouping.color(s) : null;
        return (
          <section key={s || '_'} className="group-card">
            {(s || sectionsShown.length > 1) && (
              <header className="group-head">
                <span className="dot" style={{ width: 8, height: 8, background: s ? (c || accent) : 'var(--faint)' }} aria-hidden="true" />
                <h2 style={{ color: s ? (c || accentText(accent)) : 'var(--muted)' }}>{s ? (grouping.id === 'tag' ? '#' + s : s) : (grouping.id === '' ? 'Sans groupe' : `Sans ${grouping.label.toLowerCase()}`)}</h2>
                <span className="muted small">{its.filter((i) => !i.done).length}</span>
              </header>
            )}
            <div ref={(el) => { containers.current[s] = el; }}>
              {its.map((i) => (
                <TaskBlock key={i.id} i={i} list={list} type={type} items={items} hideDone={hideDone} dnd={dnd} containers={containers}
                  onEdit={(itemId) => go('/element/' + itemId)} onAddSub={(p) => setAdding(p)}
                  dragProps={{
                    onPointerDown: (e) => dnd.onPointerDown(e, i.id, containers.current[s]),
                    onPointerMove: dnd.onPointerMove, onPointerUp: dnd.onPointerUp, onPointerCancel: dnd.onPointerUp,
                  }} />
              ))}
            </div>
          </section>
        );
      })}
      {!top.length && (
        <button className="empty list-empty" onClick={() => setAdding(true)}>
          <span className="add-circle" style={{ background: accent, color: ink }}><Icon name="plus" size={22} stroke={2.2} /></span>
          Ajoute un premier élément
        </button>
      )}
      {top.length > 0 && !visible.length && <p className="empty">Aucun élément avec ce statut.</p>}
      {top.length > 0 && <p className="muted small" style={{ margin: '-4px 0 0' }}>Touche un élément pour le modifier{supportsSubtasks(type) ? ' ou lui ajouter des sous-tâches' : ''}{status ? ', touche son statut pour passer à l’étape suivante' : ''}, fais-le glisser par ≡ pour le déplacer.</p>}

      {sharing && <ListShare list={list} owner={owner} members={members} onClose={() => setSharing(false)} />}
      {typeSwitch && <TypeSwitch list={list} onClose={() => setTypeSwitch(false)} />}
      {moving && <MoveSheet list={list} onClose={() => setMoving(false)} />}
      {pdf && (
        <PdfSheet what={`La liste « ${list.name} »`} build={() => import('../lib/listPdf.js').then((m) => m.buildListPdf(list.id, { hideDone: pdfHide }))} onClose={() => setPdf(false)}>
          {({ rebuild }) => done > 0 && <Toggle label={`Sans les éléments cochés (${done})`} checked={pdfHide} onChange={(v) => { setPdfHide(v); setTimeout(rebuild, 0); }} />}
        </PdfSheet>
      )}
      {groupMenu && (
        <Sheet title="Grouper" onClose={() => setGroupMenu(false)}>
          <div className="stack" style={{ gap: 12 }}>
            <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setGroupMenu(false)}><Icon name="close" size={18} /></button><b>Grouper par</b><span /></div>
            <div className="card-rows">
              {groupOptions.map((o) => (
                <button key={o.id} type="button" className="item-row" aria-pressed={grouping.id === o.id}
                  onClick={() => { update('lists', id, { group_by: o.id || null }); setGroupMenu(false); haptic(); }}>
                  <span className="grow"><b>{o.label}</b></span>{grouping.id === o.id && <Icon name="M5 12l5 5L20 7" size={18} stroke={2.4} />}
                </button>
              ))}
            </div>
          </div>
        </Sheet>
      )}
      {adding && <AddSheet key={adding === true ? 'top' : adding.id} list={list} items={adding === true ? top : childrenOf(items, adding.id)} groups={groups}
        parent={adding === true ? null : adding} onClose={() => setAdding(false)} />}
      {editItem && <EditSheet item={editItem} list={list} items={items} groups={groups} onClose={() => setEditing(null)}
        onAddSub={(p) => { setEditing(null); setAdding(p); }} />}
      <button type="button" className="q-addbar" onClick={() => { haptic(); setAdding(true); }}>
        <span>{list.kind === 'chansons' ? 'Ajouter une chanson…' : list.kind === 'todo' ? 'Ajouter une tâche…' : `Ajouter ${type.art || 'un'} ${type.item || 'élément'}…`}</span>
        <span className="q-addbar-btn" style={{ background: accent, color: ink }}><Icon name="plus" size={18} stroke={2.4} />Ajouter</span>
      </button>
    </main>
  );
}
