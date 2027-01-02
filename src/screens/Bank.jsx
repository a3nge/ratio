import { RubriqueGear, RubriqueGearPJ } from '../components/RubriqueSettings.jsx';
import { ask } from '../lib/ask.js';
import { fuzzyMatch } from '../lib/fuzzy.js';
import { useEffect, useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import BankStats from '../components/BankStats.jsx';
import { isDemo } from '../lib/supabase.js';
import { href, go } from '../lib/router.js';
import {
  prepare, monthStats, detectRecurring, leftToLive, envelopes, balanceSeries, money, signed, monthOf, shiftMonth,
  accountName, isSavings, bankCat, BANK_CATEGORIES, SPENDING, regularItems, regularTotals, usualDailySpending, forecast, RECUR_KINDS, ymdOf,
} from '../lib/bank.js';
import { listBanks, connectBank, syncBanks, disconnectBank } from '../lib/bankApi.js';
import { haptic } from '../lib/haptics.js';
import { useElapsed, phaseOf, LongTask } from '../components/Loading.jsx';
import { Icon, Grain, BackButton, Toggle, Swatches } from '../components/ui.jsx';
import { inkFor, tileVars, blockInk } from '../lib/colors.js';
import { isPJ } from '../lib/design.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { NameLook } from '../components/DayParts.jsx';
import { bankCatDefault } from '../lib/iconSet.js';
import Sheet from '../components/Sheet.jsx';
import { Sparkline, CategoryBars, EnvelopeBar, BalanceChart } from '../components/BankCharts.jsx';
import MonthPlan from '../components/MonthPlan.jsx';
import Everyday from '../components/Everyday.jsx';
import PlanDashboard, { AssignSheet, SortRow, targetLabel } from '../components/PlanDashboard.jsx';
import { PLAN_COLORS, OTHER_COLOR, periodOf } from '../lib/monthPlan.js';
import { useBank, ago, accountColor, strokeOf, WALLET, useCurrentPlan, assignTx } from '../lib/bankData.js';
export { useBank, ago, accountColor, strokeOf, WALLET };

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthName = (key) => { const [y, m] = key.split('-').map(Number); return `${MOIS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const shortDate = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${d.getDate()} ${MOIS_COURT[d.getMonth()]}`; };


/* ---------- Connexion d'une banque ---------- */
function Connect({ renew = null, onCancel, onDone }) {
  const [banks, setBanks] = useState(null);
  const [error, setError] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState('');

  useEffect(() => {
    listBanks().then(setBanks).catch((e) => setError(e.message));
  }, []);
  useEffect(() => {
    if (renew && banks) {
      const b = banks.find((x) => x.name === renew.aspsp_name && x.country === renew.aspsp_country) || { name: renew.aspsp_name, country: renew.aspsp_country };
      start(b);
    }
  }, [renew, banks]); // eslint-disable-line

  async function start(b) {
    haptic();
    setBusy(b.name);
    try { await connectBank(b, renew); onDone?.(); } catch (e) { setError(e.message); setBusy(''); }
  }
  const shown = (banks || []).filter((b) => !q.trim() || fuzzyMatch(q, b.name));

  return (
    <div className="stack bank-connect" style={{ gap: 14 }}>
      <section className="pop bank-hero" style={{ background: 'radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, #FCCCDC 45%, #C76B86 100%)', color: '#1A1214' }}>
        <Grain blend="multiply" />
        <span className="caps" style={{ color: '#1A1214', opacity: 0.75 }}>Comptes bancaires</span>
        <h1 style={{ fontSize: 30, marginTop: 4 }}>{renew ? 'Renouveler l’accès' : 'Relie ta banque'}</h1>
        <ul className="bank-points">
          <li><Icon name="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" size={16} />Lecture seule : aucun virement possible</li>
          <li><Icon name="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" size={16} />Tu valides dans l’application de ta banque</li>
          <li><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={16} />Accès renouvelable, 180 jours au plus</li>
          <li><Icon name="M9 12l2 2 4-4M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={16} />Via Enable Banking, prestataire agréé (DSP2)</li>
          <li><Icon name="M6 6l12 12M18 6L6 18" size={16} />Tu peux retirer l’accès à tout moment</li>
        </ul>
        {isDemo && <p className="small" style={{ margin: '10px 0 0', position: 'relative' }}>Mode démo : la banque choisie est simulée avec des comptes fictifs.</p>}
      </section>

      {error && <p className="banner" style={{ margin: 0 }}>{error}</p>}
      {!banks && !error && <p className="muted">Chargement des banques…</p>}

      {banks && !renew && (
        <>
          <div className="chips" role="group" aria-label="Raccourcis">
            {['Crédit Agricole', 'Revolut'].map((n) => (
              <button key={n} aria-pressed={q === n} onClick={() => setQ(q === n ? '' : n)}>{n}</button>
            ))}
          </div>
          <label className="search-field">
            <Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher ta banque…" aria-label="Chercher ta banque" />
          </label>
          {/^cr[eé]dit agricole/i.test(q.trim()) && <p className="muted small" style={{ margin: 0 }}>Au Crédit Agricole, choisis ta caisse régionale (celle de ton agence). La validation se fait ensuite dans l’application Ma Banque.</p>}
          <div className="card-rows bank-list">
            {shown.slice(0, 80).map((b) => (
              <button key={b.name + b.country} className="item-row" onClick={() => start(b)} disabled={!!busy}>
                {b.logo ? <img src={b.logo} alt="" width="32" height="32" className="bank-logo" loading="lazy" /> : <span className="bank-logo empty" aria-hidden="true"><Icon name={WALLET} size={16} /></span>}
                <span className="grow" style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 600 }}>{b.name}</span>
                  <span className="muted small">{b.country === 'FR' ? 'France' : b.country === 'LT' ? 'Lituanie (Revolut Europe)' : b.country}{b.beta ? ' · bêta' : ''}</span>
                </span>
                {busy === b.name ? <span className="small muted">Ouverture…</span> : <Icon name="right" size={18} />}
              </button>
            ))}
            {!shown.length && <p className="muted" style={{ margin: 0, padding: '14px 0' }}>Aucune banque ne correspond.</p>}
          </div>
        </>
      )}
      {renew && <p className="muted">Ouverture de {renew.aspsp_name}…</p>}
      {onCancel && <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={onCancel}>Annuler</button>}
    </div>
  );
}

/* ---------- Enveloppes : montants mensuels par catégorie ---------- */
function BudgetSheet({ budgets, onClose }) {
  const [values, setValues] = useState(() => Object.fromEntries(SPENDING.map((c) => [c.id, budgets.find((b) => b.category === c.id)?.amount ?? ''])));
  async function save() {
    for (const c of SPENDING) {
      const v = values[c.id] === '' ? null : Math.max(0, Number(values[c.id]));
      const existing = budgets.find((b) => b.category === c.id);
      if (existing && (v == null || v === 0)) await remove('bank_budgets', existing.id);
      else if (existing && Number(existing.amount) !== v) await update('bank_budgets', existing.id, { amount: v });
      else if (!existing && v) await insert('bank_budgets', { category: c.id, amount: v });
    }
    haptic();
    onClose();
  }
  return (
    <Sheet title="Enveloppes du mois" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Enveloppes</b><span />
        </div>
        <p className="muted small" style={{ margin: 0 }}>Combien veux-tu t’accorder chaque mois ? Laisse vide pour ne pas suivre une catégorie.</p>
        <div className="card-rows" style={{ background: 'var(--bg)' }}>
          {SPENDING.map((c) => (
            <label key={c.id} className="form-row budget-row">
              <span className="row" style={{ gap: 8 }}><span className="cat-ico" aria-hidden="true"><Icon name={c.icon} size={15} /></span>{c.label}</span>
              <span className="row" style={{ gap: 4 }}>
                <input type="number" inputMode="decimal" min="0" step="10" value={values[c.id]} placeholder="—"
                  onChange={(e) => setValues((v) => ({ ...v, [c.id]: e.target.value }))} aria-label={`Enveloppe ${c.label}`} />
                <span className="muted">€</span>
              </span>
            </label>
          ))}
        </div>
      
        <div className="q-foot"><button onClick={save} className="btn primary q-main">Enregistrer</button></div>
      </div>
    </Sheet>
  );
}

/* ---------- Opérations d'une catégorie sur un mois ---------- */
function CategorySheet({ cat, month, txs, onClose }) {
  const list = txs.filter((t) => t.category === cat && (t.status === 'BOOK' ? t.booking_date.slice(0, 7) === month : month === monthOf()) && t.amount < 0);
  const c = bankCat(cat);
  return (
    <Sheet title={c.label} onClose={onClose}>
      <div className="stack" style={{ gap: 10 }}>
        <div className="between">
          <b className="row" style={{ gap: 8 }}><span className="cat-ico"><Icon name={c.icon} size={15} /></span>{c.label} · {monthName(month)}</b>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="card-rows" style={{ background: 'var(--bg)' }}>
          {list.map((t) => <TxRow key={t.id} t={t} />)}
        </div>
      </div>
    </Sheet>
  );
}

export function TxRow({ t, account, tag }) {
  const c = bankCat(t.category);
  const accLabel = account && typeof account === 'object' ? accountName(account) : account;
  return (
    <a className="tx-row" href={href('/operation/' + t.id)}>
      <span className="cat-ico lg" aria-hidden="true"><Icon name={c.icon} size={17} /></span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{t.label}</span>
        <span className="muted small ellipsis" style={{ display: 'block' }}>
          {account && typeof account === 'object' && <span className="dot acc-dot" style={{ background: accountColor(account) }} aria-hidden="true" />}
          {t.status === 'PDNG' ? 'À venir · ' : ''}{c.label}{accLabel ? ` · ${accLabel}` : ''}{t.note ? ' · ' + t.note : ''}
        </span>
        {tag && <span className={'plan-tag' + (tag.todo ? ' todo' : '')}><span className="dot" style={{ background: tag.color }} aria-hidden="true" />{tag.label}</span>}
      </span>
      <span className={'tx-amount' + (t.amount > 0 && !c.neutral ? ' plus' : '') + (c.neutral ? ' neutral' : '')}>{signed(t.amount)}</span>
    </a>
  );
}

