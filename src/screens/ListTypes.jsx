import GlassIcon from '../components/GlassIcon.jsx';
import { isPJ } from '../lib/design.js';
import { getPrefs } from '../lib/prefs.js';
/* Types de listes : la liste des types, la modification d'un type (champs renommables, statuts) et les étiquettes. */
import { useRef, useState } from 'react';
import ColorButton from '../components/ColorButton.jsx';
import { TypeIcon } from '../components/ListFields.jsx';
import Sheet from '../components/Sheet.jsx';
import { useStore, toast, getState } from '../lib/store.js';
import { href, go } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { useDragSort } from '../lib/dragSort.js';
import { BackButton, Icon, Toggle, DragHandle, Swatches, AutoText } from '../components/ui.jsx';
import { DayIcon, IconPicker, NameLook } from '../components/DayParts.jsx';
import { Foot } from '../components/Quick.jsx';
import { useAllTypes, resolveType, saveType, createType, FIELD_KINDS, fieldKind, newFieldId, MAX_LINE, countLists, DEFAULT_STATUSES } from '../lib/listTypes.js';
import { useTags, renameTag, setTagColor, deleteTag, ensureTag, cleanTag } from '../lib/tags.js';

const NEED = 'Pour enregistrer tes modifications, lance la migration 039_listes_refonte.sql dans Supabase.';
const PALETTE = ['#8D8D93', '#7EC4EE', '#9BD46A', '#E8C26B', '#FF9F6B', '#FF8C9A', '#F59BB8', '#C9A2F0', '#5FD3C6'];
const PEN = 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4';
const EYE = 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z';
const EYE_OFF = 'M3 3l18 18M10.6 5.1A9.7 9.7 0 0 1 12 5c6.5 0 10 7 10 7a17 17 0 0 1-3.2 4M6.6 6.6C3.9 8.4 2 12 2 12s3.5 7 10 7c1.6 0 3-.4 4.3-1';

/* Plein Jour : les types intégrés ont leur icône en verre */
const TYPE_GLASS = { todo: 'taches', courses: 'courses', achats: 'achats', chansons: 'chansons', bucket: 'voyages', recettes: 'menus', autre: 'listes' };
function TypeRow({ t, n }) {
  return (
    <a className="item-row" href={href('/listes/type/' + encodeURIComponent(t.ref))}>
      {isPJ(getPrefs()) && TYPE_GLASS[t.key] ? <GlassIcon kind={TYPE_GLASS[t.key]} size={36} />
        : <span className="type-ico" style={{ '--c': t.color }}><TypeIcon icon={t.icon} color={`color-mix(in oklab, ${t.color} 65%, white)`} size={18} fallback={t.name} /></span>}
      <span className="grow"><b style={{ display: 'block' }}>{t.name}</b><span className="muted small">{t.mode === 'status' ? 'Statuts' : 'Case'} · {n} liste{n > 1 ? 's' : ''}</span></span>
      <Icon name="right" size={16} />
    </a>
  );
}

/** Tous les types : intégrés et les tiens */
export function TypesScreen() {
  const types = useAllTypes();
  const lists = useStore((s) => s.lists);
  const typed = useStore((s) => s.listTypesAvailable);
  const [creating, setCreating] = useState(false);
  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="row" style={{ gap: 8 }}><BackButton to="/listes" /><h1 style={{ fontSize: 30 }}>Types de listes</h1></header>
      <p className="muted" style={{ margin: 0 }}>Un type décide des champs de ses listes et de la façon de cocher. Le modifier change toutes ses listes.</p>
      {!typed && <p className="banner" style={{ margin: 0 }}>{NEED}</p>}
      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Intégrés</h2>
        <div className="card-rows">{types.filter((t) => t.builtin).map((t) => <TypeRow key={t.ref} t={t} n={countLists(t, lists)} />)}</div>
      </section>
      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Les tiens</h2>
        {types.some((t) => t.custom)
          ? <div className="card-rows">{types.filter((t) => t.custom).map((t) => <TypeRow key={t.ref} t={t} n={countLists(t, lists)} />)}</div>
          : <p className="muted small" style={{ margin: 0 }}>Crée un type pour tes listes à toi : vins, livres, plantes…</p>}
      </section>
      <button className="q-fab" onClick={() => (typed ? setCreating(true) : toast(NEED))}><Icon name="plus" size={20} stroke={2.4} />Type</button>
      {creating && <NewTypeSheet types={types} onClose={() => setCreating(false)} />}
    </main>
  );
}

