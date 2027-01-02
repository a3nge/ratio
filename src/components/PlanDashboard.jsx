/* Ratio — suivi du plan validé : où j'en suis, bloc par bloc et ligne par ligne, et attribution des dépenses. */
import { useMemo, useState } from 'react';
import { toast } from '../lib/store.js';
import { money, bankCat, ymdOf, accountName } from '../lib/bank.js';
import { PLAN_COLORS, OTHER_COLOR, lineStatus, dayBudget } from '../lib/monthPlan.js';
import { assignTx, setLineDone } from '../lib/bankData.js';
import { haptic } from '../lib/haptics.js';
import { href } from '../lib/router.js';
import { Icon, Grain, Toggle } from './ui.jsx';
import Sheet from './Sheet.jsx';
import { isPJ } from '../lib/design.js';
import { usePrefs } from '../lib/prefs.js';

const eur = (n) => money(n, 'EUR', true);
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dayLabel = (iso) => { const [, m, d] = iso.split('-').map(Number); return `${d === 1 ? '1er' : d} ${MOIS_COURT[m - 1]}`; };
const ALERT = 'M12 8v5M12 16h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z';
const CHECK = 'M5 12l5 5L20 7';

export const STATES = {
  paid: { label: 'Payée', icon: CHECK },
  done: { label: 'Terminée', icon: CHECK },
  partial: { label: 'En cours', icon: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z' },
  todo: { label: 'À venir', icon: '' },
  over: { label: 'Dépassée', icon: 'M12 7v6M12 17h.01' },
};

/** Où est rangée une dépense, en mots */
export function targetLabel(data, w) {
  if (w?.how === 'regul') return 'Régularisation · hors plan';
  if (!w || (!w.block && !w.item)) return 'Vie courante';
  const b = data.blocks.find((x) => x.id === w.block);
  const it = b?.items.find((x) => x.id === w.item);
  return it ? it.label : b ? b.title : 'Vie courante';
}

/**
 * Barre d'un bloc : dépensé (plein), dépassement (rouge), encore attendu (hachuré), trait du budget.
 * L'échelle est le plus grand du budget et de dépensé + attendu.
 */
function PlanBar({ spent, expected = 0, budget, color, marker = null, label }) {
  const den = Math.max(budget, spent + expected, 1);
  const inBudget = Math.min(spent, budget);
  const over = Math.max(0, spent - budget);
  return (
    <span className="plan-bar" role="img" aria-label={label}>
      <i className="seg" style={{ width: `${(inBudget / den) * 100}%`, background: color }} />
      {over > 0 && <i className="seg over" style={{ width: `${(over / den) * 100}%` }} />}
      {expected > 0 && <i className="seg hatch" style={{ width: `${(expected / den) * 100}%`, '--c': color }} />}
      {den > budget && budget > 0 && <em className="budget-mark" style={{ left: `${(budget / den) * 100}%` }} />}
      {marker != null && <em className="today-mark" style={{ left: `${Math.min(100, marker * 100)}%` }} />}
    </span>
  );
}

/* ---------- Attribuer une dépense à une ligne du plan ---------- */
export function AssignSheet({ plan, actual, colors, tx, onClose }) {
  const data = plan.data;
  const w = actual.where[tx.id];
  const manual = data.assign?.[tx.id] || (w && w.how === 'manual');
  const current = w?.how === 'regul' ? 'regul' : w?.how === 'vie' ? 'vie' : w?.item || (w?.block ? 'block:' + w.block : 'vie');
  const hypos = data.blocks.flatMap((b) => b.items.filter((it) => it.source === 'hypo').map((it) => ({ it, b })));
  const inOther = current !== 'vie' && current !== 'regul' && !hypos.some((h) => h.it.id === current);
  const [showAll, setShowAll] = useState(inOther || !hypos.length);
  const opt = (it, b, withBlock = true) => {
    const st = lineStatus(it, actual);
    const on = current === it.id;
    return (
      <button key={it.id} role="radio" aria-checked={on} className={'assign-opt' + (on ? ' on' : '') + (st.state === 'paid' || st.state === 'done' ? ' soft' : '')} onClick={() => pick(it.id, it.label)}>
        <span className="radio" aria-hidden="true" />
        {withBlock && <span className="dot" style={{ background: colors[b.id] }} aria-hidden="true" />}
        <span className="grow ellipsis">{it.label}</span>
        <span className="muted small" style={{ whiteSpace: 'nowrap' }}>
          {st.state === 'todo' ? eur(it.amount) : st.state === 'partial' ? `reste ${eur(st.left)}` : `${eur(st.got)} / ${eur(it.amount)}`}
        </span>
      </button>
    );
  };
  const pick = async (to, text) => {
    haptic();
    await assignTx(plan, tx, to);
    toast(to ? `Rangée dans « ${text} ».` : 'Rangement automatique rétabli.');
    onClose();
  };
  return (
    <Sheet title="Attribuer la dépense" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Attribuer</b>
          <span style={{ width: 60 }} />
        </div>
        <div className="assign-tx">
          <span className="cat-ico lg" aria-hidden="true"><Icon name={bankCat(tx.category).icon} size={17} /></span>
          <span className="grow" style={{ minWidth: 0 }}>
            <b className="ellipsis" style={{ display: 'block' }}>{tx.label}</b>
            <span className="muted small">{dayLabel(tx.booking_date)}{tx.status === 'PDNG' ? ' · à venir' : ''}</span>
          </span>
          <b className="tx-amount">{eur(-tx.amount)}</b>
        </div>
        <p className="muted small" style={{ margin: 0 }}>À quelle ligne de ton plan correspond cette dépense ?</p>
        {hypos.length > 0 && (
          <section className="assign-group">
            <h3 className="caps" style={{ margin: '0 0 6px' }}>Hypothèses du plan</h3>
            <div className="card-rows" role="radiogroup" aria-label="Hypothèses du plan">{hypos.map(({ it, b }) => opt(it, b))}</div>
          </section>
        )}
        <div className="card-rows" role="radiogroup" aria-label="Vie courante">
          <button role="radio" aria-checked={current === 'vie'} className={'assign-opt' + (current === 'vie' ? ' on' : '')} onClick={() => pick('vie', 'Vie courante')}>
            <span className="radio" aria-hidden="true" />
            <span className="dot" style={{ background: PLAN_COLORS.reste }} aria-hidden="true" />
            <span className="grow">Vie courante <span className="muted small">· prise sur le reste à vivre</span></span>
          </button>
        </div>
        <div className="card-rows" role="radiogroup" aria-label="Régularisation">
          <button role="radio" aria-checked={current === 'regul'} className={'assign-opt' + (current === 'regul' ? ' on' : '')} onClick={() => pick('regul', 'Régularisation')}>
            <span className="radio" aria-hidden="true" />
            <span className="dot" style={{ background: OTHER_COLOR }} aria-hidden="true" />
            <span className="grow">Régularisation <span className="muted small">· hors plan, reste du mois précédent</span></span>
          </button>
        </div>
        {!showAll ? (
          <button className="btn block" onClick={() => setShowAll(true)}>Autres lignes et blocs (charges habituelles…)</button>
        ) : data.blocks.map((b) => (
          <section key={b.id} className="assign-group">
            <h3 className="caps row" style={{ gap: 6, margin: '0 0 6px' }}><span className="dot" style={{ background: colors[b.id] }} aria-hidden="true" />{b.title}</h3>
            <div className="card-rows" role="radiogroup" aria-label={b.title}>
              {b.items.filter((it) => it.source !== 'hypo').map((it) => opt(it, b, false))}
              <button role="radio" aria-checked={current === 'block:' + b.id} className={'assign-opt soft' + (current === 'block:' + b.id ? ' on' : '')} onClick={() => pick('block:' + b.id, b.title)}>
                <span className="radio" aria-hidden="true" />
                <span className="grow ellipsis">Le bloc, sans ligne précise</span>
              </button>
            </div>
          </section>
        ))}
        {manual && <button className="link" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={() => pick(null)}>Revenir au rangement automatique</button>}
      </div>
    </Sheet>
  );
}

/* ---------- Une ligne du plan : dépenses attribuées, en ajouter, la clore ---------- */
function LineSheet({ plan, actual, colors, line, blockId, onClose }) {
  const [adding, setAdding] = useState(false);
  const st = lineStatus(line, actual);
  const linked = actual.itemTxs[line.id] || [];
  const candidates = actual.expenses.filter((t) => actual.where[t.id]?.item !== line.id)
    .sort((a, b) => Math.abs(-a.amount - (st.left || line.amount)) - Math.abs(-b.amount - (st.left || line.amount)) || b.booking_date.localeCompare(a.booking_date))
    .slice(0, 12);
  const color = colors[blockId];
  return (
    <Sheet title={line.label} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <span className="muted small">{plan.data.blocks.find((b) => b.id === blockId)?.title} · {line.source === 'reel' ? 'habituel' : 'hypothèse'}</span>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>{line.label}</h2>
          <span><b style={{ fontSize: 20 }}>{eur(st.got)}</b> <span className="muted">sur {eur(line.amount)} prévus</span></span>
          <PlanBar spent={st.got} budget={Number(line.amount)} color={color} label={`${eur(st.got)} sur ${eur(line.amount)}`} />
          <span className={'small ' + (st.state === 'over' ? 'minus' : 'muted')}>
            {st.state === 'over' ? `Dépassée de ${eur(st.got - line.amount)}` : st.state === 'todo' ? 'Aucune dépense attribuée pour l’instant.' : st.state === 'partial' ? `Encore ${eur(st.left)} attendus.` : STATES[st.state].label + '.'}
          </span>
        </div>
        {linked.length > 0 && (
          <section className="stack" style={{ gap: 6 }}>
            <h3 className="caps" style={{ margin: 0 }}>Dépenses attribuées</h3>
            <div className="card-rows">
              {linked.map((t) => (
                <div key={t.id} className="item-row" style={{ gap: 10 }}>
                  <a className="grow" style={{ minWidth: 0, color: 'inherit' }} href={href('/operation/' + t.id)}>
                    <b className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{t.label}</b>
                    <span className="muted small">{dayLabel(t.booking_date)}{actual.where[t.id]?.how === 'ref' ? ' · reconnue automatiquement' : ''}</span>
                  </a>
                  <b className="tx-amount">{eur(-t.amount)}</b>
                  <button className="link" style={{ color: 'var(--muted)' }} aria-label={`Retirer ${t.label} de cette ligne`}
                    onClick={() => { haptic(); assignTx(plan, t, actual.where[t.id]?.how === 'manual' && !line.ref ? null : 'vie'); }}>Retirer</button>
                </div>
              ))}
            </div>
          </section>
        )}
        {adding ? (
          <section className="stack" style={{ gap: 6 }}>
            <div className="between"><h3 className="caps" style={{ margin: 0 }}>Choisir une dépense</h3><button type="button" className="q-x" aria-label="Fermer" onClick={() => setAdding(false)}><Icon name="close" size={18} /></button></div>
            <div className="card-rows">
              {candidates.map((t) => (
                <button key={t.id} className="item-row assign-opt" onClick={() => { haptic(); assignTx(plan, t, line.id); toast(`« ${t.label} » rangée dans « ${line.label} ».`); setAdding(false); }}>
                  <span className="grow" style={{ minWidth: 0 }}>
                    <b className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{t.label}</b>
                    <span className="muted small ellipsis" style={{ display: 'block' }}>{dayLabel(t.booking_date)} · {targetLabel(plan.data, actual.where[t.id])}</span>
                  </span>
                  <b className="tx-amount">{eur(-t.amount)}</b>
                </button>
              ))}
              {!candidates.length && <p className="muted small" style={{ margin: 0, padding: 12 }}>Aucune dépense sur la période.</p>}
            </div>
          </section>
        ) : (
          <button className="btn block" onClick={() => setAdding(true)}><Icon name="plus" size={18} stroke={2} />Attribuer une dépense</button>
        )}
        <Toggle label="Ligne terminée : plus rien n’est attendu" checked={!!line.done} onChange={(v) => { haptic(); setLineDone(plan, line.id, v); }} />
      </div>
    </Sheet>
  );
}

/** Une dépense à attribuer : où elle est rangée pour l'instant, valider d'un geste ou choisir */
export function SortRow({ t, data, where, colors, onAssign, onConfirm }) {
  const w = where[t.id];
  const color = w?.block ? colors[w.block] : PLAN_COLORS.reste;
  return (
    <div className="sort-row">
      <a className="grow" style={{ minWidth: 0, color: 'inherit' }} href={href('/operation/' + t.id)}>
        <b className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{t.label}</b>
        <span className="muted small ellipsis" style={{ display: 'block' }}>
          {dayLabel(t.booking_date)} · <span className="dot" style={{ background: color, width: 7, height: 7 }} aria-hidden="true" /> {targetLabel(data, w)}
        </span>
      </a>
      <b className="tx-amount">{eur(-t.amount)}</b>
      <span className="sort-actions">
        <button className="icon-btn sm" aria-label={`Laisser « ${t.label} » dans ${targetLabel(data, w)}`} onClick={onConfirm}><Icon name={CHECK} size={16} stroke={2.4} /></button>
        <button className="btn sm" onClick={onAssign}>Attribuer</button>
      </span>
    </div>
  );
}

/* ---------- Rythme : dépenses de vie courante cumulées, face au plan ---------- */
function PaceChart({ b, period }) {
  const [hover, setHover] = useState(null);
  const W = 320, H = 132, PL = 6, PR = 6, PT = 14, PB = 20;
  const max = Math.max(b.planned, b.projected, b.cumul[b.cumul.length - 1] || 0, 1) * 1.08;
  const x = (i) => PL + (i / Math.max(1, b.N - 1)) * (W - PL - PR);
  const y = (v) => PT + (1 - v / max) * (H - PT - PB);
  const plan = (i) => b.base * (i + 1);
  const real = b.cumul.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const last = b.cumul.length - 1;
  const dateOf = (i) => { const d = new Date(period.start + 'T12:00:00'); d.setDate(d.getDate() + i); return dayLabel(ymdOf(d)); };
  const over = b.cumul[last] > plan(last) + 1;
  const pick = (e) => {
    const r = e.currentTarget.getBoundingClientRect();
    const i = Math.round(((e.clientX - r.left) / r.width * W - PL) / (W - PL - PR) * (b.N - 1));
    setHover(Math.max(0, Math.min(b.N - 1, i)));
  };
  const h = hover;
  return (
    <div className="pace-chart">
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Vie courante : ${eur(b.cumul[last] || 0)} dépensés, le plan en prévoyait ${eur(plan(last))} à ce jour`}
        onPointerMove={pick} onPointerDown={pick} onPointerLeave={() => setHover(null)}>
        {[0.5, 1].map((f) => <line key={f} x1={PL} x2={W - PR} y1={y(b.planned * f)} y2={y(b.planned * f)} className="pc-grid" />)}
        <line x1={x(0)} y1={y(b.base)} x2={x(b.N - 1)} y2={y(b.planned)} className="pc-plan" />
        {last < b.N - 1 && <line x1={x(last)} y1={y(b.cumul[last] || 0)} x2={x(b.N - 1)} y2={y(b.projected)} className={'pc-proj' + (b.endLeft < 0 ? ' bad' : '')} />}
        <path d={real} className={'pc-real' + (over ? ' over' : '')} />
        <line x1={x(last)} x2={x(last)} y1={PT - 6} y2={H - PB} className="pc-today" />
        <circle cx={x(last)} cy={y(b.cumul[last] || 0)} r="4" className={'pc-dot' + (over ? ' over' : '')} />
        <text x={x(last)} y={H - 6} textAnchor={last > b.N * 0.8 ? 'end' : 'middle'} className="pc-label">aujourd’hui</text>
        <text x={W - PR} y={y(b.planned) - 5} textAnchor="end" className="pc-label">plan {eur(b.planned)}</text>
        {h != null && (
          <g>
            <line x1={x(h)} x2={x(h)} y1={PT} y2={H - PB} className="pc-cross" />
            {h <= last && <circle cx={x(h)} cy={y(b.cumul[h])} r="3.5" className="pc-dot" />}
          </g>
        )}
      </svg>
      <div className="pc-legend small">
        {h != null ? (
          <span><b>{dateOf(h)}</b> · {h <= last ? `${eur(b.cumul[h])} dépensés` : 'à venir'} · plan {eur(plan(h))}</span>
        ) : (
          <>
            <span><i className="sw real" />Dépensé</span>
            <span><i className="sw plan" />Plan</span>
            {last < b.N - 1 && <span><i className="sw proj" />À ce rythme</span>}
          </>
        )}
      </div>
    </div>
  );
}

/** Verdict du jour : combien dépenser aujourd'hui, et où j'en suis par rapport au plan */
export function TodayCard({ b, period }) {
  const V = {
    ok: { tone: 'ok', title: <>Tu peux dépenser jusqu’à <b>{eur(Math.max(0, b.todayLeft))}</b> aujourd’hui</>, icon: 'M5 12l5 5L20 7' },
    careful: { tone: 'careful', title: <>Doucement : <b>{eur(Math.max(0, b.todayLeft))}</b> au plus aujourd’hui</>, icon: 'M12 8v5M12 16h.01' },
    spent: { tone: 'stop', title: <>Budget du jour atteint (<b>{eur(b.spentToday)}</b> sur {eur(b.perDay)}) : évite d’autres dépenses aujourd’hui</>, icon: 'M6 6l12 12M18 6L6 18' },
    stop: { tone: 'stop', title: <>Évite toute dépense : ton reste à vivre est épuisé</>, icon: 'M6 6l12 12M18 6L6 18' },
  }[b.level];
  const behind = -b.ahead;
  const catchUp = b.D > 1 ? Math.max(0, b.available) / b.D : 0;
  return (
    <section className={'today-card ' + V.tone} aria-label="Budget du jour">
      <div className="today-head">
        <span className="today-ico" aria-hidden="true"><Icon name={V.icon} size={18} stroke={2.6} /></span>
        <p className="today-title">{V.title}</p>
      </div>
      <div className="today-facts">
        <div><span className="muted small">Dépensé aujourd’hui</span><b>{eur(b.spentToday)}</b></div>
        <div><span className="muted small">Budget du jour</span><b>{eur(b.perDay)}</b></div>
        <div><span className="muted small">Plan de base</span><b>{eur(b.base)} / jour</b></div>
      </div>
      <p className="today-pace small">
        {Math.abs(b.ahead) < Math.max(5, b.base * 0.25)
          ? <>Tu es <b>dans le rythme prévu</b>.</>
          : b.ahead > 0
            ? <>Tu as <b>{eur(b.ahead)} d’avance</b> sur ton plan : ce que tu n’as pas dépensé les jours passés est réparti sur les {b.D} jours qui restent.</>
            : <>Tu as <b>{eur(behind)} de retard</b> sur ton plan. Pour te rattraper : <b>{eur(catchUp)} par jour</b> pendant les {b.D} derniers jours.</>}
        {b.fromLife > 0.5 && <> Un bloc dépassé prend déjà {eur(b.fromLife)} sur ton reste à vivre.</>}
      </p>
      <PaceChart b={b} period={period} />
      {b.idx < b.N - 1 && (
        <p className={'small today-proj' + (b.endLeft < 0 ? ' bad' : '')}>
          {b.endLeft >= 0 ? <>À ce rythme, il te restera environ <b>{eur(b.endLeft)}</b> le {dayLabel(period.end)}</> : <>À ce rythme, il manquera environ <b>{eur(-b.endLeft)}</b> le {dayLabel(period.end)}</>}
        </p>
      )}
    </section>
  );
}

/** Et si je ne dépense rien d'ici là ? Budget de demain, ou d'un jour choisi */
const addDaysIso = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return ymdOf(d); };
export function AheadCard({ b, period }) {
  const today = ymdOf(new Date());
  const tomorrow = addDaysIso(today, 1);
  const [target, setTarget] = useState(() => { try { const v = localStorage.getItem('ratio-jour-cible'); return v && v > today && v <= period.end ? v : tomorrow; } catch { return tomorrow; } });
  const choose = (v) => { setTarget(v); try { localStorage.setItem('ratio-jour-cible', v); } catch { /* rien */ } };
  const left = Math.max(0, b.available);                     // ce qui reste, dépenses d'aujourd'hui déduites
  const DAY = 86400000;
  const daysUntil = Math.round((Date.parse(target + 'T12:00:00') - Date.parse(today + 'T12:00:00')) / DAY);
  const fromTarget = b.D - daysUntil;                         // jours de la période à partir du jour choisi (compris)
  const lastDay = b.D <= 1;
  const valid = !lastDay && target > today && target <= period.end;
  // Ce que tu mets de côté d'ici là (le reste d'aujourd'hui + chaque jour sauté) s'ajoute au budget du jour choisi.
  // Ensuite, le budget par jour reste le même qu'aujourd'hui : rien n'est pris sur les jours suivants.
  const lump = valid ? Math.max(0, left - b.perDay * (fromTarget - 1)) : 0;
  const isTomorrow = target === tomorrow;
  const nothing = b.spentToday > 0.5 ? 'plus rien aujourd’hui' : 'rien aujourd’hui';
  const sat = (() => { const d = new Date(today + 'T12:00:00'); const k = (6 - d.getDay() + 7) % 7 || 7; return addDaysIso(today, k); })();
  const options = [
    { v: tomorrow, l: 'Demain' },
    { v: addDaysIso(today, 2), l: 'Après-demain' },
    { v: sat, l: 'Samedi' },
  ].filter((o, i, a) => o.v <= period.end && a.findIndex((x) => x.v === o.v) === i);
  if (lastDay) {
    return (
      <section className="today-card ahead-card" aria-label="Si tu ne dépenses rien">
        <p className="today-title">C’est le dernier jour de la période : il reste <b>{eur(left)}</b> pour aujourd’hui.</p>
      </section>
    );
  }
  return (
    <section className="today-card ahead-card" aria-label="Si tu ne dépenses rien d’ici là">
      <div className="today-head">
        <span className="today-ico" aria-hidden="true"><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={18} stroke={2.4} /></span>
        <p className="today-title">
          {lump <= 0.5
            ? <>Rien à mettre de côté pour l’instant : ton reste à vivre est épuisé</>
            : isTomorrow
              ? <>Si tu ne dépenses {nothing}, tu pourras dépenser <b>{eur(lump)}</b> demain</>
              : <>Si tu ne dépenses rien avant le {dayLabel(target)}, tu pourras dépenser <b>{eur(lump)}</b> ce jour-là</>}
        </p>
      </div>
      {lump > 0.5 && (
        <p className="small muted" style={{ margin: 0 }}>
          Sans rien prendre sur la suite : ton budget reste de {eur(b.perDay)} par jour jusqu’au {dayLabel(period.end)}
        </p>
      )}
      <div className="stack" style={{ gap: 6 }}>
        <span className="field-label">Je ne prévois rien avant…</span>
        <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {options.map((o) => <button key={o.v} aria-pressed={target === o.v} onClick={() => choose(o.v)}>{o.l}</button>)}
          <label className="date-chip" aria-pressed={!options.some((o) => o.v === target)}>
            <Icon name="calendar" size={14} />
            {options.some((o) => o.v === target) ? 'Autre jour' : dayLabel(target)}
            <input type="date" min={tomorrow} max={period.end} value={target} onChange={(e) => e.target.value && choose(e.target.value)} aria-label="Choisir le jour" />
          </label>
        </div>
      </div>
    </section>
  );
}

/* ---------- Tableau de bord du plan validé ---------- */
export default function PlanDashboard({ cur, account = null, onEditPlan, onSeeAll, onDay }) {
  const { plan, period, actual, alerts, colors } = cur;
  const data = plan.data;
  const [open, setOpen] = useState(() => new Set(alerts.rows.filter((r) => r.over > 0.5).map((r) => r.id)));
  const [sheet, setSheet] = useState(null);
  const today = ymdOf(new Date());
  const daysLeft = Math.max(1, Math.round((Date.parse(period.end) - Date.parse(today)) / 86400000) + 1);
  const life = alerts.life;
  const budget = dayBudget(alerts, actual, period);
  const perDay = budget.perDay; // même calcul que le budget du jour (dépenses du jour comprises)
  const lifeRatio = life.planned > 0 ? life.spent / life.planned : 0;
  const toSort = useMemo(() => [...actual.toSort].sort((a, b) => b.booking_date.localeCompare(a.booking_date)), [actual]);
  const confirm = (t) => { haptic(); const w = actual.where[t.id]; assignTx(plan, t, w?.block ? 'block:' + w.block : 'vie'); };
  const toggle = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const toneText = life.tone === 'over' ? 'Reste à vivre dépassé' : life.tone === 'fast' ? 'Un peu plus vite que prévu à ce stade' : 'Dans le rythme prévu';
  const [, mm] = plan.month.split('-').map(Number);
  const pjD = isPJ(usePrefs());

  return (
    <div className="stack" style={{ gap: 16 }}>
      <section className="pop dash-hero" style={{ background: 'radial-gradient(130% 150% at 100% 0%, #E4DDD3 0%, #FCCCDC 50%, #E8A3B8 100%)', color: '#1A1214' }}>
        <Grain blend="multiply" />
        {pjD
          ? <span className="caps dash-cap">Reste à vivre · jusqu’au {dayLabel(period.end)}{account && <small>{accountName(account)}</small>}</span>
          : <span className="caps" style={{ color: '#1A1214', opacity: 0.7 }}>Reste à vivre{account ? ` · ${accountName(account)}` : ''} · jusqu’au {dayLabel(period.end)}</span>}
        <b className="big-money">{eur(life.left)}</b>
        <span className="small">{life.left > 0 ? <>≈ <b>{eur(perDay)}</b> par jour pendant {daysLeft} jour{daysLeft > 1 ? 's' : ''}</> : `Dépassé de ${eur(-life.left)}`}</span>
        <span className="hero-pace" role="img" aria-label={`${eur(life.spent)} dépensés sur ${eur(life.planned)} ; ${Math.round(alerts.elapsed * 100)} % de la période écoulée`}>
          <i style={{ width: `${Math.min(100, lifeRatio * 100)}%` }} />
          <em style={{ left: `${Math.min(100, alerts.elapsed * 100)}%` }} />
        </span>
        <span className="hero-foot small">
          <span>{pjD && life.planned <= 0 ? `${eur(life.spent)} dépensés · aucun budget prévu pour la vie courante` : `${eur(life.spent)} dépensés sur ${eur(life.planned)}`}</span>
          <span className={'pace-chip ' + life.tone}>{toneText}</span>
        </span>
      </section>

      <button className={'today-link ' + ({ ok: 'ok', careful: 'careful', spent: 'stop', stop: 'stop' }[budget.level])} onClick={onDay}>
        <span className="today-ico" aria-hidden="true"><Icon name={budget.level === 'ok' ? 'M5 12l5 5L20 7' : budget.level === 'careful' ? 'M12 8v5M12 16h.01' : 'M6 6l12 12M18 6L6 18'} size={16} stroke={2.6} /></span>
        <span className="grow" style={{ minWidth: 0 }}>
          <b style={{ display: 'block' }}>{budget.level === 'stop' ? 'Reste à vivre épuisé' : <>Encore {eur(Math.max(0, budget.todayLeft))} aujourd’hui</>}</b>
          <span className="muted small">Budget du jour, « Puis-je me le permettre ? » et remboursements</span>
        </span>
        <Icon name="right" size={16} />
      </button>

      {alerts.over.length > 0 && (
        <div className="plan-alert" role="alert">
          <b><Icon name={ALERT} size={16} />{alerts.over.map((o) => `${o.title} dépasse de ${eur(o.over)}`).join(' · ')}</b>
          <span>Pour garder ton reste à vivre, il faut trouver {eur(alerts.overTotal)} ailleurs :</span>
          <ul>{alerts.concessions.map((c) => <li key={c.title}>{c.fromLife ? `sur ton reste à vivre, qui passe à ${eur(alerts.leftAfter)}` : `${eur(c.amount)} de moins sur « ${c.title} »`}</li>)}</ul>
        </div>
      )}

      {toSort.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <div className="between">
            <h2 className="caps">À attribuer · {toSort.length}</h2>
            {toSort.length > 4 && <button className="link" onClick={onSeeAll}>Tout voir</button>}
          </div>
          <div className="view-card sort-card">
            <p className="muted small" style={{ margin: 0 }}>Range chaque dépense dans une ligne de ton plan, ou valide le rangement proposé avec ✓.</p>
            {toSort.slice(0, 4).map((t) => (
              <SortRow key={t.id} t={t} data={data} where={actual.where} colors={colors} onConfirm={() => confirm(t)} onAssign={() => setSheet({ type: 'assign', tx: t })} />
            ))}
          </div>
        </section>
      )}

      <section className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h2 className="caps">Mon plan de {MOIS[mm - 1]}</h2>
          <button className="link" onClick={onEditPlan}>Voir le plan</button>
        </div>
        <div className="plan-legend small muted" aria-hidden="true">
          <span><i className="sw" />Dépensé</span><span><i className="sw hatch" />Encore attendu</span><span><i className="sw mark" />Budget</span>
        </div>
        {alerts.rows.filter((r) => r.budget > 0 || r.spent > 0).map((r) => {
          const b = data.blocks.find((x) => x.id === r.id);
          const risk = r.over <= 0.5 ? Math.max(0, r.spent + r.expected - r.budget) : 0;
          const counts = { paid: 0, todo: 0 };
          for (const l of r.lines) if (l.state === 'paid' || l.state === 'done' || l.state === 'over') counts.paid++; else counts.todo++;
          const isOpen = open.has(r.id);
          return (
            <div key={r.id} className={'dash-block' + (r.over > 0.5 ? ' over' : '')} style={{ '--c': colors[r.id] }}>
              <button className="dash-block-head" onClick={() => toggle(r.id)} aria-expanded={isOpen}>
                <span className="row" style={{ gap: 8, minWidth: 0 }}>
                  <span className="dot" style={{ background: colors[r.id], width: 10, height: 10 }} aria-hidden="true" />
                  <b className="ellipsis">{r.title}</b>
                </span>
                <span className="small" style={{ whiteSpace: 'nowrap' }}><b>{eur(r.spent)}</b> <span className="muted">/ {eur(r.budget)}</span></span>
                <Icon name={isOpen ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} size={16} />
              </button>
              <PlanBar spent={r.spent} expected={r.expected} budget={r.budget} color={colors[r.id]}
                label={`${r.title} : ${eur(r.spent)} dépensés, ${eur(r.expected)} encore attendus, budget ${eur(r.budget)}`} />
              <span className="small dash-sub">
                <span className={r.over > 0.5 || risk > 0.5 ? 'warn' : ''}>
                  {r.over > 0.5 ? <><Icon name={ALERT} size={13} />Dépassé de {eur(r.over)}</>
                    : `${eur(Math.max(0, r.budget - r.spent))} restants${risk > 0.5 ? ` · risque de dépasser de ${eur(risk)}` : ''}`}
                </span>
                {b.items.length > 0 && <span className="muted">{counts.paid}/{b.items.length} réglée{b.items.length > 1 ? 's' : ''}</span>}
              </span>
              {isOpen && (
                <div className="dash-lines">
                  {r.lines.map((l) => {
                    const s = STATES[l.state];
                    return (
                      <button key={l.id} className={'dash-line ' + l.state} onClick={() => setSheet({ type: 'line', line: l, blockId: r.id })}>
                        <span className="state-ico" aria-label={s.label}>{s.icon && <Icon name={s.icon} size={12} stroke={2.6} />}</span>
                        <span className="grow" style={{ minWidth: 0 }}>
                          <span className="ellipsis" style={{ display: 'block' }}>{l.label}</span>
                          <span className="line-track" aria-hidden="true"><i style={{ width: `${Math.min(100, (l.got / (Number(l.amount) || 1)) * 100)}%` }} /></span>
                        </span>
                        <span className="small line-sum">
                          {l.state === 'todo' ? <span className="muted">{eur(l.amount)}</span> : <><b>{eur(l.got)}</b><span className="muted"> / {eur(l.amount)}</span></>}
                        </span>
                      </button>
                    );
                  })}
                  {r.loose > 0.5 && <span className="muted small loose">+ {eur(r.loose)} rangés par catégorie, hors lignes</span>}
                  {!r.lines.length && <span className="muted small loose">Pas de ligne dans ce bloc.</span>}
                </div>
              )}
            </div>
          );
        })}
        <div className={'dash-block life ' + life.tone} style={{ '--c': PLAN_COLORS.reste }}>
          <div className="dash-block-head static">
            <span className="row" style={{ gap: 8 }}><span className="dot" style={{ background: PLAN_COLORS.reste, width: 10, height: 10 }} aria-hidden="true" /><b>Vie courante</b></span>
            <span className="small"><b>{eur(life.spent)}</b> <span className="muted">/ {eur(life.planned)}</span></span>
          </div>
          <PlanBar spent={life.spent} budget={Math.max(0, life.planned)} color={PLAN_COLORS.reste} marker={alerts.elapsed}
            label={`Vie courante : ${eur(life.spent)} sur ${eur(life.planned)}`} />
          <span className="small dash-sub muted">Tout ce qui n’est dans aucun bloc. Le petit trait blanc marque aujourd’hui.</span>
        </div>
        <div className="between small dash-income">
          <span>Revenus reçus</span>
          <span><b className="plus">{eur(alerts.income.received)}</b> <span className="muted">/ {eur(alerts.income.planned)} prévus</span></span>
        </div>
        {actual.regul.txs.length > 0 && (
          <button className="between small dash-income regul-line" onClick={() => setSheet({ type: 'regul' })}>
            <span className="row" style={{ gap: 6 }}><span className="dot" style={{ background: OTHER_COLOR, width: 8, height: 8 }} aria-hidden="true" />Régularisation · hors plan</span>
            <span><b>{eur(actual.regul.out - actual.regul.in)}</b> <span className="muted">redistribués · {actual.regul.txs.length} op.</span></span>
          </button>
        )}
      </section>

      {sheet?.type === 'regul' && (
        <Sheet title="Régularisation" onClose={() => setSheet(null)}>
          <div className="stack" style={{ gap: 12 }}>
            <div className="between"><b>Régularisation</b><button type="button" className="q-x" aria-label="Fermer" onClick={() => setSheet(null)}><Icon name="close" size={18} /></button></div>
            <p className="muted small" style={{ margin: 0 }}>Le reste du mois précédent, redistribué vers tes autres comptes. Ces mouvements ne comptent ni dans tes blocs, ni dans ta vie courante.</p>
            <div className="card-rows">
              {actual.regul.txs.map((t) => (
                <div key={t.id} className="item-row" style={{ gap: 10 }}>
                  <a className="grow" style={{ minWidth: 0, color: 'inherit' }} href={href('/operation/' + t.id)}>
                    <b className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{t.label}</b>
                    <span className="muted small">{dayLabel(t.booking_date)}</span>
                  </a>
                  <b className={'tx-amount' + (t.amount > 0 ? ' plus' : '')}>{money(t.amount)}</b>
                  <button className="link" style={{ color: 'var(--muted)' }} onClick={() => setSheet({ type: 'assign', tx: t })}>Changer</button>
                </div>
              ))}
            </div>
          </div>
        </Sheet>
      )}
      {sheet?.type === 'assign' && <AssignSheet plan={plan} actual={actual} colors={colors} tx={sheet.tx} onClose={() => setSheet(null)} />}
      {sheet?.type === 'line' && (() => {
        // Ligne à jour (après une attribution, les montants changent)
        const row = alerts.rows.find((x) => x.id === sheet.blockId);
        const line = row?.lines.find((x) => x.id === sheet.line.id) || sheet.line;
        return <LineSheet plan={plan} actual={actual} colors={colors} line={line} blockId={sheet.blockId} onClose={() => setSheet(null)} />;
      })()}
    </div>
  );
}