/* ---------- Feuilles : charge régulière, dépense prévue ---------- */
function RecurringSheet({ item, accounts, onClose }) {
  const o = item?.override;
  const [label, setLabel] = useState(item?.label || '');
  const [amount, setAmount] = useState(item ? String(Math.abs(item.amount)) : '');
  const [sign, setSign] = useState(item ? (item.amount > 0 ? 1 : -1) : -1);
  const [day, setDay] = useState(item?.day || new Date().getDate());
  const [kind, setKind] = useState(item?.kind || 'charge');
  const [account, setAccount] = useState(item?.account_id || accounts.find((a) => !isSavings(a))?.id || '');
  const isNew = !item;

  async function save(e) {
    e?.preventDefault();
    const n = Math.abs(Number(String(amount).replace(',', '.')));
    if (!label.trim() || !n) { toast('Indique un nom et un montant.'); return; }
    const row = { label: label.trim(), amount: sign * n, day: Math.min(31, Math.max(1, Number(day) || 1)), kind: sign > 0 ? 'revenu' : kind, account_id: account || null };
    if (o) await update('bank_recurring', o.id, row);
    else if (isNew) await insert('bank_recurring', { ...row, manual: true });
    else await insert('bank_recurring', { ...row, key: item.key });
    haptic();
    onClose();
  }
  async function hide() {
    if (item.manual) await remove('bank_recurring', o.id);
    else if (o) await update('bank_recurring', o.id, { ignored: true });
    else await insert('bank_recurring', { key: item.key, ignored: true });
    toast(item.manual ? 'Supprimé.' : `« ${item.label} » n’est plus compté comme régulier.`);
    onClose();
  }
  return (
    <Sheet title={isNew ? 'Ajouter une charge régulière' : item.label} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouvelle' : 'Modifier'}</b><span />
        </div>
        <div className="segmented" role="radiogroup" aria-label="Sens">
          <button type="button" role="radio" aria-checked={sign < 0} aria-selected={sign < 0} onClick={() => setSign(-1)}>Sortie</button>
          <button type="button" role="radio" aria-checked={sign > 0} aria-selected={sign > 0} onClick={() => setSign(1)}>Revenu</button>
        </div>
        <label className="field"><span className="field-label">Nom</span>
          <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Loyer, Netflix, Salaire…" /></label>
        <div className="row" style={{ gap: 8 }}>
          <label className="field grow"><span className="field-label">Montant par mois (€)</span>
            <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label className="field" style={{ width: 110 }}><span className="field-label">Jour du mois</span>
            <input className="input" type="number" inputMode="numeric" min="1" max="31" value={day} onChange={(e) => setDay(e.target.value)} /></label>
        </div>
        {sign < 0 && (
          <div className="field">
            <span className="field-label">Type</span>
            <div className="chips" role="radiogroup" aria-label="Type" style={{ marginRight: 0 }}>
              {RECUR_KINDS.filter((k) => k.id !== 'revenu').map((k) => (
                <button type="button" key={k.id} role="radio" aria-checked={kind === k.id} aria-pressed={kind === k.id} onClick={() => setKind(k.id)}>{k.one}</button>
              ))}
            </div>
          </div>
        )}
        {accounts.length > 1 && (
          <label className="form-row" style={{ background: 'var(--bg)', borderRadius: 14, padding: '0 14px' }}>
            <span>Compte</span>
            <select value={account} onChange={(e) => setAccount(e.target.value)}>
              {accounts.map((a) => <option key={a.id} value={a.id}>{accountName(a)} · {a.bank_name}</option>)}
            </select>
          </label>
        )}
        {!isNew && (
          <button type="button" className="btn block" onClick={hide}>
            <Icon name={item.manual ? 'trash' : 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.1A10 10 0 0 1 21 12a14 14 0 0 1-2.2 3.2M6.6 6.6A14 14 0 0 0 3 12a10 10 0 0 0 13.3 6'} size={18} />
            {item.manual ? 'Supprimer' : 'Ce n’est pas régulier'}
          </button>
        )}
      
        <div className="q-foot"><button  className="btn primary q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

function PlanSheet({ plan, onClose }) {
  const [label, setLabel] = useState(plan?.label || '');
  const [amount, setAmount] = useState(plan ? String(Math.abs(plan.amount)) : '');
  const [sign, setSign] = useState(plan ? Math.sign(plan.amount) || -1 : -1);
  const [date, setDate] = useState(plan?.date || ymdOf(new Date(Date.now() + 7 * 86400000)));
  async function save(e) {
    e?.preventDefault();
    const n = Math.abs(Number(String(amount).replace(',', '.')));
    if (!label.trim() || !n || !date) { toast('Indique un nom, un montant et une date.'); return; }
    const row = { label: label.trim(), amount: sign * n, date };
    if (plan) await update('bank_plans', plan.id, row);
    else await insert('bank_plans', { ...row, active: true });
    haptic();
    onClose();
  }
  return (
    <Sheet title={plan ? 'Modifier la prévision' : 'Prévoir une dépense'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{plan ? 'Modifier' : 'Prévoir'}</b><span />
        </div>
        <div className="segmented" role="radiogroup" aria-label="Sens">
          <button type="button" role="radio" aria-checked={sign < 0} aria-selected={sign < 0} onClick={() => setSign(-1)}>Dépense</button>
          <button type="button" role="radio" aria-checked={sign > 0} aria-selected={sign > 0} onClick={() => setSign(1)}>Rentrée</button>
        </div>
        <label className="field"><span className="field-label">Quoi</span>
          <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder={sign < 0 ? 'Cadeaux de Noël, billet de train…' : 'Prime, remboursement…'} autoFocus={!plan} /></label>
        <div className="row" style={{ gap: 8 }}>
          <label className="field grow"><span className="field-label">Montant (€)</span>
            <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
          <label className="field grow"><span className="field-label">Date</span>
            <input className="input" type="date" value={date} onChange={(e) => setDate(e.target.value)} /></label>
        </div>
        {plan && (
          <button type="button" className="btn danger block" onClick={async () => { await remove('bank_plans', plan.id); onClose(); }}>
            <Icon name="trash" size={18} />Supprimer
          </button>
        )}
      
        <div className="q-foot"><button  className="btn primary q-main">Enregistrer</button></div>
      </form>
    </Sheet>
  );
}

/* ---------- Petites briques ---------- */
function Stat({ label, value, sub, tone, onClick }) {
  const Tag = onClick ? 'button' : 'span';
  return (
    <Tag className={'stat' + (onClick ? ' tappable' : '')} onClick={onClick}>
      <span className="muted small">{label}</span>
      <b className={tone || ''}>{value}</b>
      {sub && <span className="muted small">{sub}</span>}
    </Tag>
  );
}

function RegularRow({ r, onClick }) {
  const c = bankCat(r.category);
  const status = r.done ? 'Payé ce mois' : `Le ${shortDate(r.next)}`;
  return (
    <button className="item-row recur-row" onClick={onClick} aria-label={`${r.label}, ${money(Math.abs(r.amount))}, ${status}`}>
      <span className="cat-ico lg" aria-hidden="true"><Icon name={r.manual ? 'M12 5v14M5 12h14' : c.icon} size={17} /></span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{r.label}</span>
        <span className="muted small">le {r.day} du mois{r.manual ? ' · ajouté à la main' : ''}</span>
      </span>
      <span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
        <span className={'tx-amount' + (r.income ? ' plus' : '')}>{signed(r.amount)}</span>
        <span className={'status-chip' + (r.done ? ' done' : '')}>{r.done ? <Icon name="M5 12l5 5L20 7" size={11} stroke={2.6} /> : null}{status}</span>
      </span>
    </button>
  );
}

const TABS = [
  { id: 'mois', label: 'Mon mois' },
  { id: 'quotidien', label: 'Quotidien' },
  { id: 'plan', label: 'Plan' },
  { id: 'operations', label: 'Opérations' },
  { id: 'analyse', label: 'Analyse' },
];
const SUBS = [
  { id: 'depenses', label: 'Dépenses' },
  { id: 'charges', label: 'Charges régulières' },
  { id: 'prevoir', label: 'Prévision' },
  { id: 'stats', label: 'Statistiques' },
];
const HORIZONS = [
  { id: 'mois', label: 'Fin du mois' },
  { id: 'salaire', label: 'Prochain salaire' },
  { id: '3mois', label: '3 mois' },
];
/** Anciennes adresses (?vue=resume, charges…) vers les nouveaux onglets */
function tabFromQuery(v) {
  if (TABS.some((t) => t.id === v)) return [v, 'depenses'];
  if (v === 'plan') return ['plan', 'depenses'];
  if (SUBS.some((x) => x.id === v)) return ['analyse', v];
  return ['mois', 'depenses'];
}

/* ---------- Banques reliées : relier, renouveler, déconnecter ---------- */
function BanksSheet({ active, connections, onAdd, onRenew, onClose }) {
  return (
    <Sheet title="Banques reliées" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <span style={{ width: 60 }} />
          <b>Banques reliées</b>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="card-rows">
          {active.map((c) => {
            const days = c.valid_until ? Math.round((Date.parse(c.valid_until) - Date.now()) / 86400000) : null;
            const expired = c.status === 'expired' || (days != null && days < 0);
            return (
              <div key={c.id} className="item-row" style={{ gap: 10, flexWrap: 'wrap' }}>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span style={{ display: 'block', fontWeight: 600 }}>{c.aspsp_name}</span>
                  <span className={'small ' + (expired ? 'minus' : 'muted')}>
                    {expired ? 'Accès expiré' : `Accès jusqu’au ${c.valid_until ? new Date(c.valid_until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '—'}`} · actualisé {ago(c.last_sync_at)}
                  </span>
                  {c.last_error && !expired && <span className="muted small" style={{ display: 'block' }}>Dernier échec : {c.last_error}</span>}
                </span>
                <button className="link" onClick={() => onRenew(c)}>Renouveler</button>
                <button className="link" style={{ color: 'var(--muted)' }} onClick={async () => {
                  if (!await ask(`Déconnecter ${c.aspsp_name} ? Ses comptes et opérations seront retirés de Ratio.`)) return;
                  try { await disconnectBank(c); toast('Banque déconnectée.'); if (connections.length <= 1) go('/'); else onClose(); } catch (e) { toast(e.message); }
                }}>Déconnecter</button>
              </div>
            );
          })}
        </div>
        <button className="btn primary block" onClick={onAdd}><Icon name="plus" size={18} stroke={2} />Relier une autre banque</button>
        <p className="muted small" style={{ margin: 0 }}>L’accès à une banque dure 180 jours au plus : il faut ensuite le renouveler en te reconnectant.</p>
      </div>
    </Sheet>
  );
}

/** Opérations groupées par jour ; `tagOf(t)` ajoute une étiquette (ligne du plan, par exemple) */
export function TxDays({ list, accounts, showAccount, tagOf, limit = 60, onMore }) {
  const days = [];
  for (const t of list.slice(0, limit)) {
    const k = t.status === 'PDNG' ? 'pending' : t.booking_date;
    if (!days.length || days[days.length - 1].k !== k) days.push({ k, list: [] });
    days[days.length - 1].list.push(t);
  }
  return (
    <>
      {days.map((d) => {
        const total = d.list.reduce((s2, t) => s2 + (bankCat(t.category).neutral ? 0 : Number(t.amount)), 0);
        return (
          <div key={d.k} className="stack" style={{ gap: 6 }}>
            <div className="between day-head">
              <span>{d.k === 'pending' ? 'À venir (non comptabilisées)' : dayHead(d.k)}</span>
              <span className="muted small">{signed(Math.round(total * 100) / 100)}</span>
            </div>
            <div className="card-rows">
              {d.list.map((t) => <TxRow key={t.id} t={t} account={showAccount ? accounts.find((a) => a.id === t.account_id) : null} tag={tagOf?.(t)} />)}
            </div>
          </div>
        );
      })}
      {list.length > limit && onMore && <button className="btn block" onClick={onMore}>Afficher plus</button>}
    </>
  );
}
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
function dayHead(iso) {
  const d = new Date(iso + 'T12:00:00');
  const today = new Date(); const y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Aujourd’hui';
  if (d.toDateString() === y.toDateString()) return 'Hier';
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}

/* ---------- Catégories : nom, icône et couleur au choix (Plein Jour) ---------- */
function CategoriesSheet({ onClose }) {
  const prefs = usePrefs();
  const custom = prefs.bankCats || {};
  const [edit, setEdit] = useState(null);      // id de la catégorie ouverte
  const [draft, setDraft] = useState(null);
  const open = (c) => { const d = bankCatDefault(c.id); const o = custom[c.id] || {}; setEdit(c.id); setDraft({ label: o.label || '', icon: o.icon || d.icon, color: o.color || d.color, base: c }); };
  const save = () => {
    const d = bankCatDefault(edit);
    const row = { ...(draft.label.trim() ? { label: draft.label.trim() } : {}), ...(draft.icon !== d.icon ? { icon: draft.icon } : {}), ...(draft.color !== d.color ? { color: draft.color } : {}) };
    const next = { ...custom };
    if (Object.keys(row).length) next[edit] = row; else delete next[edit];
    setPrefs({ bankCats: next });
    haptic('success');
    setEdit(null);
  };
  const reset = () => { const next = { ...custom }; delete next[edit]; setPrefs({ bankCats: next }); setEdit(null); };
  const groups = [['Dépenses', BANK_CATEGORIES.filter((c) => !c.income && !c.neutral)], ['Revenus et mouvements', BANK_CATEGORIES.filter((c) => c.income || c.neutral)]];
  return (
    <Sheet title="Catégories" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label={edit ? 'Retour' : 'Fermer'} onClick={edit ? () => setEdit(null) : onClose}><Icon name={edit ? 'back' : 'close'} size={18} /></button>
          <b>{edit ? 'Modifier la catégorie' : 'Catégories'}</b><span />
        </div>
        {!edit ? groups.map(([title, list]) => (
          <section key={title} className="stack" style={{ gap: 8 }}>
            <h2 className="caps">{title}</h2>
            <div className="card-rows pjb-menu">
              {list.map((c) => (
                <button key={c.id} className="item-row" onClick={() => open(c)}>
                  <span className="cat-ico lg" aria-hidden="true"><Icon name={c.icon} size={18} /></span>
                  <span className="grow">{c.label}{custom[c.id] && <span className="muted small" style={{ display: 'block' }}>Personnalisée</span>}</span>
                  <Icon name="right" size={16} />
                </button>
              ))}
            </div>
          </section>
        )) : (
          <>
            <NameLook label="Nom" value={draft.label} onName={(v) => setDraft({ ...draft, label: v })} placeholder={draft.base.label}
              icon={draft.icon} color={draft.color} onLook={(p) => setDraft({ ...draft, ...(p.color ? { color: p.color } : {}), ...('icon' in p && p.icon ? { icon: p.icon } : {}) })} />
            <p className="muted small" style={{ margin: 0 }}>Touche l’icône à gauche du nom pour changer l’icône et la couleur. La couleur sert aussi aux barres des graphiques.</p>
            {custom[edit] && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={reset}>Revenir à l’icône et la couleur d’origine</button>}
            <div className="q-foot"><button className="btn primary q-main" onClick={save}>Enregistrer</button></div>
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- Écran Comptes ---------- */
export default function Bank({ query }) {
  const pjOn = isPJ(usePrefs());
  const { connections, accounts, txs, budgets, available, plans, regular, overrides } = useBank();
  const [initTab, initSub] = tabFromQuery(query.vue);
  const [tab, setTabState] = useState(initTab);
  const [sub, setSub] = useState(initSub);
  const [month, setMonth] = useState(monthOf());
  const [adding, setAdding] = useState(!!query.ajouter);
  const [renew, setRenew] = useState(null);
  const [sheet, setSheet] = useState(null); // { type, item }
  const [busy, setBusy] = useState(false);
  const syncElapsed = useElapsed(busy);
  const [horizon, setHorizon] = useState(() => { try { return localStorage.getItem('ratio-horizon') || 'mois'; } catch { return 'mois'; } });
  const [usual, setUsual] = useState(() => { try { return localStorage.getItem('ratio-hyp-courant') !== '0'; } catch { return true; } });
  const [showHidden, setShowHidden] = useState(false);
  const [opsFilter, setOpsFilter] = useState(query.filtre === 'attribuer' ? 'attribuer' : '');
  const [opsAccount, setOpsAccount] = useState('');
  const [opsCat, setOpsCat] = useState('');
  const [q, setQ] = useState('');
  const [limit, setLimit] = useState(60);
  // Plein Jour : 3 espaces, et des vues de détail dans Budget
  const [pjTab, setPjTab] = useState(() => ({ quotidien: 'apercu', operations: 'operations', plan: 'budget', depenses: 'budget', charges: 'budget', prevoir: 'budget', stats: 'budget', budget: 'budget' }[query.vue] || 'apercu'));
  const [bView, setBView] = useState(() => (['plan', 'charges', 'prevoir', 'stats', 'quotidien'].includes(query.vue) ? query.vue : null));
  const [opsType, setOpsType] = useState('');
  const active = connections.filter((c) => accounts.some((a) => a.connection_id === c.id));

  const setTab = (t, extra = {}) => {
    haptic();
    setTabState(t);
    if (extra.sub) setSub(extra.sub);
    if (extra.filter != null) setOpsFilter(extra.filter);
    const v = t === 'analyse' ? (extra.sub || sub) : t;
    window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/comptes' + (t === 'mois' ? '' : '?vue=' + v));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };
  useEffect(() => {
    if (!active.length || isDemo) return;
    const last = Math.max(...active.map((c) => Date.parse(c.last_sync_at || 0) || 0));
    if (Date.now() - last > 3600000) refresh(true);
  }, []); // eslint-disable-line

  async function refresh(silent = false) {
    if (busy) return;
    setBusy(true);
    const t0 = Date.now();
    try { await syncBanks(); if (!silent) { toast('Comptes à jour.'); haptic('success'); } } catch (e) { if (!silent) toast(e.message); }
    // Durée habituelle d'une actualisation : sert à estimer le temps restant la prochaine fois
    try { localStorage.setItem('ratio-duree-sync', String(Math.round((Number(localStorage.getItem('ratio-duree-sync')) || Date.now() - t0) * 0.5 + (Date.now() - t0) * 0.5))); } catch { /* rien */ }
    setBusy(false);
  }

  const visible = accounts.filter((a) => !a.hidden);
  const ids = new Set(visible.map((a) => a.id));
  const scoped = useMemo(() => txs.filter((t) => ids.has(t.account_id)), [txs, accounts]); // eslint-disable-line
  const items = regular.items;
  const now = new Date();
  const stats = useMemo(() => monthStats(scoped, month), [scoped, month]);
  const prevStats = useMemo(() => monthStats(scoped, shiftMonth(month, -1)), [scoped, month]);
  const thisMonth = useMemo(() => monthStats(scoped, monthOf()), [scoped]);
  const ltl = useMemo(() => leftToLive(visible, items, now, plans), [visible, items, plans]); // eslint-disable-line
  const envs = useMemo(() => envelopes(budgets, thisMonth), [budgets, thisMonth]);
  const totals = useMemo(() => regularTotals(items), [items]);
  const perDay = useMemo(() => usualDailySpending(scoped, items), [scoped, items]);
  const until = horizon === 'salaire' && ltl.nextIncome ? ltl.nextIncome.next
    : horizon === '3mois' ? ymdOf(new Date(now.getFullYear(), now.getMonth() + 3, 0)) : ymdOf(new Date(now.getFullYear(), now.getMonth() + 1, 0));
  const fc = useMemo(() => forecast({ accounts: visible, items, plans, perDay: usual ? perDay : 0, until }), [visible, items, plans, perDay, usual, until]);
  const history = useMemo(() => {
    const cur = visible.filter((a) => !isSavings(a));
    const all = cur.map((a) => balanceSeries(a.balance, txs.filter((t) => t.account_id === a.id), 30));
    return all.length ? all[0].map((p, i) => ({ date: p.date, value: Math.round(all.reduce((s, ser) => s + ser[i].value, 0) * 100) / 100 })) : [];
  }, [visible, txs]);
  const total = visible.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const savings = visible.filter(isSavings).reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const lastSync = active.map((c) => c.last_sync_at).filter(Boolean).sort().pop();
  const cur = useCurrentPlan(scoped, txs);
  // Sans plan en cours : un plan validé qui commence plus tard, ou un brouillon à valider
  const monthPlans = useStore((st) => st.bank_month_plans);
  const todayIso = ymdOf(now);
  const upcoming = monthPlans.filter((p) => p.status === 'validated' && p.data?.blocks && periodOf(p).start > todayIso).sort((a, b) => periodOf(a).start.localeCompare(periodOf(b).start))[0];
  const draft = monthPlans.filter((p) => p.status === 'draft' && p.data?.blocks).sort((a, b) => a.month.localeCompare(b.month))[0];
  const planHint = upcoming
    ? { title: `Ton plan de ${MOIS[Number(upcoming.month.slice(5)) - 1]} commencera le ${shortDate(periodOf(upcoming).start)}`, text: 'Le suivi et l’attribution des dépenses apparaîtront à partir de cette date. Pour suivre dès maintenant, valide un plan dont la période inclut aujourd’hui (Plan → mois en cours, ou « Changer la période » → une date choisie).' }
    : draft
      ? { title: `Ton plan de ${MOIS[Number(draft.month.slice(5)) - 1]} est en brouillon`, text: 'Valide-le pour suivre ici chaque dépense prévue et attribuer tes opérations.' }
      : { title: 'Prépare ton plan du mois', text: 'Répartis tes revenus en blocs, valide-le, puis suis ici chaque dépense prévue.' };

  if (!available) {
    return (
      <main className="screen" style={{ gap: 14 }}>
        <header className="row" style={{ gap: 8 }}><BackButton to="/" /><h1 className="grow" style={{ fontSize: 30 }}>Comptes</h1><RubriqueGearPJ id="comptes" /></header>
        <p className="banner">Les comptes bancaires ne sont pas encore installés : lance le fichier <b>015_comptes_bancaires.sql</b> dans Supabase (voir le guide).</p>
      </main>
    );
  }
  if (!active.length || adding || renew) {
    return (
      <main className="screen" style={{ gap: 14 }}>
        <header className="row" style={{ gap: 8 }}>
          <BackButton to={active.length ? '/comptes' : '/'} onClick={active.length ? () => { setAdding(false); setRenew(null); } : undefined} />
          <h1 className="grow" style={{ fontSize: 30 }}>Comptes</h1>
          <RubriqueGearPJ id="comptes" />
        </header>
        <a className="item-row card" href={href('/beneficiaires')} style={{ textDecoration: 'none', color: 'inherit' }}>
          <Icon name="M4 7h16v11H4zM4 11h16M8 15h3" size={20} />
          <span className="grow"><b>RIB et cartes</b><span className="muted small" style={{ display: 'block' }}>Bénéficiaires, tes RIB et tes cartes, sans relier de banque</span></span>
          <Icon name="right" size={16} />
        </a>
        <Connect renew={renew} onCancel={active.length ? () => { setAdding(false); setRenew(null); } : null} onDone={() => { setAdding(false); setRenew(null); }} />
      </main>
    );
  }

  const byBank = active.map((c) => ({ c, accs: accounts.filter((a) => a.connection_id === c.id) }));
  const dueList = items.filter((i) => !i.income && !i.done).sort((x, y) => x.next.localeCompare(y.next));
  const dueLeft = dueList.reduce((s, i) => s - i.amount, 0);
  const paid = items.filter((i) => !i.income && i.done).reduce((s, i) => s - i.amount, 0);
  const endLabel = until === ymdOf(new Date(now.getFullYear(), now.getMonth() + 1, 0)) ? `fin ${MOIS[now.getMonth()]}` : shortDate(until);
  const chartSeries = [...history.slice(0, -1), ...fc.series];
  const expiring = active.filter((c) => { const d = c.valid_until ? (Date.parse(c.valid_until) - Date.now()) / 86400000 : null; return c.status === 'expired' || (d != null && d <= 14); });

  // Opérations : filtres et étiquette de la ligne du plan
  const sortIds = new Set(cur ? cur.actual.toSort.map((t) => t.id) : []);
  const opsList = scoped.filter((t) => (!opsAccount || t.account_id === opsAccount) && (!opsCat || t.category === opsCat)
    && (opsFilter !== 'attribuer' || sortIds.has(t.id))
    && (!q.trim() || fuzzyMatch(q, `${t.label} ${t.raw_label} ${t.note || ''}`) || String(Math.abs(t.amount)).includes(q.trim().replace(',', '.'))));
  const tagOf = cur ? (t) => {
    const w = cur.actual.where[t.id];
    if (!w) return null;
    return { color: w.how === 'regul' ? OTHER_COLOR : w.block ? cur.colors[w.block] : PLAN_COLORS.reste, label: targetLabel(cur.plan.data, w), todo: sortIds.has(t.id) };
  } : null;
  const usedCats = BANK_CATEGORIES.filter((c) => scoped.some((t) => t.category === c.id));

  /* ================= Plein Jour : Comptes en 3 espaces (Aperçu, Opérations, Budget) ================= */
  if (pjOn) {
    const goPJ = (t, view = null) => {
      haptic(); setPjTab(t); setBView(view);
      window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/comptes' + (t === 'apercu' ? '' : '?vue=' + (view || t)));
      window.scrollTo({ top: 0, behavior: 'smooth' });
    };
    const spent = thisMonth.spent;
    const left = ltl.left;
    const barTotal = Math.max(1, spent + Math.max(0, dueLeft) + Math.max(0, left));
    const opsTyped = opsList.filter((t) => (opsType === 'out' ? t.amount < 0 : opsType === 'in' ? t.amount > 0 : true));
    const untilLabel = ltl.nextIncome ? 'Jusqu’au salaire' : 'Jusqu’à la fin du mois';
    const sub = (title, onBack = () => goPJ('budget')) => (
      <button className="pjb-back" onClick={onBack}><Icon name="left" size={18} />{title}</button>
    );
    return (
      <main className="screen pjb" style={{ gap: 16 }}>
        <LongTask active={busy} label="Actualisation des comptes" expectedMs={(() => { try { return Number(localStorage.getItem('ratio-duree-sync')) || 20000; } catch { return 20000; } })()} />
        <header className="between">
          <h1 style={{ fontSize: 34 }}>Comptes</h1>
          <div className="row" style={{ gap: 8 }}>
            <button className={'icon-btn glass-btn' + (expiring.length ? ' badge-dot' : '')} aria-label="Plus d’actions : actualiser, banques, RIB et cartes, catégories" onClick={() => setSheet({ type: 'menu' })}>
              <Icon name="M5 12h.01M12 12h.01M19 12h.01" size={22} stroke={3} />
            </button>
            <RubriqueGear id="comptes" />
          </div>
        </header>
        <div className="segmented light pjb-tabs" role="tablist" aria-label="Espaces des comptes">
          {[['apercu', 'Aperçu'], ['operations', 'Opérations'], ['budget', 'Budget']].map(([id, label]) => (
            <button key={id} role="tab" aria-selected={pjTab === id} onClick={() => goPJ(id)}>{label}</button>
          ))}
        </div>

        {expiring.length > 0 && (
          <button className="plan-alert compact" onClick={() => setRenew(expiring[0])}>
            <b><Icon name="M12 8v5M12 16h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={16} />{expiring.map((c) => c.aspsp_name).join(', ')} : accès à renouveler</b>
            <span>Touche pour te reconnecter et garder tes comptes à jour →</span>
          </button>
        )}

        {/* ---------- Aperçu ---------- */}
        {pjTab === 'apercu' && bView === 'quotidien' && (
          <>
            {sub('Aperçu', () => goPJ('apercu'))}
            <h2 style={{ fontSize: 26, margin: 0 }}>Au quotidien</h2>
            <Everyday cur={cur} ltl={ltl} accounts={visible} items={items} plans={plans} usual={perDay} savings={savings} txs={scoped} onPlan={() => goPJ('budget', 'plan')} />
          </>
        )}
        {pjTab === 'apercu' && !bView && (
          <>
            <section className="pjb-total">
              <span className="caps">Sur tes comptes · {lastSync ? `à jour ${ago(lastSync)}` : 'jamais actualisé'}</span>
              <b>{money(total, 'EUR', true)}</b>
              {savings > 0 && <span className="muted small">dont {money(savings, 'EUR', true)} d’épargne</span>}
            </section>
            <div className="pjb-accounts" role="list" aria-label="Mes comptes">
              {byBank.flatMap(({ accs }) => accs).map((a) => {
                const color = accountColor(a);
                return (
                  <a key={a.id} role="listitem" className={'account-card pjb-acc' + (a.hidden ? ' hidden-acc' : '')} href={href('/compte/' + a.id)} style={{ '--acc': color, ...tileVars(color), color: blockInk(color) }}>
                    <span className="pjb-acc-name">{accountName(a)}<small>{isSavings(a) ? 'Épargne' : 'Courant'} · {a.bank_name}{a.hidden ? ' · masqué' : ''}</small></span>
                    <b>{money(Number(a.balance), a.currency)}</b>
                  </a>
                );
              })}
              <button role="listitem" className="pjb-acc pjb-acc-add" aria-label="Relier une autre banque" onClick={() => setAdding(true)}><Icon name="plus" size={22} stroke={2.2} /></button>
            </div>

            <section className="view-card pjb-left">
              <span className="caps">{untilLabel} · {shortDate(ltl.until)}</span>
              <b className={'pjb-left-amount' + (left < 0 ? ' neg' : '')}>{left < 0 ? `${money(-left, 'EUR', true)} de dépassement` : `Il te reste ${money(left, 'EUR', true)}`}</b>
              <span className="pjb-bar" aria-hidden="true">
                <i style={{ width: `${(spent / barTotal) * 100}%`, background: 'var(--pjb-spent)' }} />
                <i style={{ width: `${(Math.max(0, dueLeft) / barTotal) * 100}%`, background: 'var(--pjb-due)' }} />
              </span>
              <ul className="pjb-legend">
                <li><span className="dot" style={{ background: 'var(--pjb-spent)' }} />Dépensé ce mois<b>{money(spent, 'EUR', true)}</b></li>
                <li><span className="dot" style={{ background: 'var(--pjb-due)' }} />Prélèvements à venir<b>{money(dueLeft, 'EUR', true)}</b></li>
                <li><span className="dot" style={{ background: 'var(--pjb-free)' }} />Par jour, d’ici là<b>{money(Math.max(0, ltl.perDay), 'EUR', true)}</b></li>
              </ul>
              <button className="btn pjb-afford" onClick={() => goPJ('apercu', 'quotidien')}><Icon name="M6 7h12l-1 13H7zM9 7a3 3 0 0 1 6 0" size={18} />Puis-je me le permettre ?</button>
            </section>

            {cur && (
              <button className="view-card pjb-link" onClick={() => goPJ('budget')}>
                <span className="grow"><b>Plan de {MOIS[Number(cur.plan.month.slice(5)) - 1]}</b><span className="muted small">{sortIds.size ? `${sortIds.size} dépense${sortIds.size > 1 ? 's' : ''} à ranger` : 'Tout est rangé'}</span></span>
                <Icon name="right" size={18} />
              </button>
            )}

            {dueList.length > 0 && (
              <section className="stack" style={{ gap: 8 }}>
                <div className="between"><h2 className="caps">À venir</h2><button className="link" onClick={() => goPJ('budget', 'charges')}>Tout voir</button></div>
                <div className="card-rows">{dueList.slice(0, 3).map((r) => <RegularRow key={r.key} r={r} onClick={() => setSheet({ type: 'recurring', item: r })} />)}</div>
              </section>
            )}
            <section className="stack" style={{ gap: 8 }}>
              <div className="between"><h2 className="caps">Dernières opérations</h2><button className="link" onClick={() => goPJ('operations')}>Tout voir</button></div>
              <div className="card-rows">{scoped.slice(0, 5).map((t) => <TxRow key={t.id} t={t} account={visible.length > 1 ? accounts.find((a) => a.id === t.account_id) : null} tag={tagOf?.(t)} />)}</div>
            </section>
          </>
        )}

        {/* ---------- Opérations ---------- */}
        {pjTab === 'operations' && (
          <>
            <label className="search-field">
              <Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
              <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un libellé, un montant…" aria-label="Chercher une opération" />
            </label>
            <div className="chips" role="group" aria-label="Filtrer les opérations">
              <button aria-pressed={!opsType && opsFilter !== 'attribuer'} onClick={() => { setOpsType(''); setOpsFilter(''); }}>Toutes</button>
              <button aria-pressed={opsType === 'out'} onClick={() => { setOpsType(opsType === 'out' ? '' : 'out'); setOpsFilter(''); }}>Dépenses</button>
              <button aria-pressed={opsType === 'in'} onClick={() => { setOpsType(opsType === 'in' ? '' : 'in'); setOpsFilter(''); }}>Revenus</button>
              {cur && <button aria-pressed={opsFilter === 'attribuer'} onClick={() => { setOpsType(''); setOpsFilter(opsFilter === 'attribuer' ? '' : 'attribuer'); }}>À ranger · {sortIds.size}</button>}
            </div>
            {(visible.length > 1 || usedCats.length > 1) && (
              <div className="pjb-filters">
                {visible.length > 1 && (
                  <label className="pjb-select"><span>Compte</span>
                    <select value={opsAccount} onChange={(e) => setOpsAccount(e.target.value)}>
                      <option value="">Tous</option>{visible.map((a) => <option key={a.id} value={a.id}>{accountName(a)}</option>)}
                    </select></label>
                )}
                {usedCats.length > 1 && (
                  <label className="pjb-select"><span>Catégorie</span>
                    <select value={opsCat} onChange={(e) => setOpsCat(e.target.value)}>
                      <option value="">Toutes</option>{usedCats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
                    </select></label>
                )}
              </div>
            )}
            {opsFilter === 'attribuer' && cur ? (
              <div className="view-card sort-card">
                <p className="muted small" style={{ margin: 0 }}>Ces dépenses ne sont rangées dans aucune ligne de ton plan. ✓ garde le rangement proposé, ou touche pour choisir.</p>
                {opsList.map((t) => (
                  <SortRow key={t.id} t={t} data={cur.plan.data} where={cur.actual.where} colors={cur.colors}
                    onConfirm={() => { haptic(); const w = cur.actual.where[t.id]; assignTx(cur.plan, t, w?.block ? 'block:' + w.block : 'vie'); }}
                    onAssign={() => setSheet({ type: 'assign', item: t })} />
                ))}
                {!opsList.length && <p className="muted" style={{ margin: 0 }}>Tout est rangé. 🎉</p>}
              </div>
            ) : (
              <>
                <TxDays list={opsTyped} accounts={accounts} showAccount={visible.length > 1 && !opsAccount} tagOf={tagOf} limit={limit} onMore={() => setLimit((n) => n + 100)} />
                {!opsTyped.length && <p className="empty">Aucune opération ne correspond.</p>}
              </>
            )}
          </>
        )}

        {/* ---------- Budget : vue d'ensemble, puis détails au toucher ---------- */}
        {pjTab === 'budget' && !bView && (
          <>
            {cur ? (
              <PlanDashboard cur={cur} account={accounts.find((a) => a.id === cur.plan.data.account) || null} onEditPlan={() => goPJ('budget', 'plan')} onSeeAll={() => { setOpsFilter('attribuer'); goPJ('operations'); }} onDay={() => goPJ('apercu', 'quotidien')} />
            ) : (
              <button className="view-card plan-cta" onClick={() => goPJ('budget', 'plan')}>
                <span className="cat-ico lg" style={{ background: PLAN_COLORS.ponctuel, color: '#1A1214' }} aria-hidden="true"><Icon name="M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z" size={17} /></span>
                <span className="grow" style={{ minWidth: 0 }}><b style={{ display: 'block' }}>{planHint.title}</b><span className="muted small">{planHint.text}</span></span>
                <Icon name="right" size={18} />
              </button>
            )}

            <section className="stack" style={{ gap: 8 }}>
              <div className="between"><h2 className="caps">Mes enveloppes</h2><button className="link" onClick={() => setSheet({ type: 'budgets' })}>{envs.length ? 'Modifier' : 'Définir'}</button></div>
              {envs.length ? <div className="view-card stack" style={{ gap: 14 }}>{envs.map((e) => <EnvelopeBar key={e.id} e={e} />)}</div>
                : <button className="empty list-empty" style={{ padding: 18 }} onClick={() => setSheet({ type: 'budgets' })}>Fixe un montant par mois pour les courses, les sorties… et vois où tu en es.</button>}
            </section>

            <section className="stack" style={{ gap: 8 }}>
              <div className="between"><h2 className="caps">Charges fixes · {money(totals.abonnement + totals.charge, 'EUR', true)} / mois</h2><button className="link" onClick={() => goPJ('budget', 'charges')}>Tout voir</button></div>
              <div className="view-card stack" style={{ gap: 8 }}>
                <span className="pjb-bar" aria-hidden="true"><i style={{ width: `${paid + dueLeft ? (paid / (paid + dueLeft)) * 100 : 0}%`, background: 'var(--pjb-spent)' }} /></span>
                <ul className="pjb-legend">
                  <li><span className="dot" style={{ background: 'var(--pjb-spent)' }} />Déjà payées ce mois<b>{money(paid, 'EUR', true)}</b></li>
                  <li><span className="dot" style={{ background: 'var(--pjb-track)' }} />Encore à venir<b>{money(dueLeft, 'EUR', true)}</b></li>
                </ul>
              </div>
            </section>

            <section className="stack" style={{ gap: 8 }}>
              <div className="between">
                <h2 className="caps">Où part l’argent</h2>
                <span className="pjb-month">
                  <button className="icon-btn ghost sm" aria-label="Mois précédent" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="left" size={16} /></button>
                  <b>{monthName(month)}</b>
                  <button className="icon-btn ghost sm" aria-label="Mois suivant" disabled={month >= monthOf()} onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="right" size={16} /></button>
                </span>
              </div>
              <div className="view-card stack" style={{ gap: 10 }}>
                <ul className="pjb-legend pjb-kpis">
                  <li>Dépensé<b>{money(stats.spent, 'EUR', true)}</b></li>
                  <li>Reçu<b className="plus">{money(stats.earned, 'EUR', true)}</b></li>
                  <li>Bilan<b className={stats.earned - stats.spent < 0 ? 'minus' : 'plus'}>{signed(stats.earned - stats.spent, true)}</b></li>
                </ul>
                <CategoryBars cats={stats.cats} total={stats.spent} prev={prevStats.cats} onPick={(id) => setSheet({ type: 'category', item: id })} />
              </div>
              <TopMerchants list={stats.list} />
            </section>

            <div className="pjb-more">
              <button className="view-card pjb-link" onClick={() => goPJ('budget', 'prevoir')}><span className="grow"><b>Prévision</b><span className="muted small">Solde prévu {endLabel} : {money(fc.end, 'EUR', true)}</span></span><Icon name="right" size={18} /></button>
              <button className="view-card pjb-link" onClick={() => goPJ('budget', 'stats')}><span className="grow"><b>Statistiques</b><span className="muted small">Tendances sur plusieurs mois</span></span><Icon name="right" size={18} /></button>
            </div>
          </>
        )}
        {pjTab === 'budget' && bView === 'plan' && (<>{sub('Budget')}<MonthPlan regular={items} plans={plans} txs={scoped} allTxs={txs} accounts={accounts} overrides={overrides} onTrack={() => goPJ('budget')} /></>)}
        {pjTab === 'budget' && bView === 'stats' && (<>{sub('Budget')}<BankStats txs={txs} accounts={visible} items={items} /></>)}
        {pjTab === 'budget' && bView === 'charges' && (
          <>
            {sub('Budget')}
            <ul className="view-card pjb-legend pjb-kpis">
              <li>Abonnements<b>{money(totals.abonnement, 'EUR', true)}</b><small>{money(totals.abonnement * 12, 'EUR', true)} / an</small></li>
              <li>Charges fixes<b>{money(totals.charge, 'EUR', true)}</b><small>{money(totals.charge * 12, 'EUR', true)} / an</small></li>
              <li>Revenus réguliers<b className="plus">{money(totals.revenu, 'EUR', true)}</b></li>
            </ul>
            {totals.revenu > 0 && <p className="muted small" style={{ margin: 0 }}>Après charges et abonnements, il reste ≈ {money(totals.resteApresCharges, 'EUR', true)} par mois sur tes revenus réguliers.</p>}
            {RECUR_KINDS.map((k) => {
              const list = items.filter((i) => i.kind === k.id);
              return (
                <section key={k.id} className="stack" style={{ gap: 8 }}>
                  <h2 className="caps">{k.label}{list.length ? ` · ${money(list.reduce((s2, i) => s2 + Math.abs(i.amount), 0), 'EUR', true)} / mois` : ''}</h2>
                  {list.length ? <div className="card-rows">{list.map((r) => <RegularRow key={r.key} r={r} onClick={() => setSheet({ type: 'recurring', item: r })} />)}</div>
                    : <p className="muted small" style={{ margin: 0 }}>Rien de repéré pour l’instant.</p>}
                </section>
              );
            })}
            <button className="btn block" onClick={() => setSheet({ type: 'recurring' })}><Icon name="plus" size={18} stroke={2} />Ajouter une charge ou un revenu régulier</button>
          </>
        )}
        {pjTab === 'budget' && bView === 'prevoir' && (
          <>
            {sub('Budget')}
            <div className="chips" role="radiogroup" aria-label="Jusqu’à quand">
              {HORIZONS.map((h) => (
                <button key={h.id} role="radio" aria-checked={horizon === h.id} aria-pressed={horizon === h.id} disabled={h.id === 'salaire' && !ltl.nextIncome}
                  onClick={() => { setHorizon(h.id); try { localStorage.setItem('ratio-horizon', h.id); } catch { /* */ } }}>{h.label}</button>
              ))}
            </div>
            <section className="view-card stack" style={{ gap: 10 }}>
              <span className="caps">Solde prévu {horizon === 'mois' ? `fin ${MOIS[now.getMonth()]}` : `au ${shortDate(until)}`}</span>
              <b className={'pjb-left-amount' + (fc.end < 0 ? ' neg' : '')}>{money(fc.end, 'EUR', true)}</b>
              <BalanceChart series={chartSeries} projectedFrom={history.length - 1} label="Solde des comptes courants, passé et prévu" />
              <ul className="pjb-legend">
                <li>Aujourd’hui<b>{money(fc.start, 'EUR', true)}</b></li>
                <li>Point le plus bas · {shortDate(fc.low.date)}<b className={fc.low.value < 0 ? 'minus' : ''}>{money(fc.low.value, 'EUR', true)}</b></li>
              </ul>
            </section>
            <div className="view-card stack" style={{ gap: 4 }}>
              <Toggle label={`Compter mes dépenses habituelles (≈ ${money(perDay, 'EUR', true)} par jour)`} checked={usual} onChange={(v) => { setUsual(v); try { localStorage.setItem('ratio-hyp-courant', v ? '1' : '0'); } catch { /* */ } }} />
            </div>
            <div className="between"><h2 className="caps">Achats et rentrées à venir</h2><button className="link" onClick={() => setSheet({ type: 'plan' })}>+ Prévoir</button></div>
            {plans.length ? (
              <div className="card-rows">
                {[...plans].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
                  <div key={p.id} className={'item-row plan-row' + (p.active ? '' : ' off')}>
                    <button className="grow plan-main" onClick={() => setSheet({ type: 'plan', item: p })}><span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{p.label}</span><span className="muted small">{shortDate(p.date)}</span></button>
                    <span className={'tx-amount' + (p.amount > 0 ? ' plus' : '')}>{signed(Number(p.amount))}</span>
                    <label className="mini-switch" aria-label={`Compter « ${p.label} » dans la prévision`}><input type="checkbox" checked={p.active} onChange={() => update('bank_plans', p.id, { active: !p.active })} /><span className={'toggle' + (p.active ? ' on' : '')} aria-hidden="true" /></label>
                  </div>
                ))}
              </div>
            ) : <button className="empty list-empty" style={{ padding: 18 }} onClick={() => setSheet({ type: 'plan' })}>Un achat à venir, un voyage, une prime ? Ajoute-le pour voir son effet sur ton solde.</button>}
          </>
        )}

        {sheet?.type === 'menu' && (
          <Sheet title="Comptes" onClose={() => setSheet(null)}>
            <div className="stack" style={{ gap: 10 }}>
              <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setSheet(null)}><Icon name="close" size={18} /></button><b>Comptes</b><span /></div>
              <div className="card-rows pjb-menu">
                <button className="item-row" disabled={busy} onClick={() => { setSheet(null); refresh(); }}><Icon name="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" size={20} /><span className="grow">{busy ? 'Actualisation…' : 'Actualiser maintenant'}<span className="muted small" style={{ display: 'block' }}>{lastSync ? `Dernière fois ${ago(lastSync)}` : 'Se fait aussi tout seul à l’ouverture'}</span></span></button>
                <button className="item-row" onClick={() => setSheet({ type: 'banks' })}><Icon name="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" size={20} /><span className="grow">Banques reliées{expiring.length ? <span className="minus small" style={{ display: 'block' }}>Accès à renouveler</span> : null}</span><Icon name="right" size={16} /></button>
                <a className="item-row" href={href('/beneficiaires')} style={{ color: 'inherit', textDecoration: 'none' }}><Icon name="M4 7h16v11H4zM4 11h16M8 15h3" size={20} /><span className="grow">RIB et cartes</span><Icon name="right" size={16} /></a>
                <button className="item-row" onClick={() => setSheet({ type: 'cats' })}><Icon name="M4 5h7v7H4zM13 5h7v7h-7zM4 14h7v5H4zM13 14h7v5h-7z" size={20} /><span className="grow">Catégories<span className="muted small" style={{ display: 'block' }}>Noms, icônes et couleurs</span></span><Icon name="right" size={16} /></button>
              </div>
            </div>
          </Sheet>
        )}
        {sheet?.type === 'cats' && <CategoriesSheet onClose={() => setSheet(null)} />}
        {sheet?.type === 'afford' && (
          <Sheet title="Puis-je me le permettre ?" onClose={() => setSheet(null)}>
            <div className="stack" style={{ gap: 12 }}>
              <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setSheet(null)}><Icon name="close" size={18} /></button><b>Au quotidien</b><span /></div>
              <Everyday cur={cur} ltl={ltl} accounts={visible} items={items} plans={plans} usual={perDay} savings={savings} txs={scoped} onPlan={() => { setSheet(null); goPJ('budget', 'plan'); }} />
            </div>
          </Sheet>
        )}
        {sheet?.type === 'banks' && <BanksSheet active={active} connections={connections} onClose={() => setSheet(null)} onAdd={() => { setSheet(null); setAdding(true); }} onRenew={(c) => { setSheet(null); setRenew(c); }} />}
        {sheet?.type === 'assign' && cur && <AssignSheet plan={cur.plan} actual={cur.actual} colors={cur.colors} tx={sheet.item} onClose={() => setSheet(null)} />}
        {sheet?.type === 'budgets' && <BudgetSheet budgets={budgets} onClose={() => setSheet(null)} />}
        {sheet?.type === 'category' && <CategorySheet cat={sheet.item} month={month} txs={scoped} onClose={() => setSheet(null)} />}
        {sheet?.type === 'recurring' && <RecurringSheet item={sheet.item || null} accounts={visible} onClose={() => setSheet(null)} />}
        {sheet?.type === 'plan' && <PlanSheet plan={sheet.item || null} onClose={() => setSheet(null)} />}
      </main>
    );
  }

  return (
    <main className="screen" style={{ gap: 16 }}>
      <LongTask active={busy} label="Actualisation des comptes" expectedMs={(() => { try { return Number(localStorage.getItem('ratio-duree-sync')) || 20000; } catch { return 20000; } })()} />
      <header className="between">
        <h1 style={{ fontSize: 34 }}>Comptes</h1>
        <RubriqueGear id="comptes" />
      </header>
      <div className="ag-tools" style={{ marginTop: -6 }}>
        <button className={'ag-chip' + (busy && phaseOf(syncElapsed) !== 'none' ? ' spinning' : '')} onClick={() => refresh()} disabled={busy}>
          <Icon name="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" size={16} />{busy ? 'Actualisation…' : 'Actualiser'}
        </button>
        <a className="ag-chip" href={href('/beneficiaires')}><Icon name="M4 7h16v11H4zM4 11h16M8 15h3" size={16} />RIB et cartes</a>
        <button className={'ag-chip' + (expiring.length ? ' badge-dot' : '')} onClick={() => setSheet({ type: 'banks' })}>
          <Icon name="M3 10l9-6 9 6M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3 20h18" size={16} />Banques{expiring.length ? ' · à renouveler' : ''}
        </button>
      </div>

      <div className="bank-tabs segmented light" role="tablist" aria-label="Espaces des comptes">
        {TABS.map((t) => <button key={t.id} role="tab" aria-selected={tab === t.id} onClick={() => setTab(t.id)}>{t.label}</button>)}
      </div>

      {expiring.length > 0 && tab === 'mois' && (
        <button className="plan-alert compact" onClick={() => setRenew(expiring[0])}>
          <b><Icon name="M12 8v5M12 16h.01M10.3 3.9L2 18a2 2 0 0 0 1.7 3h16.6a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z" size={16} />
            {expiring.map((c) => c.aspsp_name).join(', ')} : accès à renouveler</b>
          <span>Touche pour te reconnecter et garder tes comptes à jour →</span>
        </button>
      )}

      {/* ---------- Mon mois ---------- */}
      {tab === 'mois' && (
        <>
          {cur ? (
            <PlanDashboard cur={cur} account={accounts.find((a) => a.id === cur.plan.data.account) || null} onEditPlan={() => setTab('plan')} onSeeAll={() => setTab('operations', { filter: 'attribuer' })} onDay={() => setTab('quotidien')} />
          ) : (
            <>
              <section className="pop bank-total" style={{ background: 'radial-gradient(130% 150% at 100% 0%, #E4DDD3 0%, #FCCCDC 50%, #E8A3B8 100%)', color: '#1A1214' }}>
                <Grain blend="multiply" />
                <span className="caps" style={{ color: '#1A1214', opacity: 0.7 }}>Reste à vivre · jusqu’au {shortDate(ltl.until)}</span>
                <b className="big-money">{money(ltl.left, 'EUR', true)}</b>
                <span className="small">≈ {money(Math.max(0, ltl.perDay), 'EUR', true)} par jour pendant {ltl.days} jour{ltl.days > 1 ? 's' : ''}, charges à venir déduites</span>
              </section>
              <button className="view-card plan-cta" onClick={() => setTab('plan')}>
                <span className="cat-ico lg" style={{ background: PLAN_COLORS.ponctuel, color: '#1A1214' }} aria-hidden="true"><Icon name="M4 5h7v7H4zM13 5h7v4h-7zM13 11h7v8h-7zM4 14h7v5H4z" size={17} /></span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b style={{ display: 'block' }}>{planHint.title}</b>
                  <span className="muted small">{planHint.text}</span>
                </span>
                <Icon name="right" size={18} />
              </button>
              <div className="stats-3">
                <Stat label="Dépensé ce mois" value={money(thisMonth.spent, 'EUR', true)} onClick={() => setTab('analyse', { sub: 'depenses' })} />
                <Stat label="Charges à venir" value={money(dueLeft, 'EUR', true)} sub={`${dueList.length} prélèvement${dueList.length > 1 ? 's' : ''}`} onClick={() => setTab('analyse', { sub: 'charges' })} />
                <Stat label={`Solde ${endLabel}`} value={money(fc.end, 'EUR', true)} sub="prévu" tone={fc.end < 0 ? 'minus' : ''} onClick={() => setTab('analyse', { sub: 'prevoir' })} />
              </div>
            </>
          )}

          {dueList.length > 0 && (
            <section className="stack" style={{ gap: 8 }}>
              <div className="between">
                <h2 className="caps">Prochains prélèvements · {money(dueLeft, 'EUR', true)}</h2>
                <button className="link" onClick={() => setTab('analyse', { sub: 'charges' })}>Tout voir</button>
              </div>
              <div className="card-rows">{dueList.slice(0, 3).map((r) => <RegularRow key={r.key} r={r} onClick={() => setSheet({ type: 'recurring', item: r })} />)}</div>
            </section>
          )}

          <section className="stack" style={{ gap: 8 }}>
            <div className="between">
              <h2 className="caps">Mes comptes · {money(total, 'EUR', true)}</h2>
              <span className="muted small">mis à jour {ago(lastSync)}</span>
            </div>
            <div className="account-grid">
              {byBank.flatMap(({ accs }) => accs).map((a) => {
                const color = accountColor(a);
                const series = balanceSeries(a.balance, txs.filter((t) => t.account_id === a.id), 30);
                return (
                  <a key={a.id} className={'account-card' + (a.hidden ? ' hidden-acc' : '')} href={href('/compte/' + a.id)}
                    style={{ '--acc': color, background: `linear-gradient(160deg, color-mix(in srgb, ${color} 26%, var(--surface)) 0%, var(--surface) 70%)`, ...(pjOn ? { ...tileVars(color), color: blockInk(color) } : {}) }}>
                    <span className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
                      <span className="acc-type"><span className="dot" style={{ background: color }} aria-hidden="true" />{isSavings(a) ? 'Épargne' : 'Courant'}{a.hidden ? ' · masqué' : ''}</span>
                      <Sparkline series={series} width={64} height={22} color={strokeOf(color)} />
                    </span>
                    <b className="ellipsis" style={{ display: 'block', marginTop: 6 }}>{accountName(a)}</b>
                    <span className="muted small ellipsis" style={{ display: 'block' }}>{a.bank_name}</span>
                    <span className={'acc-balance' + (Number(a.balance) < 0 ? ' neg' : '')}>{money(Number(a.balance), a.currency)}</span>
                  </a>
                );
              })}
            </div>
            {savings > 0 && <span className="muted small">dont {money(savings, 'EUR', true)} d’épargne</span>}
          </section>

          <section className="stack" style={{ gap: 8 }}>
            <div className="between">
              <h2 className="caps">Dernières opérations</h2>
              <button className="link" onClick={() => setTab('operations', { filter: '' })}>Tout voir</button>
            </div>
            <div className="card-rows">
              {scoped.slice(0, 5).map((t) => <TxRow key={t.id} t={t} account={visible.length > 1 ? accounts.find((a) => a.id === t.account_id) : null} tag={tagOf?.(t)} />)}
            </div>
          </section>
        </>
      )}

      {/* ---------- Quotidien : budget du jour, puis-je me le permettre, remboursements ---------- */}
      {tab === 'quotidien' && <Everyday cur={cur} ltl={ltl} accounts={visible} items={items} plans={plans} usual={perDay} savings={savings} txs={scoped} onPlan={() => setTab('plan')} />}

      {/* ---------- Plan du mois ---------- */}
      {tab === 'plan' && <MonthPlan regular={items} plans={plans} txs={scoped} allTxs={txs} accounts={accounts} overrides={overrides} onTrack={() => setTab('mois')} />}

      {/* ---------- Opérations ---------- */}
      {tab === 'operations' && (
        <>
          <label className="search-field">
            <Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
            <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un libellé, un montant…" aria-label="Chercher une opération" />
          </label>
          <div className="chips" role="group" aria-label="Filtrer les opérations">
            <button aria-pressed={!opsFilter && !opsAccount} onClick={() => { setOpsFilter(''); setOpsAccount(''); }}>Toutes</button>
            {cur && <button aria-pressed={opsFilter === 'attribuer'} onClick={() => setOpsFilter(opsFilter === 'attribuer' ? '' : 'attribuer')}>À attribuer · {sortIds.size}</button>}
            {visible.length > 1 && visible.map((a) => (
              <button key={a.id} aria-pressed={opsAccount === a.id} onClick={() => setOpsAccount(opsAccount === a.id ? '' : a.id)}>
                <span className="dot" style={{ background: accountColor(a), width: 8, height: 8 }} aria-hidden="true" />{accountName(a)}
              </button>
            ))}
          </div>
          {!cur && (
            <button className="plan-hint small" onClick={() => setTab('mois')}>
              <Icon name="M12 8v5M12 16h.01M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={15} />
              <span>{upcoming ? `${planHint.title} : l’attribution aux lignes du plan sera possible à partir de là.` : 'L’attribution des dépenses apparaît quand un plan validé couvre la date du jour.'}</span>
            </button>
          )}
          {usedCats.length > 1 && (
            <label className="form-row compact-select">
              <span>Catégorie</span>
              <select value={opsCat} onChange={(e) => setOpsCat(e.target.value)}>
                <option value="">Toutes</option>
                {usedCats.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
              </select>
            </label>
          )}
          {opsFilter === 'attribuer' && cur ? (
            <div className="view-card sort-card">
              <p className="muted small" style={{ margin: 0 }}>Dépenses de la période du plan qui ne sont rattachées à aucune ligne. ✓ garde le rangement proposé.</p>
              {opsList.map((t) => (
                <SortRow key={t.id} t={t} data={cur.plan.data} where={cur.actual.where} colors={cur.colors}
                  onConfirm={() => { haptic(); const w = cur.actual.where[t.id]; assignTx(cur.plan, t, w?.block ? 'block:' + w.block : 'vie'); }}
                  onAssign={() => setSheet({ type: 'assign', item: t })} />
              ))}
              {!opsList.length && <p className="muted" style={{ margin: 0 }}>Tout est attribué. 🎉</p>}
            </div>
          ) : (
            <>
              <TxDays list={opsList} accounts={accounts} showAccount={visible.length > 1 && !opsAccount} tagOf={tagOf} limit={limit} onMore={() => setLimit((n) => n + 100)} />
              {!opsList.length && <p className="empty">Aucune opération ne correspond.</p>}
            </>
          )}
        </>
      )}

      {/* ---------- Analyse ---------- */}
      {tab === 'analyse' && (
        <>
          <div className="chips" role="tablist" aria-label="Analyse">
            {SUBS.map((x) => <button key={x.id} role="tab" aria-selected={sub === x.id} aria-pressed={sub === x.id} onClick={() => setTab('analyse', { sub: x.id })}>{x.label}</button>)}
          </div>
          {sub === 'depenses' && (
            <>
          <section className="view-card stack" style={{ gap: 12 }}>
            <div className="between">
              <button className="icon-btn ghost sm" aria-label="Mois précédent" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="left" size={18} /></button>
              <h2 style={{ fontSize: 17, margin: 0 }}>{monthName(month).charAt(0).toUpperCase() + monthName(month).slice(1)}</h2>
              <button className="icon-btn ghost sm" aria-label="Mois suivant" disabled={month >= monthOf()} onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="right" size={18} /></button>
            </div>
            <div className="stats-3">
              <Stat label="Dépensé" value={money(stats.spent, 'EUR', true)}
                sub={prevStats.spent ? `${stats.spent > prevStats.spent ? '+' : '−'}${money(Math.abs(stats.spent - prevStats.spent), 'EUR', true)} vs ${monthName(shiftMonth(month, -1)).split(' ')[0]}` : null} />
              <Stat label="Reçu" value={money(stats.earned, 'EUR', true)} tone="plus" />
              <Stat label="Bilan" value={signed(stats.earned - stats.spent, true)} tone={stats.earned - stats.spent < 0 ? 'minus' : 'plus'} />
            </div>
          </section>
          <section className="view-card stack" style={{ gap: 8 }}>
            <h2 style={{ fontSize: 15, margin: 0 }}>Par catégorie</h2>
            <CategoryBars cats={stats.cats} total={stats.spent} prev={prevStats.cats} onPick={(id) => setSheet({ type: 'category', item: id })} />
          </section>
          <TopMerchants list={stats.list} />
          <button className="btn block" onClick={() => setTab('operations')}>Toutes les opérations</button>
            </>
          )}
          {sub === 'charges' && (
            <>
          <section className="view-card stack" style={{ gap: 12 }}>
            <div className="stats-3">
              <Stat label="Abonnements" value={money(totals.abonnement, 'EUR', true)} sub={`${money(totals.abonnement * 12, 'EUR', true)} / an`} />
              <Stat label="Charges fixes" value={money(totals.charge, 'EUR', true)} sub={`${money(totals.charge * 12, 'EUR', true)} / an`} />
              <Stat label="Revenus" value={money(totals.revenu, 'EUR', true)} sub="réguliers" tone="plus" />
            </div>
            <div className="charges-month">
              <span className="small"><b>Ce mois-ci</b> · {money(paid, 'EUR', true)} déjà payés, {money(dueLeft, 'EUR', true)} à venir</span>
              <span className="env-track" aria-hidden="true"><i style={{ width: `${paid + dueLeft ? (paid / (paid + dueLeft)) * 100 : 0}%`, background: 'var(--pink)' }} /></span>
              {totals.revenu > 0 && <span className="muted small">Après charges et abonnements, il reste ≈ {money(totals.resteApresCharges, 'EUR', true)} par mois sur tes revenus réguliers.</span>}
            </div>
          </section>

          {RECUR_KINDS.map((k) => {
            const list = items.filter((i) => i.kind === k.id);
            return (
              <section key={k.id} className="stack" style={{ gap: 8 }}>
                <div className="between">
                  <h2 className="caps">{k.label}{list.length ? ` · ${money(list.reduce((s, i) => s + Math.abs(i.amount), 0), 'EUR', true)} / mois` : ''}</h2>
                  <span className="muted small">{list.length}</span>
                </div>
                {list.length ? (
                  <div className="card-rows">{list.map((r) => <RegularRow key={r.key} r={r} onClick={() => setSheet({ type: 'recurring', item: r })} />)}</div>
                ) : <p className="muted small" style={{ margin: 0 }}>Rien de repéré pour l’instant.</p>}
              </section>
            );
          })}
          <button className="btn block" onClick={() => setSheet({ type: 'recurring' })}><Icon name="plus" size={18} stroke={2} />Ajouter une charge ou un revenu régulier</button>
          <p className="muted small" style={{ margin: 0 }}>Repérés automatiquement : même marchand, montant proche et même période du mois, sur plusieurs mois. Touche une ligne pour corriger son nom, son montant ou son jour.</p>
          {regular.ignored.length > 0 && (
            <section className="stack" style={{ gap: 8 }}>
              <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => setShowHidden((v) => !v)}>
                {showHidden ? 'Masquer' : 'Voir'} les éléments non réguliers ({regular.ignored.length})
              </button>
              {showHidden && (
                <div className="card-rows">
                  {regular.ignored.map((r) => (
                    <div key={r.key} className="item-row">
                      <span className="grow ellipsis">{r.label} <span className="muted small">· {signed(r.amount)}</span></span>
                      <button className="link" onClick={() => update('bank_recurring', r.override.id, { ignored: false })}>Rétablir</button>
                    </div>
                  ))}
                </div>
              )}
            </section>
          )}
            </>
          )}
          {sub === 'stats' && <BankStats txs={txs} accounts={visible} items={items} />}
          {sub === 'prevoir' && (
            <>
          <div className="chips" role="radiogroup" aria-label="Horizon de la prévision">
            {HORIZONS.map((h) => (
              <button key={h.id} role="radio" aria-checked={horizon === h.id} aria-pressed={horizon === h.id} disabled={h.id === 'salaire' && !ltl.nextIncome}
                onClick={() => { setHorizon(h.id); try { localStorage.setItem('ratio-horizon', h.id); } catch { /* */ } }}>{h.label}</button>
            ))}
          </div>

          <section className="view-card stack" style={{ gap: 10 }}>
            <div className="between" style={{ alignItems: 'flex-end' }}>
              <span>
                <span className="muted small">Solde prévu {horizon === 'mois' ? `fin ${MOIS[now.getMonth()]}` : `au ${shortDate(until)}`}</span>
                <b className={'ltl-amount' + (fc.end < 0 ? ' neg' : '')}>{money(fc.end, 'EUR', true)}</b>
              </span>
              <span className={'delta ' + (fc.end - fc.start < 0 ? 'minus' : 'plus')}>{signed(fc.end - fc.start, true)}</span>
            </div>
            <BalanceChart series={chartSeries} projectedFrom={history.length - 1} label="Solde des comptes courants, passé et prévu" />
            <div className="stats-3">
              <Stat label="Aujourd’hui" value={money(fc.start, 'EUR', true)} />
              <Stat label="Point le plus bas" value={money(fc.low.value, 'EUR', true)} sub={shortDate(fc.low.date)} tone={fc.low.value < 0 ? 'minus' : ''} />
              <Stat label="Reste à vivre / jour" value={money(Math.max(0, ltl.perDay), 'EUR', true)} sub={`jusqu’au ${shortDate(ltl.until)}`} />
            </div>
          </section>

          <section className="stack" style={{ gap: 8 }}>
            <h2 className="caps">Ce que la prévision compte</h2>
            <div className="view-card stack" style={{ gap: 4 }}>
              <Toggle label={`Mes dépenses courantes habituelles (≈ ${money(perDay, 'EUR', true)} par jour)`} checked={usual}
                onChange={(v) => { setUsual(v); try { localStorage.setItem('ratio-hyp-courant', v ? '1' : '0'); } catch { /* */ } }} />
              <p className="muted small" style={{ margin: 0 }}>Calculé sur tes 90 derniers jours, hors charges régulières. Les charges et revenus réguliers sont toujours comptés.</p>
            </div>
            <div className="between" style={{ marginTop: 6 }}>
              <h3 className="caps" style={{ margin: 0 }}>Achats et rentrées à venir</h3>
              <button className="link" onClick={() => setSheet({ type: 'plan' })}>+ Prévoir</button>
            </div>
            {plans.length ? (
              <div className="card-rows">
                {[...plans].sort((a, b) => a.date.localeCompare(b.date)).map((p) => (
                  <div key={p.id} className={'item-row plan-row' + (p.active ? '' : ' off')}>
                    <button className="grow plan-main" onClick={() => setSheet({ type: 'plan', item: p })}>
                      <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{p.label}</span>
                      <span className="muted small">{shortDate(p.date)}{p.date < ymdOf(now) ? ' · passé' : ''}</span>
                    </button>
                    <span className={'tx-amount' + (p.amount > 0 ? ' plus' : '')}>{signed(Number(p.amount))}</span>
                    <label className="mini-switch" aria-label={`Compter « ${p.label} » dans la prévision`}>
                      <input type="checkbox" checked={p.active} onChange={() => update('bank_plans', p.id, { active: !p.active })} />
                      <span className={'toggle' + (p.active ? ' on' : '')} aria-hidden="true" />
                    </label>
                  </div>
                ))}
              </div>
            ) : (
              <button className="empty list-empty" style={{ padding: 18 }} onClick={() => setSheet({ type: 'plan' })}>
                Un achat à venir, un voyage, une prime ? Ajoute-le pour voir son effet sur ton solde.
              </button>
            )}
          </section>

          <section className="stack" style={{ gap: 8 }}>
            <h2 className="caps">D’ici {horizon === 'mois' ? 'la fin du mois' : shortDate(until)}</h2>
            <div className="card-rows">
              {fc.events.length ? fc.events.map((e, i) => (
                <div key={i} className="item-row timeline-row">
                  <span className="tl-date">{shortDate(e.date)}</span>
                  <span className="grow ellipsis">{e.label}<span className="muted small"> · {e.kind === 'prevu' ? 'prévu' : RECUR_KINDS.find((k) => k.id === e.kind)?.one.toLowerCase()}</span></span>
                  <span className={'tx-amount' + (e.amount > 0 ? ' plus' : '')}>{signed(e.amount)}</span>
                </div>
              )) : <p className="muted" style={{ margin: 0, padding: '12px 0' }}>Aucun mouvement attendu.</p>}
            </div>
          </section>

          <section className="stack" style={{ gap: 8 }}>
            <div className="between">
              <h2 className="caps">Enveloppes de {MOIS[now.getMonth()]}</h2>
              <button className="link" onClick={() => setSheet({ type: 'budgets' })}>{envs.length ? 'Modifier' : 'Définir'}</button>
            </div>
            {envs.length ? (
              <div className="view-card stack" style={{ gap: 14 }}>{envs.map((e) => <EnvelopeBar key={e.id} e={e} />)}</div>
            ) : (
              <button className="empty list-empty" style={{ padding: 18 }} onClick={() => setSheet({ type: 'budgets' })}>
                Fixe un montant par mois pour les courses, les sorties… et vois où tu en es.
              </button>
            )}
          </section>
            </>
          )}
        </>
      )}

      {sheet?.type === 'banks' && <BanksSheet active={active} connections={connections} onClose={() => setSheet(null)} onAdd={() => { setSheet(null); setAdding(true); }} onRenew={(c) => { setSheet(null); setRenew(c); }} />}
      {sheet?.type === 'assign' && cur && <AssignSheet plan={cur.plan} actual={cur.actual} colors={cur.colors} tx={sheet.item} onClose={() => setSheet(null)} />}
      {sheet?.type === 'budgets' && <BudgetSheet budgets={budgets} onClose={() => setSheet(null)} />}
      {sheet?.type === 'category' && <CategorySheet cat={sheet.item} month={month} txs={scoped} onClose={() => setSheet(null)} />}
      {sheet?.type === 'recurring' && <RecurringSheet item={sheet.item || null} accounts={visible} onClose={() => setSheet(null)} />}
      {sheet?.type === 'plan' && <PlanSheet plan={sheet.item || null} onClose={() => setSheet(null)} />}
    </main>
  );
}

/** Où part l'argent : les 5 marchands les plus coûteux du mois */
function TopMerchants({ list }) {
  const map = new Map();
  for (const t of list) if (t.amount < 0 && !bankCat(t.category).neutral) {
    const m = map.get(t.label) || { label: t.label, total: 0, n: 0, category: t.category };
    m.total -= t.amount; m.n += 1; map.set(t.label, m);
  }
  const top = [...map.values()].sort((a, b) => b.total - a.total).slice(0, 5);
  if (!top.length) return null;
  return (
    <section className="stack" style={{ gap: 8 }}>
      <h2 className="caps">Là où part le plus</h2>
      <div className="card-rows">
        {top.map((m) => (
          <div key={m.label} className="item-row" style={{ gap: 12 }}>
            <span className="cat-ico lg" aria-hidden="true"><Icon name={bankCat(m.category).icon} size={17} /></span>
            <span className="grow" style={{ minWidth: 0 }}>
              <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{m.label}</span>
              <span className="muted small">{m.n} opération{m.n > 1 ? 's' : ''}</span>
            </span>
            <b className="tx-amount">{money(m.total, 'EUR', true)}</b>
          </div>
        ))}
      </div>
    </section>
  );
}
