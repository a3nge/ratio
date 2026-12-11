import { useRef, useState } from 'react';
import { useStore, update, remove, toast } from '../lib/store.js';
import { go, back } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { useDragSort } from '../lib/dragSort.js';
import { ROUTINE_KINDS, MOMENTS, DAYS, kindOf, newStepId, SIMPLE_STEPS, SIMPLE_ICON } from '../lib/routines.js';
import { BackButton, Icon, Swatches, Toggle } from '../components/ui.jsx';
import { ProductSheet, ProductThumb } from './Routines.jsx';

function DayPicker({ value, onChange, label }) {
  const set = new Set(value || []);
  return (
    <div className="day-picker" role="group" aria-label={label}>
      {DAYS.map((d) => (
        <button type="button" key={d.n} aria-pressed={set.has(d.n)} aria-label={d.label}
          onClick={() => { const n = new Set(set); if (n.has(d.n)) n.delete(d.n); else n.add(d.n); onChange([...n].sort()); }}>{d.short}</button>
      ))}
    </div>
  );
}

/** Modification d'une routine : infos générales puis étapes dans l'ordre */
export default function RoutineEditor({ id }) {
  const routine = useStore((s) => s.routines.find((r) => r.id === id));
  const products = useStore((s) => s.routine_products);
  const [f, setF] = useState(() => (routine ? {
    name: routine.name, kind: routine.kind, color: routine.color, moment: routine.moment, days: routine.days || [1, 2, 3, 4, 5, 6, 7],
    notes: routine.notes || '', steps: (routine.steps || []).map((s) => ({ ...s, days: s.days || [] })),
  } : null));
  const [productFor, setProductFor] = useState(null); // id de l'étape qui crée un produit
  const list = useRef(null);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const setStep = (sid, p) => setF((x) => ({ ...x, steps: x.steps.map((s) => (s.id === sid ? { ...s, ...p } : s)) }));
  const dnd = useDragSort((ids) => setF((x) => ({ ...x, steps: ids.map((i) => x.steps.find((s) => s.id === i)) })));

  if (!routine || !f) {
    return <main className="screen no-tabs"><header className="row"><BackButton to="/routines" /></header><p className="empty">Cette routine n’existe plus.</p></main>;
  }
  const k = kindOf(f.kind);
  const kindProducts = [...products].sort((a, b) => (a.kind === f.kind ? 0 : 1) - (b.kind === f.kind ? 0 : 1) || a.name.localeCompare(b.name, 'fr'));

  function addStep(simple = false) {
    haptic();
    const sid = newStepId();
    setF((x) => ({ ...x, steps: [...x.steps, { id: sid, product_id: null, title: '', how: '', wait: null, note: '', days: [], ...(simple ? { simple: true } : {}) }] }));
    setTimeout(() => document.getElementById('step-' + sid)?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 60);
  }
  function move(i, dir) {
    haptic();
    setF((x) => { const s = [...x.steps]; [s[i], s[i + dir]] = [s[i + dir], s[i]]; return { ...x, steps: s }; });
  }
  async function save(e) {
    e?.preventDefault();
    if (!f.name.trim()) { toast('Donne un nom à la routine.'); return; }
    const steps = f.steps
      .map((s) => {
        const p = products.find((x) => x.id === s.product_id);
        const out = { ...s, product_id: s.simple ? null : s.product_id, title: s.title.trim() || (s.simple ? '' : p?.name) || '', how: s.how.trim(), note: (s.note || '').trim(), wait: s.wait ? Number(s.wait) : null };
        if (!out.simple) delete out.simple;
        return out;
      })
      .filter((s) => s.title);
    await update('routines', routine.id, { name: f.name.trim(), kind: f.kind, color: f.color, moment: f.moment, days: f.days.length ? f.days : [1, 2, 3, 4, 5, 6, 7], notes: f.notes.trim() || null, steps });
    haptic();
    back('/routine/' + routine.id);
  }
  async function del() {
    if (!window.confirm(`Supprimer la routine « ${routine.name} » ? Les produits restent dans ta bibliothèque.`)) return;
    await remove('routines', routine.id);
    go('/routines');
  }

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <form className="stack" style={{ gap: 16 }} onSubmit={save}>
        <header className="between">
          <BackButton to={'/routine/' + routine.id} />
          <button className="btn primary">Enregistrer</button>
        </header>
        <input className="title-input" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nom de la routine" aria-label="Nom de la routine" />

        <section className="sheet" style={{ gap: 12 }}>
          <div className="chips" role="radiogroup" aria-label="Type" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {ROUTINE_KINDS.map((x) => (
              <button type="button" key={x.id} role="radio" aria-checked={f.kind === x.id} aria-pressed={f.kind === x.id}
                onClick={() => set({ kind: x.id, color: f.color === k.color ? x.color : f.color })}>{x.label}</button>
            ))}
          </div>
          <div className="field">
            <span className="field-label">Moment</span>
            <div className="chips" role="radiogroup" aria-label="Moment" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {MOMENTS.map((m) => <button type="button" key={m.id} role="radio" aria-checked={f.moment === m.id} aria-pressed={f.moment === m.id} onClick={() => set({ moment: m.id })}>{m.label}</button>)}
            </div>
          </div>
          <div className="field">
            <span className="field-label">Jours</span>
            <DayPicker value={f.days} onChange={(days) => set({ days })} label="Jours de la routine" />
          </div>
          <Swatches label="Couleur" value={f.color} onChange={(color) => set({ color })} />
          <label className="field"><span className="field-label">Note générale (facultatif)</span>
            <textarea className="input" rows={2} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Ex. attendre que chaque couche sèche, aérer pendant le ménage…" /></label>
        </section>

        <section className="stack" style={{ gap: 10 }}>
          <div className="between"><h2 className="caps">Étapes, dans l’ordre</h2><span className="muted small">{f.steps.length}</span></div>
          <div ref={list} className="stack" style={{ gap: 10 }}>
            {f.steps.map((s, i) => {
              const product = s.simple ? null : products.find((p) => p.id === s.product_id);
              const ideas = (SIMPLE_STEPS[f.kind] || SIMPLE_STEPS.autre).filter((t) => t !== s.title);
              return (
                <div key={s.id} id={'step-' + s.id} data-id={s.id} className={'drag-row step-edit' + (s.simple ? ' simple' : '')}>
                  <div className="step-edit-head">
                    <span className="step-n" aria-hidden="true">{i + 1}</span>
                    {s.simple
                      ? <span className="simple-ico" aria-hidden="true"><Icon name={SIMPLE_ICON} size={16} /></span>
                      : <ProductThumb product={product} kind={f.kind} size={36} />}
                    <b className="grow ellipsis">{s.title || product?.name || (s.simple ? 'Étape simple' : 'Nouvelle étape')}</b>
                    <button type="button" className="icon-btn sm" aria-label="Monter" disabled={i === 0} onClick={() => move(i, -1)}><Icon name="M6 15l6-6 6 6" size={16} /></button>
                    <button type="button" className="icon-btn sm" aria-label="Descendre" disabled={i === f.steps.length - 1} onClick={() => move(i, 1)}><Icon name="M6 9l6 6 6-6" size={16} /></button>
                    <span className="drag-handle" role="button" tabIndex={-1} aria-label={`Déplacer l’étape ${i + 1}`}
                      onPointerDown={(e) => dnd.onPointerDown(e, s.id, list.current)} onPointerMove={dnd.onPointerMove} onPointerUp={dnd.onPointerUp} onPointerCancel={dnd.onPointerUp}>
                      <Icon name="M5 9h14M5 15h14" size={18} />
                    </span>
                  </div>
                  {s.simple ? (
                    <>
                      <input className="input" value={s.title} onChange={(e) => setStep(s.id, { title: e.target.value })} placeholder="Ex. Rinçage" aria-label="Nom de l’étape" autoFocus={!s.title} />
                      {!s.title && (
                        <div className="chips simple-ideas" aria-label="Suggestions">
                          {ideas.map((t) => <button type="button" key={t} onClick={() => setStep(s.id, { title: t })}>{t}</button>)}
                        </div>
                      )}
                      <input className="input" value={s.how} onChange={(e) => setStep(s.id, { how: e.target.value })} placeholder="Précision (facultatif) : à l’eau tiède…" aria-label="Modalités d’application" />
                      <label className="form-row step-wait">
                        <span>Durée (min)</span>
                        <input type="number" inputMode="numeric" min="0" value={s.wait ?? ''} placeholder="—" onChange={(e) => setStep(s.id, { wait: e.target.value === '' ? null : Number(e.target.value) })} />
                      </label>
                      <Toggle label="Seulement certains jours" checked={s.days.length > 0} onChange={(v) => setStep(s.id, { days: v ? [7] : [] })} />
                      {s.days.length > 0 && <DayPicker value={s.days} onChange={(days) => setStep(s.id, { days })} label={`Jours de l’étape ${i + 1}`} />}
                      <div className="row" style={{ gap: 16 }}>
                        <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={() => setStep(s.id, { simple: false })}>Associer un produit</button>
                        <button type="button" className="link" style={{ color: 'var(--muted)' }}
                          onClick={() => setF((x) => ({ ...x, steps: x.steps.filter((y) => y.id !== s.id) }))}>Retirer l’étape</button>
                      </div>
                    </>
                  ) : (<>
                  <label className="form-row step-product">
                    <span>Produit</span>
                    <select value={s.product_id || ''} onChange={(e) => {
                      if (e.target.value === '__new') { setProductFor(s.id); return; }
                      const p = products.find((x) => x.id === e.target.value);
                      setStep(s.id, { product_id: e.target.value || null, title: !s.title || s.title === products.find((x) => x.id === s.product_id)?.name ? p?.name || s.title : s.title });
                    }}>
                      <option value="">Aucun</option>
                      {kindProducts.map((p) => <option key={p.id} value={p.id}>{p.name}{p.brand ? ` · ${p.brand}` : ''}</option>)}
                      <option value="__new">+ Nouveau produit…</option>
                    </select>
                  </label>
                  <input className="input" value={s.title} onChange={(e) => setStep(s.id, { title: e.target.value })} placeholder={product ? product.name : k.product} aria-label="Nom de l’étape" />
                  <textarea className="input" rows={2} value={s.how} onChange={(e) => setStep(s.id, { how: e.target.value })} placeholder={`Modalités : ${k.how}`} aria-label="Modalités d’application" />
                  <div className="row" style={{ gap: 8 }}>
                    <label className="form-row grow step-wait">
                      <span>{f.kind === 'medicament' ? 'Attendre (min)' : 'Temps de pose (min)'}</span>
                      <input type="number" inputMode="numeric" min="0" value={s.wait ?? ''} placeholder="—" onChange={(e) => setStep(s.id, { wait: e.target.value === '' ? null : Number(e.target.value) })} />
                    </label>
                  </div>
                  <input className="input" value={s.note || ''} onChange={(e) => setStep(s.id, { note: e.target.value })} placeholder="Note (facultatif) : éviter le contour des yeux…" aria-label="Note" />
                  <Toggle label="Seulement certains jours" checked={s.days.length > 0} onChange={(v) => setStep(s.id, { days: v ? [7] : [] })} />
                  {s.days.length > 0 && <DayPicker value={s.days} onChange={(days) => setStep(s.id, { days })} label={`Jours de l’étape ${i + 1}`} />}
                  <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }}
                    onClick={() => setF((x) => ({ ...x, steps: x.steps.filter((y) => y.id !== s.id) }))}>Retirer l’étape</button>
                  </>)}
                </div>
              );
            })}
          </div>
          <div className="add-step-row">
            <button type="button" className="btn" onClick={() => addStep(false)}><Icon name="plus" size={18} stroke={2} />Étape avec produit</button>
            <button type="button" className="btn" onClick={() => addStep(true)}><Icon name={SIMPLE_ICON} size={18} />Étape simple</button>
          </div>
        </section>

        <button className="btn primary block">Enregistrer</button>
        <button type="button" className="btn danger block" onClick={del}><Icon name="trash" size={18} />Supprimer la routine</button>
      </form>

      {productFor && (
        <ProductSheet kind={f.kind} onClose={() => setProductFor(null)}
          onSaved={(p) => setStep(productFor, { product_id: p.id, title: f.steps.find((s) => s.id === productFor)?.title || p.name })} />
      )}
    </main>
  );
}
