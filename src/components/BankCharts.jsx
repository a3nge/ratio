import { useMemo, useRef, useState } from 'react';
import { money, bankCat } from '../lib/bank.js';
import { Icon } from './ui.jsx';

const JOURS = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dayLabel = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`; };

/** Mini-courbe du solde (aperçu d'un compte), une seule série : pas de légende */
export function Sparkline({ series, width = 96, height = 30, color = 'var(--pink)' }) {
  const path = useMemo(() => {
    if (series.length < 2) return '';
    const vals = series.map((p) => p.value);
    const min = Math.min(...vals), max = Math.max(...vals), span = max - min || 1;
    return series.map((p, i) => `${i ? 'L' : 'M'}${(i / (series.length - 1)) * width},${height - 2 - ((p.value - min) / span) * (height - 4)}`).join(' ');
  }, [series, width, height]);
  return (
    <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} aria-hidden="true" style={{ display: 'block', overflow: 'visible' }}>
      <path d={path} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}

/**
 * Évolution du solde : aire + ligne de 2 px, axe discret, réticule et info-bulle au survol ou au doigt.
 * Une seule série : le titre de la carte la nomme, pas de légende.
 */
export function BalanceChart({ series, height = 170, projectedFrom = null, label = 'Évolution du solde' }) {
  const box = useRef(null);
  const [hover, setHover] = useState(null);
  const W = 600, H = height, pad = { t: 12, r: 8, b: 22, l: 8 };
  const geo = useMemo(() => {
    if (series.length < 2) return null;
    const vals = series.map((p) => p.value);
    let min = Math.min(...vals), max = Math.max(...vals);
    if (min === max) { min -= 1; max += 1; }
    const span = max - min;
    min -= span * 0.08; max += span * 0.08;
    const x = (i) => pad.l + (i / (series.length - 1)) * (W - pad.l - pad.r);
    const y = (v) => pad.t + (1 - (v - min) / (max - min)) * (H - pad.t - pad.b);
    const pathOf = (from, to) => series.slice(from, to + 1).map((p, j) => `${j ? 'L' : 'M'}${x(from + j).toFixed(1)},${y(p.value).toFixed(1)}`).join(' ');
    const k = projectedFrom == null ? series.length - 1 : Math.max(0, Math.min(projectedFrom, series.length - 1));
    const line = pathOf(0, k);
    const dashed = k < series.length - 1 ? pathOf(k, series.length - 1) : '';
    const area = `${line} L${x(k)},${H - pad.b} L${x(0)},${H - pad.b} Z`;
    const zero = min < 0 && max > 0 ? y(0) : null;
    // Repères de début de mois
    const ticks = series.map((p, i) => (p.date.endsWith('-01') ? { i, label: MOIS[Number(p.date.slice(5, 7)) - 1] } : null)).filter(Boolean);
    return { x, y, line, dashed, area, zero, ticks, min, max, k };
  }, [series, H, projectedFrom]);
  if (!geo) return <p className="muted small">Pas encore assez d’historique pour tracer le solde.</p>;

  function move(e) {
    const r = box.current.getBoundingClientRect();
    const rel = ((e.clientX - r.left) / r.width) * W;
    const i = Math.round(((rel - pad.l) / (W - pad.l - pad.r)) * (series.length - 1));
    setHover(Math.max(0, Math.min(series.length - 1, i)));
  }
  const h = hover != null ? series[hover] : null;
  const first = series[0].value, last = series[series.length - 1].value;
  return (
    <div className="balance-chart" ref={box} onPointerMove={move} onPointerDown={move} onPointerLeave={() => setHover(null)}
      role="img" aria-label={`${label} sur ${series.length - 1} jours : de ${money(first)} à ${money(last)}${projectedFrom != null ? ' (prévision en pointillés)' : ''}`}>
      <svg viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="none" width="100%" height={H} aria-hidden="true">
        <defs>
          <linearGradient id="bal-fill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#FCCCDC" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FCCCDC" stopOpacity="0" />
          </linearGradient>
        </defs>
        {geo.ticks.map((t) => <line key={t.i} x1={geo.x(t.i)} x2={geo.x(t.i)} y1={pad.t} y2={H - pad.b} stroke="var(--line-soft)" strokeWidth="1" vectorEffect="non-scaling-stroke" />)}
        {geo.zero != null && <line x1={pad.l} x2={W - pad.r} y1={geo.zero} y2={geo.zero} stroke="var(--muted)" strokeDasharray="3 4" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
        <path d={geo.area} fill="url(#bal-fill)" />
        <path d={geo.line} fill="none" stroke="#FCCCDC" strokeWidth="2" strokeLinejoin="round" vectorEffect="non-scaling-stroke" />
        {geo.dashed && <path d={geo.dashed} fill="none" stroke="#FCCCDC" strokeWidth="2" strokeDasharray="5 5" strokeLinejoin="round" vectorEffect="non-scaling-stroke" opacity="0.85" />}
        {projectedFrom != null && <line x1={geo.x(geo.k)} x2={geo.x(geo.k)} y1={pad.t} y2={H - pad.b} stroke="var(--muted)" strokeWidth="1" strokeDasharray="2 3" vectorEffect="non-scaling-stroke" />}
        {h && <line x1={geo.x(hover)} x2={geo.x(hover)} y1={pad.t} y2={H - pad.b} stroke="var(--text)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      </svg>
      {projectedFrom != null && <span className="axis-label today-label" style={{ left: `${(geo.x(geo.k) / W) * 100}%` }}>Aujourd’hui</span>}
      {geo.ticks.map((t) => (
        <span key={t.i} className="axis-label" style={{ left: `${(geo.x(t.i) / W) * 100}%` }}>{t.label}</span>
      ))}
      {h && (
        <>
          <span className="chart-dot" style={{ left: `${(geo.x(hover) / W) * 100}%`, top: geo.y(h.value) }} />
          <span className="chart-tip" style={{ left: `clamp(60px, ${(geo.x(hover) / W) * 100}%, calc(100% - 60px))` }}>
            <b>{money(h.value)}</b><span>{projectedFrom != null && hover > geo.k ? 'prévu · ' : ''}{dayLabel(h.date)}</span>
          </span>
        </>
      )}
    </div>
  );
}

/**
 * Dépenses par catégorie : barres horizontales d'une seule teinte (c'est la grandeur qui compte),
 * nom et icône à gauche, montant écrit au bout de chaque barre. Touchable pour voir le détail.
 */
export function CategoryBars({ cats, total, onPick, limit = 7, prev = null }) {
  const shown = cats.slice(0, limit);
  const rest = cats.slice(limit);
  const rows = rest.length ? [...shown, { id: '_rest', total: rest.reduce((s, c) => s + c.total, 0), n: rest.length }] : shown;
  const max = Math.max(...rows.map((r) => r.total), 1);
  if (!rows.length) return <p className="muted small" style={{ margin: 0 }}>Aucune dépense sur cette période.</p>;
  return (
    <div className="cat-bars" role="list">
      {rows.map((c) => {
        const cat = c.id === '_rest' ? { label: `${c.n} autres catégories`, icon: 'M5 12h.01M12 12h.01M19 12h.01' } : bankCat(c.id);
        const pct = total ? Math.round((c.total / total) * 100) : 0;
        return (
          <button key={c.id} role="listitem" className="cat-bar" disabled={c.id === '_rest' || !onPick} onClick={() => onPick?.(c.id)}
            aria-label={`${cat.label} : ${money(c.total)}, ${pct} % des dépenses`} title={`${cat.label} · ${money(c.total)} · ${pct} %`}>
            <span className="cat-bar-head">
              <span className="cat-ico" aria-hidden="true"><Icon name={cat.icon} size={15} /></span>
              <span className="grow ellipsis">{cat.label}</span>
              {prev && c.id !== '_rest' && (() => {
                const before = prev.find((x) => x.id === c.id)?.total || 0;
                const d = Math.round((c.total - before) * 100) / 100;
                return Math.abs(d) >= 5 ? <span className={'bar-delta ' + (d > 0 ? 'up' : 'down')} title="par rapport au mois précédent">{d > 0 ? '+' : '−'}{money(Math.abs(d), 'EUR', true)}</span> : null;
              })()}
              <b>{money(c.total, 'EUR', true)}</b>
            </span>
            <span className="cat-bar-track" aria-hidden="true"><i style={{ width: `${Math.max(2, (c.total / max) * 100)}%`, ...(cat.color ? { background: cat.color } : {}) }} /></span>
          </button>
        );
      })}
    </div>
  );
}

/** Jauge d'une enveloppe : couleur d'état + texte (jamais la couleur seule) */
export function EnvelopeBar({ e }) {
  const cat = bankCat(e.category);
  const text = e.tone === 'over' ? `Dépassé de ${money(-e.left, 'EUR', true)}` : `${money(e.left, 'EUR', true)} restants`;
  return (
    <div className={'envelope ' + e.tone}>
      <div className="between" style={{ gap: 8 }}>
        <span className="row" style={{ gap: 8, minWidth: 0 }}>
          <span className="cat-ico" aria-hidden="true"><Icon name={cat.icon} size={15} /></span>
          <span className="ellipsis" style={{ fontWeight: 600 }}>{cat.label}</span>
        </span>
        <span className="small" style={{ whiteSpace: 'nowrap' }}><b>{money(e.spent, 'EUR', true)}</b> <span className="muted">/ {money(e.amount, 'EUR', true)}</span></span>
      </div>
      <span className="env-track" aria-hidden="true"><i style={{ width: `${Math.min(100, e.ratio * 100)}%` }} /></span>
      <span className="small env-text">
        {e.tone === 'over' && <Icon name="M12 8v5M12 16h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={13} />}
        {text}{e.tone === 'fast' ? ' · rythme rapide pour ce mois' : ''}
      </span>
    </div>
  );
}