function NewTypeSheet({ types, onClose }) {
  const [name, setName] = useState('');
  const [from, setFrom] = useState('');
  async function submit(e) {
    e.preventDefault();
    if (!name.trim()) return;
    const row = await createType({ name: name.trim(), from: from || null });
    onClose();
    if (row?.id) go('/listes/type/' + row.id);
  }
  return (
    <Sheet title="Nouveau type" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Nouveau type</b><span /></div>
        <span className="field-label" style={{ marginBottom: -10 }}>Nom du type</span>
        <AutoText className="q-title" value={name} onChange={(e) => setName(e.target.value)} placeholder="Vins, livres, plantes…" aria-label="Nom du type" autoFocus />
        <div className="field"><span className="field-label">Partir de</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0, paddingRight: 0 }}>
            <button type="button" aria-pressed={!from} onClick={() => setFrom('')}>Type vide</button>
            {types.map((t) => <button type="button" key={t.ref} aria-pressed={from === t.ref} onClick={() => setFrom(t.ref)}>{t.name}</button>)}
          </div>
          <span className="muted small">Ses champs et ses statuts sont copiés ; tu pourras tout modifier ensuite.</span>
        </div>
        <Foot label="Créer le type" missing={!name.trim() ? 'Donne un nom au type pour le créer.' : null} />
      </form>
    </Sheet>
  );
}

