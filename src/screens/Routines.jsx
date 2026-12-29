import { RubriqueGear } from '../components/RubriqueSettings.jsx';
import { ask } from '../lib/ask.js';
import { useRef, useState } from 'react';
import { useStore, insert, update, remove, toast, getState } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { fileToCover } from '../lib/image.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import {
  ROUTINE_KINDS, MOMENTS, kindOf, momentOf, daysLabel, isPlannedOn, progress, streak, expiryInfo, ymd, TEMPLATES, newStepId,
  euro, parsePrice, priceTotal, toRestock, restockDue, restockLabel,
} from '../lib/routines.js';
import { Icon, Grain, Toggle, DateInput } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';

const FLAME = 'M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z';

/* ---------- Produit : photo, marque, dates ---------- */
export function ProductSheet({ product, kind, onClose, onSaved }) {
  const [f, setF] = useState(() => ({
    name: product?.name || '', brand: product?.brand || '', kind: product?.kind || kind || 'soin', photo: product?.photo || null,
    notes: product?.notes || '', opened_on: product?.opened_on || '', expires_on: product?.expires_on || '',
    price: product?.price != null ? String(product.price).replace('.', ',') : '', restock: !!product?.restock, restock_on: product?.restock_on || '',
  }));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const [busy, setBusy] = useState(false);
  const input = useRef(null);
  const routines = useStore((s) => s.routines);
  const dateOk = useStore((s) => s.restockDateAvailable);
  const usedIn = product ? routines.filter((r) => (r.steps || []).some((s) => s.product_id === product.id)) : [];

  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { set({ photo: await fileToCover(file, 700, 0.78) }); haptic(); } catch (err) { toast(err.message || 'Impossible de lire cette photo.'); }
    setBusy(false);
  }
  async function save(e) {
    e.preventDefault();
    if (!f.name.trim()) { toast('Donne un nom au produit.'); return; }
    const row = { name: f.name.trim(), brand: f.brand.trim() || null, kind: f.kind, photo: f.photo, notes: f.notes.trim() || null, opened_on: f.opened_on || null, expires_on: f.expires_on || null, price: parsePrice(f.price), restock: f.restock, ...(getState().restockDateAvailable ? { restock_on: f.restock_on || null } : {}) };
    if (f.price.trim() && row.price == null) { toast('Le prix n’est pas un nombre valide.'); return; }
    let saved;
    if (product) { await update('routine_products', product.id, row); saved = { ...product, ...row }; }
    else saved = await insert('routine_products', row);
    haptic();
    onSaved?.(saved);
    onClose();
  }
  return (
    <Sheet title={product ? product.name : 'Nouveau produit'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{product ? 'Produit' : 'Nouveau produit'}</b><span />
        </div>
        <div className="product-photo-edit">
          <button type="button" className={'product-photo lg' + (f.photo ? '' : ' empty')} onClick={() => input.current?.click()} disabled={busy}
            style={f.photo ? { backgroundImage: `url(${f.photo})` } : undefined} aria-label={f.photo ? 'Changer la photo' : 'Ajouter une photo'}>
            {!f.photo && <><Icon name="M4 7h3l2-2h6l2 2h3v12H4zM12 10a3 3 0 1 1 0 6 3 3 0 0 1 0-6z" size={24} /><span>{busy ? 'Préparation…' : 'Photo'}</span></>}
          </button>
          <div className="stack grow" style={{ gap: 8 }}>
            <input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder={kindOf(f.kind).product} aria-label="Nom du produit" autoFocus={!product} />
            <input className="input" value={f.brand} onChange={(e) => set({ brand: e.target.value })} placeholder="Marque (facultatif)" aria-label="Marque" />
            {f.photo && <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)', minHeight: 30 }} onClick={() => set({ photo: null })}>Retirer la photo</button>}
          </div>
          <input ref={input} type="file" accept="image/*" hidden onChange={pick} />
        </div>
        <div className="chips" role="radiogroup" aria-label="Type" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {ROUTINE_KINDS.map((k) => <button type="button" key={k.id} role="radio" aria-checked={f.kind === k.id} aria-pressed={f.kind === k.id} onClick={() => set({ kind: k.id })}>{k.one}</button>)}
        </div>
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <label className="field" style={{ width: 130 }}><span className="field-label">Prix</span>
            <span className="price-input"><input className="input" inputMode="decimal" value={f.price} onChange={(e) => set({ price: e.target.value })} placeholder="0,00" aria-label="Prix" /><span aria-hidden="true">€</span></span></label>
          <div className="grow"><Toggle label="À racheter" checked={f.restock} onChange={(v) => set({ restock: v })} /></div>
        </div>
        {dateOk && (
          <label className="field"><span className="field-label">Date de rachat (facultatif)</span>
            <DateInput value={f.restock_on} onChange={(v) => set({ restock_on: v || '' })} label="Date de rachat" />
            <small className="muted" style={{ marginTop: 4 }}>Le produit passe dans « À racheter » une semaine avant.</small></label>
        )}
        <div className="row" style={{ gap: 8 }}>
          <label className="field grow"><span className="field-label">Ouvert le</span>
            <DateInput value={f.opened_on} onChange={(v) => set({ opened_on: v || '' })} label="Ouvert le" /></label>
          <label className="field grow"><span className="field-label">À utiliser avant</span>
            <DateInput value={f.expires_on} onChange={(v) => set({ expires_on: v || '' })} label="À utiliser avant" /></label>
        </div>
        <label className="field"><span className="field-label">Notes (facultatif)</span>
          <textarea className="input" rows={2} value={f.notes} onChange={(e) => set({ notes: e.target.value })} placeholder="Ingrédients, conseils du médecin, où le racheter…" /></label>
        {usedIn.length > 0 && <p className="muted small" style={{ margin: 0 }}>Utilisé dans : {usedIn.map((r) => r.name).join(', ')}</p>}
        {product && (
          <button type="button" className="btn danger block" onClick={async () => {
            if (!await ask(`Supprimer « ${product.name} » ?${usedIn.length ? ' Les étapes qui l’utilisent garderont leur nom.' : ''}`)) return;
            await remove('routine_products', product.id); onClose();
          }}><Icon name="trash" size={18} />Supprimer le produit</button>
        )}
      
        <div className="q-foot"><button  className="btn primary q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

/** Vignette d'un produit : sa photo, sinon l'icône de son type */
export function ProductThumb({ product, kind, size = 44 }) {
  const k = kindOf(product?.kind || kind);
  return product?.photo
    ? <span className="product-photo" style={{ width: size, height: size, backgroundImage: `url(${product.photo})` }} aria-hidden="true" />
    : <span className="product-photo empty" style={{ width: size, height: size, color: k.color }} aria-hidden="true"><Icon name={k.icon} size={Math.round(size * 0.45)} /></span>;
}

/* ---------- Nouvelle routine : modèle ou vide ---------- */
function NewRoutineSheet({ onClose }) {
  const count = useStore((s) => s.routines.length);
  async function create(t) {
    const k = kindOf(t?.kind || 'soin');
    const row = {
      name: t?.name || 'Nouvelle routine', kind: k.id, color: k.color, moment: t?.moment || 'matin', days: t?.days || [1, 2, 3, 4, 5, 6, 7],
      steps: (t?.steps || []).map((s) => ({ id: newStepId(), product_id: null, title: s.title, how: s.how || '', wait: s.wait || null, note: '', days: [], ...(s.simple ? { simple: true } : {}) })),
      position: count,
    };
    const r = await insert('routines', row);
    haptic();
    onClose();
    go('/routine/' + r.id + '/modifier');
  }
  return (
    <Sheet title="Nouvelle routine" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Nouvelle routine</b>
          <span style={{ width: 60 }} />
        </div>
        <button className="btn primary block" onClick={() => create(null)}>Partir de zéro</button>
        <span className="field-label">Ou partir d’un modèle (modifiable ensuite)</span>
        <div className="card-rows" style={{ background: 'var(--bg)' }}>
          {TEMPLATES.map((t) => {
            const k = kindOf(t.kind);
            return (
              <button key={t.name} className="item-row template-row" onClick={() => create(t)}>
                <span className="kind-ico" style={{ background: k.color, color: inkFor(k.color) }} aria-hidden="true"><Icon name={k.icon} size={16} /></span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b style={{ display: 'block' }}>{t.name}</b>
                  <span className="muted small ellipsis" style={{ display: 'block' }}>{t.steps.map((s) => s.title).join(' · ')}</span>
                </span>
                <Icon name="right" size={18} />
              </button>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Écran Routines ---------- */
export default function Routines({ query }) {
  const routines = useStore((s) => s.routines);
  const products = useStore((s) => s.routine_products);
  const logs = useStore((s) => s.routine_logs);
  const available = useStore((s) => s.routinesAvailable);
  const [tab, setTab] = useState(query.onglet === 'produits' ? 'produits' : 'routines');
  const [sheet, setSheet] = useState(null);
  const [kindFilter, setKindFilter] = useState('');
  const [restockOnly, setRestockOnly] = useState(query.filtre === 'racheter');
  const today = ymd();
  const sorted = [...routines].sort((a, b) => MOMENTS.findIndex((m) => m.id === a.moment) - MOMENTS.findIndex((m) => m.id === b.moment) || a.position - b.position);
  const todays = sorted.filter((r) => isPlannedOn(r));
  const others = sorted.filter((r) => !isPlannedOn(r));
  const logOf = (r) => logs.find((l) => l.routine_id === r.id && l.date === today);
  const doneCount = todays.filter((r) => progress(r, logOf(r)).complete).length;
  const restock = toRestock(products);
  const restockIds = new Set(restock.map((p) => p.id));
  const kindProducts = products.filter((p) => !kindFilter || p.kind === kindFilter);
  const shownProducts = kindProducts.filter((p) => !restockOnly || restockIds.has(p.id)).sort((a, b) => a.name.localeCompare(b.name, 'fr'));
  const expiring = products.filter((p) => expiryInfo(p)?.tone);
  const all = priceTotal(kindProducts);
  const toBuy = priceTotal(kindProducts.filter((p) => restockIds.has(p.id)));
  const openRestock = () => { setTab('produits'); setRestockOnly(true); setKindFilter(''); };

  if (!available) {
    return (
      <main className="screen" style={{ gap: 14 }}>
        <h1 style={{ fontSize: 34 }}>Routines</h1>
        <p className="banner">Les routines ne sont pas encore installées : lance le fichier <b>018_routines.sql</b> dans Supabase (SQL Editor → New query → Run).</p>
      </main>
    );
  }

  const Card = ({ r }) => {
    const k = kindOf(r.kind);
    const pr = progress(r, logOf(r));
    const st = streak(r, logs);
    const planned = isPlannedOn(r);
    return (
      <a className={'routine-card' + (pr.complete && planned ? ' complete' : '')} href={href('/routine/' + r.id)} style={{ '--rc': r.color }}>
        <span className="kind-ico" style={{ background: r.color, color: inkFor(r.color) }} aria-hidden="true"><Icon name={pr.complete && planned ? 'M5 12l5 5L20 7' : k.icon} size={18} stroke={pr.complete && planned ? 2.6 : 1.8} /></span>
        <span className="grow" style={{ minWidth: 0 }}>
          <b className="ellipsis" style={{ display: 'block' }}>{r.name}</b>
          <span className="muted small">{momentOf(r.moment).label} · {daysLabel(r.days)} · {(r.steps || []).length} étape{(r.steps || []).length > 1 ? 's' : ''}</span>
        </span>
        <span className="stack" style={{ alignItems: 'flex-end', gap: 3 }}>
          {planned && pr.total > 0 && <b className="small">{pr.done}/{pr.total}</b>}
          {st > 1 && <span className="streak"><Icon name={FLAME} size={12} />{st} j</span>}
        </span>
        {planned && pr.total > 0 && <span className="routine-progress" aria-hidden="true"><i style={{ width: `${(pr.done / pr.total) * 100}%` }} /></span>}
      </a>
    );
  };

  return (
    <main className="screen" style={{ gap: 16 }}>
      <header className="between">
        <h1 style={{ fontSize: 34 }}>Routines</h1>
        <RubriqueGear id="routines" />
        <button className="q-fab"
          onClick={() => setSheet(tab === 'routines' ? { type: 'new' } : { type: 'product' })}><Icon name="plus" size={20} stroke={2.4} />{tab === 'routines' ? 'Routine' : 'Produit'}</button>
      </header>
      <div className="segmented" role="tablist" aria-label="Routines ou produits">
        <button role="tab" aria-selected={tab === 'routines'} onClick={() => setTab('routines')}>Routines</button>
        <button role="tab" aria-selected={tab === 'produits'} onClick={() => setTab('produits')}>Produits{products.length ? ` · ${products.length}` : ''}</button>
      </div>

      {tab === 'routines' && (
        <>
          {todays.length > 0 && (
            <section className="pop routine-hero" style={{ background: 'radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, #FCCCDC 55%, #C76B86 100%)', color: '#1A1214' }}>
              <Grain blend="multiply" />
              <span className="caps" style={{ color: '#1A1214', opacity: 0.7 }}>Aujourd’hui</span>
              <b className="big-money" style={{ fontSize: 34 }}>{doneCount} / {todays.length}</b>
              <span className="small">{doneCount === todays.length ? 'Toutes tes routines du jour sont faites.' : todays.length > 1 ? 'routines du jour terminées' : 'routine du jour terminée'}</span>
            </section>
          )}
          {expiring.length > 0 && (
            <button className="plan-alert compact" onClick={() => setTab('produits')}>
              <b><Icon name="M12 8v5M12 16h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={16} />
                {expiring.map((p) => `${p.name} : ${expiryInfo(p).text.toLowerCase()}`).join(' · ')}</b>
            </button>
          )}
          {restock.some((p) => p.restock) && (
            <button className="plan-alert compact restock-alert" onClick={openRestock}>
              <b><Icon name="M3 4h2l2.4 11.2a2 2 0 0 0 2 1.6h7.7a2 2 0 0 0 2-1.5L21 8H6M10 21h.01M17 21h.01" size={16} />
                À racheter : {restock.filter((p) => p.restock).length} produit{restock.filter((p) => p.restock).length > 1 ? 's' : ''}
                {priceTotal(restock.filter((p) => p.restock)).total > 0 && ` · ${euro(priceTotal(restock.filter((p) => p.restock)).total)}`}</b>
            </button>
          )}
          {MOMENTS.map((m) => {
            const list = todays.filter((r) => r.moment === m.id);
            if (!list.length) return null;
            return (
              <section key={m.id} className="stack" style={{ gap: 8 }}>
                <h2 className="caps row" style={{ gap: 6 }}><Icon name={m.icon} size={15} />{m.label}</h2>
                {list.map((r) => <Card key={r.id} r={r} />)}
              </section>
            );
          })}
          {others.length > 0 && (
            <section className="stack" style={{ gap: 8 }}>
              <h2 className="caps">Pas prévues aujourd’hui</h2>
              {others.map((r) => <Card key={r.id} r={r} />)}
            </section>
          )}
          {!routines.length && (
            <button className="empty list-empty" onClick={() => setSheet({ type: 'new' })}>
              <span className="add-circle" style={{ background: 'var(--pink)', color: 'var(--ink)' }}><Icon name="plus" size={22} stroke={2.2} /></span>
              Crée ta première routine : soin du visage, médicaments, ménage…
            </button>
          )}
        </>
      )}

      {tab === 'produits' && (
        <>
          {products.length > 0 && (
            <section className="price-summary" aria-label="Prix des produits">
              <div>
                <span className="caps">{kindFilter ? kindOf(kindFilter).label : 'Tous les produits'}</span>
                <b>{euro(all.total)}</b>
                <span className="muted small">{all.count} produit{all.count > 1 ? 's' : ''}{all.missing ? ` · ${all.missing} sans prix` : ''}</span>
              </div>
              <button className={restockOnly ? 'on' : ''} onClick={() => setRestockOnly(!restockOnly)} aria-pressed={restockOnly}>
                <span className="caps">À prévoir en rachats</span>
                <b>{euro(toBuy.total)}</b>
                <span className="small">{toBuy.count ? `${toBuy.count} produit${toBuy.count > 1 ? 's' : ''}${toBuy.missing ? ` · ${toBuy.missing} sans prix` : ''}` : 'Rien à racheter'}</span>
              </button>
            </section>
          )}
          <div className="chips" role="group" aria-label="Filtrer les produits">
            <button aria-pressed={!kindFilter && !restockOnly} onClick={() => { setKindFilter(''); setRestockOnly(false); }}>Tous</button>
            {restock.length > 0 && <button aria-pressed={restockOnly} onClick={() => setRestockOnly(!restockOnly)}>À racheter · {restock.length}</button>}
            {ROUTINE_KINDS.filter((k) => products.some((p) => p.kind === k.id)).map((k) => (
              <button key={k.id} aria-pressed={kindFilter === k.id} onClick={() => setKindFilter(kindFilter === k.id ? '' : k.id)}>{k.label}</button>
            ))}
          </div>
          <div className="product-grid">
            {shownProducts.map((p) => {
              const ex = expiryInfo(p);
              return (
                <button key={p.id} className="product-card" onClick={() => setSheet({ type: 'product', product: p })}>
                  <ProductThumb product={p} size={null} />
                  <span className="product-card-text">
                    <b className="ellipsis" style={{ display: 'block' }}>{p.name}</b>
                    <span className="muted small ellipsis" style={{ display: 'block' }}>{p.brand || kindOf(p.kind).one}</span>
                    {p.price != null && <b className="product-price">{euro(p.price)}</b>}
                    {p.restock && !p.restock_on && <span className="meta-chip restock">À racheter</span>}
                    {p.restock_on && <span className={'meta-chip' + (restockDue(p) ? ' restock' : '')}>{restockLabel(p)}</span>}
                    {ex && <span className={'meta-chip due ' + (ex.tone === 'late' ? 'late' : ex.tone === 'soon' ? 'today' : '')}>{ex.text}</span>}
                  </span>
                </button>
              );
            })}
          </div>
          {products.length > 0 && !shownProducts.length && <p className="empty">Rien à racheter pour l’instant.</p>}
          {!products.length && (
            <button className="empty list-empty" onClick={() => setSheet({ type: 'product' })}>
              <span className="add-circle" style={{ background: 'var(--pink)', color: 'var(--ink)' }}><Icon name="plus" size={22} stroke={2.2} /></span>
              Ajoute tes produits, avec une photo pour les reconnaître d’un coup d’œil.
            </button>
          )}
        </>
      )}

      {sheet?.type === 'new' && <NewRoutineSheet onClose={() => setSheet(null)} />}
      {sheet?.type === 'product' && <ProductSheet product={sheet.product || null} onClose={() => setSheet(null)} />}
    </main>
  );
}
