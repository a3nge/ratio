import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { money, ymdOf, forecast } from '../lib/bank.js';
import { dayBudget } from '../lib/monthPlan.js';
import { REIMB_KINDS, kindOf, leftOf, receivedOf, stateOf, candidatesFor, takenTxs } from '../lib/reimburse.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { paint } from '../lib/day.js';
import { href } from '../lib/router.js';
import { Icon, Grain } from './ui.jsx';
import Sheet from './Sheet.jsx';
import { TodayCard, AheadCard } from './PlanDashboard.jsx';

const eur = (n) => money(n, 'EUR');
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const short = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${d.getDate()} ${MOIS[d.getMonth()]}`; };
const addDays = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return ymdOf(d); };
const addMonths = (iso, n) => { const d = new Date(iso + 'T12:00:00'); const day = d.getDate(); d.setDate(1); d.setMonth(d.getMonth() + n); d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate())); return ymdOf(d); };
const num = (v) => Number(String(v || '').replace(/\s/g, '').replace(',', '.')) || 0;

/**
 * Onglet « Quotidien » des Comptes : budget du jour, « Puis-je me le permettre ? », remboursements attendus.
 * cur : plan du mois en cours (ou null) ; ltl : reste à vivre sans plan ; usual : dépenses courantes habituelles par jour.
 */
export default function Everyday({ cur, ltl, accounts, items, plans, usual, savings, txs, onPlan }) {
  const budget = cur ? dayBudget(cur.alerts, cur.actual, cur.period) : null;
  return (
    <div className="stack" style={{ gap: 18 }}>
      {cur ? (
        <div className="today-row">
          <TodayCard b={budget} period={cur.period} />
          <AheadCard b={budget} period={cur.period} />
        </div>
      ) : (
        <section className="pop bank-total" style={{ background: 'radial-gradient(130% 150% at 100% 0%, #E4DDD3 0%, #FCCCDC 50%, #E8A3B8 100%)', color: '#1A1214' }}>
          <Grain blend="multiply" />
          <span className="caps" style={{ color: '#1A1214', opacity: 0.7 }}>Par jour · jusqu’au {short(ltl.until)}</span>
          <b className="big-money">{money(Math.max(0, ltl.perDay), 'EUR')}</b>
          <span className="small">{money(ltl.left, 'EUR', true)} de reste à vivre sur {ltl.days} jour{ltl.days > 1 ? 's' : ''}, charges à venir déduites.{' '}
            <button className="link" style={{ color: 'inherit', textDecoration: 'underline' }} onClick={onPlan}>Un plan du mois</button> donne un budget du jour plus précis.</span>
        </section>
      )}
      <Afford cur={cur} budget={budget} ltl={ltl} accounts={accounts} items={items} plans={plans} usual={usual} savings={savings} />
      <Reimbursements txs={txs} />
    </div>
  );
}

/* ---------- Puis-je me le permettre ? ---------- */
const PARTS = [1, 2, 3, 4, 10];
function Afford({ cur, budget, ltl, accounts, items, plans, usual, savings }) {
  const today = ymdOf(new Date());
  const [label, setLabel] = useState('');
  const [amount, setAmount] = useState('');
  const [when, setWhen] = useState(today);
  const [parts, setParts] = useState(1);
  const X = num(amount);
  const part = Math.round((X / parts) * 100) / 100;
  const horizon = addMonths(today, Math.max(1, parts));   // pour voir le solde le plus bas
  const fc = useMemo(() => forecast({ accounts, items, plans, perDay: usual, until: horizon }), [accounts, items, plans, usual, horizon]);

  const r = useMemo(() => {
    if (!(X > 0)) return null;
    // Ce qui pèse sur la période en cours : le premier versement s'il tombe avant la fin
    const end = cur ? cur.period.end : ltl.until;
    const now = part * (when <= end ? 1 : 0);
    let before, after, base, avail, days, what;
    if (cur) {
      const D = budget.D;
      days = Math.max(1, D - (when === today ? 1 : 0));
      // Sans cet achat, ce que tu n'as pas dépensé aujourd'hui se reporte sur les jours suivants
      before = D > 1 ? Math.max(0, budget.available) / (D - 1) : budget.todayLeft;
      avail = budget.available - now;
      after = D > 1 ? Math.max(0, avail) / (D - 1) : budget.todayLeft - now;
      base = budget.base;
      what = 'plan';
    } else {
      days = ltl.days;
      before = ltl.left / days;
      avail = ltl.left - now;
      after = avail / days;
      base = usual;
      what = 'habitude';
    }
    const inToday = cur && when === today && now <= Math.max(0, budget.todayLeft) + 0.005;
    // Solde des comptes courants : le point le plus bas après l'achat (tous les versements comptés)
    let low = null;
    for (const p of fc.series) {
      let paid = 0;
      for (let k = 0; k < parts; k++) if (addMonths(when, k) <= p.date) paid += part;
      const v = p.value - paid;
      if (low == null || v < low.value) low = { value: v, date: p.date };
    }
    const overdraft = low && low.value < 0;
    const level = avail < 0 ? 'non' : (after < base * 0.75 || overdraft) ? 'serre' : 'ok';
    const margins = cur ? cur.alerts.rows.reduce((s, x) => s + x.margin, 0) : 0;
    return { now, before, after, base, avail, level, inToday, low, overdraft, margins, what, end };
  }, [X, part, parts, when, cur, budget, ltl, usual, fc, today]);

  async function plan() {
    if (!(X > 0)) return;
    haptic('success');
    for (let k = 0; k < parts; k++) {
      await insert('bank_plans', { label: (label.trim() || 'Achat') + (parts > 1 ? ` (${k + 1}/${parts})` : ''), amount: -part, date: addMonths(when, k), active: true });
    }
    toast(parts > 1 ? `${parts} versements ajoutés aux dépenses prévues.` : 'Ajouté aux dépenses prévues : ta prévision en tient compte.');
    setAmount(''); setLabel('');
  }

  const V = r && {
    ok: { tone: 'ok', icon: 'M5 12l5 5L20 7', title: r.inToday ? 'Oui : c’est dans ton budget du jour' : 'Oui, tu peux te le permettre' },
    serre: { tone: 'careful', icon: 'M12 8v5M12 16h.01', title: 'Oui, mais ce sera serré' },
    non: { tone: 'stop', icon: 'M6 6l12 12M18 6L6 18', title: when > r.end ? 'Pas sur la période qui vient' : 'Pas ce mois-ci' },
  }[r.level];

  return (
    <section className="stack" style={{ gap: 10 }} aria-labelledby="afford-h">
      <h2 id="afford-h" className="caps">Puis-je me le permettre ?</h2>
      <div className="card stack" style={{ gap: 10 }}>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow" style={{ flex: 2 }}><span className="field-label">Quoi ?</span>
            <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Un manteau, un week-end…" /></label>
          <label className="field grow"><span className="field-label">Prix</span>
            <input className="input af-amount" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^0-9.,\s]/g, ''))} placeholder="0 €" inputMode="decimal" aria-label="Prix" /></label>
        </div>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <div className="chips" role="group" aria-label="Quand" style={{ marginRight: 0, flexWrap: 'wrap' }}>
            {[[today, 'Aujourd’hui'], [addDays(today, 7), 'Dans 1 semaine']].map(([v, l]) => <button key={l} type="button" aria-pressed={when === v} onClick={() => setWhen(v)}>{l}</button>)}
            <label className="af-date"><input type="date" value={when} min={today} onChange={(e) => setWhen(e.target.value || today)} aria-label="Date de l’achat" /></label>
          </div>
        </div>
        <div className="chips" role="group" aria-label="Paiement" style={{ marginRight: 0, flexWrap: 'wrap' }}>
          {PARTS.map((n) => <button key={n} type="button" aria-pressed={parts === n} onClick={() => setParts(n)}>{n === 1 ? 'Comptant' : `En ${n} fois`}</button>)}
        </div>

        {r && (
          <div className={'af-verdict ' + V.tone} role="status">
            <div className="today-head">
              <span className="today-ico" aria-hidden="true"><Icon name={V.icon} size={18} stroke={2.6} /></span>
              <p className="today-title">{V.title}</p>
            </div>
            <div className="today-facts">
              <div><span className="muted small">{parts > 1 ? 'Par mois' : 'Prix'}</span><b>{eur(part)}</b></div>
              <div><span className="muted small">Par jour ensuite</span><b>{eur(Math.max(0, r.before))} → {eur(Math.max(0, r.after))}</b></div>
              <div><span className="muted small">{r.what === 'plan' ? 'Plan de base' : 'D’habitude'}</span><b>{eur(r.base)} / jour</b></div>
            </div>
            <ul className="af-notes small">
              {r.now === 0 && <li>Le premier versement tombe après le {short(r.end)} : rien n’est pris sur la période en cours.</li>}
              {r.level === 'non' && <li>Il manquerait <b>{eur(-r.avail)}</b> sur ton reste à vivre d’ici le {short(r.end)}.</li>}
              {r.level === 'serre' && !r.overdraft && <li>Ton budget par jour passerait sous {r.what === 'plan' ? 'ce que prévoit ton plan' : 'ce que tu dépenses d’habitude'}.</li>}
              {r.overdraft && <li className="bad">Ton compte courant passerait à découvert vers le <b>{short(r.low.date)}</b> ({eur(r.low.value)}).</li>}
              {r.level !== 'ok' && r.margins > 1 && <li>Les marges de tes blocs (<b>{eur(r.margins)}</b>) pourraient couvrir {r.margins >= -r.avail || r.level === 'serre' ? 'la différence' : 'une partie'}.</li>}
              {r.level !== 'ok' && savings >= X && <li>Ton épargne ({eur(savings)}) le couvrirait sans toucher à ton budget.</li>}
              {r.level === 'non' && parts === 1 && X > 50 && <li>En 3 fois, ce serait {eur(X / 3)} par mois.</li>}
              {r.level !== 'ok' && ltl.nextIncome && <li>Ou après ta prochaine paie, le {short(ltl.nextIncome.next)}.</li>}
            </ul>
            <button className="btn sm" onClick={plan}>Ajouter aux dépenses prévues</button>
          </div>
        )}
        {!r && <p className="muted small" style={{ margin: 0 }}>Indique un prix : Ratio te dit ce que ça change pour ton budget du jour et ton solde, en tenant compte de tes charges à venir.</p>}
      </div>
    </section>
  );
}

/* ---------- Remboursements attendus ---------- */
const STATE_TXT = { attente: 'En attente', partiel: 'Reçu en partie', retard: 'En retard', recu: 'Reçu' };
export function Reimbursements({ txs }) {
  const ok = useStore((s) => s.reimbAvailable);
  const list = useStore((s) => s.reimbursements);
  const [sheet, setSheet] = useState(null);
  const [showDone, setShowDone] = useState(false);
  const today = ymdOf(new Date());
  const taken = useMemo(() => takenTxs(list), [list]);
  const open = list.filter((r) => stateOf(r, today) !== 'recu').sort((a, b) => (a.expected_on || a.spent_on || '').localeCompare(b.expected_on || b.spent_on || ''));
  const done = list.filter((r) => stateOf(r, today) === 'recu').sort((a, b) => (b.spent_on || '').localeCompare(a.spent_on || ''));
  const waiting = open.reduce((s, r) => s + leftOf(r), 0);

  if (!ok) {
    return (
      <section className="stack" style={{ gap: 10 }}>
        <h2 className="caps">Remboursements</h2>
        <p className="banner">Pour suivre tes remboursements, lance la migration <b>034_partage_remboursements.sql</b> dans Supabase (étape W du README).</p>
      </section>
    );
  }
  function link(r, t) {
    haptic('success');
    const received = [...(r.received || []), { tx: t.id, amount: Math.min(Number(t.amount), leftOf(r)), date: t.booking_date }];
    update('reimbursements', r.id, { received, done: received.reduce((s, x) => s + Number(x.amount), 0) >= Number(r.amount) - 0.005 });
    toast('Virement rattaché au remboursement.');
  }
  return (
    <section className="stack" style={{ gap: 10 }} aria-labelledby="remb-h">
      <div className="between">
        <h2 id="remb-h" className="caps">Remboursements{waiting > 0 ? ` · ${eur(waiting)} attendus` : ''}</h2>
        <button className="link" onClick={() => setSheet({})}>Ajouter</button>
      </div>
      <div className="rb-list">
        {open.map((r) => {
          const k = kindOf(r.kind);
          const st = stateOf(r, today);
          const cand = candidatesFor(r, txs, taken)[0];
          const got = receivedOf(r);
          return (
            <div key={r.id} className="card rb-card">
              <button className="rb-main" onClick={() => setSheet({ item: r })} aria-label={`Modifier ${r.title}`}>
                <span className="cat-ico" style={{ background: paint(k.color, 'grain'), color: inkFor(k.color) }} aria-hidden="true"><Icon name={k.icon} size={16} /></span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <b className="ellipsis" style={{ display: 'block' }}>{r.title}</b>
                  <span className="muted small">{r.source ? `${r.source} · ` : ''}{r.spent_on ? `payé le ${short(r.spent_on)}` : k.label}{r.expected_on ? ` · attendu le ${short(r.expected_on)}` : ''}</span>
                </span>
                <span className="stack" style={{ gap: 2, alignItems: 'flex-end' }}>
                  <b>{eur(leftOf(r))}</b>
                  <span className={'rb-state ' + st}>{STATE_TXT[st]}</span>
                </span>
              </button>
              {got > 0 && <span className="rb-progress" aria-label={`${eur(got)} reçus sur ${eur(Number(r.amount))}`}><i style={{ width: `${Math.min(100, (got / Number(r.amount)) * 100)}%` }} /></span>}
              {cand && (
                <div className="rb-match small">
                  <span className="grow">Reçu le {short(cand.booking_date)} : <b>{eur(Number(cand.amount))}</b> · {cand.label}</span>
                  <button className="btn sm" onClick={() => link(r, cand)}>C’est lui</button>
                </div>
              )}
            </div>
          );
        })}
        {!open.length && (
          <button className="empty list-empty" onClick={() => setSheet({})}>
            <Icon name="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" size={22} />
            <b>Aucun remboursement en attente</b>
            <span className="muted small">Sécu, mutuelle, note de frais, argent avancé à quelqu’un : note-le, Ratio te prévient quand le virement arrive.</span>
          </button>
        )}
      </div>
      {done.length > 0 && (
        <>
          <button className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => setShowDone((x) => !x)}>{showDone ? 'Masquer' : 'Voir'} les remboursements reçus ({done.length})</button>
          {showDone && <div className="card-rows">{done.map((r) => (
            <button key={r.id} className="form-row sp-row" onClick={() => setSheet({ item: r })}>
              <span className="grow" style={{ minWidth: 0 }}><span className="ellipsis" style={{ display: 'block' }}>{r.title}</span><span className="muted small">{r.source || kindOf(r.kind).label}</span></span>
              <span className="muted">{eur(Number(r.amount))} ✓</span>
            </button>
          ))}</div>}
        </>
      )}
      {sheet && <ReimbSheet item={sheet.item} prefill={sheet.prefill} txs={txs} taken={taken} onClose={() => setSheet(null)} />}
    </section>
  );
}

export function ReimbSheet({ item, prefill, txs = [], taken = new Set(), onClose }) {
  const isNew = !item;
  const today = ymdOf(new Date());
  const [f, setF] = useState(() => item ? { ...item, amount: String(item.amount).replace('.', ',') }
    : { title: '', amount: '', source: '', kind: 'sante', spent_on: today, expected_on: '', note: '', expense_tx: null, received: [], ...(prefill || {}) });
  const [manual, setManual] = useState('');
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const amount = num(f.amount);
  const got = (f.received || []).reduce((s, x) => s + Number(x.amount), 0);
  const cands = item ? candidatesFor({ ...item, received: f.received }, txs, taken).slice(0, 3) : [];
  const incoming = item ? txs.filter((t) => Number(t.amount) > 0 && !taken.has(t.id) && (!f.spent_on || t.booking_date >= f.spent_on)).slice(0, 30) : [];
  const [pick, setPick] = useState('');
  function addReceived(x) { set({ received: [...(f.received || []), x] }); }
  function save(e) {
    e?.preventDefault();
    if (!f.title.trim()) { toast('Donne un nom au remboursement.'); return; }
    if (!(amount > 0)) { toast('Indique le montant attendu.'); return; }
    haptic('success');
    const received = f.received || [];
    const row = { title: f.title.trim(), amount, source: f.source?.trim() || null, kind: f.kind, spent_on: f.spent_on || null, expected_on: f.expected_on || null, note: f.note?.trim() || null, expense_tx: f.expense_tx || null, received, done: !!f.done || received.reduce((s, x) => s + Number(x.amount), 0) >= amount - 0.005 };
    if (isNew) insert('reimbursements', row);
    else update('reimbursements', item.id, row);
    onClose();
  }
  function del() {
    if (!window.confirm(`Supprimer « ${item.title} » ?`)) return;
    remove('reimbursements', item.id);
    onClose();
  }
  const txOf = (id) => txs.find((t) => t.id === id);
  return (
    <Sheet title={isNew ? 'Remboursement attendu' : 'Remboursement'} onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={save}>
        <div className="between">
          <button type="button" className="link muted" style={{ minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>{isNew ? 'Nouveau' : 'Modifier'}</b>
          <button type="submit" className="link" style={{ minHeight: 44, fontWeight: 700 }}>OK</button>
        </div>
        <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }} role="radiogroup" aria-label="Type">
          {REIMB_KINDS.map((k) => <button key={k.id} type="button" role="radio" aria-checked={f.kind === k.id} aria-pressed={f.kind === k.id} onClick={() => set({ kind: k.id })}>{k.label}</button>)}
        </div>
        <label className="field"><span className="field-label">Pour quoi ?</span>
          <input className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Consultation, billets avancés, colis renvoyé…" autoFocus={isNew && !prefill} /></label>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span className="field-label">Montant attendu</span>
            <input className="input" value={f.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^0-9.,]/g, '') })} placeholder="0,00" inputMode="decimal" /></label>
          <label className="field grow"><span className="field-label">Qui rembourse ?</span>
            <input className="input" value={f.source || ''} onChange={(e) => set({ source: e.target.value })} placeholder={f.kind === 'sante' ? 'Sécu, mutuelle…' : f.kind === 'frais' ? 'Employeur' : f.kind === 'pret' ? 'Prénom' : 'Boutique, organisme…'} /></label>
        </div>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span className="field-label">Payé le</span>
            <input className="input" type="date" value={f.spent_on || ''} onChange={(e) => set({ spent_on: e.target.value })} /></label>
          <label className="field grow"><span className="field-label">Attendu avant le</span>
            <input className="input" type="date" value={f.expected_on || ''} onChange={(e) => set({ expected_on: e.target.value })} /></label>
        </div>
        {f.expense_tx && txOf(f.expense_tx) && <a className="link small" href={href('/operation/' + f.expense_tx)}>Dépense d’origine : {txOf(f.expense_tx).label} · {eur(-Number(txOf(f.expense_tx).amount))}</a>}

        {!isNew && (
          <div className="stack" style={{ gap: 8 }}>
            <span className="field-label">Reçu · {eur(got)} sur {eur(amount)}</span>
            {(f.received || []).map((x, i) => (
              <div key={i} className="form-row card">
                <span className="small">{short(x.date)} · {x.tx && txOf(x.tx) ? txOf(x.tx).label : 'Saisi à la main'}</span>
                <span className="row" style={{ gap: 6 }}><b>{eur(Number(x.amount))}</b>
                  <button type="button" className="icon-btn sm ghost" aria-label="Retirer ce versement" onClick={() => set({ received: f.received.filter((_, j) => j !== i), done: false })}><Icon name="close" size={14} /></button></span>
              </div>
            ))}
            {cands.map((t) => (
              <div key={t.id} className="rb-match small">
                <span className="grow">Ressemble à : {short(t.booking_date)} · <b>{eur(Number(t.amount))}</b> · {t.label}</span>
                <button type="button" className="btn sm" onClick={() => addReceived({ tx: t.id, amount: Math.min(Number(t.amount), Math.max(0, amount - got)), date: t.booking_date })}>Rattacher</button>
              </div>
            ))}
            {incoming.length > 0 && (
              <div className="row" style={{ gap: 8 }}>
                <select className="input grow" value={pick} onChange={(e) => setPick(e.target.value)} aria-label="Choisir un virement reçu">
                  <option value="">Choisir un virement reçu…</option>
                  {incoming.map((t) => <option key={t.id} value={t.id}>{short(t.booking_date)} · {eur(Number(t.amount))} · {t.label}</option>)}
                </select>
                <button type="button" className="btn sm" disabled={!pick} onClick={() => { const t = txOf(pick); if (t) addReceived({ tx: t.id, amount: Math.min(Number(t.amount), Math.max(0, amount - got)), date: t.booking_date }); setPick(''); }}>Rattacher</button>
              </div>
            )}
            <div className="row" style={{ gap: 8 }}>
              <input className="input grow" value={manual} onChange={(e) => setManual(e.target.value.replace(/[^0-9.,]/g, ''))} placeholder="Montant reçu (espèces, autre compte…)" inputMode="decimal" aria-label="Montant reçu à la main" />
              <button type="button" className="btn sm" disabled={!num(manual)} onClick={() => { addReceived({ tx: null, amount: num(manual), date: today }); setManual(''); }}>Ajouter</button>
            </div>
            {got < amount - 0.005 && <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => set({ done: !f.done })}>{f.done ? 'Toujours attendu' : 'Clore : je n’attends plus rien'}</button>}
          </div>
        )}
        <label className="field"><span className="field-label">Note</span>
          <input className="input" value={f.note || ''} onChange={(e) => set({ note: e.target.value })} placeholder="Numéro de dossier, rappel…" /></label>
        {!isNew && <button type="button" className="btn danger block" onClick={del}>Supprimer</button>}
      </form>
    </Sheet>
  );
}