/** Modifier un type : nom, icône, couleur, champs (renommables, visibles sur la ligne), case ou statuts */
export function TypeEditor({ typeRef }) {
  useStore((s) => s.list_types);
  const lists = useStore((s) => s.lists);
  const typed = useStore((s) => s.listTypesAvailable);
  const t = resolveType(typeRef);
  const [fieldSheet, setFieldSheet] = useState(null); // champ, ou 'new'
  const [statusSheet, setStatusSheet] = useState(false);
  const [iconPick, setIconPick] = useState(false);
  const box = useRef(null);
  const n = countLists(t, lists);
  const save = (patch) => { if (!typed) { toast(NEED); return; } saveType(t, patch); };
  const visible = t.fields.filter((f) => !f.hidden);
  const hidden = t.fields.filter((f) => f.hidden);
  const onLine = visible.filter((f) => f.show && f.id !== 'cover').length;

  const dnd = useDragSort((ids) => {
    const order = ids.map((id) => t.fields.find((f) => f.id === id)).filter(Boolean);
    save({ fields: [...order, ...hidden] });
  });
  function toggleShow(f) {
    if (!f.show && onLine >= MAX_LINE) { toast(`${MAX_LINE} champs au maximum sur la ligne : masques-en un d’abord.`); return; }
    haptic();
    save({ fields: t.fields.map((x) => (x.id === f.id ? { ...x, show: !x.show } : x)) });
  }

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="row" style={{ gap: 8 }}><BackButton to="/listes/types" /><span className="muted">Types de listes</span></header>
      {!typed && <p className="banner" style={{ margin: 0 }}>{NEED}</p>}
      <TypeNameLook t={t} save={save} />
      <div className="muted small" style={{ marginTop: -8 }}>{n ? `${n} liste${n > 1 ? 's' : ''} utilise${n > 1 ? 'nt' : ''} ce type` : 'Aucune liste ne l’utilise encore'}{t.builtin ? ' · type intégré' : ''}</div>
      {iconPick && <IconPicker value={t.icon} color={t.color} onPick={(icon) => save({ icon })} onClose={() => setIconPick(false)} />}

      <section className="stack" style={{ gap: 8 }}>
        <div className="between"><h2 className="caps">Champs</h2><span className="small" style={{ color: onLine >= MAX_LINE ? 'var(--muted)' : '#9BD46A', fontWeight: 700 }}>{onLine} sur {MAX_LINE} visibles sur la ligne</span></div>
        <div className="group-card field-rows" ref={box}>
          {visible.map((f) => (
            <div key={f.id} data-id={f.id} className="drag-row field-row">
              <DragHandle dnd={dnd} id={f.id} box={() => box.current} label={f.label} />
              <span className="fk-glyph" aria-hidden="true">{fieldKind(f.kind).glyph}</span>
              <button type="button" className="grow field-main" onClick={() => setFieldSheet(f)} aria-label={`Modifier le champ ${f.label}`}>
                <b>{f.label} <Icon name={PEN} size={13} /></b><span className="muted small">{fieldKind(f.kind).label}{f.kind === 'choice' ? ` · ${(f.options || []).map((o) => o.label).join(', ')}` : ''}</span>
              </button>
              {f.id !== 'cover' && (
                <button type="button" className={'line-toggle' + (f.show ? ' on' : '')} aria-pressed={!!f.show} aria-label={f.show ? `${f.label} : affiché sur la ligne. Masquer` : `${f.label} : masqué de la ligne. Afficher`} onClick={() => toggleShow(f)}>
                  <Icon name={f.show ? EYE : EYE_OFF} size={15} />{f.show ? 'Sur la ligne' : 'Fiche'}
                </button>
              )}
            </div>
          ))}
        </div>
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => (typed ? setFieldSheet('new') : toast(NEED))}><Icon name="plus" size={17} stroke={2.2} />Ajouter un champ</button>
        {hidden.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="muted small">Champs retirés (leurs valeurs sont gardées)</span>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {hidden.map((f) => <button key={f.id} type="button" className="ag-chip" onClick={() => save({ fields: t.fields.map((x) => (x.id === f.id ? { ...x, hidden: false } : x)) })}><Icon name="plus" size={14} stroke={2.4} />{f.label}</button>)}
            </div>
          </div>
        )}
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Cocher avec</h2>
        <div className="segmented" role="radiogroup" aria-label="Cocher avec">
          <button type="button" role="radio" aria-checked={t.mode !== 'status'} onClick={() => save({ mode: 'check' })}>Case</button>
          <button type="button" role="radio" aria-checked={t.mode === 'status'} onClick={() => save({ mode: 'status' })}>Statuts</button>
        </div>
        {t.mode === 'status' && (
          <button type="button" className="item-row status-summary" onClick={() => setStatusSheet(true)}>
            <span className="grow row" style={{ gap: 6, flexWrap: 'wrap' }}>{t.statuses.map((s) => <span key={s.id} className="status-pill small" style={{ '--c': s.color }}>{s.label}</span>)}</span>
            <span className="link">Modifier</span>
          </button>
        )}
      </section>

      {fieldSheet && <FieldSheet t={t} field={fieldSheet === 'new' ? null : fieldSheet} onClose={() => setFieldSheet(null)} save={save} onLine={onLine} />}
      {statusSheet && <StatusSheet t={t} onClose={() => setStatusSheet(false)} save={save} />}
    </main>
  );
}

