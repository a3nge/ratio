import { isPJ } from '../lib/design.js';
import { getPrefs, usePrefs } from '../lib/prefs.js';
import { tileVars, inkFor } from '../lib/colors.js';
/* Ratio — plan du mois, en deux temps : Préparer (répartir le salaire dans des enveloppes) puis Suivre.
   Le plan ne touche jamais aux comptes. Familles : épargne d'abord, fixe, quotidien, à mettre de côté. */
import { ask } from '../lib/ask.js';
import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { money, monthOf, shiftMonth, SPENDING, ymdOf, isSavings, accountName, regularItems } from '../lib/bank.js';
import {
  PLAN_COLORS, FAMILIES, familyOf, blocksByFamily, monthlyOf, keyOf, blockColors, newBlock, newItem, emptyPlan, prefilledPlan, copyPlan,
  planTotals, planActuals, planAlerts, dayBudget, periodOf, periodEnd, planAccount, regulOn, regulWords, regulLines, REGUL_DEFAULT,
} from '../lib/monthPlan.js';
import { accountColor } from '../lib/bankData.js';
import { haptic } from '../lib/haptics.js';
import { Icon, Toggle, AutoText } from './ui.jsx';
import Sheet from './Sheet.jsx';
import ColorField from './ColorField.jsx';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const monthLabel = (m) => { const [y, mo] = m.split('-').map(Number); return `${MOIS[mo - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const eur = (n) => money(n, 'EUR', true);
const dayLabel = (iso) => { const [y, m, d] = iso.split('-').map(Number); return `${d === 1 ? '1er' : d} ${MOIS_COURT[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const periodLabel = (p) => `du ${dayLabel(p.start)} au ${dayLabel(p.end)}`;
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return ymdOf(d); };
const CHECK = 'M5 12l5 5L20 7';
const DOTS = 'M5 12h.01M12 12h.01M19 12h.01';
const LOCK = 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z';
const PEN = 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4';
const LIST = 'M4 7h16M4 12h10M4 17h6';
const ALERT = 'M12 8v5M12 16h.01';

/** Jour de paie : le revenu habituel le plus important. Payé en fin de mois, il finance le mois suivant */
function payDateOf(regular, month) {
  const pay = [...regular].filter((r) => r.kind === 'revenu').sort((a, b) => b.amount - a.amount)[0];
  if (!pay) return { pay: null, date: null };
  const [y, m] = month.split('-').map(Number);
  const base = pay.day >= 15 ? new Date(y, m - 2, 1) : new Date(y, m - 1, 1);
  const dim = new Date(base.getFullYear(), base.getMonth() + 1, 0).getDate();
  return { pay, date: ymdOf(new Date(base.getFullYear(), base.getMonth(), Math.min(pay.day, dim))) };
}

/* ---------- Petites pièces ---------- */
const Dot = ({ color, size = 12 }) => <span className="dot" style={{ background: color, width: size, height: size, flex: 'none' }} aria-hidden="true" />;
const Tag = ({ it }) => <span className={'mp-tag' + (it.source === 'reel' ? '' : ' est')}>{it.source === 'reel' ? 'habituel' : 'estimé'}</span>;
function SheetHead({ title, onClose }) {
  return (
    <div className="q-head">
      <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
      <b>{title}</b><span />
    </div>
  );
}
function Chips({ label, value, options, onPick }) {
  return (
    <div className="chips mp-chips" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button type="button" key={o.id} role="radio" aria-checked={value === o.id} aria-pressed={value === o.id} onClick={() => onPick(o.id)}>
          {o.color && <Dot color={o.color} size={10} />}{o.label}
        </button>
      ))}
    </div>
  );
}

/* ---------- Lancer le plan : à partir de quand ---------- */
function LaunchSheet({ month, regular, current, others = [], relaunch, onLaunch, onClose }) {
  const first = `${month}-01`;
  const { pay, date: payDate } = payDateOf(regular, month);
  const [mode, setMode] = useState(current && current !== first ? (current === payDate ? 'paie' : 'date') : payDate ? 'paie' : 'debut');
  const [date, setDate] = useState(current && current !== first ? current : payDate || first);
  const start = mode === 'debut' ? first : mode === 'paie' ? payDate : date;
  const clash = start ? others.find((o) => { const pr = periodOf(o); return start <= pr.end && periodEnd(start) >= pr.start; }) : null;
  return (
    <Sheet title="Lancer le plan" onClose={onClose}>
      <div className="stack" style={{ gap: 16 }}>
        <SheetHead title={relaunch ? 'Changer la période' : 'Lancer le plan'} onClose={onClose} />
        <div className="stack" style={{ gap: 6 }}>
          <h2 className="mp-sheet-title">Ton mois commence quand ?</h2>
          <p className="muted" style={{ margin: 0 }}>Ratio comparera ton plan à tes vraies dépenses pendant un mois, à partir de ce jour.</p>
        </div>
        <div className="mp-options" role="radiogroup" aria-label="Début du suivi">
          {payDate && (
            <button role="radio" aria-checked={mode === 'paie'} onClick={() => setMode('paie')}>
              <span className="grow"><b>Le jour de ma paie</b><span>{pay.label} reçu le {dayLabel(payDate)} → jusqu’au {dayLabel(periodEnd(payDate))}</span></span>
              <span className="mp-badge good">conseillé</span>
            </button>
          )}
          <button role="radio" aria-checked={mode === 'debut'} onClick={() => setMode('debut')}>
            <span className="grow"><b>Le 1er du mois</b><span>{periodLabel({ start: first, end: periodEnd(first) })}</span></span>
          </button>
          <button role="radio" aria-checked={mode === 'date'} onClick={() => setMode('date')}>
            <span className="grow"><b>Un autre jour</b><span>{mode === 'date' && date ? periodLabel({ start: date, end: periodEnd(date) }) : 'Choisir une date'}</span></span>
          </button>
        </div>
        {mode === 'date' && (
          <label className="field"><span className="field-label">Premier jour du plan</span>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        )}
        {clash && <p className="small minus" style={{ margin: 0 }}>Cette période chevauche le plan de {monthLabel(clash.month)} ({periodLabel(periodOf(clash))}) : pendant les jours communs, c’est le plan qui commence le plus tôt qui sert au suivi.</p>}
        <p className="mp-note"><Icon name="M12 11v5M12 8h.01" size={16} />Tu pourras toujours modifier ton plan en cours de mois.</p>
        <div className="q-foot">
          <button className="btn primary block q-main" disabled={!start} onClick={() => { onLaunch(start); onClose(); }}>
            <Icon name={CHECK} size={18} stroke={2.4} />{relaunch ? `Suivre ${periodLabel({ start, end: periodEnd(start) })}` : `Lancer dès le ${start ? dayLabel(start) : '…'}`}
          </button>
          {!start && <span className="q-why">Choisis le jour de début.</span>}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Objectif de reste à vivre ---------- */
function TargetSheet({ value, onSave, onClose }) {
  const [v, setV] = useState(value ?? '');
  return (
    <Sheet title="Objectif" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); onSave(v === '' ? null : Math.max(0, Number(v))); onClose(); }}>
        <SheetHead title="Reste à vivre visé" onClose={onClose} />
        <p className="muted" style={{ margin: 0 }}>Ce que tu veux garder pour vivre une fois tes enveloppes remplies. Ratio te dit si ton plan le tient.</p>
        <label className="field"><span className="field-label">Montant (€)</span>
          <input className="input" type="number" inputMode="decimal" min="0" step="10" value={v} onChange={(e) => setV(e.target.value)} placeholder="Sans objectif" autoFocus /></label>
        {value != null && <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={() => { onSave(null); onClose(); }}>Retirer l’objectif</button>}
        <div className="q-foot"><button className="btn primary block q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

/* ---------- Régularisation : le reste du mois précédent, redistribué hors plan ---------- */
function RegulCard({ data, actual, onChange, onRemoveLines }) {
  const [word, setWord] = useState('');
  const on = regulOn(data);
  const words = regulWords(data);
  const lines = regulLines(data);
  const set = (p) => onChange({ on, words, ...(data.regul || {}), ...p });
  return (
    <section className="stack" style={{ gap: 10 }}>
      <Toggle label="Régularisation hors plan" checked={on} onChange={(v) => { haptic(); set({ on: v, words }); }} />
      <p className="muted small" style={{ margin: 0 }}>
        Ton revenu du mois, c’est ton salaire. Le reste du mois précédent, redistribué vers tes comptes à son arrivée, ne compte ni dans tes enveloppes ni dans ta vie courante.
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
        </>
      )}
    </section>
  );
}

