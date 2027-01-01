import { useEffect, useState } from 'react';
import { tileVars } from '../lib/colors.js';
import { useStore, insert, update, toast } from '../lib/store.js';
import { href } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { kindOf, momentOf, daysLabel, stepsOn, isPlannedOn, progress, streak, expiryInfo, ymd, DAYS, SIMPLE_ICON, euro, priceTotal, routineProducts } from '../lib/routines.js';
import { BackButton, Icon, Grain } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import { ProductThumb } from './Routines.jsx';

const FLAME = 'M12 3c1 3 4 5 4 9a4 4 0 0 1-8 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 0-8z';
const mmss = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

/** Coche ou décoche une étape pour un jour donné */
export async function toggleStep(routine, stepId, date, logs) {
  haptic();
  const log = logs.find((l) => l.routine_id === routine.id && l.date === date);
  if (!log) return insert('routine_logs', { routine_id: routine.id, date, done: [stepId] });
  const done = log.done.includes(stepId) ? log.done.filter((x) => x !== stepId) : [...log.done, stepId];
  return update('routine_logs', log.id, { done });
}

/** Détail d'une étape : grande photo du produit, modalités, notes */
function StepSheet({ step, n, product, onClose }) {
  const ex = expiryInfo(product);
  return (
    <Sheet title={step.title} onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <span className="muted small">Étape {n}</span>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        {product?.photo && <img src={product.photo} alt={product.name} className="step-photo" />}
        <h2 style={{ margin: 0, fontSize: 22 }}>{step.title}</h2>
        {product && <span className="muted">{[product.name !== step.title && product.name, product.brand].filter(Boolean).join(' · ')}</span>}
        {step.how && <p className="step-how-big">{step.how}</p>}
        {step.wait > 0 && <span className="meta-chip"><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={12} />{step.simple ? 'Durée' : 'Temps de pose'} : {step.wait} min</span>}
        {step.days?.length > 0 && <span className="muted small">Seulement : {step.days.map((d) => DAYS[d - 1].label).join(', ')}</span>}
        {step.note && <p className="muted" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{step.note}</p>}
        {product?.notes && <p className="muted small" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{product.notes}</p>}
        {product?.price != null && <span className="muted small">Prix : {euro(product.price)}{product.restock ? ' · à racheter' : ''}</span>}
        {product?.opened_on && <span className="muted small">Ouvert le {new Date(product.opened_on + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
        {ex && <span className={'small ' + (ex.tone ? 'minus' : 'muted')}>{ex.text}</span>}
      </div>
    </Sheet>
  );
}

/** Une routine, simplement sous forme de liste à cocher pour aujourd'hui */
export default function RoutineView({ id }) {
  const routine = useStore((s) => s.routines.find((r) => r.id === id));
  const products = useStore((s) => s.routine_products);
  const logs = useStore((s) => s.routine_logs);
  const [open, setOpen] = useState(null);
  const [timers, setTimers] = useState({}); // id d'étape → fin (ms)
  const [, tick] = useState(0);
  const today = ymd();

  const running = Object.keys(timers).length > 0;
  useEffect(() => {
    if (!running) return undefined;
    const t = setInterval(() => {
      tick((n) => n + 1);
      setTimers((cur) => {
        const next = { ...cur };
        for (const [k, end] of Object.entries(cur)) {
          if (Date.now() >= end) {
            delete next[k];
            haptic();
            try { navigator.vibrate?.([200, 100, 200]); } catch { /* */ }
            const st = routine?.steps.find((s) => s.id === k);
            toast(`Temps de pose terminé${st ? ` : ${st.title}` : ''}.`);
          }
        }
        return next;
      });
    }, 1000);
    return () => clearInterval(t);
  }, [running]); // eslint-disable-line

  if (!routine) {
    return <main className="screen no-tabs"><header className="row"><BackButton to="/routines" /></header><p className="empty">Cette routine n’existe plus.</p></main>;
  }
  const k = kindOf(routine.kind);
  const ink = inkFor(routine.color);
  const log = logs.find((l) => l.routine_id === routine.id && l.date === today);
  const todaySteps = stepsOn(routine);
  const otherSteps = (routine.steps || []).filter((s) => !todaySteps.includes(s));
  const pr = progress(routine, log);
  const st = streak(routine, logs);
  const planned = isPlannedOn(routine);
  const productOf = (s) => (s.simple ? null : products.find((p) => p.id === s.product_id));
  const used = routineProducts(routine, products);
  const cost = priceTotal(used);

  async function setAll(done) {
    haptic();
    const ids = done ? todaySteps.map((s) => s.id) : [];
    if (log) await update('routine_logs', log.id, { done: ids });
    else if (done) await insert('routine_logs', { routine_id: routine.id, date: today, done: ids });
  }

  const Step = ({ s, n, dim }) => {
    const product = productOf(s);
    const done = log?.done?.includes(s.id);
    const end = timers[s.id];
    const left = end ? Math.max(0, Math.round((end - Date.now()) / 1000)) : 0;
    const ex = expiryInfo(product);
    return (
      <li className={'routine-step' + (done ? ' done' : '') + (dim ? ' dim' : '') + (s.simple ? ' simple' : '')}>
        <span className="step-n" aria-hidden="true">{n}</span>
        <button className="step-thumb" onClick={() => setOpen({ s, n })} aria-label={`Détails de ${s.title}`}>
          {s.simple
            ? <span className="simple-ico" aria-hidden="true"><Icon name={SIMPLE_ICON} size={18} /></span>
            : <ProductThumb product={product} kind={routine.kind} size={52} />}
        </button>
        <button className="step-main" onClick={() => setOpen({ s, n })}>
          <b>{s.title}</b>
          {product && (product.brand || product.name !== s.title) && <span className="muted small">{[product.name !== s.title && product.name, product.brand].filter(Boolean).join(' · ')}</span>}
          {s.how && <span className="step-how">{s.how}</span>}
          {(s.note || ex?.tone) && <span className="small" style={{ color: ex?.tone ? '#F2A7B5' : 'var(--muted)' }}>{ex?.tone ? ex.text : s.note}</span>}
        </button>
        <span className="step-side">
          {!dim && (
            <input type="checkbox" checked={!!done} aria-label={`${done ? 'Décocher' : 'Cocher'} ${s.title}`}
              onChange={() => toggleStep(routine, s.id, today, logs)} style={{ accentColor: routine.color }} />
          )}
          {s.wait > 0 && !dim && (
            <button className={'wait-btn' + (end ? ' on' : '')} onClick={() => setTimers((t) => { const n2 = { ...t }; if (n2[s.id]) delete n2[s.id]; else n2[s.id] = Date.now() + s.wait * 60000; return n2; })}
              aria-label={end ? `Arrêter le minuteur de ${s.title}` : `Lancer ${s.wait} minutes${s.simple ? '' : ' de pose'}`}>
              <Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={12} />{end ? mmss(left) : `${s.wait} min`}
            </button>
          )}
        </span>
      </li>
    );
  };

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="between">
        <BackButton to="/routines" />
        <a className="btn" href={href('/routine/' + routine.id + '/modifier')}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={18} />Modifier</a>
      </header>

      <section className="pop routine-hero" style={{ background: `radial-gradient(130% 150% at 100% 0%, #E4DDD3 0%, ${routine.color} 62%)`, color: ink, ...tileVars(routine.color)}}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        <span className="caps" style={{ color: 'inherit', opacity: 0.75 }}>{k.label} · {momentOf(routine.moment).label} · {daysLabel(routine.days)}</span>
        <h1 style={{ fontSize: 30, margin: '4px 0 6px', overflowWrap: 'anywhere' }}>{routine.name}</h1>
        <div className="routine-hero-foot">
          {planned && pr.total > 0
            ? <span className="small"><b>{pr.done}/{pr.total}</b> {pr.complete ? '· terminée pour aujourd’hui' : 'étapes faites aujourd’hui'}</span>
            : <span className="small">Pas prévue aujourd’hui</span>}
          {st > 0 && <span className="streak dark"><Icon name={FLAME} size={13} />{st} jour{st > 1 ? 's' : ''} d’affilée</span>}
        </div>
        {planned && pr.total > 0 && <span className="routine-progress in-hero" aria-hidden="true"><i style={{ width: `${(pr.done / pr.total) * 100}%`, background: ink }} /></span>}
      </section>

      {used.length > 0 && (
        <a className="routine-cost" href={href('/routines?onglet=produits')}>
          <span className="muted small">{used.length} produit{used.length > 1 ? 's' : ''} dans cette routine{cost.missing ? ` · ${cost.missing} sans prix` : ''}</span>
          <b>{cost.total > 0 ? euro(cost.total) : 'Prix non renseignés'}</b>
        </a>
      )}

      {routine.notes && <p className="muted" style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{routine.notes}</p>}

      {todaySteps.length > 0 ? (
        <ol className="routine-steps">
          {todaySteps.map((s, i) => <Step key={s.id} s={s} n={i + 1} dim={!planned} />)}
        </ol>
      ) : (
        <a className="empty list-empty" href={href('/routine/' + routine.id + '/modifier')}>Aucune étape pour l’instant : ajoute les produits et leur ordre.</a>
      )}

      {planned && todaySteps.length > 1 && (
        <button className="btn block" onClick={() => setAll(!pr.complete)}>{pr.complete ? 'Tout décocher' : 'Tout cocher'}</button>
      )}

      {otherSteps.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <h2 className="caps">Les autres jours</h2>
          <ol className="routine-steps">
            {otherSteps.map((s) => <Step key={s.id} s={{ ...s, note: s.note || `Seulement : ${s.days.map((d) => DAYS[d - 1].label).join(', ')}` }} n="·" dim />)}
          </ol>
        </section>
      )}

      {open && <StepSheet step={open.s} n={open.n} product={productOf(open.s)} onClose={() => setOpen(null)} />}
    </main>
  );
}