/** Un champ : nom (renommable), genre, choix proposés, affichage sur la ligne, retrait */
function FieldSheet({ t, field, onClose, save, onLine }) {
  const isNew = !field;
  const [label, setLabel] = useState(field?.label || '');
  const [kind, setKind] = useState(field?.kind || 'text');
  const [options, setOptions] = useState(field?.options || []);
  const [show, setShow] = useState(isNew ? onLine < MAX_LINE : !!field.show);
  const [opt, setOpt] = useState('');
  const native = !!field?.native;
  const canShow = show || (onLine - (field?.show ? 1 : 0)) < MAX_LINE;
  function addOpt() {
    const v = opt.trim();
    if (!v) return;
    const id = v.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').slice(0, 20) || 'choix';
    if (options.some((o) => o.label.toLowerCase() === v.toLowerCase())) { setOpt(''); return; }
    setOptions([...options, { id: options.some((o) => o.id === id) ? id + '-' + options.length : id, label: v, color: PALETTE[(options.length + 1) % PALETTE.length] }]);
    setOpt('');
  }
  async function submit(e) {
    e.preventDefault();
    const l = label.trim();
    if (!l) return;
    if (kind === 'choice' && !options.length) { toast('Ajoute au moins un choix.'); return; }
    if (isNew) {
      const f = { id: newFieldId(t, l), kind, label: l, show, ...(kind === 'choice' ? { options } : {}) };
      await save({ fields: [...t.fields.filter((x) => !x.hidden), f, ...t.fields.filter((x) => x.hidden)] });
    } else {
      await save({ fields: t.fields.map((x) => (x.id === field.id ? { ...x, label: l, show: x.id === 'cover' ? false : show, ...(native ? {} : { kind }), ...(kind === 'choice' && !native ? { options } : {}) } : x)) });
    }
    haptic();
    onClose();
  }
  async function hide() {
    if (!await ask(`Retirer le champ « ${field.label} » de ce type ?`, { ok: 'Retirer', danger: true })) return;
    await save({ fields: t.fields.map((x) => (x.id === field.id ? { ...x, hidden: true, show: false } : x)) });
    toast('Champ retiré. Ses valeurs sont gardées : tu peux le remettre à tout moment.');
    onClose();
  }
  return (
    <Sheet title="Champ" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{isNew ? 'Nouveau champ' : 'Champ'}</b><span /></div>
        <label className="field"><span className="field-label">Nom du champ</span>
          <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} autoFocus={isNew} placeholder="Domaine, millésime, auteur…" />
          {!isNew && label.trim() && label.trim() !== field.label && <span className="muted small">Avant : « {field.label} ». Le nouveau nom s’affiche dans toutes les listes du type, les valeurs restent.</span>}
        </label>
        {!native ? (
          <div className="field"><span className="field-label">Genre de champ</span>
            <div className="fk-grid" role="radiogroup" aria-label="Genre de champ">
              {FIELD_KINDS.map((k) => (
                <button key={k.id} type="button" role="radio" aria-checked={kind === k.id} className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}><b>{k.glyph}</b>{k.label}</button>
              ))}
            </div>
            {!isNew && kind !== field.kind && <span className="muted small">Les valeurs déjà saisies sont gardées telles quelles.</span>}
          </div>
        ) : <p className="muted small" style={{ margin: 0 }}>Champ de base ({fieldKind(field.kind).label.toLowerCase()}) : tu peux le renommer, l’afficher ou le retirer.</p>}
        {kind === 'choice' && !native && (
          <div className="field"><span className="field-label">Choix proposés</span>
            <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
              {options.map((o, i) => (
                <span key={o.id} className="choice-edit" style={{ '--c': o.color }}>
                  <ColorButton size={24} label={`Couleur de « ${o.label} »`} value={o.color} onChange={(c) => setOptions(options.map((x, j) => (j === i ? { ...x, color: c } : x)))} />
                  <input value={o.label} aria-label="Nom du choix" onChange={(e) => setOptions(options.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} size={Math.max(4, o.label.length)} />
                  <button type="button" aria-label={`Retirer ${o.label}`} onClick={() => setOptions(options.filter((_, j) => j !== i))}><Icon name="close" size={12} stroke={2.6} /></button>
                </span>
              ))}
            </div>
            <div className="row" style={{ gap: 8 }}>
              <input className="input grow" value={opt} onChange={(e) => setOpt(e.target.value)} placeholder="Nouveau choix" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addOpt(); } }} />
              <button type="button" className="btn" onClick={addOpt}>Ajouter</button>
            </div>
          </div>
        )}
        {field?.id !== 'cover' && (
          <>
            <Toggle label="Afficher sur la ligne" checked={show} onChange={(v) => (v && !canShow ? toast(`${MAX_LINE} champs au maximum sur la ligne.`) : setShow(v))} />
            {!canShow && !show && <span className="muted small" style={{ marginTop: -8 }}>Déjà {MAX_LINE} champs sur la ligne : masques-en un pour afficher celui-ci.</span>}
          </>
        )}
        {!isNew && <button type="button" className="q-danger" onClick={hide}><Icon name="trash" size={17} />Retirer ce champ</button>}
        <Foot label={isNew ? 'Ajouter le champ' : 'Enregistrer'} missing={!label.trim() ? 'Donne un nom au champ.' : null} />
      </form>
    </Sheet>
  );
}