/* ---------- Réglages du plan (⋯) ---------- */
function SettingsSheet({ plan, data, accounts, actual, period, onAccount, onRegul, onRemoveRegulLines, onPeriod, onDraft, onDelete, onClose }) {
  const account = planAccount(data);
  return (
    <Sheet title="Réglages du plan" onClose={onClose}>
      <div className="stack" style={{ gap: 18 }}>
        <SheetHead title="Réglages du plan" onClose={onClose} />
        {accounts.length > 1 && (
          <label className="form-row compact-select" style={{ background: 'var(--bg)', borderRadius: 14, padding: '0 14px' }}>
            <span>Compte suivi</span>
            <select value={account || ''} onChange={(e) => onAccount(e.target.value || null)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{accountName(a)}</option>)}
              <option value="">Tous mes comptes</option>
            </select>
          </label>
        )}
        {accounts.length > 1 && <p className="muted small" style={{ margin: '-10px 0 0' }}>{account ? 'Seules les opérations de ce compte comptent. Les virements vers tes autres comptes sont des dépenses, ceux qui arrivent sont des revenus.' : 'Toutes tes opérations comptent ; les virements entre tes comptes restent neutres.'}</p>}
        <RegulCard data={data} actual={actual} onChange={onRegul} onRemoveLines={onRemoveRegulLines} />
        {plan.status === 'validated' && (
          <div className="stack" style={{ gap: 8 }}>
            <span className="muted small">Suivi {periodLabel(period)}.</span>
            <button className="btn block" onClick={onPeriod}>Changer la période</button>
            <button className="btn block" onClick={onDraft}>Arrêter le suivi</button>
          </div>
        )}
        <button className="q-danger" onClick={onDelete}><Icon name="trash" size={17} />Supprimer le plan de {monthLabel(plan.month)}</button>
      </div>
    </Sheet>
  );
}

