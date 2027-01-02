/* Ratio — Analyse › Statistiques : indicateurs, tendances, habitudes et prévisions fondées sur l'historique. */
import { useMemo, useState } from 'react';
import { analyze, catColor } from '../lib/bankStats.js';
import { money, signed, bankCat } from '../lib/bank.js';
import { Sparkline } from './BankCharts.jsx';
import { Icon } from './ui.jsx';

const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const mLabel = (k) => MOIS[Number(k.slice(5, 7)) - 1];
const pct = (x, signedPct = false) => (x == null ? '—' : `${signedPct && x > 0 ? '+' : ''}${Math.round(x * 100)} %`);
const JOURS = { 0: 'dim.', 1: 'lun.', 2: 'mar.', 3: 'mer.', 4: 'jeu.', 5: 'ven.', 6: 'sam.' };
const C_IN = '#A6C888', C_OUT = 'var(--pink)';

function Kpi({ label, value, sub, tone }) {
  return (
    <div className="kpi">
      <span className="muted small">{label}</span>
      <b className={tone || ''}>{value}</b>
      {sub && <span className="muted small">{sub}</span>}
    </div>
  );
}

/** Revenus et dépenses mois par mois (barres groupées), solde net dessous */
function MonthBars({ monthly }) {
  const [hover, setHover] = useState(null);
  const W = 340, H = 150, pad = 18;
  const max = Math.max(1, ...monthly.map((m) => Math.max(m.income, m.expense)));
  const bw = (W - pad) / monthly.length;
  const y = (v) => H - 20 - (v / max) * (H - 34);
  const m = hover != null ? monthly[hover] : null;
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Revenus et dépenses par mois" onPointerLeave={() => setHover(null)}>
        {[0.5, 1].map((f) => <line key={f} x1={pad} x2={W} y1={y(max * f)} y2={y(max * f)} className="grid" />)}
        <text x={0} y={y(max) + 4} className="axis">{Math.round(max / 100) / 10}k</text>
        {monthly.map((mo, i) => {
          const x = pad + i * bw + bw * 0.18, w = bw * 0.3;
          return (
            <g key={mo.key} onPointerEnter={() => setHover(i)} onClick={() => setHover(i)}>
              <rect x={pad + i * bw} y={0} width={bw} height={H} fill="transparent" />
              <rect x={x} y={y(mo.income)} width={w} height={Math.max(0, H - 20 - y(mo.income))} rx="3" fill={C_IN} opacity={hover == null || hover === i ? 1 : 0.45} />
              <rect x={x + w + 2} y={y(mo.expense)} width={w} height={Math.max(0, H - 20 - y(mo.expense))} rx="3" fill={C_OUT} opacity={hover == null || hover === i ? 1 : 0.45} />
              <text x={pad + i * bw + bw / 2} y={H - 5} textAnchor="middle" className="axis">{mLabel(mo.key)}</text>
            </g>
          );
        })}
      </svg>
      <figcaption className="chart-legend">
        {m ? <span><b>{mLabel(m.key)}</b> · reçu {money(m.income, 'EUR', true)} · dépensé {money(m.expense, 'EUR', true)} · <b className={m.net < 0 ? 'minus' : 'plus'}>{signed(m.net, true)}</b></span>
          : <><span><i style={{ background: C_IN }} />Revenus</span><span><i style={{ background: C_OUT }} />Dépenses</span><span className="muted">Touche un mois pour le détail</span></>}
      </figcaption>
    </figure>
  );
}