/** Statuts du type : 2 à 6 étapes, renommables, recolorables, la dernière = fait */
function StatusSheet({ t, onClose, save }) {
  const [list, setList] = useState(() => t.statuses.map((s) => ({ ...s })));
  const move = (i, d) => { const j = i + d; if (j < 0 || j >= list.length) return; const n = [...list]; [n[i], n[j]] = [n[j], n[i]]; setList(n); haptic(); };
  function add() {
    if (list.length >= 6) return;
    const n = [...list];
    n.splice(list.length - 1, 0, { id: 'etape-' + Date.now().toString(36), label: 'Nouvelle étape', color: PALETTE[(list.length * 2) % PALETTE.length] });
    setList(n);
  }
  async function submit(e) {
    e.preventDefault();
    const clean = list.map((s) => ({ ...s, label: s.label.trim() || 'Étape' }));
    await save({ statuses: clean });
    onClose();
  }
  return (
    <Sheet title="Statuts" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Statuts</b><span /></div>
        <p className="muted small" style={{ margin: 0 }}>De 2 à 6 étapes. Un appui sur le statut d’un élément passe à l’étape suivante ; la dernière compte comme « fait ».</p>
        <div className="group-card">
          {list.map((s, i) => (
            <div key={s.id} className="status-edit">
              <ColorButton size={32} label={`Couleur de « ${s.label} »`} value={s.color} onChange={(c) => setList(list.map((x, j) => (j === i ? { ...x, color: c } : x)))} />
              <input className="input grow" value={s.label} aria-label={`Nom de l’étape ${i + 1}`} onChange={(e) => setList(list.map((x, j) => (j === i ? { ...x, label: e.target.value } : x)))} />
              {i === list.length - 1 && <span className="fin">Fait</span>}
              <button type="button" className="icon-btn" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="M6 15l6-6 6 6" size={16} /></button>
              <button type="button" className="icon-btn" aria-label="Descendre" disabled={i === list.length - 1} onClick={() => move(i, 1)}><Icon name="M6 9l6 6 6-6" size={16} /></button>
              {list.length > 2 && <button type="button" className="icon-btn" aria-label={`Retirer ${s.label}`} onClick={() => setList(list.filter((_, j) => j !== i))}><Icon name="close" size={15} /></button>}
            </div>
          ))}
        </div>
        <div className="row" style={{ gap: 8 }}>
          {list.length < 6 && <button type="button" className="btn" onClick={add}><Icon name="plus" size={17} stroke={2.2} />Ajouter une étape</button>}
          <button type="button" className="link" onClick={() => setList(DEFAULT_STATUSES.map((s) => ({ ...s })))}>À faire / En cours / Terminé</button>
        </div>
        <div className="field"><span className="field-label">Aperçu</span>
          <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{list.map((s) => <span key={s.id} className="status-pill" style={{ '--c': s.color }}>{s.label || 'Étape'}</span>)}</div>
        </div>
        <Foot label="Enregistrer les statuts" />
      </form>
    </Sheet>
  );
}

