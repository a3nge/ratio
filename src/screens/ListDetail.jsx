import { useEffect, useMemo, useRef, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import { useDragSort } from '../lib/dragSort.js';
import { useStore, insert, update, remove, removeWhere, getState, toast, shareList, unshareList } from '../lib/store.js';
import { isDemo } from '../lib/supabase.js';
import { usePersonalList, usePrefs, setPrefs } from '../lib/prefs.js';
import { go, href } from '../lib/router.js';
import { kindOf, formatPrice, priceTotal, hasPrices, hasTasks, durationLabel, durationTotal, dueInfo, childrenOf, taskMinutes, normalizeLink, linkInfo, linkInput } from '../lib/lists.js';
import { fileToCover } from '../lib/image.js';
import { guessAisle } from '../lib/aisles.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { BackButton, Icon, Swatches, Grain, Toggle } from '../components/ui.jsx';
import { GroupPicker, PriceField, DurationField, DueField } from '../components/ListParts.jsx';

const priceOf = (i) => ({ min: i.price_min ?? null, max: i.price_max ?? null, approx: !!i.price_approx });
const priceRow = (p) => ({ price_min: p.min, price_max: p.max ?? p.min, price_approx: !!p.approx && p.min != null });
const accentText = (c) => (c === '#702F3B' || c === '#4A1F28' ? 'var(--pink)' : c);
const CLOCK = 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z';
const EMPTY = { text: '', detail: '', price: { min: null, max: null, approx: false }, duration: null, due: '', link: '', cover: null };
export const LINK_ICON = 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1';
const MAIL_ICON = 'M4 6h16v12H4zM4 7l8 6 8-6';

/** Photo de couverture d'un élément : à gauche de sa case, derrière le texte, en fondu */
function CoverField({ value, onChange }) {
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
      <span className="field-label">Photo de couverture (facultatif)</span>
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

/** Champs d'un élément, communs à l'ajout et à la modification */
function ItemFields({ list, groups, f, set, section, onSection, inputRef, onEnter, parent = null, kidsMinutes = null }) {
  const k = kindOf(list.kind);
  return (
    <>
      <label className="field"><span className="field-label">{parent ? `Sous-tâche de « ${parent.text} »` : list.kind === 'chansons' ? 'Titre' : list.kind === 'todo' ? 'Tâche' : 'Élément'}</span>
        <input ref={inputRef} className="input big-input" value={f.text} enterKeyHint="done"
          onChange={(e) => set({ text: e.target.value })}
          onKeyDown={(e) => { if (e.key === 'Enter' && onEnter) { e.preventDefault(); onEnter(); } }}
          placeholder={list.kind === 'chansons' ? 'Titre de la chanson' : list.kind === 'courses' ? 'Lait, pommes, pain…' : list.kind === 'todo' ? 'Appeler le plombier…' : 'Nouvel élément'} />
      </label>
      {hasPrices(list.kind)
        ? <PriceField value={f.price} onChange={(price) => set({ price })} />
        : <label className="field"><span className="field-label">{k.detail} (facultatif)</span>
            <input className="input" value={f.detail} onChange={(e) => set({ detail: e.target.value })} /></label>}
      <label className="field"><span className="field-label">Lien (facultatif) : site web ou adresse e-mail</span>
        <span className="link-input">
          <Icon name={/@/.test(f.link) && !/\//.test(f.link) ? MAIL_ICON : LINK_ICON} size={17} />
          <input className="input" value={f.link} onChange={(e) => set({ link: e.target.value })} inputMode="url" autoCapitalize="none" autoCorrect="off" spellCheck={false}
            placeholder="exemple.fr ou prenom@mail.fr" aria-invalid={normalizeLink(f.link) === false} />
        </span>
        {normalizeLink(f.link) === false && <span className="small" style={{ color: '#F2A7B5' }}>Ce n’est ni une adresse web ni une adresse e-mail valide.</span>}
      </label>
      <CoverField value={f.cover} onChange={(cover) => set({ cover })} />
      {hasTasks(list.kind) && (
        <>
          {kidsMinutes != null ? (
            <div className="field">
              <span className="field-label">Temps d’exécution</span>
              <p className="computed"><Icon name={CLOCK} size={15} />{kidsMinutes ? durationLabel(kidsMinutes) : 'Aucune durée'} · somme des sous-tâches</p>
            </div>
          ) : <DurationField value={f.duration} onChange={(duration) => set({ duration })} />}
          <DueField value={f.due} onChange={(due) => set({ due })} />
        </>
      )}
      {!parent && (
        <GroupPicker groups={groups} value={section} label={k.section + (list.kind === 'courses' ? ' (choisi automatiquement)' : '')} accent={list.color}
          onChange={onSection} />
      )}
    </>
  );
}

/** Champs → ligne de la base (les colonnes de 011 ne sont envoyées que si elles servent) */
function toRow(list, f, item) {
  const row = { text: f.text.trim(), detail: hasPrices(list.kind) ? item?.detail ?? null : f.detail.trim() || null };
  if (hasPrices(list.kind)) Object.assign(row, priceRow(f.price));
  const link = normalizeLink(f.link);
  if (link || item?.link) row.link = link || null; // colonnes de 013_couvertures_liens.sql
  if (f.cover || item?.cover) row.cover = f.cover || null;
  if (hasTasks(list.kind) || item?.duration_minutes != null || item?.due_date) {
    if (f.duration != null || item?.duration_minutes != null) row.duration_minutes = hasTasks(list.kind) ? f.duration : null;
    if (f.due || item?.due_date) row.due_date = hasTasks(list.kind) ? f.due || null : null;
  }
  return row;
}

/** Ajout d'éléments : la feuille reste ouverte pour en ajouter plusieurs d'affilée */
export function AddSheet({ list, items, groups, parent = null, onClose }) {
  const [f, setF] = useState(EMPTY);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [section, setSection] = useState(items.at(-1)?.section || '');
  const [manual, setManual] = useState(false);
  const [added, setAdded] = useState(0);
  const inputRef = useRef(null);
  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 350); }, []);

  function setText(p) {
    set(p);
    if (list.kind === 'courses' && !manual && p.text != null) {
      const g = guessAisle(p.text);
      if (g) setSection(g);
    }
  }
  async function add(e) {
    e?.preventDefault();
    if (!f.text.trim()) { inputRef.current?.focus(); return; }
    if (normalizeLink(f.link) === false) { toast('Vérifie le lien : site web ou adresse e-mail.'); return; }
    const all = getState().list_items.filter((i) => i.list_id === list.id);
    const row = { ...toRow(list, f), list_id: list.id, section: (parent ? parent.section : section) || null, done: false, position: Math.max(0, ...all.map((i) => i.position)) + 1 };
    if (parent) {
      row.parent_id = parent.id; // colonne de 012_sous_taches.sql
      if (parent.done) await update('list_items', parent.id, { done: false });
    }
    await insert('list_items', row);
    haptic();
    setAdded((n) => n + 1);
    setF({ ...EMPTY, due: f.due }); // la date limite reste pour la tâche suivante
    setManual(false);
    inputRef.current?.focus();
  }
  return (
    <Sheet title={parent ? 'Ajouter une sous-tâche' : 'Ajouter à la liste'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={add}>
        <div className="between">
          <button type="button" className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>{added ? 'Terminé' : 'Annuler'}</button>
          <b>{added ? `${added} ajouté${added > 1 ? 's' : ''}` : parent ? 'Sous-tâche' : 'Ajouter'}</b>
          <button className="btn primary" style={{ height: 40, background: list.color, color: inkFor(list.color) }}>Ajouter</button>
        </div>
        <ItemFields list={list} groups={groups} f={f} set={setText} section={section} inputRef={inputRef} parent={parent}
          onSection={(g) => { setSection(g); setManual(true); }} />
      </form>
    </Sheet>
  );
}

/** Modification d'un élément (et de ses sous-tâches) */
export function EditSheet({ item, list, items, groups, onClose, onAddSub, onDeleted }) {
  const [f, setF] = useState(() => ({ text: item.text, detail: item.detail || '', price: priceOf(item), duration: item.duration_minutes ?? null, due: item.due_date || '', link: linkInput(item.link), cover: item.cover || null }));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [section, setSection] = useState(item.section || '');
  const parent = item.parent_id ? items.find((i) => i.id === item.parent_id) : null;
  const kids = childrenOf(items, item.id);
  const canNest = hasTasks(list.kind) && !item.parent_id;

  async function save(e) {
    e?.preventDefault();
    if (!f.text.trim()) { toast('Le texte ne peut pas être vide.'); return; }
    if (normalizeLink(f.link) === false) { toast('Vérifie le lien : site web ou adresse e-mail.'); return; }
    const row = { ...toRow(list, f, item) };
    if (!parent) row.section = section || null;
    if (kids.length) {
      delete row.duration_minutes; // la durée vient des sous-tâches
      if (section !== (item.section || '')) kids.forEach((k) => update('list_items', k.id, { section: section || null }));
    }
    await update('list_items', item.id, row);
    haptic();
    onClose();
  }
  async function del() {
    if (kids.length && !window.confirm(`Supprimer « ${item.text} » et ses ${kids.length} sous-tâche${kids.length > 1 ? 's' : ''} ?`)) return;
    await removeWhere('list_items', (i) => i.parent_id === item.id);
    await remove('list_items', item.id);
    (onDeleted || onClose)();
  }
  return (
    <Sheet title={`Modifier ${item.text}`} onClose={onClose}>
      <form className="stack item-editor" style={{ gap: 14 }} onSubmit={save}>
        <div className="between">
          <button type="button" className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>{parent ? 'Sous-tâche' : 'Modifier'}</b>
          <button className="btn primary" style={{ height: 40, background: list.color, color: inkFor(list.color) }}>Enregistrer</button>
        </div>
        <ItemFields list={list} groups={groups} f={f} set={set} section={section} onSection={(g) => setSection(g)}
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
      </form>
    </Sheet>
  );
}

/** Coche une tâche (et toutes ses sous-tâches) ou une sous-tâche (la tâche se coche quand toutes le sont) */
export function toggleDone(i, items) {
  haptic();
  const done = !i.done;
  update('list_items', i.id, { done });
  const kids = childrenOf(items, i.id);
  kids.forEach((k) => { if (k.done !== done) update('list_items', k.id, { done }); });
  if (i.parent_id) {
    const parent = items.find((p) => p.id === i.parent_id);
    const siblings = childrenOf(items, i.parent_id).map((k) => (k.id === i.id ? { ...k, done } : k));
    const all = siblings.every((k) => k.done);
    if (parent && parent.done !== all) update('list_items', parent.id, { done: all });
  }
}

/** Puces sous le titre : détail, durée, date limite, avancement des sous-tâches */
export function metasOf(i, list, items) {
  const meta = [];
  const detail = hasPrices(list.kind) ? formatPrice(i) : i.detail;
  if (detail) meta.push(<span key="d" className="meta-text">{detail}</span>);
  const kids = childrenOf(items, i.id);
  const min = taskMinutes(i, items);
  if (min > 0) meta.push(<span key="t" className="meta-chip" title={kids.length ? 'Somme des sous-tâches' : undefined}><Icon name={CLOCK} size={12} />{durationLabel(min)}</span>);
  if (kids.length) meta.push(<span key="k" className="meta-chip"><Icon name="M4 6h16M8 12h12M8 18h12M4 12h.01M4 18h.01" size={12} />{kids.filter((k) => k.done).length}/{kids.length}</span>);
  const lk = linkInfo(i.link);
  if (lk) meta.push(<span key="l" className="meta-chip link-chip"><Icon name={lk.mail ? MAIL_ICON : LINK_ICON} size={12} />{lk.label}</span>);
  const due = !i.done ? dueInfo(i.due_date) : null;
  if (due) meta.push(<span key="u" className={'meta-chip due ' + due.tone}><Icon name="calendar" size={12} />{due.text}</span>);
  return meta;
}

function Row({ i, list, items, onEdit, dragProps, sub = false, step = null, next = false }) {
  const meta = metasOf(i, list, items);
  const accent = list.color;
  return (
    <div className={'check-row item-row2' + (sub ? ' sub-row' : '') + (i.done ? ' done' : '') + (next ? ' next' : '') + (i.cover ? ' has-cover' : '')}>
      {i.cover && <span className="cover" aria-hidden="true" style={{ backgroundImage: `url(${i.cover})` }} />}
      {step != null && <span className="step-num" aria-hidden="true">{step}</span>}
      <input type="checkbox" checked={i.done} aria-label={`${i.done ? 'Décocher' : 'Cocher'} ${i.text}`}
        onChange={() => toggleDone(i, items)} style={{ accentColor: accent === '#702F3B' ? '#FCCCDC' : accent }} />
      <button className="item-main" onClick={onEdit} aria-label={`Voir ${i.text}`}>
        <span className="txt">{i.text}</span>
        {(meta.length > 0 || next) && <span className="item-metas">{next && <span className="meta-chip next-chip">Étape suivante</span>}{meta}</span>}
      </button>
      <span className="drag-handle" role="button" tabIndex={-1} aria-label={`Déplacer ${i.text}`} {...dragProps}>
        <Icon name="M5 9h14M5 15h14" size={18} />
      </span>
    </div>
  );
}

/** Tâche et ses sous-tâches (déplacées ensemble) */
function TaskBlock({ i, list, items, hideDone, onEdit, onAddSub, dnd, containers, dragProps }) {
  const kids = childrenOf(items, i.id);
  const shown = hideDone ? kids.filter((k) => !k.done) : kids;
  const nextId = i.ordered ? kids.find((k) => !k.done)?.id : null;
  const key = 'sub:' + i.id;
  return (
    <div data-id={i.id} className="drag-row task-block">
      <Row i={i} list={list} items={items} onEdit={() => onEdit(i.id)} dragProps={dragProps} />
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
                <Row i={k} list={list} items={items} sub onEdit={() => onEdit(k.id)} step={i.ordered ? kids.indexOf(k) + 1 : null} next={k.id === nextId}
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

/** Avatars ronds des personnes qui partagent la liste */
export function SharedFaces({ emails, ink, size = 26 }) {
  if (!emails.length) return null;
  return (
    <span className="shared-faces" aria-label={'Partagée avec ' + emails.map(nameOf).join(', ')}>
      {emails.slice(0, 3).map((e) => <span key={e} style={{ width: size, height: size, fontSize: size * 0.45, borderColor: ink }}>{initial(e)}</span>)}
      {emails.length > 3 && <span style={{ width: size, height: size, fontSize: size * 0.4, borderColor: ink }}>+{emails.length - 3}</span>}
    </span>
  );
}

/** Partager la liste : inviter par adresse e-mail, voir et retirer les personnes, ou quitter une liste reçue */
function ShareSheet({ list, owner, members, onClose }) {
  const available = useStore((s) => s.sharingAvailable);
  const me = useStore((s) => s.session?.user?.id);
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const others = members.filter((m) => m.user_id !== me);
  const sharer = members[0]?.owner_email;
  async function invite(e) {
    e.preventDefault();
    const v = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) { setError('Écris une adresse e-mail complète.'); return; }
    setBusy(true); setError('');
    try { const m = await shareList(list.id, v); haptic(); setEmail(''); toast(`${nameOf(m.email)} a maintenant accès à « ${list.name} ».`); }
    catch (err) { setError(err.message || 'L’invitation n’a pas abouti.'); }
    setBusy(false);
  }
  async function removeOne(m) {
    if (!window.confirm(`Retirer ${m.email} de la liste « ${list.name} » ? Cette personne ne la verra plus.`)) return;
    await unshareList(list.id, m.user_id);
  }
  async function leave() {
    if (!window.confirm(`Quitter la liste « ${list.name} » ? Tu ne la verras plus, sauf si on t’invite à nouveau.`)) return;
    if (await unshareList(list.id, me)) { onClose(); go('/listes'); }
  }
  return (
    <Sheet title="Partager la liste" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        {!available ? (
          <p className="banner" style={{ margin: 0 }}>{isDemo
            ? 'Le partage fonctionne avec de vrais comptes Ratio : il n’est pas disponible en mode démo.'
            : <>Pour activer le partage, lance la migration <b>021_listes_partagees.sql</b> dans Supabase (étape I du README).</>}</p>
        ) : owner ? (
          <>
            <p className="muted small" style={{ margin: 0 }}>La personne doit avoir un compte Ratio. Elle verra « {list.name} » dans ses listes et pourra ajouter, cocher et modifier les éléments. Les changements s’affichent chez vous deux en direct.</p>
            <form className="share-invite" onSubmit={invite}>
              <input className="input" type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" placeholder="adresse@exemple.fr"
                value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} aria-label="Adresse e-mail de la personne à inviter" aria-invalid={!!error} />
              <button className="btn primary" disabled={busy || !email.trim()}>{busy ? 'Invitation…' : 'Inviter'}</button>
            </form>
            {error && <p className="share-error" role="alert">{error}</p>}
          </>
        ) : (
          <p className="muted small" style={{ margin: 0 }}>Liste partagée avec toi{sharer ? <> par <b>{sharer}</b></> : null}. Tu peux tout y modifier ; seule la personne qui l’a créée peut la supprimer ou inviter.</p>
        )}
        {available && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="field-label">{owner ? (others.length ? 'Personnes invitées' : 'Personne d’autre pour l’instant') : 'Sur cette liste'}</span>
            {!owner && sharer && (
              <div className="share-row"><span className="share-face">{initial(sharer)}</span><span className="grow ellipsis">{sharer}</span><span className="muted small">a créé la liste</span></div>
            )}
            {others.map((m) => (
              <div key={m.user_id} className="share-row">
                <span className="share-face">{initial(m.email)}</span>
                <span className="grow ellipsis">{m.email}</span>
                {owner && <button className="icon-btn ghost" aria-label={`Retirer ${m.email}`} onClick={() => removeOne(m)}><Icon name="close" size={18} /></button>}
              </div>
            ))}
            {!owner && <button className="btn danger block" style={{ marginTop: 8 }} onClick={leave}><Icon name="logout" size={18} />Quitter la liste</button>}
          </div>
        )}
      </div>
    </Sheet>
  );
}

