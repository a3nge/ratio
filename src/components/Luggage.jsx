/* Ratio — module Valises du voyage : mes bagages, volume à emporter, meilleur choix, et ajout d'objets
   depuis la bibliothèque (type + quantité → volume). */
import { useEffect, useMemo, useRef, useState } from 'react';
import { Foot } from './Quick.jsx';
import { fuzzyMatch } from '../lib/fuzzy.js';
import Sheet from './Sheet.jsx';
import { useStore, insert, update, remove, getState, toast } from '../lib/store.js';
import { ask } from '../lib/ask.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { Icon, Swatches } from './ui.jsx';
import { DayIcon, IconPicker } from './DayParts.jsx';
import { GroupPicker } from './ListParts.jsx';
import { LIBRARY, SIZES, typeOf, catOf, searchItems, guessType, itemVolume, totals, BAG_TYPES, bagType, bagVolume, bagUseful, FILL, litres, recommend } from '../lib/luggage.js';
import { guessPackingGroup } from '../lib/trips.js';

const BagFace = ({ bag, size = 40 }) => (
  <span className="lg-face" style={{ width: size, height: size, background: bag.color, color: inkFor(bag.color) }}>
    <DayIcon icon={bag.icon || bagType(bag.kind).icon} color={inkFor(bag.color)} size={size * 0.56} fallback={bag.name} />
  </span>
);

/** Volume à emporter, meilleur bagage, et la liste de mes bagages */
export function LuggagePanel({ items, label }) {
  const bags = useStore((s) => s.luggage);
  const ok = useStore((s) => s.luggageAvailable);
  const [sheet, setSheet] = useState(null); // 'new' | bag
  const sorted = useMemo(() => [...bags].sort((a, b) => bagVolume(a) - bagVolume(b)), [bags]);
  const t = totals(items);
  const rec = recommend(t.vol, sorted);
  const best = new Set(rec?.enough ? rec.bags.map((b) => b.id) : []);
  if (!ok) return <p className="banner soft" style={{ margin: 0 }}>Pour enregistrer tes valises et calculer le volume, lance la migration 037_valises.sql dans Supabase.</p>;
  return (
    <section className="lg-panel">
      <div className="lg-sum">
        <div>
          <span className="q-lab">Volume {label ? `· ${label}` : 'à emporter'}</span>
          <b className="lg-big">{litres(t.vol)}</b>
          <span className="muted small">{t.count} objet{t.count > 1 ? 's' : ''}{t.est ? ` · ${t.est} sans type, comptés ${litres(0.5)} chacun` : ''}</span>
        </div>
        {rec && (
          <div className={'lg-rec' + (rec.enough ? '' : ' short')}>
            <span className="q-lab">{rec.enough ? (rec.bags.length > 1 ? `Prends ${rec.bags.length} bagages` : 'Prends') : 'Trop petit'}</span>
            {rec.enough ? (
              <>
                <span className="lg-rec-bags">{rec.bags.map((b) => <span key={b.id} className="row" style={{ gap: 8 }}><BagFace bag={b} size={28} /><b>{b.name}</b></span>)}</span>
                <span className="lg-gauge" aria-label={`Rempli à ${Math.round(rec.fill * 100)} %`}><i style={{ width: `${Math.min(100, rec.fill * 100)}%` }} /></span>
                <span className="muted small">Rempli à {Math.round(rec.fill * 100)} % · {litres(rec.cap)} utiles</span>
              </>
            ) : (
              <span className="small">Même tous ensemble, tes bagages manquent de {litres(rec.missing)}. Ajoute un bagage ou retire des objets.</span>
            )}
          </div>
        )}
        {!rec && !bags.length && <span className="muted small">Ajoute tes bagages : Ratio te dira lequel emporter.</span>}
      </div>
      <div className="lg-bags" role="list" aria-label="Mes bagages">
        {sorted.map((b) => {
          const fill = t.vol / (bagUseful(b) || 1);
          return (
            <button key={b.id} type="button" role="listitem" className={'lg-bag' + (best.has(b.id) ? ' best' : '')} onClick={() => setSheet(b)} style={{ '--c': b.color }}>
              <BagFace bag={b} size={36} />
              <span className="lg-bag-n">{b.name}</span>
              <span className="muted small">{litres(bagVolume(b))}{fill > 1 ? ' · trop petit' : ` · ${Math.round(fill * 100)} %`}</span>
              {(() => { const inside = items.filter((i) => i.luggage_id === b.id); if (!inside.length) return null; const v = totals(inside).vol; return <span className="small" style={{ fontWeight: 700, color: v > bagUseful(b) ? '#F2A7B5' : undefined }}>{litres(v)} rangés{v > bagUseful(b) ? ' · trop plein' : ''}</span>; })()}
              {best.has(b.id) && <span className="lg-badge">Conseillé</span>}
            </button>
          );
        })}
        <button type="button" className="lg-bag lg-add" onClick={() => setSheet('new')}><span className="lg-face"><Icon name="plus" size={20} stroke={2.4} /></span><span className="lg-bag-n">Ajouter un bagage</span></button>
      </div>
      {sheet && <BagSheet bag={sheet === 'new' ? null : sheet} onClose={() => setSheet(null)} />}
    </section>
  );
}