/** Dépenses courantes cumulées au fil du mois : ce mois-ci face à d'habitude */
function CumulChart({ cumul, current, monthEnd }) {
  const [hover, setHover] = useState(null);
  const W = 340, H = 150, pad = 26;
  const pts = cumul.slice(0, monthEnd);
  const max = Math.max(1, ...pts.map((p) => p.hi), ...current);
  const x = (d) => pad + ((d - 1) / (monthEnd - 1)) * (W - pad - 4);
  const y = (v) => H - 18 - (v / max) * (H - 30);
  const line = (vals) => vals.map((v, i) => `${i ? 'L' : 'M'}${x(i + 1).toFixed(1)} ${y(v).toFixed(1)}`).join(' ');
  const band = `${pts.map((p, i) => `${i ? 'L' : 'M'}${x(i + 1)} ${y(p.hi)}`).join(' ')} ${[...pts].reverse().map((p, i) => `L${x(pts.length - i)} ${y(p.lo)}`).join(' ')} Z`;
  const h = hover != null ? hover : null;
  function move(e) {
    const r = e.currentTarget.getBoundingClientRect();
    const d = Math.round(((e.clientX - r.left) / r.width * W - pad) / (W - pad - 4) * (monthEnd - 1)) + 1;
    setHover(Math.max(1, Math.min(monthEnd, d)));
  }
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Dépenses courantes cumulées au fil du mois" onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}>
        <line x1={pad} x2={W} y1={y(max)} y2={y(max)} className="grid" />
        <text x={0} y={y(max) + 4} className="axis">{money(max, 'EUR', true).replace(/\s?€/, '')}</text>
        {[1, 10, 20, monthEnd].map((d) => <text key={d} x={x(d)} y={H - 3} textAnchor="middle" className="axis">{d}</text>)}
        <path d={band} fill="var(--muted)" opacity="0.15" />
        <path d={line(pts.map((p) => p.med))} fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="4 4" />
        {current.length > 0 && <path d={line(current)} fill="none" stroke={C_OUT} strokeWidth="2.5" strokeLinejoin="round" />}
        {current.length > 0 && <circle cx={x(current.length)} cy={y(current[current.length - 1])} r="4" fill={C_OUT} />}
        {h && <line x1={x(h)} x2={x(h)} y1={8} y2={H - 18} stroke="var(--text)" strokeWidth="1" opacity="0.4" />}
      </svg>
      <figcaption className="chart-legend">
        {h ? <span><b>Le {h}</b> · d’habitude {money(pts[h - 1].med, 'EUR', true)}{current[h - 1] != null ? ` · ce mois-ci ${money(current[h - 1], 'EUR', true)}` : ''}</span>
          : <><span><i style={{ background: C_OUT }} />Ce mois-ci</span><span><i className="dash" />D’habitude (médiane)</span><span><i style={{ background: 'var(--muted)', opacity: 0.4 }} />6 mois sur 10</span></>}
      </figcaption>
    </figure>
  );
}