/** Étiquettes communes à toutes les listes */
export function TagsScreen() {
  const tags = useTags();
  const typed = useStore((s) => s.listTypesAvailable);
  const [edit, setEdit] = useState(null);
  const [name, setName] = useState('');
  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="row" style={{ gap: 8 }}><BackButton to="/listes" /><h1 style={{ fontSize: 30 }}>Étiquettes</h1></header>
      <p className="muted" style={{ margin: 0 }}>Les mêmes étiquettes servent dans toutes tes listes. Renommer ou recolorer une étiquette la change partout.</p>
      {!typed && <p className="banner" style={{ margin: 0 }}>{NEED}</p>}
      <form className="row" style={{ gap: 8 }} onSubmit={async (e) => { e.preventDefault(); if (!cleanTag(name)) return; if (!typed) { toast(NEED); return; } await ensureTag(name); setName(''); haptic(); }}>
        <input className="input grow" value={name} onChange={(e) => setName(e.target.value)} placeholder="Nouvelle étiquette" aria-label="Nouvelle étiquette" autoCapitalize="none" />
        <button className="btn">Créer</button>
      </form>
      {tags.length ? (
        <div className="card-rows">
          {tags.map((t) => (
            <button key={t.name} type="button" className="item-row" onClick={() => setEdit(t)}>
              <span className="dot" style={{ width: 12, height: 12, background: t.color }} aria-hidden="true" />
              <span className="grow"><b>#{t.name}</b></span>
              <span className="muted small">{t.count} élément{t.count > 1 ? 's' : ''}</span>
              <Icon name={PEN} size={16} />
            </button>
          ))}
        </div>
      ) : <p className="empty">Aucune étiquette pour l’instant. Ajoute-en depuis un élément ou ici.</p>}
      {edit && <TagSheet tag={edit} onClose={() => setEdit(null)} />}
    </main>
  );
}

function TagSheet({ tag, onClose }) {
  const [name, setName] = useState(tag.name);
  const [color, setColor] = useState(tag.color);
  async function submit(e) {
    e.preventDefault();
    if (!getState().listTypesAvailable) { toast(NEED); return; }
    if (color !== tag.color) await setTagColor(tag, color);
    if (cleanTag(name) && cleanTag(name) !== tag.name) await renameTag({ ...tag, color }, name);
    haptic();
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer l’étiquette « ${tag.name} » ? Elle sera retirée de ${tag.count} élément${tag.count > 1 ? 's' : ''}.`, { ok: 'Supprimer', danger: true })) return;
    await deleteTag(tag);
    onClose();
  }
  return (
    <Sheet title="Étiquette" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={submit}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Étiquette</b><span /></div>
        <NameLook label="Nom" value={name} onName={setName} allowIcon={false} color={color} onLook={(p) => p.color && setColor(p.color)} inputProps={{ autoCapitalize: 'none' }} />
        <div className="row" style={{ gap: 8 }}><span className="tag-chip big" style={{ '--c': color }}>#{cleanTag(name) || tag.name}</span><span className="muted small">Aperçu</span></div>
        <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer l’étiquette</button>
        <Foot label="Enregistrer" missing={!cleanTag(name) ? 'Donne un nom à l’étiquette.' : null} />
      </form>
    </Sheet>
  );
}

/** Nom, icône et couleur d'un type : même en-tête que les autres fiches */
function TypeNameLook({ t, save }) {
  const [name, setName] = useState(t.name);
  return (
    <NameLook label="Nom du type" value={name} onName={setName} onBlur={() => { const v = name.trim(); if (v && v !== t.name) save({ name: v }); }}
      icon={t.icon} color={t.color} onLook={(p) => save(p)} />
  );
}