/** Créer ou modifier un bagage : type, dimensions (volume calculé), couleur, icône */
export function BagSheet({ bag, onClose }) {
  const [f, setF] = useState(() => bag ? { ...bag } : { name: '', kind: 'cabine', length_cm: 55, width_cm: 40, height_cm: 20, color: '#7EC4EE', icon: null });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [picker, setPicker] = useState(false);
  const vol = bagVolume(f);
  const pickKind = (k) => {
    const t = bagType(k);
    set({ kind: k, ...(bag ? {} : { length_cm: t.dims[0], width_cm: t.dims[1], height_cm: t.dims[2] }), name: f.name || (k === 'autre' ? '' : t.label) });
  };
  async function save(e) {
    e.preventDefault();
    if (!f.name.trim()) { toast('Donne un nom au bagage.'); return; }
    if (!vol) { toast('Indique les trois dimensions.'); return; }
    const row = { name: f.name.trim(), kind: f.kind, length_cm: Number(f.length_cm), width_cm: Number(f.width_cm), height_cm: Number(f.height_cm), color: f.color, icon: f.icon || null };
    haptic('success');
    if (bag) await update('luggage', bag.id, row);
    else await insert('luggage', { ...row, position: getState().luggage.length });
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer « ${bag.name} » ? Les objets qui y étaient rangés restent dans la valise.`)) return;
    await remove('luggage', bag.id);
    onClose();
  }
  const dim = (k, l) => (
    <label className="field lg-dim"><span className="q-lab">{l}</span>
      <span className="price-input"><input className="input" type="number" inputMode="decimal" min="1" max="300" value={f[k]} onChange={(e) => set({ [k]: e.target.value })} aria-label={`${l} en centimètres`} /><span aria-hidden="true">cm</span></span>
    </label>
  );
  return (
    <Sheet title={bag ? 'Modifier le bagage' : 'Nouveau bagage'} onClose={onClose}>
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{bag ? 'Modifier le bagage' : 'Nouveau bagage'}</b><span />
        </div>
        <div className="task-title-row">
          <button type="button" className="task-big-pill" style={{ background: f.color, border: 'none' }} onClick={() => setPicker(true)} aria-label="Choisir une icône">
            <DayIcon icon={f.icon || bagType(f.kind).icon} color={inkFor(f.color)} size={30} fallback={f.name || 'V'} />
          </button>
          <input className="q-title grow" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Valise cabine bleue" aria-label="Nom du bagage" autoFocus={!bag} />
        </div>
        <div className="q-sec">
          <span className="q-lab">Type</span>
          <div className="q-chips" role="radiogroup" aria-label="Type de bagage">
            {BAG_TYPES.map((t) => <button key={t.id} type="button" role="radio" aria-checked={f.kind === t.id} className={f.kind === t.id ? 'on' : ''} onClick={() => pickKind(t.id)}>{t.label}</button>)}
          </div>
        </div>
        <div className="q-sec">
          <span className="q-lab">Dimensions intérieures</span>
          <div className="lg-dims">{dim('length_cm', 'Hauteur')}<span aria-hidden="true">×</span>{dim('width_cm', 'Largeur')}<span aria-hidden="true">×</span>{dim('height_cm', 'Profondeur')}</div>
          {['length_cm', 'width_cm', 'height_cm'].some((k) => f[k] !== '' && !(Number(f[k]) > 0 && Number(f[k]) <= 300)) && <span className="field-err" role="alert">⚠︎ Chaque dimension va de 1 à 300 cm.</span>}
          <div className="q-sum"><b>{litres(vol)}</b><span>dont environ {litres(vol * FILL)} vraiment utilisables</span></div>
        </div>
        <div className="q-sec">
          <span className="q-lab">Couleur</span>
          <Swatches value={f.color} onChange={(color) => set({ color })} />
        </div>
        {bag && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer le bagage</button>}
        <Foot label={bag ? 'Enregistrer' : 'Ajouter le bagage'} color={f.color} onColor={inkFor(f.color)} missing={!f.name.trim() ? 'Donne un nom au bagage pour l’ajouter.' : !vol ? 'Indique les trois dimensions pour l’ajouter.' : null} />
      </form>
      {picker && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}

const sectionFor = (type, text) => (type?.cat && type.cat !== 'taille' ? catOf(type.cat)?.label : guessPackingGroup(text) || 'Petits objets') || null;

/** Ajouter des objets : recherche dans la bibliothèque, catégories, ou objet libre avec sa taille */
export function PackAddSheet({ trip, bag, onClose }) {
  const volOk = useStore((s) => s.packVolumeAvailable);
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('vetements');
  const [free, setFree] = useState(false);
  const [added, setAdded] = useState({}); // type_id|texte → { id, qty, label }
  const inputRef = useRef(null);
  useEffect(() => { setTimeout(() => inputRef.current?.focus(), 350); }, []);
  const results = q.trim() ? searchItems(q, 40) : (LIBRARY.find((c) => c.id === cat)?.items || []);

  async function add(type, text) {
    haptic();
    const key = type?.id || text.toLowerCase();
    const cur = added[key];
    // Le même objet déjà dans cette valise : on augmente sa quantité au lieu d'en créer un second
    const same = (i) => i.trip_id === trip.id && !i.done && (i.owner || null) === (bag || null) && (type?.id ? i.type_id === type.id : i.text.toLowerCase() === (type?.label || text).toLowerCase());
    const live = (cur && getState().packing.find((i) => i.id === cur.id)) || (volOk ? getState().packing.find(same) : null);
    if (live) {
      const qty = (Number(live.qty) || 1) + 1;
      if (volOk) await update('packing', live.id, { qty });
      setAdded((a) => ({ ...a, [key]: { id: live.id, label: live.text, ...cur, qty } }));
      return;
    }
    const all = getState().packing.filter((i) => i.trip_id === trip.id);
    const label = type ? type.label : text;
    const row = { trip_id: trip.id, text: label, section: sectionFor(type, label), done: false, position: Math.max(0, ...all.map((i) => i.position)) + 1, ...(bag ? { owner: bag } : {}) };
    if (volOk) Object.assign(row, { type_id: type?.id || null, qty: 1, volume: type ? type.vol : null });
    const r = await insert('packing', row);
    setAdded((a) => ({ ...a, [key]: { id: r?.id, qty: 1, label } }));
  }
  const count = Object.values(added).reduce((n, x) => n + x.qty, 0);
  return (
    <Sheet title="Ajouter à la valise" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Ajouter à la valise</b><span />
        </div>
        <label className="lg-search">
          <Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
          <input ref={inputRef} className="input big-input" value={q} onChange={(e) => { setQ(e.target.value); setFree(false); }} placeholder="Pantalon, chargeur, crème solaire…" aria-label="Chercher un objet" autoComplete="off" />
        </label>
        {count > 0 && <div className="q-added" aria-live="polite">{Object.values(added).slice(-8).map((x, i) => <span key={i}><Icon name="check" size={13} stroke={2.6} />{x.label}{x.qty > 1 ? ` ×${x.qty}` : ''}</span>)}</div>}
        {!q.trim() && (
          <div className="ag-tools" role="tablist" aria-label="Catégories">
            {[...LIBRARY, { id: 'taille', label: 'Petit objet' }].map((c) => (
              <button key={c.id} type="button" role="tab" aria-selected={cat === c.id} className={'ag-chip' + (cat === c.id ? ' on' : '')} onClick={() => setCat(c.id)}>{c.label}</button>
            ))}
          </div>
        )}
        {cat === 'taille' && !q.trim() ? (
          <SizeList onPick={(s) => add(s, s.label)} added={added} />
        ) : (
          <div className="lg-results" role="list">
            {results.map((x) => {
              const n = added[x.id]?.qty;
              return (
                <button key={x.id} type="button" role="listitem" className={'lg-res' + (n ? ' on' : '')} onClick={() => add(x)}>
                  <span className="grow"><b>{x.label}</b>{q.trim() && <small className="muted"> · {catOf(x.cat)?.label}</small>}</span>
                  <span className="muted small">{litres(x.vol)}</span>
                  <span className="lg-res-add" aria-hidden="true">{n ? `×${n}` : <Icon name="plus" size={16} stroke={2.4} />}</span>
                </button>
              );
            })}
            {q.trim() && (
              <div className="lg-free">
                <button type="button" className="lg-res" onClick={() => setFree(!free)} aria-expanded={free}>
                  <span className="grow">Ajouter « <b>{q.trim()}</b> »{results.length ? ' comme objet libre' : ''}</span>
                  <Icon name={free ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'} size={16} />
                </button>
                {free && <><span className="q-why" style={{ textAlign: 'left' }}>Quelle taille, à peu près ?</span><SizeList onPick={(s) => { add({ ...s, label: q.trim(), id: null }, q.trim()); setQ(''); setFree(false); }} added={{}} /></>}
              </div>
            )}
          </div>
        )}
        <div className="q-foot"><button type="button" className="btn primary q-main" onClick={onClose}>{count ? `Terminé · ${count} ajouté${count > 1 ? 's' : ''}` : 'Fermer'}</button></div>
      </div>
    </Sheet>
  );
}

function SizeList({ onPick, added }) {
  return (
    <div className="lg-results" role="list">
      {SIZES.map((s) => (
        <button key={s.id} type="button" role="listitem" className={'lg-res' + (added[s.id] ? ' on' : '')} onClick={() => onPick(s)}>
          <span className="grow"><b>{s.label}</b> <small className="muted">· {s.range}</small><small className="muted" style={{ display: 'block' }}>ex. {s.eg}</small></span>
          <span className="muted small">{litres(s.vol)}</span>
          <span className="lg-res-add" aria-hidden="true">{added[s.id] ? `×${added[s.id].qty}` : <Icon name="plus" size={16} stroke={2.4} />}</span>
        </button>
      ))}
    </div>
  );
}

/** Modifier un objet de la valise : nom, quantité, type ou taille, groupe, bagage */
export function PackEditSheet({ item, groups, onClose }) {
  const volOk = useStore((s) => s.packVolumeAvailable);
  const bags = useStore((s) => s.luggage);
  const [text, setText] = useState(item.text);
  const [qty, setQty] = useState(Number(item.qty) || 1);
  const [typeId, setTypeId] = useState(item.type_id || guessType(item.text)?.id || null);
  const [section, setSection] = useState(item.section || '');
  const [lug, setLug] = useState(item.luggage_id || null);
  const [q, setQ] = useState('');
  const type = typeOf(typeId);
  const unit = type ? type.vol : itemVolume({ ...item, qty: 1 })[0];
  async function save(e) {
    e.preventDefault();
    if (!text.trim()) { toast('Donne un nom à l’objet.'); return; }
    const row = { text: text.trim(), section: section || null };
    if (volOk) Object.assign(row, { qty, type_id: typeId, volume: type ? type.vol : item.volume ?? null, luggage_id: lug });
    haptic();
    await update('packing', item.id, row);
    onClose();
  }
  return (
    <Sheet title={`Modifier ${item.text}`} onClose={onClose}>
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Modifier l’objet</b><span />
        </div>
        <input className="q-title" value={text} onChange={(e) => setText(e.target.value)} aria-label="Nom de l’objet" />
        {volOk && <>
          <div className="between">
            <span className="q-lab">Quantité</span>
            <span className="lg-step">
              <button type="button" aria-label="Un de moins" onClick={() => setQty(Math.max(1, qty - 1))}><Icon name="M5 12h14" size={18} stroke={2.4} /></button>
              <b aria-live="polite">{qty}</b>
              <button type="button" aria-label="Un de plus" onClick={() => setQty(qty + 1)}><Icon name="plus" size={18} stroke={2.4} /></button>
            </span>
          </div>
          <div className="q-sum"><b>{litres(unit * qty)}</b><span>{qty > 1 ? `${qty} × ${litres(unit)}` : type ? `${catOf(type.cat)?.label || 'Petit objet'} · par unité` : 'volume estimé'}</span></div>
          <div className="q-group">
            <div className="q-fold-head" style={{ cursor: 'default' }}>
              <span className="q-ico"><Icon name="M3.5 12.5V4h8.5l8.5 8.5-8.5 8.5zM8 8.5h.01" size={19} /></span>
              <span className="q-fold-l">Type</span>
              <span className="q-fold-v">{type ? `${catOf(type.cat)?.label} › ${type.label}` : 'Aucun'}</span>
            </div>
            <div className="q-fold-body">
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Changer : jean, taille moyenne…" aria-label="Chercher un type" />
              {q.trim() && (
                <div className="lg-results">
                  {[...searchItems(q, 6), ...SIZES.filter((s) => fuzzyMatch(q, s.label))].map((x) => (
                    <button key={x.id} type="button" className="lg-res" onClick={() => { setTypeId(x.id); setQ(''); }}>
                      <span className="grow"><b>{x.label}</b> <small className="muted">· {catOf(x.cat)?.label || 'Petit objet'}</small></span><span className="muted small">{litres(x.vol)}</span>
                    </button>
                  ))}
                </div>
              )}
              <div className="q-chips">{SIZES.map((s) => <button key={s.id} type="button" className={typeId === s.id ? 'on' : ''} onClick={() => setTypeId(s.id)}>{s.label}</button>)}</div>
            </div>
          </div>
          {bags.length > 0 && (
            <div className="q-sec">
              <span className="q-lab">Rangé dans</span>
              <div className="q-chips">
                <button type="button" className={!lug ? 'on' : ''} onClick={() => setLug(null)}>Pas encore choisi</button>
                {bags.map((b) => <button key={b.id} type="button" className={lug === b.id ? 'on' : ''} onClick={() => setLug(b.id)}><span className="dot" style={{ width: 9, height: 9, background: b.color }} />{b.name}</button>)}
              </div>
            </div>
          )}
        </>}
        <GroupPicker groups={groups} value={section} label="Groupe" accent="var(--pink)" onChange={setSection} />
        <button type="button" className="q-danger" onClick={async () => { await remove('packing', item.id); onClose(); }}><Icon name="trash" size={17} />Retirer de la valise</button>
        <div className="q-foot"><button className="btn primary q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

export { itemVolume, litres };

/* ---------- Vue Bagages : choisir un bagage, y ranger les affaires, voir comment il se remplit ---------- */
export const CAT_COLORS = { vetements: '#F29CB8', chaussures: '#C9A27E', toilette: '#7EC4EE', electronique: '#A99BE8', documents: '#F5C451', sante: '#F08A75', accessoires: '#7FD1B2', 'plein-air': '#5DB37E', bebe: '#FFB38A', nourriture: '#E8D07A', loisirs: '#B39DDB', taille: '#A8A29E', autre: '#8F8780' };
const catKey = (i) => { const t = typeOf(i.type_id) || guessType(i.text); return t?.cat || 'autre'; };
const catLabel = (k) => (k === 'autre' ? 'Autres' : catOf(k)?.label || 'Petits objets');
const readSel = () => { try { return localStorage.getItem('ratio-bag-sel'); } catch { return null; } };

/** Le bagage dessiné : sa capacité utile en petites cases, remplies par catégorie dans l'ordre */
function BagVisual({ bag, inside }) {
  const cap = bagUseful(bag);
  const step = [0.25, 0.5, 1, 2, 3].find((s) => cap / s <= 96) || 4;
  const cells = Math.max(1, Math.round(cap / step));
  const byCat = {};
  for (const i of inside) { const k = catKey(i); byCat[k] = (byCat[k] || 0) + itemVolume(i)[0]; }
  const order = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const fill = [];
  let acc = 0;
  for (const [k, v] of order) { const from = Math.round(acc / step); acc += v; const to = Math.round(acc / step); for (let n = from; n < to; n++) fill.push(k); }
  const used = acc, over = Math.max(0, used - cap);
  const cols = cells > 60 ? 10 : cells > 30 ? 8 : 6;
  return (
    <div className="bv">
      <div className="bv-bag" style={{ '--c': bag.color }}>
        <span className="bv-handle" aria-hidden="true" />
        <div className="bv-grid" style={{ gridTemplateColumns: `repeat(${cols}, 1fr)` }} role="img"
          aria-label={`${bag.name} : ${litres(used)} rangés sur ${litres(cap)} utiles`}>
          {Array.from({ length: Math.max(cells, fill.length) }, (_, n) => {
            const k = fill[n];
            return <i key={n} className={n >= cells ? 'over' : k ? 'on' : ''} style={k && n < cells ? { background: CAT_COLORS[k] } : undefined} />;
          })}
        </div>
      </div>
      <div className="bv-side">
        <b className="lg-big">{Math.round((used / (cap || 1)) * 100)} %</b>
        <span className="small">{litres(used)} sur {litres(cap)} utiles</span>
        {over > 0 ? <span className="small" style={{ color: '#F2A7B5', fontWeight: 700 }}>{litres(over)} de trop : déplace des affaires dans un autre bagage.</span>
          : <span className="muted small">Il reste {litres(cap - used)}.</span>}
        <span className="muted small">Une case = {litres(step)}</span>
        <div className="bv-legend">{order.map(([k, v]) => <span key={k}><i style={{ background: CAT_COLORS[k] }} />{catLabel(k)} · {litres(v)}</span>)}</div>
      </div>
    </div>
  );
}

function PackRow({ i, action, onAct, sub }) {
  const [v] = itemVolume(i);
  return (
    <button type="button" className={'bv-row' + (i.done ? ' done' : '')} onClick={onAct}>
      <i className="bv-dot" style={{ background: CAT_COLORS[catKey(i)] }} aria-hidden="true" />
      <span className="grow"><span className="bv-t">{i.text}{Number(i.qty) > 1 ? ` ×${i.qty}` : ''}</span>{sub && <small className="muted">{sub}</small>}</span>
      <span className="muted small">{litres(v)}</span>
      <span className={'bv-act ' + action} aria-hidden="true"><Icon name={action === 'out' ? 'M5 12h14' : action === 'move' ? 'M5 12h14M13 6l6 6-6 6' : 'plus'} size={16} stroke={2.4} /></span>
    </button>
  );
}

export function BagsBoard({ items, onAddItem }) {
  const bags = useStore((s) => s.luggage);
  const ok = useStore((s) => s.luggageAvailable && s.packVolumeAvailable);
  const sorted = useMemo(() => [...bags].sort((a, b) => bagVolume(a) - bagVolume(b)), [bags]);
  const rec = recommend(totals(items).vol, sorted);
  const [sel, setSelRaw] = useState(readSel);
  const [sheet, setSheet] = useState(null);
  const [showOthers, setShowOthers] = useState(false);
  const bag = sorted.find((b) => b.id === sel) || (rec?.enough && rec.bags[0]) || sorted[0];
  const setSel = (id) => { setSelRaw(id); try { localStorage.setItem('ratio-bag-sel', id); } catch { /* */ } };
  if (!ok) return <p className="banner soft" style={{ margin: 0 }}>Pour ranger tes affaires dans tes bagages, lance la migration 037_valises.sql dans Supabase.</p>;
  if (!sorted.length) {
    return (
      <div className="bv-empty">
        <b>Ajoute tes bagages</b>
        <span className="muted small">Valise cabine, sac à dos… avec leurs dimensions : tu pourras y ranger tes affaires et voir comment ils se remplissent.</span>
        <button type="button" className="btn" onClick={() => setSheet('new')}><Icon name="plus" size={18} stroke={2.4} />Ajouter un bagage</button>
        {sheet && <BagSheet bag={null} onClose={() => setSheet(null)} />}
      </div>
    );
  }
  const inside = items.filter((i) => i.luggage_id === bag.id);
  const loose = items.filter((i) => !i.luggage_id || !sorted.some((b) => b.id === i.luggage_id));
  const elsewhere = items.filter((i) => i.luggage_id && i.luggage_id !== bag.id && sorted.some((b) => b.id === i.luggage_id));
  const put = (i, id) => { haptic(); update('packing', i.id, { luggage_id: id }); };
  return (
    <section className="stack" style={{ gap: 14 }}>
      <div className="lg-bags" role="radiogroup" aria-label="Bagage">
        {sorted.map((b) => {
          const v = totals(items.filter((i) => i.luggage_id === b.id)).vol;
          return (
            <button key={b.id} type="button" role="radio" aria-checked={b.id === bag.id} className={'lg-bag' + (b.id === bag.id ? ' best' : '')} style={{ '--c': b.color }} onClick={() => setSel(b.id)}>
              <BagFace bag={b} size={32} />
              <span className="lg-bag-n">{b.name}</span>
              <span className="muted small">{litres(v)} / {litres(bagUseful(b))}</span>
              {rec?.enough && rec.bags.some((x) => x.id === b.id) && <span className="lg-badge">Conseillé</span>}
            </button>
          );
        })}
        <button type="button" className="lg-bag lg-add" onClick={() => setSheet('new')}><span className="lg-face"><Icon name="plus" size={20} stroke={2.4} /></span><span className="lg-bag-n">Ajouter un bagage</span></button>
      </div>

      <div className="between">
        <h3 style={{ margin: 0, fontSize: 18 }}>{bag.name}</h3>
        <button type="button" className="ag-chip" onClick={() => setSheet(bag)}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={15} />Modifier</button>
      </div>
      <BagVisual bag={bag} inside={inside} />

      <div className="stack" style={{ gap: 6 }}>
        <div className="between"><span className="q-lab">Dans ce bagage · {inside.length}</span>{inside.length > 0 && <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={() => inside.forEach((i) => put(i, null))}>Tout sortir</button>}</div>
        {inside.length ? <div className="lg-results">{inside.map((i) => <PackRow key={i.id} i={i} action="out" onAct={() => put(i, null)} />)}</div>
          : <p className="muted small" style={{ margin: 0 }}>Vide pour l’instant : touche une affaire ci-dessous pour la ranger ici.</p>}
      </div>

      <div className="stack" style={{ gap: 6 }}>
        <div className="between"><span className="q-lab">À ranger · {loose.length}</span>{loose.length > 0 && <button type="button" className="link" onClick={() => loose.forEach((i) => put(i, bag.id))}>Tout ranger ici</button>}</div>
        {loose.length ? <div className="lg-results">{loose.map((i) => <PackRow key={i.id} i={i} action="in" onAct={() => put(i, bag.id)} />)}</div>
          : <p className="muted small" style={{ margin: 0 }}>Tout est rangé.</p>}
        <button type="button" className="ag-chip" style={{ alignSelf: 'flex-start' }} onClick={onAddItem}><Icon name="plus" size={15} stroke={2.4} />Ajouter une affaire</button>
      </div>

      {elsewhere.length > 0 && (
        <div className="stack" style={{ gap: 6 }}>
          <button type="button" className="between link" style={{ color: 'var(--muted)', width: '100%' }} onClick={() => setShowOthers(!showOthers)} aria-expanded={showOthers}>
            <span className="q-lab">Dans d’autres bagages · {elsewhere.length}</span><Icon name={showOthers ? 'M5 15l7-7 7 7' : 'M5 9l7 7 7-7'} size={16} />
          </button>
          {showOthers && <div className="lg-results">{elsewhere.map((i) => <PackRow key={i.id} i={i} action="move" sub={sorted.find((b) => b.id === i.luggage_id)?.name} onAct={() => put(i, bag.id)} />)}</div>}
        </div>
      )}
      {sheet && <BagSheet bag={sheet === 'new' ? null : sheet} onClose={() => setSheet(null)} />}
    </section>
  );
}