/* ---------- Une ligne du plan ---------- */
function ItemSheet({ item, isIncome, blocks, blockId, colors, onSave, onDelete, onClose }) {
  const [label, setLabel] = useState(item.label);
  const [amount, setAmount] = useState(String(item.amount));
  const [yearly, setYearly] = useState(!!item.annual);
  const [annual, setAnnual] = useState(item.annual ? String(item.annual.amount) : String(Math.round(item.amount * 12)));
  const [due, setDue] = useState(item.annual?.month ?? new Date().getMonth());
  const [category, setCategory] = useState(item.category || '');
  const [source, setSource] = useState(item.source);
  const [to, setTo] = useState(blockId);
  return (
    <Sheet title={item.label} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        const n = yearly ? monthlyOf(Number(String(annual).replace(',', '.'))) : Math.abs(Number(String(amount).replace(',', '.')));
        if (!label.trim() || !n) { toast('Indique un nom et un montant.'); return; }
        onSave({ ...item, label: label.trim(), amount: n, category: category || null, source, annual: yearly ? { amount: Number(String(annual).replace(',', '.')), month: Number(due) } : undefined }, to);
        onClose();
      }}>
        <SheetHead title={isIncome ? 'Revenu' : 'Dépense'} onClose={onClose} />
        <label className="field"><span className="field-label">Nom</span>
          <AutoText className="input" value={label} onChange={(e) => setLabel(e.target.value)} /></label>
        {!isIncome && <Toggle label="Revient une fois par an (à lisser sur 12 mois)" checked={yearly} onChange={setYearly} />}
        {yearly ? (
          <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
            <label className="field grow"><span className="field-label">Montant par an (€)</span>
              <input className="input" type="number" inputMode="decimal" min="0" step="1" value={annual} onChange={(e) => setAnnual(e.target.value)} /></label>
            <label className="field grow"><span className="field-label">À payer en</span>
              <select className="input" value={due} onChange={(e) => setDue(e.target.value)}>{MOIS.map((m, i) => <option key={m} value={i}>{m}</option>)}</select></label>
          </div>
        ) : (
          <label className="field"><span className="field-label">Montant (€ par mois)</span>
            <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
        )}
        {yearly && <span className="muted small" style={{ marginTop: -6 }}>Soit {eur(monthlyOf(annual))} à mettre de côté chaque mois.</span>}
        <div className="segmented" role="radiogroup" aria-label="Nature">
          <button type="button" role="radio" aria-checked={source === 'reel'} onClick={() => setSource('reel')}>Habituel</button>
          <button type="button" role="radio" aria-checked={source === 'hypo'} onClick={() => setSource('hypo')}>Estimé</button>
        </div>
        <span className="muted small" style={{ marginTop: -6 }}>{source === 'reel' ? (item.ref ? 'Vu sur ton compte chaque mois : le suivi le reconnaît tout seul.' : 'Une dépense qui revient chaque mois.') : 'Un montant prévu à la louche.'}</span>
        {!isIncome && blocks.length > 1 && (
          <div className="field"><span className="field-label">Enveloppe</span>
            <Chips label="Enveloppe" value={to} onPick={setTo} options={blocks.map((b) => ({ id: b.id, label: b.title, color: colors[b.id] }))} /></div>
        )}
        {!isIncome && !item.ref && (
          <label className="form-row" style={{ background: 'var(--bg)', borderRadius: 14, padding: '0 14px' }}>
            <span>Suivre la catégorie</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              <option value="">Aucune</option>
              {SPENDING.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select>
          </label>
        )}
        <button type="button" className="q-danger" onClick={() => { onDelete(); onClose(); }}><Icon name="trash" size={17} />Retirer du plan</button>
        <div className="q-foot"><button className="btn primary block q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

/* ---------- Ajouter au plan ---------- */
const SAVING_WORDS = /livret|epargne|épargne|ldd|lep|\bpel\b|coffre|placement/i;
function AddSheet({ data, regular, usedRefs, preset, colors, left, onAdd, onClose }) {
  const [isIncome, setIsIncome] = useState(!!preset.isIncome);
  const guess = data.blocks.find((b) => familyOf(b) === 'quotidien') || data.blocks[0];
  const [to, setTo] = useState(preset.blockId || guess?.id);
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [count, setCount] = useState(0);
  const options = regular.filter((r) => (isIncome ? r.kind === 'revenu' : r.kind !== 'revenu') && !usedRefs.has(r.key));
  const n = Math.abs(Number(String(amount).replace(',', '.'))) || 0;
  const target = data.blocks.find((b) => b.id === to);
  // Une suggestion va dans l'enveloppe qui lui ressemble
  const autoBlock = (r) => {
    if (SAVING_WORDS.test(r.label || '')) return data.blocks.find((b) => familyOf(b) === 'epargne');
    if (r.kind === 'abonnement') return data.blocks.find((b) => b.theme === 'abonnements') || data.blocks.find((b) => familyOf(b) === 'fixe');
    return data.blocks.find((b) => b.theme === 'charges') || data.blocks.find((b) => familyOf(b) === 'fixe');
  };
  const added = () => { haptic(); setCount((c) => c + 1); };
  return (
    <Sheet title="Ajouter au plan" onClose={onClose}>
      <form className="stack" style={{ gap: 16 }} onSubmit={(e) => {
        e.preventDefault();
        if (!label.trim() || !n) return;
        onAdd(newItem(label.trim(), n), isIncome, isIncome ? null : to);
        setLabel(''); setAmount(''); added();
        toast(isIncome ? 'Revenu ajouté.' : `Ajouté à ${target?.title}.`);
      }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{count ? `${count} ajout${count > 1 ? 's' : ''}` : 'Ajouter au plan'}</b><span />
        </div>
        <div className="segmented" role="radiogroup" aria-label="Type">
          <button type="button" role="radio" aria-checked={!isIncome} onClick={() => setIsIncome(false)}>Une dépense</button>
          <button type="button" role="radio" aria-checked={isIncome} onClick={() => setIsIncome(true)}>Un revenu</button>
        </div>
        {options.length > 0 && (
          <div className="stack" style={{ gap: 8 }}>
            <span className="field-label">Tes {isIncome ? 'revenus' : 'dépenses'} habituels pas encore prévus</span>
            <div className="card-rows" style={{ background: 'var(--bg)' }}>
              {options.slice(0, 8).map((r) => {
                const b = isIncome ? null : autoBlock(r) || target;
                return (
                  <button type="button" key={r.key} className="item-row add-option" onClick={() => { onAdd(newItem(r.label, r.amount, { source: 'reel', ref: r.key }), isIncome, b?.id); added(); }}
                    aria-label={`Ajouter ${r.label}, ${eur(Math.abs(r.amount))}${b ? ` à ${b.title}` : ''}`}>
                    <span className="grow" style={{ minWidth: 0 }}><span className="ellipsis" style={{ display: 'block' }}>{r.label}</span><span className="muted small">vers le {r.day}{b ? ` · ${b.title}` : ''}</span></span>
                    <b className={isIncome ? 'plus' : ''}>{eur(Math.abs(r.amount))}</b>
                    <Icon name="plus" size={18} stroke={2} />
                  </button>
                );
              })}
            </div>
            <div className="mp-or" aria-hidden="true"><span />ou à la main<span /></div>
          </div>
        )}
        <div className="row" style={{ gap: 10, alignItems: 'flex-end' }}>
          <label className="field grow"><span className="field-label">Nom</span>
            <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={isIncome ? 'Prime, vente, aide…' : 'Restaurant, cadeau, sortie…'} /></label>
          <label className="field" style={{ width: 110 }}><span className="field-label">Montant</span>
            <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} placeholder="€" /></label>
        </div>
        {!isIncome && (
          <div className="field"><span className="field-label">Dans quelle enveloppe ?</span>
            <Chips label="Enveloppe" value={to} onPick={setTo} options={data.blocks.map((b) => ({ id: b.id, label: b.title, color: colors[b.id] }))} /></div>
        )}
        <div className="q-foot">
          <button className="btn primary block q-main" disabled={!label.trim() || !n}>
            {n ? (isIncome ? `Ajouter ${eur(n)} de revenu` : `Ajouter ${eur(n)} à ${target?.title || 'l’enveloppe'}`) : 'Ajouter'}
          </button>
          {(!label.trim() || !n) ? <span className="q-why">Indique un nom et un montant.</span>
            : <span className="q-why">Reste à vivre après ajout : {eur(left + (isIncome ? n : -n))}</span>}
        </div>
      </form>
    </Sheet>
  );
}

/* ---------- Une enveloppe : nom, famille, plafond, couleur, objectif ---------- */
function BlockSheet({ block, color: autoColor, isNew, onSave, onDelete, onClose }) {
  const [title, setTitle] = useState(block.title);
  const [family, setFamily] = useState(familyOf(block));
  const [color, setColor] = useState(block.color || null);
  const [limit, setLimit] = useState(block.limit ?? '');
  const [cats, setCats] = useState(new Set(block.categories || []));
  const [goal, setGoal] = useState({ label: block.goal?.label || '', target: block.goal?.target ?? '', saved: block.goal?.saved ?? '' });
  const toggle = (c) => setCats((s) => { const n = new Set(s); if (n.has(c)) n.delete(c); else n.add(c); return n; });
  return (
    <Sheet title={isNew ? 'Nouvelle enveloppe' : block.title} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => {
        e.preventDefault();
        const g = goal.target !== '' ? { label: goal.label.trim() || 'Objectif', target: Math.max(0, Number(goal.target)), saved: Math.max(0, Number(goal.saved) || 0) } : null;
        onSave({ ...block, title: title.trim() || block.title, family, limit: limit === '' ? null : Math.max(0, Number(limit)), categories: [...cats], color: color || null, goal: family === 'epargne' ? g : null });
        onClose();
      }}>
        <SheetHead title={isNew ? 'Nouvelle enveloppe' : 'Enveloppe'} onClose={onClose} />
        <label className="field"><span className="field-label">Nom</span>
          <AutoText className="input" value={title} onChange={(e) => setTitle(e.target.value)} autoFocus={isNew} /></label>
        <div className="field"><span className="field-label">Famille</span>
          <Chips label="Famille" value={family} onPick={setFamily} options={FAMILIES.map((f) => ({ id: f.id, label: f.short }))} /></div>
        <span className="muted small" style={{ marginTop: -6 }}>{{ epargne: 'Mise de côté en premier, dès que le salaire arrive.', fixe: 'Ce qui part tout seul : loyer, factures, abonnements.', quotidien: 'Ce que tu dépenses au fil des jours : courses, sorties…', cote: 'Ce qui ne tombe pas tous les mois : projets, dépenses annuelles.' }[family]}</span>
        <label className="field"><span className="field-label">{family === 'quotidien' ? 'Budget du mois (€, facultatif)' : 'Plafond du mois (€, facultatif)'}</span>
          <input className="input" type="number" inputMode="decimal" min="0" step="1" value={limit} onChange={(e) => setLimit(e.target.value)} placeholder="Sinon, la somme des lignes" /></label>
        {family === 'epargne' && (
          <div className="stack" style={{ gap: 10, padding: 14, borderRadius: 16, background: 'var(--bg)' }}>
            <span className="field-label">Objectif (facultatif)</span>
            <input className="input" value={goal.label} onChange={(e) => setGoal({ ...goal, label: e.target.value })} placeholder="Vacances d’été, coussin de sécurité…" aria-label="Nom de l’objectif" />
            <div className="row" style={{ gap: 8 }}>
              <label className="field grow"><span className="field-label">À atteindre (€)</span>
                <input className="input" type="number" inputMode="decimal" min="0" value={goal.target} onChange={(e) => setGoal({ ...goal, target: e.target.value })} /></label>
              <label className="field grow"><span className="field-label">Déjà de côté (€)</span>
                <input className="input" type="number" inputMode="decimal" min="0" value={goal.saved} onChange={(e) => setGoal({ ...goal, saved: e.target.value })} /></label>
            </div>
          </div>
        )}
        <ColorField label="Couleur" value={color || autoColor} onChange={setColor} />
        {color && <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)', marginTop: -6 }} onClick={() => setColor(null)}>Couleur d’origine</button>}
        <details className="mp-details">
          <summary>Suivi : catégories comptées dans cette enveloppe{cats.size ? ` (${cats.size})` : ''}</summary>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0, marginTop: 10 }}>
            {SPENDING.map((c) => <button type="button" key={c.id} aria-pressed={cats.has(c.id)} onClick={() => toggle(c.id)}>{c.label}</button>)}
          </div>
          <span className="muted small">Les dépenses de ces catégories qui ne correspondent à aucune ligne seront comptées ici.</span>
        </details>
        {!isNew && <button type="button" className="q-danger" onClick={async () => {
          if (block.items.length && !await ask(`Supprimer « ${block.title} » et ses ${block.items.length} ligne${block.items.length > 1 ? 's' : ''} ?`, { ok: 'Supprimer', danger: true })) return;
          onDelete(); onClose();
        }}><Icon name="trash" size={17} />Supprimer l’enveloppe</button>}
        <div className="q-foot"><button className="btn primary block q-main">{isNew ? 'Créer l’enveloppe' : 'Enregistrer'}</button></div>
      </form>
    </Sheet>
  );
}