/** Solde prévu : fin du mois puis 3 mois, avec la fourchette probable */
function ForecastChart({ eom, ahead, balance }) {
  const W = 340, H = 150, pad = 14;
  const pts = [{ key: 'auj', mid: balance, lo: balance, hi: balance }, { key: 'fin', mid: eom.p50, lo: eom.worst, hi: eom.best }, ...ahead];
  const vals = pts.flatMap((p) => [p.lo, p.hi]);
  const min = Math.min(0, ...vals), max = Math.max(...vals, 1);
  const x = (i) => pad + (i / (pts.length - 1)) * (W - pad - 8);
  const y = (v) => H - 22 - ((v - min) / (max - min || 1)) * (H - 50);
  const band = `${pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.hi)}`).join(' ')} ${[...pts].reverse().map((p, i) => `L${x(pts.length - 1 - i)} ${y(p.lo)}`).join(' ')} Z`;
  const labels = ['Auj.', 'Fin du mois', ...ahead.map((a) => mLabel(a.key))];
  return (
    <figure className="chart" style={{ margin: 0 }}>
      <svg viewBox={`0 0 ${W} ${H}`} width="100%" role="img" aria-label="Solde prévu sur 3 mois avec fourchette">
        {min < 0 && <line x1={pad} x2={W} y1={y(0)} y2={y(0)} stroke="var(--minus, #F2A7B5)" strokeDasharray="3 3" strokeWidth="1" />}
        <path d={band} fill={C_OUT} opacity="0.16" />
        <path d={pts.map((p, i) => `${i ? 'L' : 'M'}${x(i)} ${y(p.mid)}`).join(' ')} fill="none" stroke={C_OUT} strokeWidth="2.5" />
        {pts.map((p, i) => <circle key={i} cx={x(i)} cy={y(p.mid)} r="3.5" fill={C_OUT} />)}
        {pts.map((p, i) => <text key={'v' + i} x={x(i)} y={i > 0 && p.mid < pts[i - 1].mid ? y(p.mid) + 16 : y(p.mid) - 9} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'} className="val">{money(p.mid, 'EUR', true)}</text>)}
        {labels.map((l, i) => <text key={l} x={x(i)} y={H - 4} textAnchor={i === 0 ? 'start' : i === pts.length - 1 ? 'end' : 'middle'} className="axis">{l}</text>)}
      </svg>
      <figcaption className="chart-legend"><span><i style={{ background: C_OUT }} />Solde le plus probable</span><span><i style={{ background: C_OUT, opacity: 0.3 }} />Fourchette (8 cas sur 10)</span></figcaption>
    </figure>
  );
}

export default function BankStats({ txs, accounts, items }) {
  const [months, setMonths] = useState(() => { try { return Number(localStorage.getItem('ratio-stats-mois')) || 6; } catch { return 6; } });
  const r = useMemo(() => analyze(txs, accounts, items, { months }), [txs, accounts, items, months]);
  const { kpi, endOfMonth: eom } = r;
  const choose = (n) => { setMonths(n); try { localStorage.setItem('ratio-stats-mois', String(n)); } catch { /* */ } };
  if (kpi.months < 2) {
    return <p className="empty">Il faut au moins deux mois d’opérations pour des statistiques fiables. Reviens dans quelques semaines.</p>;
  }
  const paceTxt = eom.pace == null ? null : eom.pace > 1.1 ? `tu dépenses ${Math.round((eom.pace - 1) * 100)} % de plus que d’habitude à cette date` : eom.pace < 0.9 ? `tu dépenses ${Math.round((1 - eom.pace) * 100)} % de moins que d’habitude à cette date` : 'tu es dans ton rythme habituel';
  return (
    <div className="stack bank-stats" style={{ gap: 14 }}>
      <div className="segmented light" role="radiogroup" aria-label="Période analysée">
        {[3, 6, 12].map((n) => <button key={n} type="button" role="radio" aria-checked={months === n} onClick={() => choose(n)}>{n} mois</button>)}
      </div>

      <section className="view-card stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 15, margin: 0 }}>En moyenne par mois · {kpi.months} mois</h2>
        <div className="kpi-grid">
          <Kpi label="Revenus" value={money(kpi.income, 'EUR', true)} tone="plus" />
          <Kpi label="Dépenses" value={money(kpi.expense, 'EUR', true)} sub={`${pct(kpi.trend, true)} / mois de tendance`} />
          <Kpi label="Épargne" value={pct(kpi.rate)} sub={`${signed(kpi.net, true)} par mois`} tone={kpi.net < 0 ? 'minus' : 'plus'} />
          <Kpi label="Régularité" value={kpi.volatility < 0.1 ? 'Très stable' : kpi.volatility < 0.25 ? 'Stable' : 'Variable'} sub={`dépenses ± ${pct(kpi.volatility)}`} />
          <Kpi label="Charges fixes" value={pct(kpi.fixedShare)} sub="des dépenses" />
          <Kpi label="Courant / jour" value={money(kpi.perDay, 'EUR', true)} sub="hors charges fixes" />
        </div>
      </section>

      <section className="view-card stack" style={{ gap: 10 }}>
        <h2 style={{ fontSize: 15, margin: 0 }}>Prévision</h2>
        <p className="small" style={{ margin: 0 }}>
          Fin du mois : <b>{money(eom.p50, 'EUR', true)}</b> le plus probablement, entre {money(eom.worst, 'EUR', true)} et {money(eom.best, 'EUR', true)}.
          {paceTxt && <> Pour l’instant, {paceTxt}.</>}
        </p>
        <ForecastChart eom={eom} ahead={r.ahead} balance={eom.balance} />
        <div className="forecast-parts small">
          <span>Solde actuel <b>{money(eom.balance, 'EUR', true)}</b></span>
          {eom.dueIn > 0 && <span>Revenus attendus <b className="plus">+{money(eom.dueIn, 'EUR', true)}</b></span>}
          {eom.dueOut > 0 && <span>Charges à venir <b>−{money(eom.dueOut, 'EUR', true)}</b></span>}
          <span>Dépenses courantes probables <b>−{money(eom.rest.p50, 'EUR', true)}</b></span>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Calcul : solde des comptes courants, charges et revenus réguliers repérés, et ce que tu as dépensé d’habitude sur la même fin de mois ({kpi.months} mois). Ensuite, chaque mois : {signed(r.recurNet, true)} de réguliers et ≈ {money(r.varMed, 'EUR', true)} de dépenses courantes.</p>
      </section>

      <section className="view-card stack" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 15, margin: 0 }}>Revenus et dépenses</h2>
        <MonthBars monthly={r.monthly} />
      </section>

      <section className="view-card stack" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 15, margin: 0 }}>Rythme du mois</h2>
        <CumulChart cumul={r.cumul} current={r.currentCumul} monthEnd={r.monthEnd} />
      </section>

      <section className="view-card stack" style={{ gap: 6 }}>
        <h2 style={{ fontSize: 15, margin: 0 }}>Catégories</h2>
        <div className="cat-table" role="table" aria-label="Dépenses par catégorie">
          <div className="cat-row head" role="row"><span role="columnheader">Catégorie</span><span role="columnheader">Moy. / mois</span><span role="columnheader">Dernier</span><span role="columnheader">Tendance</span></div>
          {r.cats.map((c) => (
            <div key={c.id} className="cat-row" role="row">
              <span role="cell" className="cat-name"><Icon name={bankCat(c.id).icon} size={15} /><span className="ellipsis">{c.label}</span></span>
              <span role="cell" className="num">{money(c.avg, 'EUR', true)}<small className="muted"> {pct(c.share)}</small></span>
              <span role="cell" className="num">{money(c.last, 'EUR', true)}</span>
              <span role="cell" className="trend"><Sparkline series={c.series.map((v) => ({ value: v }))} width={54} height={20} color={catColor(c.id)} /><small className={c.trend > 0.05 ? 'minus' : c.trend < -0.05 ? 'plus' : 'muted'} style={{ whiteSpace: 'nowrap' }}>{c.trend > 0.05 ? '↗' : c.trend < -0.05 ? '↘' : '→'}{Math.round(c.trend * 100) > 0 ? '+' : ''}{Math.round(c.trend * 100)}%</small></span>
            </div>
          ))}
        </div>
        <p className="muted small" style={{ margin: 0 }}>Tendance : variation moyenne par mois sur la période (droite de régression).</p>
      </section>

      <section className="view-card stack" style={{ gap: 8 }}>
        <h2 style={{ fontSize: 15, margin: 0 }}>Jours de la semaine</h2>
        <div className="weekday-bars" role="list">
          {r.weekday.map((w) => {
            const max = Math.max(1, ...r.weekday.map((x) => x.total));
            return (
              <div key={w.day} className="wd" role="listitem" aria-label={`${JOURS[w.day]} : ${money(w.total, 'EUR', true)} en moyenne`}>
                <span className="wd-val small">{document.documentElement.dataset.design === 'pj' ? w.total.toLocaleString('fr-FR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) : Math.round(w.total)}</span>
                <span className="wd-bar"><i style={{ height: `${(w.total / max) * 100}%`, background: w.total === max ? C_OUT : 'var(--muted)' }} /></span>
                <span className="muted small">{JOURS[w.day]}</span>
              </div>
            );
          })}
        </div>
        <p className="muted small" style={{ margin: 0 }}>Dépenses courantes moyennes par jour de la semaine, en euros.</p>
      </section>

      {r.anomalies.length > 0 && (
        <section className="view-card stack" style={{ gap: 6 }}>
          <h2 style={{ fontSize: 15, margin: 0 }}>Opérations inhabituelles · 60 jours</h2>
          {r.anomalies.map((t) => (
            <div key={t.id} className="between small anomaly">
              <span className="grow ellipsis"><b>{t.label}</b><span className="muted"> · {t.booking_date.slice(8, 10)}/{t.booking_date.slice(5, 7)} · {bankCat(t.category).label}</span></span>
              <span><b>{money(-t.amount, 'EUR', true)}</b><span className="muted"> · ×{t.factor.toFixed(1)} l’habituel</span></span>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
