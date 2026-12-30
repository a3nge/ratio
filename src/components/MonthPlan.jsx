import { ask } from '../lib/ask.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { money, monthOf, shiftMonth, SPENDING, ymdOf, isSavings, accountName, regularItems } from '../lib/bank.js';
import {
  PLAN_COLORS, OTHER_COLOR, THEMES, blockColors, newBlock, newItem, emptyPlan, prefilledPlan, copyPlan,
  planTotals, planActuals, planAlerts, itemActual, periodOf, periodEnd, planAccount, regulOn, regulWords, regulLines, REGUL_DEFAULT,
} from '../lib/monthPlan.js';
import { accountColor } from '../lib/bankData.js';
import { haptic } from '../lib/haptics.js';
import { Icon, Toggle, AutoText } from './ui.jsx';
import Sheet from './Sheet.jsx';
import ColorField from './ColorField.jsx';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); return `${MOIS[mo - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const GRIP = 'M9 6h.01M15 6h.01M9 12h.01M15 12h.01M9 18h.01M15 18h.01';
const eur = (n) => money(n, 'EUR', true);
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dayLabel = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d === 1 ? '1er' : d} ${MOIS_COURT[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const periodLabel = (p) => `du ${dayLabel(p.start)} au ${dayLabel(p.end)}`;

/* ---------- Validation : à partir du 1er du mois ou d'une date choisie ---------- */
function ValidateSheet({ month, regular, current, others = [], onValidate, onClose }) {
  const first = `${month}-01`;
  // Jour de paie : le revenu habituel le plus important. Payé en fin de mois → il finance le mois suivant
  const pay = [...regular].filter((r) => r.kind === 'revenu').sort((a, b) => b.amount - a.amount)[0];
  const payDate = pay ? (() => {
    const [y, m] = month.split('-').map(Number);
    const base = pay.day >= 15 ? new Date(y, m - 2, 1) : new Date(y, m - 1, 1);
    const dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
    return ymdOf(new Date(base.getFullYear(), base.getMonth(), Math.min(pay.day, dim)));
  })() : null;
  const [mode, setMode] = useState(current && current !== first ? (current === payDate ? 'paie' : 'date') : 'debut');
  const [date, setDate] = useState(current && current !== first ? current : payDate || first);
  const start = mode === 'debut' ? first : mode === 'paie' ? payDate : date;
  return (
    <Sheet title="Valider le plan" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>À partir de quand ?</b>
          <span style={{ width: 60 }} />
        </div>
        <div className="period-options" role="radiogroup" aria-label="Début de la période">
          <button role="radio" aria-checked={mode === 'debut'} onClick={() => setMode('debut')}>
            <b>Début du mois</b><span>{periodLabel({ start: first, end: periodEnd(first) })}</span>
          </button>
          {payDate && (
            <button role="radio" aria-checked={mode === 'paie'} onClick={() => setMode('paie')}>
              <b>Jour de paie · {pay.label}</b><span>{periodLabel({ start: payDate, end: periodEnd(payDate) })}</span>
            </button>
          )}
          <button role="radio" aria-checked={mode === 'date'} onClick={() => setMode('date')}>
            <b>Une date choisie</b>
            <span>{mode === 'date' && date ? periodLabel({ start: date, end: periodEnd(date) }) : 'le plan couvre un mois à partir de ce jour'}</span>
          </button>
        </div>
        {mode === 'date' && (
          <label className="field"><span className="field-label">Premier jour du plan</span>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        )}
        {start && (() => {
          const end = periodEnd(start);
          const clash = others.find((o) => { const pr = periodOf(o); return start <= pr.end && end >= pr.start; });
          return clash ? <p className="small minus" style={{ margin: 0 }}>Cette période chevauche le plan de {monthLabel(clash.month)} ({periodLabel(periodOf(clash))}) : pendant les jours communs, c’est le plan qui commence le plus tôt qui sert au suivi.</p> : null;
        })()}
        <button className="btn primary block" disabled={!start} onClick={() => { onValidate(start); onClose(); }}>
          <Icon name="M5 12l5 5L20 7" size={18} stroke={2.4} />Valider {start ? periodLabel({ start, end: periodEnd(start) }) : ''}
        </button>
        {!start && <span className="q-why">Choisis le jour de début pour valider.</span>}
        <p className="muted small" style={{ margin: 0 }}>Le suivi et les alertes compareront ton plan aux opérations de cette période.</p>
      </div>
    </Sheet>
  );
}

/* ---------- Glisser-déposer : lignes entre zones, blocs entre eux ---------- */
function useBoard(onMoveItem, onMoveBlock) {
  const [drag, setDrag] = useState(null);   // { kind, id, zone, label, amount, x, y, dx, dy, w }
  const [target, setTarget] = useState(null); // { zone, index } ou { index } pour un bloc
  const ref = useRef({ drag: null, target: null });
  ref.current.drag = drag; ref.current.target = target;

  function start(e, payload) {
    if (e.button && e.button !== 0) return;
    e.preventDefault();
    e.stopPropagation();
    const card = e.currentTarget.closest(payload.kind === 'block' ? '[data-block]' : '[data-item]');
    const r = card.getBoundingClientRect();
    haptic();
    setDrag({ ...payload, x: e.clientX, y: e.clientY, dx: e.clientX - r.left, dy: e.clientY - r.top, w: r.width });
  }

  useEffect(() => {
    if (!drag) return undefined;
    const move = (e) => {
      const d = ref.current.drag;
      if (!d) return;
      e.preventDefault();
      setDrag({ ...d, x: e.clientX, y: e.clientY });
      // Défilement automatique près des bords
      if (e.clientY < 90) window.scrollBy(0, -14); else if (e.clientY > window.innerHeight - 110) window.scrollBy(0, 14);
      const els = document.elementsFromPoint(e.clientX, e.clientY);
      if (d.kind === 'block') {
        const blocks = [...document.querySelectorAll('[data-block]')].filter((b) => b.dataset.block !== d.id);
        const index = blocks.findIndex((b) => { const r = b.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
        setTarget({ index: index < 0 ? blocks.length : index });
        return;
      }
      // Zone sous le doigt, sinon le bloc ou la colonne survolés (déposer n'importe où sur la carte)
      const zoneEl = els.map((el) => el.closest?.('[data-zone]')).find(Boolean)
        || els.map((el) => el.closest?.('[data-block]')).find(Boolean)?.querySelector('[data-zone]')
        || els.map((el) => el.closest?.('.plan-col')).find(Boolean)?.querySelector('[data-zone="incomes"]');
      if (!zoneEl) { setTarget(null); return; }
      const zone = zoneEl.dataset.zone;
      // Un revenu reste dans les revenus, une dépense dans les blocs
      if ((d.zone === 'incomes') !== (zone === 'incomes')) { setTarget(null); return; }
      const rows = [...zoneEl.querySelectorAll(':scope > [data-item]')].filter((x) => x.dataset.item !== d.id);
      const index = rows.findIndex((x) => { const r = x.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      setTarget({ zone, index: index < 0 ? rows.length : index });
    };
    const up = () => {
      const { drag: d, target: t } = ref.current;
      if (d && t) {
        if (d.kind === 'block') onMoveBlock(d.id, t.index);
        else onMoveItem(d.zone, d.id, t.zone, t.index);
        haptic();
      }
      setDrag(null);
      setTarget(null);
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [!!drag]); // eslint-disable-line

  return { drag, target, start };
}

/* ---------- Feuilles ---------- */
function ItemSheet({ item, isIncome, blocks, blockId, onSave, onDelete, onMove, onClose }) {
  const [label, setLabel] = useState(item.label);
  const [amount, setAmount] = useState(String(item.amount));
  const [category, setCategory] = useState(item.category || '');
  const [source, setSource] = useState(item.source);
  return (
    <Sheet title={item.label} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        const n = Math.abs(Number(String(amount).replace(',', '.')));
        if (!label.trim() || !n) { toast('Indique un nom et un montant.'); return; }
        onSave({ ...item, label: label.trim(), amount: n, category: category || null, source });
        onClose();
      }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isIncome ? 'Revenu' : 'Dépense'}</b><span />
        </div>
        <label className="field"><span className="field-label">Nom</span>
          <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        <label className="field"><span className="field-label">Montant (€ par mois)</span>
          <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        <div className="segmented" role="radiogroup" aria-label="Nature">
          <button type="button" role="radio" aria-checked={source === 'reel'} aria-selected={source === 'reel'} onClick={() => setSource('reel')}>Réel</button>
          <button type="button" role="radio" aria-checked={source === 'hypo'} aria-selected={source === 'hypo'} onClick={() => setSource('hypo')}>Hypothèse</button>
        </div>
        {item.ref && <p className="muted small" style={{ margin: 0 }}>Lié à tes opérations habituelles : le suivi compare avec ce qui passe vraiment sur ton compte.</p>}
        {!isIncome && !item.ref && (
          <label className="form-row" style={{ background: 'var(--bg)', borderRadius: 14, padding: '0 14px' }}>
            <span>Suivre la catégorie</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Aucune</option>
              {SPENDING.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
        )}
        {!isIncome && blocks.length > 1 && (
          <label className="form-row" style={{ background: 'var(--bg)', borderRadius: 14, padding: '0 14px' }}>
            <span>Bloc</span>
            <select value={blockId} onChange={(e) => { onMove(e.target.value); onClose(); }}>
              {blocks.map((b) => <option key={b.id} value={b.id}>{b.title}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="btn danger block" onClick={() => { onDelete(); onClose(); }}><Icon name="trash" size={18} />Retirer du plan</button>
      
        <div className="q-foot"><button  className="btn primary q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

function AddSheet({ isIncome, regular, usedRefs, onAdd, onClose, title }) {
  const options = regular.filter((r) => (isIncome ? r.kind === 'revenu' : r.kind !== 'revenu') && !usedRefs.has(r.key));
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('');
  const [count, setCount] = useState(0);
  const added = () => { haptic(); setCount((n) => n + 1); };
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>{count ? 'Terminé' : 'Annuler'}</button>
          <b>{count ? `${count} ajouté${count > 1 ? 's' : ''}` : title}</b>
          <span style={{ width: 60 }} />
        </div>
        {options.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="field-label">Depuis tes {isIncome ? 'revenus' : 'charges'} habituels (réels)</span>
            <div className="card-rows" style={{ background: 'var(--bg)' }}>
              {options.map((r) => (
                <button key={r.key} className="item-row add-option" onClick={() => { onAdd(newItem(r.label, r.amount, { source: 'reel', ref: r.key })); added(); }}>
                  <span className="grow ellipsis">{r.label}<span className="muted small"> · le {r.day}</span></span>
                  <b className={isIncome ? 'plus' : ''}>{eur(Math.abs(r.amount))}</b>
                  <Icon name="plus" size={18} stroke={2} />
                </button>
              ))}
            </div>
          </div>
        )}
        <form className="stack" style={{ gap: 10 }} onSubmit={(e) => {
          e.preventDefault();
          const n = Math.abs(Number(String(amount).replace(',', '.')));
          if (!label.trim() || !n) { toast('Indique un nom et un montant.'); return; }
          onAdd(newItem(label.trim(), n, { category: category || null }));
          setLabel(''); setAmount(''); setCategory('');
          added();
        }}>
          <span className="field-label">À la main (hypothèse)</span>
          <div className="row" style={{ gap: 8 }}>
            <input className="input grow" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={isIncome ? 'Prime, vente, aide…' : 'Courses, cadeau, sortie…'} aria-label="Nom" />
            <input className="input" style={{ width: 96 }} type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="€" aria-label="Montant" />
          </div>
          {!isIncome && (
            <label className="form-row" style={{ background: 'var(--bg)', borderRadius: 14, padding: '0 14px' }}>
              <span>Suivre la catégorie</span>
              <select value={category} onChange={(e) => setCategory(e.target.value)}>
                <option value="">Aucune</option>
                {SPENDING.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          )}
          <div className="q-foot"><button className="btn primary block q-main">Ajouter</button></div>
        </form>
      </div>
    </Sheet>
  );
}

function BlockSheet({ block, color: autoColor, colorOnly = false, onSave, onDelete, onClose }) {
  const [title, setTitle] = useState(block.title);
  const [color, setColor] = useState(block.color || null);
  const [limit, setLimit] = useState(block.limit ?? '');
  const [cats, setCats] = useState(new Set(block.categories || []));
  const toggle = (c) => setCats((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  return (
    <Sheet title={block.title} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        onSave({ ...block, title: title.trim() || block.title, limit: limit === '' ? null : Math.max(0, Number(limit)), categories: [...cats], color: color || null });
        onClose();
      }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Bloc</b><span />
        </div>
        {colorOnly && <p className="muted small" style={{ margin: 0 }}>Plan validé : seule la couleur se change ici. Pour le reste, touche « Ajuster le plan ».</p>}
        {!colorOnly && <label className="field"><span className="field-label">Nom du bloc</span>
          <AutoText className="input" value={title} onChange={(e) => setTitle(e.target.value)} /></label>}
        {!colorOnly && <label className="field"><span className="field-label">Plafond du mois (€, facultatif)</span>
          <input className="input" type="number" inputMode="decimal" min="0" step="1" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Sans plafond : la somme des lignes" /></label>}
        <ColorField label="Couleur du bloc" value={color || autoColor} onChange={setColor} />
        {color && <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)', marginTop: -6 }} onClick={() => setColor(null)}>Couleur d’origine</button>}
        {!colorOnly && <div className="field">
          <span className="field-label">Pour le suivi, compter aussi ces catégories</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {SPENDING.map((c) => <button type="button" key={c.id} aria-pressed={cats.has(c.id)} onClick={() => toggle(c.id)}>{c.label}</button>)}
          </div>
          <span className="muted small">Les dépenses de ces catégories qui ne correspondent à aucune ligne du plan seront comptées dans ce bloc.</span>
        </div>}
        {!colorOnly && <button type="button" className="btn danger block" onClick={async () => {
          if (block.items.length && !await ask(`Supprimer « ${block.title} » et ses ${block.items.length} ligne${block.items.length > 1 ? 's' : ''} ?`)) return;
          onDelete(); onClose();
        }}><Icon name="trash" size={18} />Supprimer le bloc</button>}
      
        <div className="q-foot"><button  className="btn primary q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

/* ---------- Schéma : revenus → blocs → reste à vivre ---------- */
function FlowBar({ data, totals, colors }) {
  const base = Math.max(totals.income, totals.spend, 1);
  const segs = [];
  let other = 0;
  data.blocks.forEach((b) => {
    const t = totals.blocks.find((x) => x.id === b.id);
    if (!t.budget) return;
    if (colors[b.id] === OTHER_COLOR) other += t.budget;
    else segs.push({ id: b.id, label: b.title, value: t.budget, color: colors[b.id] });
  });
  if (other) segs.push({ id: '_other', label: 'Autres blocs', value: other, color: OTHER_COLOR });
  if (totals.left > 0) segs.push({ id: '_left', label: 'Reste à vivre', value: totals.left, color: PLAN_COLORS.reste });
  return (
    <div className="flow">
      <div className="flow-bar" role="img" aria-label={`Répartition des revenus : ${segs.map((s) => `${s.label} ${eur(s.value)}`).join(', ')}${totals.left < 0 ? `, il manque ${eur(-totals.left)}` : ''}`}>
        {segs.map((s) => <span key={s.id} title={`${s.label} · ${eur(s.value)}`} style={{ width: `${(s.value / base) * 100}%`, background: s.color }} />)}
      </div>
      <ul className="flow-legend">
        {segs.map((s) => (
          <li key={s.id}><span className="dot" style={{ background: s.color }} aria-hidden="true" />{s.label}<b>{eur(s.value)}</b><span className="muted">{totals.income ? Math.round((s.value / totals.income) * 100) : 0} %</span></li>
        ))}
        {totals.left < 0 && <li className="minus"><Icon name="M12 8v5M12 16h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={14} />Il manque<b>{eur(-totals.left)}</b></li>}
      </ul>
    </div>
  );
}

/* ---------- Suivi d'un plan validé ---------- */
/* ---------- Régularisation : le reste du mois précédent, redistribué hors plan ---------- */
function RegulCard({ data, actual, onChange, onRemoveLines }) {
  const [word, setWord] = useState('');
  const on = regulOn(data);
  const words = regulWords(data);
  const lines = regulLines(data);
  const set = (p) => onChange({ on, words, ...(data.regul || {}), ...p });
  return (
    <section className="view-card stack regul-card" style={{ gap: 10 }}>
      <Toggle label="Régularisation hors plan" checked={on} onChange={(v) => { haptic(); set({ on: v, words }); }} />
      <p className="muted small" style={{ margin: 0 }}>
        Ton revenu du mois, c’est ton salaire. Le reste du mois précédent, redistribué vers tes comptes à son arrivée, ne compte ni dans tes blocs ni dans ta vie courante.
      </p>
      {on && (
        <>
          <span className="field-label">Reconnue dans le libellé par</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {words.map((w) => (
              <button key={w} type="button" aria-label={`Retirer « ${w} »`} onClick={() => { const n = words.filter((x) => x !== w); set({ words: n.length ? n : [...REGUL_DEFAULT] }); }}>
                {w}<Icon name="M6 6l12 12M18 6L6 18" size={12} stroke={2.2} />
              </button>
            ))}
          </div>
          <form className="row" style={{ gap: 8 }} onSubmit={(e) => { e.preventDefault(); const w = word.trim(); if (w && !words.includes(w)) set({ words: [...words, w] }); setWord(''); }}>
            <input className="input grow" value={word} onChange={(e) => setWord(e.target.value)} placeholder="Autre mot : Reste, Coffre…" aria-label="Ajouter un mot de régularisation" />
            <button className="btn">Ajouter</button>
          </form>
          {actual && <span className="small"><b>{eur(actual.regul.out - actual.regul.in)}</b> <span className="muted">régularisés sur la période · {actual.regul.txs.length} opération{actual.regul.txs.length > 1 ? 's' : ''}</span></span>}
          {lines.length > 0 && (
            <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={onRemoveLines}>
              Retirer du plan {lines.length} ligne{lines.length > 1 ? 's' : ''} de régularisation ({lines.map((l) => l.label).join(', ')})
            </button>
          )}
          <span className="muted small">Tu peux aussi classer une opération à la main : « Attribuer » → Régularisation.</span>
        </>
      )}
    </section>
  );
}

export default function MonthPlan({ regular, plans, txs, allTxs = txs, accounts = [], overrides = [], onTrack }) {
  const all = useStore((s) => s.bank_month_plans);
  const now = new Date();
  const current = monthOf(now);
  const today = ymdOf(now);
  const [month, setMonth] = useState(() => {
    // Plan validé en cours (sa période contient aujourd'hui), sinon le mois prochain
    const live = all.find((p) => p.status === 'validated' && p.data?.blocks && (() => { const pr = periodOf(p); return today >= pr.start && today <= pr.end; })());
    // Sinon le mois prochain s'il a déjà un plan, et le mois en cours sinon
    return live ? live.month : all.some((p) => p.month === shiftMonth(current, 1)) ? shiftMonth(current, 1) : current;
  });
  const [sheet, setSheet] = useState(null);
  const [editing, setEditing] = useState(false);
  const plan = all.find((p) => p.month === month);
  const prev = all.find((p) => p.month === shiftMonth(month, -1));
  const data = plan?.data?.blocks ? plan.data : null;
  const locked = plan?.status === 'validated' && !editing;
  const totals = useMemo(() => (data ? planTotals(data) : null), [data]);
  // Compte du plan : choisi à la création (par défaut le premier compte courant suivi)
  const mainAccount = accounts.filter((a) => !a.hidden && !isSavings(a))[0]?.id || accounts.find((a) => !a.hidden)?.id || null;
  const [newAccount, setNewAccount] = useState(mainAccount);
  const account = data ? planAccount(data) : newAccount;
  const accountObj = accounts.find((a) => a.id === account);
  const accRegular = useMemo(() => (account
    ? regularItems(allTxs.filter((t) => t.account_id === account), overrides, new Date(), { transfers: true }).items
    : regular), [account, allTxs, overrides, regular]);
  const colors = useMemo(() => (data ? blockColors(data.blocks) : {}), [data]);
  const period = plan ? periodOf(plan) : null;
  const tracking = plan?.status === 'validated' && !!data && today >= period.start;
  const actual = useMemo(() => (tracking ? planActuals(data, data.account ? allTxs : txs, period) : null), [tracking, data, txs, allTxs, period?.start]); // eslint-disable-line
  const alerts = useMemo(() => (tracking ? planAlerts(data, actual, now, period) : null), [tracking, data, actual, period?.start]); // eslint-disable-line
  useEffect(() => setEditing(false), [month]);

  const save = (next) => update('bank_month_plans', plan.id, { data: next });
  const mutate = (fn) => { const next = structuredClone(data); fn(next); save(next); };

  function moveItem(fromZone, itemId, toZone, index) {
    mutate((d) => {
      const list = (z) => (z === 'incomes' ? d.incomes : d.blocks.find((b) => b.id === z).items);
      const src = list(fromZone);
      const at = src.findIndex((i) => i.id === itemId);
      const [it] = src.splice(at, 1);
      const dst = list(toZone);
      dst.splice(Math.min(index, dst.length), 0, it);
    });
  }
  function moveBlock(blockId, index) {
    mutate((d) => {
      const at = d.blocks.findIndex((b) => b.id === blockId);
      const [b] = d.blocks.splice(at, 1);
      d.blocks.splice(Math.min(index, d.blocks.length), 0, b);
    });
  }
  const board = useBoard(moveItem, moveBlock);

  async function create(kind) {
    const content = kind === 'prefill' ? prefilledPlan(accRegular, plans, month, account) : kind === 'copy' ? { ...copyPlan(prev.data), account } : emptyPlan(account);
    await insert('bank_month_plans', { month, status: 'draft', data: content, target_left: kind === 'copy' ? prev.target_left ?? null : null });
    haptic();
  }

  const usedRefs = new Set(data ? [...data.incomes, ...data.blocks.flatMap((b) => b.items)].map((i) => i.ref).filter(Boolean) : []);
  const target = plan?.target_left != null ? Number(plan.target_left) : null;
  const tag = month === current ? 'ce mois-ci' : month === shiftMonth(current, 1) ? 'mois prochain' : month < current ? 'passé' : '';

  const renderItem = (it, zone, isIncome = false) => {
    const act = tracking ? itemActual(it, actual, isIncome) : null;
    const dragging = board.drag?.id === it.id;
    return (
      <div key={it.id} data-item={it.id} className={'plan-item' + (dragging ? ' dragging' : '') + (it.source === 'hypo' ? ' hypo' : '') + (locked ? ' locked' : '')}>
        {!locked && (
          <span className="grip" role="button" tabIndex={-1} aria-label={`Déplacer ${it.label}`}
            onPointerDown={(e) => board.start(e, { kind: 'item', id: it.id, zone, label: it.label, amount: it.amount })}>
            <Icon name={GRIP} size={16} stroke={2.6} />
          </span>
        )}
        <button className="plan-item-main" disabled={locked} onClick={() => setSheet({ type: 'item', it, zone, isIncome })}>
          <span className="grow ellipsis">{it.label}</span>
          <span className={'src-badge ' + it.source}>{it.source === 'reel' ? 'réel' : 'hypothèse'}</span>
          <b className={isIncome ? 'plus' : ''}>{eur(it.amount)}</b>
        </button>
        {act != null && <span className={'plan-actual' + (act > it.amount + 0.5 ? ' over' : '')}>{act ? `réel ${eur(act)}` : it.done ? 'terminée' : 'pas encore passé'}</span>}
      </div>
    );
  };
  const dropLine = (zone, index) => (board.target && board.target.zone === zone && board.target.index === index ? <div key={'drop-' + zone + index} className="drop-line" aria-hidden="true" /> : null);
  // Position d'un bloc parmi les blocs non déplacés (pour la ligne de dépose)
  const others = data ? data.blocks.filter((b) => b.id !== board.drag?.id) : [];

  return (
    <div className="stack plan" style={{ gap: 14 }}>
      <div className="between">
        <button className="icon-btn ghost sm" aria-label="Mois précédent" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="left" size={18} /></button>
        <span className="stack" style={{ alignItems: 'center', gap: 0 }}>
          <h2 style={{ fontSize: 19, margin: 0 }}>Plan de {monthLabel(month)}</h2>
          <span className="muted small">{[tag, plan ? (plan.status === 'validated' ? `validé ${periodLabel(period)}` : 'brouillon') : ''].filter(Boolean).join(' · ')}</span>
        </span>
        <button className="icon-btn ghost sm" aria-label="Mois suivant" onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="right" size={18} /></button>
      </div>

      {!plan && (
        <div className="view-card stack plan-empty" style={{ gap: 10 }}>
          {accounts.length > 1 && (
            <div className="field">
              <span className="field-label">Compte du plan</span>
              <div className="chips" role="radiogroup" aria-label="Compte du plan" style={{ flexWrap: 'wrap', marginRight: 0 }}>
                {accounts.filter((a) => !a.hidden || a.id === newAccount).map((a) => (
                  <button key={a.id} role="radio" aria-checked={newAccount === a.id} aria-pressed={newAccount === a.id} onClick={() => setNewAccount(a.id)}>
                    <span className="dot" style={{ background: accountColor(a), width: 8, height: 8 }} aria-hidden="true" />{accountName(a)}
                  </button>
                ))}
                <button role="radio" aria-checked={!newAccount} aria-pressed={!newAccount} onClick={() => setNewAccount(null)}>Tous mes comptes</button>
              </div>
              <span className="muted small">{newAccount ? 'Seules les opérations de ce compte comptent. Les virements vers tes autres comptes sont des dépenses, ceux qui arrivent sont des revenus.' : 'Toutes tes opérations comptent ; les virements entre tes comptes restent neutres.'}</span>
            </div>
          )}
          <p style={{ margin: 0 }}>Un brouillon pour répartir tes revenus entre tes blocs de dépenses et voir ton reste à vivre. <span className="muted">Il ne touche pas à tes comptes.</span></p>
          <button className="btn primary block" style={{ height: 'auto', minHeight: 48, whiteSpace: 'normal', lineHeight: 1.25, padding: '10px 20px' }} onClick={() => create('prefill')}>Partir de mes revenus et charges habituels</button>
          {prev && <button className="btn block" onClick={() => create('copy')}>Reprendre le plan de {monthLabel(prev.month)}</button>}
          <button className="btn block" onClick={() => create('blank')}>Feuille blanche</button>
        </div>
      )}

      {plan && data && (
        <>
          {accounts.length > 1 && (
            <label className="form-row compact-select plan-account">
              <span className="row" style={{ gap: 8 }}>{accountObj && <span className="dot" style={{ background: accountColor(accountObj), width: 9, height: 9 }} aria-hidden="true" />}Compte</span>
              <select value={account || ''} disabled={locked} aria-label="Compte du plan"
                onChange={(e) => mutate((d) => { d.account = e.target.value || null; })}>
                {accounts.map((a) => <option key={a.id} value={a.id}>{accountName(a)}</option>)}
                <option value="">Tous mes comptes</option>
              </select>
            </label>
          )}
          {tracking && (
            <button className="view-card plan-cta" onClick={onTrack}>
              <span className={'cat-ico lg' + (alerts.over.length ? ' warn' : '')} style={{ background: alerts.over.length ? '#E06C7F' : PLAN_COLORS.reste, color: '#1A1214' }} aria-hidden="true">
                <Icon name={alerts.over.length ? 'M12 8v5M12 16h.01' : 'M4 19V9M10 19V5M16 19v-7M22 19H2'} size={17} stroke={2.2} />
              </span>
              <span className="grow" style={{ minWidth: 0 }}>
                <b style={{ display: 'block' }}>Suivi en cours : {eur(alerts.life.left)} de reste à vivre</b>
                <span className="muted small">{alerts.over.length ? `${alerts.over.length} bloc${alerts.over.length > 1 ? 's' : ''} dépassé${alerts.over.length > 1 ? 's' : ''} · ` : ''}Voir où tu en es et attribuer tes dépenses dans « Mon mois ».</span>
              </span>
              <Icon name="right" size={18} />
            </button>
          )}

          <section className="view-card stack" style={{ gap: 10 }}>
            <span className="muted small">Reste à vivre prévu</span>
            <b className={'ltl-amount' + (totals.left < 0 ? ' neg' : '')}>{eur(totals.left)}</b>
            <span className="equation small">
              <span className="plus">{eur(totals.income)} de revenus</span> − <span>{eur(totals.spend)} de blocs</span>
            </span>
            <FlowBar data={data} totals={totals} colors={colors} />
            <label className="target-row">
              <span className="small">Reste à vivre visé</span>
              <input className="input" type="number" inputMode="decimal" min="0" step="10" placeholder="—" disabled={locked}
                defaultValue={target ?? ''} key={plan.id + (target ?? '')}
                onBlur={(e) => { const v = e.target.value === '' ? null : Number(e.target.value); if (v !== target) update('bank_month_plans', plan.id, { target_left: v }); }} />
              <span className="muted">€</span>
            </label>
            {target != null && (
              <span className={'small ' + (totals.left >= target ? 'plus' : 'minus')}>
                {totals.left >= target ? `Objectif tenu, avec ${eur(totals.left - target)} de marge.` : `Il manque ${eur(target - totals.left)} : allège un bloc ou ajoute un revenu.`}
              </span>
            )}
          </section>

          <RegulCard data={data} actual={actual}
            onChange={(regul) => update('bank_month_plans', plan.id, { data: { ...data, regul } })}
            onRemoveLines={() => {
              const ids = new Set(regulLines(data).map((l) => l.id));
              mutate((d) => { d.incomes = d.incomes.filter((i) => !ids.has(i.id)); for (const b of d.blocks) b.items = b.items.filter((i) => !ids.has(i.id)); });
              toast('Lignes de régularisation retirées du plan.');
            }} />

          <div className={'plan-board' + (board.drag ? ' is-dragging' : '')}>
            <section className="plan-col">
              <div className="between"><h3 className="caps" style={{ margin: 0 }}><span className="dot" style={{ background: PLAN_COLORS.reste }} aria-hidden="true" /> Revenus</h3><b className="plus small">{eur(totals.income)}</b></div>
              <div className="plan-zone incomes" data-zone="incomes">
                {data.incomes.map((it, i) => [dropLine('incomes', i), renderItem(it, 'incomes', true)])}
                {dropLine('incomes', data.incomes.length)}
                {!data.incomes.length && <p className="muted small zone-empty">Ajoute ton salaire, une prime…</p>}
              </div>
              {!locked && <button className="link add-line" onClick={() => setSheet({ type: 'add', zone: 'incomes', isIncome: true })}><Icon name="plus" size={14} stroke={2.2} />Revenu</button>}
            </section>

            <section className="plan-col">
              <div className="between"><h3 className="caps" style={{ margin: 0 }}>Dépenses par blocs</h3><b className="small">{eur(totals.spend)}</b></div>
              {data.blocks.map((b) => {
                const t = totals.blocks.find((x) => x.id === b.id);
                const showLine = board.drag?.kind === 'block' && board.drag.id !== b.id && board.target?.index === others.indexOf(b);
                return [
                  showLine ? <div key={'bl' + b.id} className="drop-line block-line" aria-hidden="true" /> : null,
                  <div key={b.id} data-block={b.id} className={'plan-block' + (board.drag?.id === b.id ? ' dragging' : '')} style={{ '--c': colors[b.id] }}>
                    <div className="plan-block-head">
                      {!locked && (
                        <span className="grip" role="button" tabIndex={-1} aria-label={`Déplacer le bloc ${b.title}`}
                          onPointerDown={(e) => board.start(e, { kind: 'block', id: b.id, label: b.title, amount: t.budget })}>
                          <Icon name={GRIP} size={16} stroke={2.6} />
                        </span>
                      )}
                      <button className="grow plan-block-title" onClick={() => setSheet({ type: 'block', b })}>
                        <span className="dot" style={{ background: colors[b.id] }} aria-hidden="true" />
                        <b className="ellipsis">{b.title}</b>
                      </button>
                      <span className="plan-block-sum">
                        <b>{eur(t.items)}</b>
                        {t.limit != null && <span className={'muted small' + (t.overLimit ? ' minus' : '')}> / {eur(t.limit)}</span>}
                      </span>
                    </div>
                    {t.overLimit > 0 && <span className="small minus" style={{ padding: '0 12px' }}>Les lignes dépassent le plafond de {eur(t.overLimit)}</span>}
                    <div className="plan-zone" data-zone={b.id}>
                      {b.items.map((it, i) => [dropLine(b.id, i), renderItem(it, b.id)])}
                      {dropLine(b.id, b.items.length)}
                      {!b.items.length && <p className="muted small zone-empty">Glisse une dépense ici ou ajoute-en une.</p>}
                    </div>
                    {!locked && <button className="link add-line" onClick={() => setSheet({ type: 'add', zone: b.id, isIncome: false, title: b.title })}><Icon name="plus" size={14} stroke={2.2} />Dépense</button>}
                  </div>,
                ];
              })}
              {board.drag?.kind === 'block' && board.target?.index === others.length && <div className="drop-line block-line" aria-hidden="true" />}
              {!locked && (
                <button className="btn block" onClick={() => mutate((d) => { d.blocks.push(newBlock('perso', `Bloc ${d.blocks.length + 1}`)); })}>
                  <Icon name="plus" size={18} stroke={2} />Nouveau bloc
                </button>
              )}
            </section>
          </div>

          {!locked && <p className="muted small" style={{ margin: 0 }}>Fais glisser une ligne par ⠿ pour la changer de bloc, ou un bloc par ⠿ pour le réordonner. Touche une ligne ou un titre pour le modifier.</p>}

          {plan.status === 'draft' ? (
            <div className="stack" style={{ gap: 8 }}>
              <button className="btn primary block" onClick={() => setSheet({ type: 'validate' })}>
                <Icon name="M5 12l5 5L20 7" size={18} stroke={2.4} />Valider le plan…
              </button>
              <button className="link" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={async () => { if (await ask('Supprimer ce brouillon ?')) remove('bank_month_plans', plan.id); }}>Supprimer le brouillon</button>
            </div>
          ) : (
            <div className="stack" style={{ gap: 8 }}>
              <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>
                Validé le {new Date(plan.validated_at || plan.created_at).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} pour la période {periodLabel(period)}.
                {today < period.start ? ` Le suivi commencera le ${dayLabel(period.start).replace(/\.$/, '')}.` : ''}{' '}
                <button className="link" style={{ display: 'inline', minHeight: 0, padding: 0 }} onClick={() => setSheet({ type: 'validate' })}>Changer la période</button>
              </p>
              {locked
                ? <button className="btn block" onClick={() => setEditing(true)}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={18} />Ajuster le plan</button>
                : <button className="btn primary block" onClick={() => setEditing(false)}>Terminer les ajustements</button>}
              <button className="link" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={() => update('bank_month_plans', plan.id, { status: 'draft', validated_at: null })}>Repasser en brouillon</button>
            </div>
          )}
        </>
      )}

      {board.drag && (
        <div className="drag-ghost" style={{ left: board.drag.x - board.drag.dx, top: board.drag.y - board.drag.dy, width: board.drag.w }}>
          <span className="grow ellipsis">{board.drag.label}</span><b>{eur(board.drag.amount)}</b>
        </div>
      )}

      {sheet?.type === 'item' && (() => {
        const block = data.blocks.find((b) => b.id === sheet.zone);
        return (
          <ItemSheet item={sheet.it} isIncome={sheet.isIncome} blocks={data.blocks} blockId={sheet.zone} onClose={() => setSheet(null)}
            onSave={(it) => mutate((d) => { const list = sheet.isIncome ? d.incomes : d.blocks.find((b) => b.id === sheet.zone).items; const i = list.findIndex((x) => x.id === it.id); list[i] = it; })}
            onDelete={() => mutate((d) => { const list = sheet.isIncome ? d.incomes : d.blocks.find((b) => b.id === sheet.zone).items; list.splice(list.findIndex((x) => x.id === sheet.it.id), 1); })}
            onMove={(to) => { if (block && to !== block.id) moveItem(sheet.zone, sheet.it.id, to, 999); }} />
        );
      })()}
      {sheet?.type === 'validate' && (
        <ValidateSheet month={month} regular={accRegular} current={plan?.data?.period?.start || null} onClose={() => setSheet(null)}
          others={all.filter((o) => o.id !== plan.id && o.status === 'validated' && o.data?.blocks)}
          onValidate={(start) => {
            const wasValid = plan.status === 'validated';
            update('bank_month_plans', plan.id, { status: 'validated', validated_at: plan.validated_at || new Date().toISOString(), data: { ...data, period: { start } } });
            haptic();
            toast(wasValid ? `Période changée : ${periodLabel({ start, end: periodEnd(start) })}.` : `Plan validé ${periodLabel({ start, end: periodEnd(start) })} : il sert maintenant de référence.`);
          }} />
      )}
      {sheet?.type === 'add' && (
        <AddSheet isIncome={sheet.isIncome} regular={accRegular} usedRefs={usedRefs} title={sheet.isIncome ? 'Ajouter un revenu' : `Ajouter à « ${sheet.title} »`} onClose={() => setSheet(null)}
          onAdd={(it) => { usedRefs.add(it.ref); mutate((d) => { (sheet.isIncome ? d.incomes : d.blocks.find((b) => b.id === sheet.zone).items).push(it); }); }} />
      )}
      {sheet?.type === 'block' && (
        <BlockSheet block={sheet.b} color={colors[sheet.b.id]} colorOnly={locked} onClose={() => setSheet(null)}
          onSave={(nb) => mutate((d) => { const i = d.blocks.findIndex((b) => b.id === nb.id); d.blocks[i] = { ...d.blocks[i], title: nb.title, limit: nb.limit, categories: nb.categories, color: nb.color }; })}
          onDelete={() => mutate((d) => { d.blocks.splice(d.blocks.findIndex((b) => b.id === sheet.b.id), 1); })} />
      )}
    </div>
  );
}