/* ---------- Jour de paie : répartir le salaire qui vient d'arriver ---------- */
function PaySheet({ data, colors, tx, period, onApply, onClose }) {
  const totals = planTotals(data);
  const [budgets, setBudgets] = useState(() => Object.fromEntries(totals.blocks.map((t) => [t.id, t.budget])));
  const [auto, setAuto] = useState(!!data.autoSort);
  const minOf = (b) => (b.items.length === 1 && b.limit == null ? 0 : planTotals({ incomes: [], blocks: [{ ...b, limit: null }] }).blocks[0].items);
  const spend = Object.values(budgets).reduce((s, v) => s + v, 0);
  const left = totals.income - spend;
  const N = Math.round((Date.parse(period.end + 'T12:00:00') - Date.parse(period.start + 'T12:00:00')) / 86400000) + 1;
  const step = (b, d) => { haptic(); setBudgets((x) => ({ ...x, [b.id]: Math.max(minOf(b), Math.round((x[b.id] + d) / 10) * 10) })); };
  return (
    <Sheet title="Jour de paie" onClose={onClose}>
      <div className="stack" style={{ gap: 16 }}>
        <SheetHead title={cap(new Date(tx.booking_date + 'T12:00:00').toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' }))} onClose={onClose} />
        <div className="stack" style={{ gap: 6 }}>
          <span className="mp-caps plus">Ton salaire est arrivé</span>
          <h2 className="mp-sheet-title">{eur(tx.amount)} à répartir</h2>
          <p className="muted" style={{ margin: 0 }}>Ratio a repris ton plan. Ajuste si besoin, puis confirme.</p>
        </div>
        <div className="mp-card">
          {blocksByFamily(data.blocks).flatMap((f) => f.blocks).map((b) => {
            const fixed = familyOf(b) === 'fixe';
            const v = budgets[b.id];
            return (
              <div key={b.id} className="mp-pay-row">
                <div className="row" style={{ gap: 8 }}>
                  <Dot color={colors[b.id]} />
                  <span className="grow" style={{ minWidth: 0, fontWeight: 600 }}>{b.title}{fixed && <span className="muted small" style={{ display: 'block', fontWeight: 500 }}>part tout seul</span>}</span>
                  {fixed ? <><b className="num">{eur(v)}</b><span className="mp-lock" aria-label="Fixe"><Icon name={LOCK} size={16} /></span></> : <>
                    <button type="button" className="mp-step" aria-label={`Moins pour ${b.title}`} disabled={v <= minOf(b)} onClick={() => step(b, -10)}><Icon name="M5 12h14" size={16} stroke={2.4} /></button>
                    <b className="num mp-step-v">{eur(v)}</b>
                    <button type="button" className="mp-step" aria-label={`Plus pour ${b.title}`} onClick={() => step(b, 10)}><Icon name="plus" size={16} stroke={2.4} /></button>
                  </>}
                </div>
                {!fixed && <div className="mp-bar thin"><span style={{ width: `${Math.min(100, (v / Math.max(1, totals.income)) * 100)}%`, background: colors[b.id] }} /></div>}
              </div>
            );
          })}
        </div>
        <div className={'mp-left' + (left < 0 ? ' neg' : '')}>
          <span className="grow"><span className="muted small">Reste à vivre</span><b className="num" style={{ display: 'block', fontSize: 28 }}>{eur(left)}</b></span>
          <span style={{ textAlign: 'right' }}><b style={{ display: 'block' }}>≈ {eur(Math.max(0, left) / N)} / jour</b><span className="muted small">sur {N} jours</span></span>
        </div>
        <Toggle label="Faire pareil à chaque salaire, sans me demander" checked={auto} onChange={setAuto} />
        <div className="q-foot">
          <button className="btn primary block q-main" onClick={() => { onApply(budgets, auto); onClose(); }}><Icon name={CHECK} size={18} stroke={2.4} />C’est réparti</button>
          <span className="q-why">Tes comptes ne bougent pas : c’est ton plan qui se met à jour.</span>
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Premier plan du mois ---------- */
function CreateView({ month, accounts, prev, onCreate }) {
  const mainAccount = accounts.filter((a) => !a.hidden && !isSavings(a))[0]?.id || accounts.find((a) => !a.hidden)?.id || null;
  const [account, setAccount] = useState(mainAccount);
  const [kind, setKind] = useState('prefill');
  const opts = [
    { id: 'prefill', title: 'Partir de mes habitudes', sub: 'Salaire, loyer, abonnements… déjà rangés. Tu ajustes.', icon: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4' },
    ...(prev ? [{ id: 'copy', title: `Reprendre ${monthLabel(prev.month)}`, sub: 'Les mêmes enveloppes et montants', icon: 'M8 8h12v12H8zM16 8V4H4v12h4' }] : []),
    { id: 'blank', title: 'Partir de zéro', sub: 'Des enveloppes vides, tu ajoutes tout toi-même', icon: 'M12 5v14M5 12h14' },
  ];
  return (
    <div className="stack" style={{ gap: 16 }}>
      <div className="stack" style={{ gap: 8 }}>
        <span className="mp-caps">Plan du mois</span>
        <h2 className="mp-title">Prépare {monthLabel(month)}</h2>
        <p className="muted" style={{ margin: 0 }}>Répartis ton salaire dans des enveloppes et vois ce qu’il te reste pour vivre. Rien ne bouge sur tes comptes.</p>
      </div>
      <div className="mp-options" role="radiogroup" aria-label="Point de départ">
        {opts.map((o) => (
          <button key={o.id} role="radio" aria-checked={kind === o.id} onClick={() => setKind(o.id)}>
            <span className="mp-ico" aria-hidden="true"><Icon name={o.icon} size={20} /></span>
            <span className="grow"><b>{o.title}</b><span>{o.sub}</span></span>
          </button>
        ))}
      </div>
      {accounts.length > 1 && (
        <label className="form-row compact-select" style={{ background: 'var(--surface)', borderRadius: 16, padding: '0 14px' }}>
          <span className="row" style={{ gap: 8 }}>{account && <Dot color={accountColor(accounts.find((a) => a.id === account))} size={9} />}Compte suivi</span>
          <select value={account || ''} onChange={(e) => setAccount(e.target.value || null)}>
            {accounts.filter((a) => !a.hidden || a.id === account).map((a) => <option key={a.id} value={a.id}>{accountName(a)}</option>)}
            <option value="">Tous mes comptes</option>
          </select>
        </label>
      )}
      <div className="mp-actions"><button className="btn primary block" onClick={() => onCreate(kind, account)}>Créer mon plan</button></div>
    </div>
  );
}

/* ---------- Écran ---------- */
export default function MonthPlan({ regular, plans, txs, allTxs = txs, accounts = [], overrides = [], onTrack }) {
  const all = useStore((s) => s.bank_month_plans);
  const now = new Date();
  const current = monthOf(now);
  const today = ymdOf(now);
  const [month, setMonth] = useState(() => {
    const live = all.find((p) => p.status === 'validated' && p.data?.blocks && (() => { const pr = periodOf(p); return today >= pr.start && today <= pr.end; })());
    return live ? live.month : all.some((p) => p.month === shiftMonth(current, 1)) ? shiftMonth(current, 1) : current;
  });
  const [sheet, setSheet] = useState(null);
  const [open, setOpen] = useState(() => new Set());
  const [modeChoice, setMode] = useState(null);
  const plan = all.find((p) => p.month === month);
  const prev = all.find((p) => p.month === shiftMonth(month, -1));
  const data = plan?.data?.blocks ? plan.data : null;
  const totals = useMemo(() => (data ? planTotals(data) : null), [data]);
  const account = data ? planAccount(data) : null;
  const accRegular = useMemo(() => (account
    ? regularItems(allTxs.filter((t) => t.account_id === account), overrides, new Date(), { transfers: true }).items
    : regular), [account, allTxs, overrides, regular]);
  const colors = useMemo(() => (data ? blockColors(data.blocks) : {}), [data]);
  const period = plan ? periodOf(plan) : null;
  const tracking = plan?.status === 'validated' && !!data && today >= period.start;
  const actual = useMemo(() => (data && period ? planActuals(data, data.account ? allTxs : txs, period) : null), [data, txs, allTxs, period?.start]); // eslint-disable-line
  const alerts = useMemo(() => (tracking ? planAlerts(data, actual, now, period) : null), [tracking, data, actual, period?.start]); // eslint-disable-line
  const day = useMemo(() => (alerts ? dayBudget(alerts, actual, period, now) : null), [alerts]); // eslint-disable-line
  const mode = tracking ? (modeChoice || 'suivre') : 'preparer';
  const pj = isPJ(usePrefs());

  const save = (next) => update('bank_month_plans', plan.id, { data: next });
  const mutate = (fn) => { const next = structuredClone(data); fn(next); save(next); };
  const usedRefs = new Set(data ? [...data.incomes, ...data.blocks.flatMap((b) => b.items)].map((i) => i.ref).filter(Boolean) : []);
  const target = plan?.target_left != null ? Number(plan.target_left) : null;
  const regularByKey = useMemo(() => new Map(accRegular.map((r) => [keyOf(r.key), r])), [accRegular]);

  // Salaire arrivé et pas encore réparti
  const payTx = useMemo(() => {
    if (!data || !period || data.autoSort) return null;
    const salary = [...data.incomes].filter((i) => i.ref).sort((a, b) => b.amount - a.amount)[0];
    if (!salary) return null;
    const from = addDays(period.start, -7);
    const tx = allTxs.find((t) => t.amount > 0 && t.key === keyOf(salary.ref) && t.booking_date >= from && t.booking_date <= period.end);
    return tx && tx.id !== data.paySorted && today >= tx.booking_date && today <= period.end ? tx : null;
  }, [data, period?.start, allTxs]); // eslint-disable-line

  async function create(kind, acc) {
    const regs = acc ? regularItems(allTxs.filter((t) => t.account_id === acc), overrides, new Date(), { transfers: true }).items : regular;
    const content = kind === 'prefill' ? prefilledPlan(regs, plans, month, acc) : kind === 'copy' ? { ...copyPlan(prev.data), account: acc } : emptyPlan(acc);
    // Au quotidien : la moyenne des 3 derniers mois de courses, en estimation
    if (kind === 'prefill') {
      const q = content.blocks.find((b) => familyOf(b) === 'quotidien');
      const cats = new Set(q?.categories || []);
      const months = [1, 2, 3].map((k) => shiftMonth(current, -k));
      const pool = (acc ? allTxs.filter((t) => t.account_id === acc) : txs).filter((t) => t.amount < 0 && t.status === 'BOOK' && cats.has(t.category) && months.includes(t.booking_date.slice(0, 7)));
      const avg = Math.round(pool.reduce((s2, t) => s2 - Number(t.amount), 0) / 3 / 10) * 10;
      if (q && avg > 0) q.items.push(newItem('Courses', avg, { category: 'courses' }));
    }
    // Ce qui reste du mois d'avant : reporté en revenu, ou envoyé vers l'épargne
    if (prev?.status === 'validated' && prev.data?.blocks && prev.data.leftover) {
      try {
        const pp = periodOf(prev);
        const pa = planActuals(prev.data, prev.data.account ? allTxs : txs, pp);
        const pal = planAlerts(prev.data, pa, now, pp);
        const rest = Math.round(Math.max(0, dayBudget(pal, pa, pp, now).available));
        if (rest > 0) {
          const label = `Reste de ${monthLabel(prev.month)}`;
          content.incomes.push(newItem(label, rest));
          if (prev.data.leftover === 'epargne') {
            let ep = content.blocks.find((b) => familyOf(b) === 'epargne');
            if (!ep) { ep = newBlock('epargne'); content.blocks.unshift(ep); }
            ep.items.push(newItem(label, rest));
          }
        }
      } catch { /* sans suivi exploitable, rien à reporter */ }
    }
    await insert('bank_month_plans', { month, status: 'draft', data: content, target_left: kind === 'copy' ? prev.target_left ?? null : null });
    haptic();
  }

  function saveItem(zone, it, to) {
    mutate((d) => {
      const list = zone === 'incomes' ? d.incomes : d.blocks.find((b) => b.id === zone).items;
      const i = list.findIndex((x) => x.id === it.id);
      if (zone !== 'incomes' && to && to !== zone) { list.splice(i, 1); d.blocks.find((b) => b.id === to).items.push(it); } else list[i] = it;
    });
  }

  /** Couvrir un dépassement : la ligne (ou l'enveloppe) grandit, une enveloppe qui a de la marge rétrécit d'autant */
  function cover(blockId, itemId, amount, source) {
    mutate((d) => {
      const b = d.blocks.find((x) => x.id === blockId);
      if (itemId) { const it = b.items.find((x) => x.id === itemId); it.amount = Math.round((Number(it.amount) + amount) * 100) / 100; }
      else b.limit = Math.round(((b.limit != null ? Number(b.limit) : planTotals({ incomes: [], blocks: [b] }).blocks[0].items) + amount) * 100) / 100;
      if (!source) return;
      const s = d.blocks.find((x) => x.id === source.id);
      let need = Math.min(amount, source.margin);
      const linesSum = s.items.reduce((t, i) => t + Number(i.amount), 0);
      if (s.limit != null && Number(s.limit) - need >= linesSum) { s.limit = Number(s.limit) - need; return; }
      if (s.limit != null) { need -= Number(s.limit) - linesSum; s.limit = linesSum; }
      for (const it of [...s.items].filter((i) => !i.ref).sort((x, y) => y.amount - x.amount)) {
        if (need <= 0) break;
        const take = Math.min(need, Number(it.amount));
        it.amount = Math.round((Number(it.amount) - take) * 100) / 100;
        need -= take;
      }
    });
    haptic();
    toast(source ? `${eur(amount)} pris sur ${source.title}.` : `${eur(amount)} pris sur ton reste à vivre.`);
  }

  function applyPay(budgets, auto) {
    mutate((d) => {
      for (const b of d.blocks) {
        const v = budgets[b.id];
        if (v == null || familyOf(b) === 'fixe') continue;
        const cur = planTotals({ incomes: [], blocks: [b] }).blocks[0];
        if (Math.abs(v - cur.budget) < 0.01) continue;
        if (b.items.length === 1 && b.limit == null) b.items[0].amount = v;
        else b.limit = Math.max(cur.items, v);
      }
      d.paySorted = payTx.id;
      if (auto) d.autoSort = true; else delete d.autoSort;
    });
    haptic();
    toast('Salaire réparti.');
  }

  const status = !plan ? '' : plan.status === 'validated' ? (today < period.start ? `Lancé · dès le ${dayLabel(period.start)}` : today > period.end ? 'Terminé' : `${dayLabel(period.start)} → ${dayLabel(period.end)}`) : 'En préparation';
  const toggleOpen = (id) => setOpen((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });

  /* ---------- Préparer ---------- */
  const lineRow = (it, zone, isIncome) => (
    <button key={it.id} className="mp-line" onClick={() => setSheet((cur) => ({ type: 'item', it, zone, isIncome, back: cur?.type === 'env' ? cur : null }))}>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="ellipsis" style={{ display: 'block' }}>{it.label}</span>
        {it.annual ? <span className="muted small">{eur(it.annual.amount)} en {MOIS[it.annual.month]} · lissé sur 12 mois</span>
          : it.ref && regularByKey.get(keyOf(it.ref)) ? <span className="muted small">vers le {regularByKey.get(keyOf(it.ref)).day}</span> : null}
      </span>
      <Tag it={it} />
      <b className={'num' + (isIncome ? ' plus' : '')}>{eur(it.amount)}</b>
    </button>
  );

  const envelope = (b) => {
    const t = totals.blocks.find((x) => x.id === b.id);
    const isOpen = open.has(b.id);
    const allReel = b.items.length && b.items.every((i) => i.source === 'reel');
    const sub = isOpen ? `${b.items.length} ligne${b.items.length > 1 ? 's' : ''}${allReel ? ' · toutes habituelles' : ''}` : b.items.length ? b.items.map((i) => i.label).join(', ') : 'vide';
    return (
      <div key={b.id} className="mp-card">
        <button className="mp-env-head" aria-expanded={isOpen} onClick={() => toggleOpen(b.id)}>
          <Dot color={colors[b.id]} />
          <span className="grow" style={{ minWidth: 0 }}><b className="ellipsis" style={{ display: 'block', fontSize: 17 }}>{b.title}</b><span className="muted small ellipsis" style={{ display: 'block' }}>{b.limit != null ? `${t.limit != null && t.items < t.limit ? 'budget' : 'plafond'} ${eur(t.limit)} · ` : ''}{sub}</span></span>
          <b className="num" style={{ fontSize: 17 }}>{eur(t.budget)}</b>
          <Icon name={isOpen ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} size={18} />
        </button>
        {b.goal && (
          <div className="mp-goal">
            <span className="row" style={{ justifyContent: 'space-between' }}><span className="muted small">{b.goal.label}</span><span className="num small">{eur(b.goal.saved)} / {eur(b.goal.target)}</span></span>
            <div className="mp-bar thin"><span style={{ width: `${Math.min(100, (b.goal.saved / Math.max(1, b.goal.target)) * 100)}%`, background: colors[b.id] }} /></div>
          </div>
        )}
        {t.overLimit > 0 && <span className="small minus" style={{ padding: '0 16px 10px', display: 'block' }}>Les lignes dépassent le plafond de {eur(t.overLimit)}</span>}
        {isOpen && (
          <>
            {b.items.map((it) => lineRow(it, b.id, false))}
            <button className="mp-line mp-add" onClick={() => setSheet({ type: 'add', preset: { blockId: b.id } })}><Icon name="plus" size={17} stroke={2.2} />Ajouter à {b.title}</button>
            <button className="mp-line mp-add" onClick={() => setSheet({ type: 'block', b })}><Icon name={PEN} size={17} />Modifier l’enveloppe</button>
          </>
        )}
      </div>
    );
  };

  const prepare = () => {
    const segs = blocksByFamily(data.blocks).flatMap((f) => f.blocks).map((b) => ({ id: b.id, label: b.title, value: totals.blocks.find((x) => x.id === b.id).budget, color: colors[b.id] })).filter((s) => s.value > 0);
    const base = Math.max(totals.income, totals.spend, 1);
    return (
      <>
        <section className="mp-hero">
          <span className="mp-caps">Reste à vivre prévu</span>
          <b className={'mp-big num' + (totals.left < 0 ? ' minus' : '')}>{eur(totals.left)}</b>
          <span className="muted"><span className="plus">{eur(totals.income)} de revenus</span> − {eur(totals.spend)} dans tes enveloppes</span>
          <div className="mp-flow" role="img" aria-label={`Répartition : ${segs.map((s) => `${s.label} ${eur(s.value)}`).join(', ')}, reste à vivre ${eur(totals.left)}`}>
            {segs.map((s) => <span key={s.id} style={{ width: `${(s.value / base) * 100}%`, background: s.color }} />)}
            {totals.left > 0 && <span className="rest" style={{ flex: 1 }} />}
          </div>
          {target != null ? (
            <div className={'mp-state ' + (totals.left >= target ? 'good' : 'warn')}>
              <Icon name={totals.left >= target ? CHECK : ALERT} size={18} stroke={2.4} />
              <span className="grow">{totals.left >= target ? <>Objectif {eur(target)} tenu, <b>{eur(totals.left - target)} de marge</b></> : <>Il manque <b>{eur(target - totals.left)}</b> pour ton objectif de {eur(target)}</>}</span>
              <button className="link" onClick={() => setSheet({ type: 'target' })}>Changer</button>
            </div>
          ) : (
            <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setSheet({ type: 'target' })}>Fixer un objectif de reste à vivre</button>
          )}
        </section>

        <section className="stack" style={{ gap: 10 }}>
          <div className="between"><h2 className="mp-h2">Revenus</h2><b className="num plus">{eur(totals.income)}</b></div>
          <div className="mp-card">
            {data.incomes.map((it) => lineRow(it, 'incomes', true))}
            <button className="mp-line mp-add" onClick={() => setSheet({ type: 'add', preset: { isIncome: true } })}><Icon name="plus" size={17} stroke={2.2} />Ajouter un revenu</button>
          </div>
        </section>

        <section className="stack" style={{ gap: 10 }}>
          <div className="between"><h2 className="mp-h2">Enveloppes</h2><b className="num">{eur(totals.spend)}</b></div>
          {blocksByFamily(data.blocks).filter((f) => f.blocks.length).map((f) => (
            <div key={f.id} className="stack" style={{ gap: 8 }}>
              <div className="between mp-family"><span className="mp-caps">{f.label}</span><span className="num muted small">{eur(f.blocks.reduce((s, b) => s + totals.blocks.find((x) => x.id === b.id).budget, 0))}</span></div>
              {f.blocks.map(envelope)}
            </div>
          ))}
          <button className="mp-new" onClick={() => setSheet({ type: 'block', b: newBlock('perso'), isNew: true })}><Icon name="plus" size={18} stroke={2.2} />Nouvelle enveloppe</button>
        </section>

        <div className="mp-actions">
          <button className="btn" onClick={() => setSheet({ type: 'add', preset: {} })}><Icon name="plus" size={18} stroke={2.2} />Ajouter</button>
          {plan.status === 'draft'
            ? <button className="btn primary grow" onClick={() => setSheet({ type: 'launch' })}>Lancer le plan</button>
            : tracking ? <button className="btn primary grow" onClick={() => setMode('suivre')}>Voir le suivi</button>
              : <button className="btn grow" onClick={() => setSheet({ type: 'launch', relaunch: true })}>Suivi dès le {dayLabel(period.start)}</button>}
        </div>
        <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>Rien ne bouge sur tes comptes : c’est un plan.</p>
      </>
    );
  };

  /* ---------- Préparer, en Plein Jour : l'équation du mois, puis les enveloppes en tuiles ---------- */
  const preparePJ = () => {
    const segs = blocksByFamily(data.blocks).flatMap((f) => f.blocks).map((b) => ({ id: b.id, label: b.title, value: totals.blocks.find((x) => x.id === b.id).budget, color: colors[b.id] })).filter((x) => x.value > 0);
    const base = Math.max(totals.income, totals.spend, 1);
    return (
      <>
        <section className="view-card mpj-hero">
          <span className="caps">Reste à vivre prévu</span>
          <b className={'mpj-big' + (totals.left < 0 ? ' minus' : '')}>{eur(totals.left)}</b>
          <div className="pjb-bar mpj-bar" role="img" aria-label={`Répartition : ${segs.map((x) => `${x.label} ${eur(x.value)}`).join(', ')}, reste à vivre ${eur(totals.left)}`}>
            {segs.map((x) => <i key={x.id} style={{ width: `${(x.value / base) * 100}%`, background: x.color }} />)}
          </div>
          <ul className="pjb-legend mpj-eq">
            <li><span className="mpj-op">+</span>Revenus<b className="plus">{eur(totals.income)}</b></li>
            <li><span className="mpj-op">−</span>Enveloppes<b>{eur(totals.spend)}</b></li>
            <li className="mpj-eq-total"><span className="mpj-op">=</span>Reste à vivre<b className={totals.left < 0 ? 'minus' : ''}>{eur(totals.left)}</b></li>
          </ul>
          {target != null ? (
            <button className={'mp-state ' + (totals.left >= target ? 'good' : 'warn')} onClick={() => setSheet({ type: 'target' })}>
              <Icon name={totals.left >= target ? CHECK : ALERT} size={18} stroke={2.4} />
              <span className="grow" style={{ textAlign: 'left' }}>{totals.left >= target ? <>Objectif {eur(target)} tenu : <b>{eur(totals.left - target)} de marge</b></> : <>Il manque <b>{eur(target - totals.left)}</b> pour ton objectif de {eur(target)}</>}</span>
              <Icon name="right" size={16} />
            </button>
          ) : <button className="btn sm" style={{ alignSelf: 'flex-start' }} onClick={() => setSheet({ type: 'target' })}><Icon name={CHECK} size={15} />Fixer un objectif</button>}
        </section>

        <section className="stack" style={{ gap: 8 }}>
          <div className="between"><h2 className="caps">Revenus</h2><b className="num plus">{eur(totals.income)}</b></div>
          <div className="mp-card">
            {data.incomes.map((it) => lineRow(it, 'incomes', true))}
            <button className="mp-line mp-add" onClick={() => setSheet({ type: 'add', preset: { isIncome: true } })}><Icon name="plus" size={17} stroke={2.2} />Ajouter un revenu</button>
          </div>
        </section>

        {blocksByFamily(data.blocks).filter((f) => f.blocks.length).map((f) => (
          <section key={f.id} className="stack" style={{ gap: 8 }}>
            <div className="between"><h2 className="caps">{f.label}</h2><span className="num muted small">{eur(f.blocks.reduce((t, b) => t + totals.blocks.find((x) => x.id === b.id).budget, 0))}</span></div>
            <div className="mpj-grid">
              {f.blocks.map((b) => {
                const t = totals.blocks.find((x) => x.id === b.id);
                const c = colors[b.id];
                return (
                  <button key={b.id} className="mpj-env" style={{ ...tileVars(c), color: inkFor(c) }} onClick={() => setSheet({ type: 'env', id: b.id })} aria-label={`${b.title} : ${eur(t.budget)}, ${b.items.length} ligne${b.items.length > 1 ? 's' : ''}. Ouvrir`}>
                    <span className="mpj-env-t">{b.title}</span>
                    <b>{eur(t.budget)}</b>
                    <small>{b.items.length ? b.items.map((i) => i.label).join(', ') : 'vide : touche pour ajouter'}</small>
                    {t.overLimit > 0 && <small className="mpj-warn">Dépasse le plafond de {eur(t.overLimit)}</small>}
                  </button>
                );
              })}
            </div>
          </section>
        ))}
        <button className="mpj-new" onClick={() => setSheet({ type: 'block', b: newBlock('perso'), isNew: true })}><Icon name="plus" size={18} stroke={2.2} />Nouvelle enveloppe</button>
        <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>Rien ne bouge sur tes comptes : c’est un plan.</p>
        <div className="q-foot mpj-foot">
          {plan.status === 'draft'
            ? <button className="btn primary q-main" onClick={() => setSheet({ type: 'launch' })}>Lancer le plan</button>
            : tracking ? <button className="btn primary q-main" onClick={() => setMode('suivre')}>Voir le suivi</button>
              : <button className="btn q-main" onClick={() => setSheet({ type: 'launch', relaunch: true })}>Suivi dès le {dayLabel(period.start)}</button>}
        </div>
      </>
    );
  };

  /* ---------- Suivre ---------- */
  const follow = () => {
    const life = alerts.life;
    const pace = life.tone === 'over' ? { tone: 'bad', icon: ALERT, text: <>Reste à vivre dépassé de <b>{eur(life.spent - life.planned)}</b>.</> }
      : life.tone === 'fast' ? { tone: 'warn', icon: ALERT, text: <>Un peu plus vite que prévu : vise <b>{eur(day.perDay)} par jour</b>.</> }
        : { tone: 'good', icon: CHECK, text: day.ahead > 0 ? 'Tu dépenses un peu moins vite que prévu.' : 'Tu es dans le rythme.' };
    // Où prendre de quoi couvrir un dépassement : l'enveloppe qui a le plus de marge
    const sourceFor = (id, x) => alerts.rows.filter((r) => r.id !== id && r.margin >= 1 && familyOf(data.blocks.find((b) => b.id === r.id)) !== 'epargne').sort((a, b) => b.margin - a.margin)[0] || null;
    const famIdx = (r) => FAMILIES.findIndex((f) => f.id === familyOf(data.blocks.find((b) => b.id === r.id)));
    const rows = [...alerts.rows].filter((r) => r.budget > 0.5 || r.spent > 0.5).sort((a, b) => (b.over > 0.5) - (a.over > 0.5) || famIdx(a) - famIdx(b));
    return (
      <>
        <section className="mp-hero">
          <span className="mp-caps">Il te reste pour vivre</span>
          <span className="row" style={{ alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}><b className={'mp-big num' + (day.available < 0 ? ' minus' : '')}>{eur(Math.max(0, day.available))}</b><b style={{ fontSize: 17 }}>soit {eur(day.perDay)} par jour</b></span>
          <div className="mp-bar" role="img" aria-label={`${eur(life.spent)} dépensés sur ${eur(life.planned)} prévus, ${Math.round(alerts.elapsed * 100)} % de la période écoulée`}>
            <span style={{ width: `${Math.min(100, (life.spent / Math.max(1, life.planned)) * 100)}%`, background: 'var(--text)' }} />
          </div>
          <span className="between muted small"><span>{eur(life.spent)} dépensés sur {eur(life.planned)}</span><span>{day.D} jour{day.D > 1 ? 's' : ''} restant{day.D > 1 ? 's' : ''}</span></span>
          <div className={'mp-state ' + pace.tone}><Icon name={pace.icon} size={18} stroke={2.4} /><span className="grow">{pace.text}</span></div>
        </section>

        {actual.toSort.length > 0 && (
          <button className="mp-card mp-row-link" onClick={onTrack}>
            <span className="mp-ico warn" aria-hidden="true"><Icon name={LIST} size={18} stroke={2.2} /></span>
            <span className="grow"><b style={{ display: 'block' }}>{actual.toSort.length} dépense{actual.toSort.length > 1 ? 's' : ''} à ranger</b><span className="muted small">Dis à quelle enveloppe {actual.toSort.length > 1 ? 'elles appartiennent' : 'elle appartient'}</span></span>
            <Icon name="right" size={18} />
          </button>
        )}

        <section className="stack" style={{ gap: 10 }}>
          <h2 className="mp-h2">Enveloppes</h2>
          {rows.map((r) => {
            const b = data.blocks.find((x) => x.id === r.id);
            const fam = familyOf(b);
            const overLines = r.lines.filter((l) => l.state === 'over');
            const todo = r.lines.filter((l) => l.state === 'todo' || l.state === 'partial');
            const loneOver = r.over > 0.5 && !overLines.length;
            const src = (x) => sourceFor(r.id, x);
            const coverBtn = (itemId, x) => {
              const s = src(x);
              return <button className="mp-cover" onClick={() => cover(r.id, itemId, x, s)}>{s ? `Couvrir les ${eur(x)} avec ${s.title}` : `Prendre les ${eur(x)} sur le reste à vivre`}</button>;
            };
            let sub;
            if (r.over > 0.5) sub = null;
            else if (r.spent >= r.budget - 0.5 && r.expected < 0.5) sub = <span className="row muted small" style={{ gap: 6 }}><span style={{ color: 'var(--green)', display: 'flex' }}><Icon name={CHECK} size={15} stroke={2.4} /></span>{fam === 'epargne' ? 'Mis de côté' : 'Tout est passé, comme prévu'}</span>;
            else if (fam === 'quotidien') sub = <span className="muted small">{eur(Math.max(0, r.budget - r.spent))} disponibles · {eur(Math.max(0, r.budget - r.spent) / day.D)} par jour</span>;
            else if (todo.length) { const l = todo[0]; const rd = l.ref && regularByKey.get(keyOf(l.ref)); sub = <span className="muted small">{l.label} à venir{rd ? `, vers le ${rd.day}` : ''}{todo.length > 1 ? ` · et ${todo.length - 1} autre${todo.length > 2 ? 's' : ''}` : ''}</span>; }
            return (
              <div key={r.id} className="mp-card">
                <div className="mp-env-track">
                  <div className="row" style={{ gap: 10 }}><Dot color={colors[r.id]} /><b className="grow" style={{ fontSize: 17 }}>{b.title}</b><span className="num">{eur(r.spent)} / {eur(r.budget)}</span></div>
                  <div className="mp-bar thin"><span style={{ width: `${Math.min(100, (r.spent / Math.max(1, r.budget)) * 100)}%`, background: r.over > 0.5 ? 'var(--bad, #ff8c9a)' : colors[r.id] }} /></div>
                  {sub}
                  {b.goal && <span className="muted small">{b.goal.label} · {eur(Number(b.goal.saved) + r.spent)} / {eur(b.goal.target)}</span>}
                  {loneOver && <><span className="small minus">▲ {eur(r.over)} de plus que prévu</span>{coverBtn(null, Math.round(r.over * 100) / 100)}</>}
                </div>
                {overLines.map((l) => {
                  const x = Math.round((l.got - Number(l.amount)) * 100) / 100;
                  return (
                    <div key={l.id} className="mp-over">
                      <div className="row" style={{ gap: 10 }}><span className="grow">{l.label}<span className="small minus" style={{ display: 'block' }}>▲ {eur(x)} de plus que prévu</span></span><span className="num">{eur(l.got)} / {eur(l.amount)}</span></div>
                      {coverBtn(l.id, x)}
                    </div>
                  );
                })}
              </div>
            );
          })}
        </section>

        <section className="mp-card" style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
          <b>Le {dayLabel(period.end)}, ce qui restera</b>
          <Chips label="Ce qui restera à la fin du mois" value={data.leftover || 'report'} onPick={(v) => mutate((d) => { d.leftover = v; })}
            options={[{ id: 'report', label: `Reporté sur ${monthLabel(shiftMonth(month, 1))}` }, { id: 'epargne', label: 'Vers l’épargne' }]} />
          <span className="muted small">Ratio l’ajoutera au plan suivant quand tu le crées.</span>
        </section>

        <div className="mp-actions"><button className="btn grow" onClick={() => setMode('preparer')}><Icon name={PEN} size={18} />Modifier le plan</button></div>
      </>
    );
  };

  return (
    <div className="stack plan mp" style={{ gap: 18 }}>
      <div className="between mp-month">
        <div className="row" style={{ gap: 2 }}>
          <button className="icon-btn ghost sm" aria-label="Mois précédent" onClick={() => { setMonth(shiftMonth(month, -1)); setMode(null); }}><Icon name="left" size={18} /></button>
          <h2 className="mp-title">{cap(monthLabel(month))}</h2>
          <button className="icon-btn ghost sm" aria-label="Mois suivant" onClick={() => { setMonth(shiftMonth(month, 1)); setMode(null); }}><Icon name="right" size={18} /></button>
        </div>
        <div className="row" style={{ gap: 8 }}>
          {status && <span className={pj ? 'mpj-status' + (plan?.status === 'draft' ? ' draft' : '') : 'muted small'} style={pj ? undefined : { textAlign: 'right' }}>{status}</span>}
          {plan && <button className="icon-btn" aria-label="Réglages du plan" title="Réglages du plan" onClick={() => setSheet({ type: 'settings' })}>{isPJ(getPrefs()) ? <Icon name="gear" size={20} /> : <Icon name={DOTS} size={20} stroke={2.6} />}</button>}
        </div>
      </div>

      {plan && data && (!pj || tracking) && (
        <div className="segmented" role="tablist" aria-label="Mode du plan">
          <button role="tab" aria-selected={mode === 'preparer'} onClick={() => setMode('preparer')}>Préparer</button>
          <button role="tab" aria-selected={mode === 'suivre'} aria-disabled={!tracking}
            onClick={() => (tracking ? setMode('suivre') : toast(plan.status === 'draft' ? 'Lance le plan pour suivre ton mois.' : `Le suivi commence le ${dayLabel(period.start)}.`))}>
            Suivre{!tracking && plan.status === 'validated' ? ` · dès le ${dayLabel(period.start)}` : ''}
          </button>
        </div>
      )}

      {payTx && (
        <button className="mp-card mp-row-link mp-pay" onClick={() => setSheet({ type: 'pay' })}>
          <span className="mp-ico good" aria-hidden="true"><Icon name="M12 3v18M8 7h6a3 3 0 0 1 0 6H10a3 3 0 0 0 0 6h6" size={18} stroke={2.2} /></span>
          <span className="grow"><b style={{ display: 'block' }}>Ton salaire est arrivé : {eur(payTx.amount)}</b><span className="muted small">Répartis-le dans tes enveloppes</span></span>
          <Icon name="right" size={18} />
        </button>
      )}

      {!plan && <CreateView month={month} accounts={accounts} prev={prev?.data?.blocks ? prev : null} onCreate={create} />}
      {plan && data && (mode === 'suivre' ? follow() : pj ? preparePJ() : prepare())}

      {sheet?.type === 'env' && data && (() => {
        const b = data.blocks.find((x) => x.id === sheet.id);
        if (!b) return null;
        const t = totals.blocks.find((x) => x.id === b.id);
        return (
          <Sheet title={b.title} onClose={() => setSheet(null)}>
            <div className="stack" style={{ gap: 12 }}>
              <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setSheet(null)}><Icon name="close" size={18} /></button><b>{b.title}</b><button className="icon-btn ghost" aria-label="Modifier l’enveloppe" onClick={() => setSheet({ type: 'block', b })}><Icon name={PEN} size={18} /></button></div>
              <div className="mpj-env big" style={{ ...tileVars(colors[b.id]), color: inkFor(colors[b.id]) }}>
                <span className="mpj-env-t">{FAMILIES.find((f) => f.id === familyOf(b))?.label || 'Enveloppe'}</span>
                <b>{eur(t.budget)}</b>
                <small>{b.limit != null ? `${t.limit != null && t.items < t.limit ? 'Budget' : 'Plafond'} ${eur(t.limit)} · ` : ''}{b.items.length} ligne{b.items.length > 1 ? 's' : ''}</small>
              </div>
              {b.goal && (
                <div className="view-card stack" style={{ gap: 6 }}>
                  <span className="between small"><span>{b.goal.label}</span><b>{eur(b.goal.saved)} / {eur(b.goal.target)}</b></span>
                  <span className="pjb-bar"><i style={{ width: `${Math.min(100, (b.goal.saved / Math.max(1, b.goal.target)) * 100)}%`, background: colors[b.id] }} /></span>
                </div>
              )}
              <div className="mp-card">
                {b.items.map((it) => lineRow(it, b.id, false))}
                <button className="mp-line mp-add" onClick={() => setSheet({ type: 'add', preset: { blockId: b.id }, back: sheet })}><Icon name="plus" size={17} stroke={2.2} />Ajouter une ligne</button>
              </div>
            </div>
          </Sheet>
        );
      })()}
      {sheet?.type === 'item' && (
        <ItemSheet item={sheet.it} isIncome={sheet.isIncome} blocks={data.blocks} blockId={sheet.zone} colors={colors} onClose={() => setSheet(sheet.back || null)}
          onSave={(it, to) => saveItem(sheet.zone, it, to)}
          onDelete={() => mutate((d) => { const list = sheet.isIncome ? d.incomes : d.blocks.find((b) => b.id === sheet.zone).items; list.splice(list.findIndex((x) => x.id === sheet.it.id), 1); })} />
      )}
      {sheet?.type === 'add' && (
        <AddSheet data={data} regular={accRegular} usedRefs={usedRefs} preset={sheet.preset} colors={colors} left={totals.left} onClose={() => setSheet(sheet.back || null)}
          onAdd={(it, isIncome, blockId) => { if (it.ref) usedRefs.add(it.ref); mutate((d) => { (isIncome ? d.incomes : (d.blocks.find((b) => b.id === blockId) || d.blocks[0]).items).push(it); }); }} />
      )}
      {sheet?.type === 'block' && (
        <BlockSheet block={sheet.b} color={sheet.isNew ? PLAN_COLORS.quotidien : colors[sheet.b.id]} isNew={sheet.isNew} onClose={() => setSheet(null)}
          onSave={(nb) => mutate((d) => {
            const i = d.blocks.findIndex((b) => b.id === nb.id);
            if (i < 0) d.blocks.push(nb); else d.blocks[i] = { ...d.blocks[i], title: nb.title, family: nb.family, limit: nb.limit, categories: nb.categories, color: nb.color, goal: nb.goal };
            if (sheet.isNew) setOpen((s) => new Set(s).add(nb.id));
          })}
          onDelete={() => mutate((d) => { d.blocks.splice(d.blocks.findIndex((b) => b.id === sheet.b.id), 1); })} />
      )}
      {sheet?.type === 'target' && (
        <TargetSheet value={target} onClose={() => setSheet(null)} onSave={(v) => update('bank_month_plans', plan.id, { target_left: v })} />
      )}
      {sheet?.type === 'launch' && (
        <LaunchSheet month={month} regular={accRegular} current={plan?.data?.period?.start || null} relaunch={sheet.relaunch || plan.status === 'validated'} onClose={() => setSheet(null)}
          others={all.filter((o) => o.id !== plan.id && o.status === 'validated' && o.data?.blocks)}
          onLaunch={(start) => {
            const was = plan.status === 'validated';
            update('bank_month_plans', plan.id, { status: 'validated', validated_at: plan.validated_at || new Date().toISOString(), data: { ...data, period: { start } } });
            haptic();
            toast(was ? `Période changée : ${periodLabel({ start, end: periodEnd(start) })}.` : `Plan lancé ${periodLabel({ start, end: periodEnd(start) })}.`);
            setMode(null);
          }} />
      )}
      {sheet?.type === 'pay' && payTx && (
        <PaySheet data={data} colors={colors} tx={payTx} period={period} onClose={() => setSheet(null)} onApply={applyPay} />
      )}
      {sheet?.type === 'settings' && plan && (
        <SettingsSheet plan={plan} data={data} accounts={accounts} actual={tracking ? actual : null} period={period} onClose={() => setSheet(null)}
          onAccount={(v) => mutate((d) => { d.account = v; })}
          onRegul={(regul) => update('bank_month_plans', plan.id, { data: { ...data, regul } })}
          onRemoveRegulLines={() => {
            const ids = new Set(regulLines(data).map((l) => l.id));
            mutate((d) => { d.incomes = d.incomes.filter((i) => !ids.has(i.id)); for (const b of d.blocks) b.items = b.items.filter((i) => !ids.has(i.id)); });
            toast('Lignes de régularisation retirées du plan.');
          }}
          onPeriod={() => setSheet({ type: 'launch', relaunch: true })}
          onDraft={() => { update('bank_month_plans', plan.id, { status: 'draft', validated_at: null }); setSheet(null); setMode(null); toast('Suivi arrêté : le plan repasse en préparation.'); }}
          onDelete={async () => { if (await ask(`Supprimer le plan de ${monthLabel(plan.month)} ?`, { ok: 'Supprimer', danger: true })) { remove('bank_month_plans', plan.id); setSheet(null); } }} />
      )}
    </div>
  );
}