export default function ListDetail({ id }) {
  const list = usePersonalList(useStore((s) => s.lists.find((l) => l.id === id)));
  const all = useStore((s) => s.list_items);
  const [adding, setAdding] = useState(false); // false, true, ou la tâche parente d'une sous-tâche
  const [editing, setEditing] = useState(null);
  const [settings, setSettings] = useState(false);
  const [hideDone, setHideDone] = useState(false);
  const [sharing, setSharing] = useState(false);
  const prefsNow = usePrefs();
  const me = useStore((s) => s.session?.user?.id);
  const allMembers = useStore((s) => s.list_members);
  const members = useMemo(() => allMembers.filter((m) => m.list_id === id), [allMembers, id]);
  const containers = useRef({});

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
  const faces = [...new Set([...(owner ? [] : [members[0]?.owner_email]), ...members.filter((m) => m.user_id !== me).map((m) => m.email)].filter(Boolean))];
  const k = kindOf(list.kind);
  const accent = list.color;
  const ink = inkFor(accent);
  const done = top.filter((i) => i.done).length;
  const total = hasPrices(list.kind) ? priceTotal(items) : null;
  const time = hasTasks(list.kind) ? durationTotal(items) : '';
  const late = hasTasks(list.kind) ? top.filter((i) => !i.done && dueInfo(i.due_date)?.tone === 'late').length : 0;
  const pct = top.length ? Math.round((done / top.length) * 100) : 0;
  const editItem = editing && items.find((i) => i.id === editing);

  async function clearDone() {
    if (!done) return;
    if (!window.confirm(`Retirer les ${done} élément${done > 1 ? 's' : ''} coché${done > 1 ? 's' : ''} ?`)) return;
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
    if (!window.confirm(`Supprimer la liste « ${list.name} » et son contenu ?`)) return;
    await remove('lists', id);
    go('/listes');
  }

  const visible = hideDone ? top.filter((i) => !i.done) : top;
  const sectionsShown = [...(visible.some((i) => !i.section) ? [''] : []), ...groups.filter((g) => visible.some((i) => i.section === g))];

  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between list-topbar">
        <BackButton to="/listes" />
        <div className="row" style={{ gap: 8 }}>
          <button className={'icon-btn' + (faces.length ? ' on' : '')} aria-label={faces.length ? `Partagée avec ${faces.length} personne${faces.length > 1 ? 's' : ''} : gérer` : 'Partager la liste'} onClick={() => setSharing(true)}>
            <Icon name={PEOPLE_ICON} size={20} />
          </button>
          <button className={'icon-btn' + (settings ? ' on' : '')} aria-expanded={settings} aria-label="Réglages de la liste" onClick={() => setSettings((v) => !v)}>
            <Icon name="M4 7h10M18 7h2M4 17h4M12 17h8M16 5a2 2 0 1 1 0 4 2 2 0 0 1 0-4zM10 15a2 2 0 1 1 0 4 2 2 0 0 1 0-4z" size={20} />
          </button>
          <button className="icon-btn add-btn" aria-label="Ajouter un élément" onClick={() => { haptic(); setAdding(true); }}
            style={{ background: accent, color: ink, borderColor: 'transparent' }}>
            <Icon name="plus" size={22} stroke={2.2} />
          </button>
        </div>
      </header>

      <section className="pop list-hero" style={{ background: `radial-gradient(130% 120% at 100% 0%, #E4DDD3 0%, ${accent} 60%)`, color: ink }}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        <span className="list-hero-top">
          <span className="caps" style={{ color: ink, opacity: 0.8 }}>{k.label}{faces.length ? ' · partagée' : ''}</span>
          <button type="button" className="shared-faces-btn" onClick={() => setSharing(true)} hidden={!faces.length} aria-label="Personnes sur la liste"><SharedFaces emails={faces} ink={ink} /></button>
        </span>
        <h1>{list.name}</h1>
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
          <Swatches value={list.color} onChange={(c) => setListColor(c)} />
          {faces.length > 0 && <p className="muted small" style={{ margin: '-4px 0 0' }}>Liste partagée : cette couleur n’est que pour toi, chacun choisit la sienne.</p>}
          {owner
            ? <button className="btn danger block" onClick={delList}><Icon name="trash" size={18} />Supprimer la liste</button>
            : <button className="btn block" onClick={() => setSharing(true)}><Icon name="logout" size={18} />Quitter la liste…</button>}
        </div>
      )}

      {done > 0 && (
        <div className="row" style={{ gap: 8 }}>
          <button className="btn" style={{ height: 36, fontSize: 13 }} aria-pressed={hideDone} onClick={() => setHideDone((v) => !v)}>
            {hideDone ? `Afficher les cochés (${done})` : 'Masquer les cochés'}
          </button>
          <button className="link" onClick={clearDone} style={{ marginLeft: 'auto' }}>Retirer les cochés</button>
        </div>
      )}

      {sectionsShown.map((s) => {
        const its = visible.filter((i) => (i.section || '') === s);
        return (
          <section key={s || '_'} className="group-card">
            {(s || groups.length > 0) && (
              <header className="group-head">
                <span className="dot" style={{ width: 8, height: 8, background: s ? accent : 'var(--faint)' }} aria-hidden="true" />
                <h2 style={{ color: s ? accentText(accent) : 'var(--muted)' }}>{s || 'Sans groupe'}</h2>
                <span className="muted small">{its.filter((i) => !i.done).length}</span>
              </header>
            )}
            <div ref={(el) => { containers.current[s] = el; }}>
              {its.map((i) => (
                <TaskBlock key={i.id} i={i} list={list} items={items} hideDone={hideDone} dnd={dnd} containers={containers}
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
      {top.length > 0 && <p className="muted small" style={{ margin: '-4px 0 0' }}>Touche un élément pour le modifier{hasTasks(list.kind) ? ' ou lui ajouter des sous-tâches' : ''}, fais-le glisser par ≡ pour le déplacer.</p>}

      {sharing && <ShareSheet list={list} owner={owner} members={members} onClose={() => setSharing(false)} />}
      {adding && <AddSheet key={adding === true ? 'top' : adding.id} list={list} items={adding === true ? top : childrenOf(items, adding.id)} groups={groups}
        parent={adding === true ? null : adding} onClose={() => setAdding(false)} />}
      {editItem && <EditSheet item={editItem} list={list} items={items} groups={groups} onClose={() => setEditing(null)}
        onAddSub={(p) => { setEditing(null); setAdding(p); }} />}
    </main>
  );
}
