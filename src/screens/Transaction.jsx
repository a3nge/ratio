import { useState } from 'react';
import { useStore, update, insert, toast } from '../lib/store.js';
import { money, signed, accountName, bankCat, BANK_CATEGORIES } from '../lib/bank.js';
import { haptic } from '../lib/haptics.js';
import { BackButton, Icon, Toggle } from '../components/ui.jsx';
import { href } from '../lib/router.js';
import { useBank } from '../lib/bankData.js';
import { planForDate, planActuals, periodOf, blockColors, PLAN_COLORS, OTHER_COLOR, planOut, planIn } from '../lib/monthPlan.js';
import { AssignSheet, targetLabel } from '../components/PlanDashboard.jsx';
import { ReimbSheet } from '../components/Everyday.jsx';
import { leftOf } from '../lib/reimburse.js';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const longDate = (iso) => { const d = new Date(iso + 'T12:00:00'); return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };

/**
 * Une opération : libellé lisible, montant, catégorie modifiable d'un geste.
 * « Toujours » enregistre une règle pour toutes les opérations du même marchand.
 */
export default function Transaction({ id }) {
  const { txs, accounts, rules } = useBank();
  const raw = useStore((s) => s.bank_transactions.find((t) => t.id === id));
  const t = txs.find((x) => x.id === id);
  const [always, setAlways] = useState(true);
  const [renameAll, setRenameAll] = useState(true);
  const [label, setLabel] = useState(null);
  const [note, setNote] = useState(null);
  const [assigning, setAssigning] = useState(false);
  const monthPlans = useStore((s) => s.bank_month_plans);
  const reimbOk = useStore((s) => s.reimbAvailable);
  const reimbs = useStore((s) => s.reimbursements);
  const [reimb, setReimb] = useState(null);

  if (!t || !raw) {
    return <main className="screen no-tabs"><header className="row"><BackButton to="/comptes" /></header><p className="empty">Cette opération n’existe plus.</p></main>;
  }
  const acc = accounts.find((a) => a.id === t.account_id);
  const c = bankCat(t.category);
  const same = txs.filter((x) => x.key === t.key && x.id !== t.id);
  const rule = rules.find((r) => r.pattern === t.key);

  async function setCategory(cat) {
    haptic();
    if (always && t.key) {
      // Règle : s'applique à toutes les opérations de ce marchand, passées et futures
      if (rule) await update('bank_rules', rule.id, { category: cat });
      else await insert('bank_rules', { pattern: t.key, category: cat });
      if (raw.custom_category) await update('bank_transactions', raw.id, { custom_category: null });
      toast(`« ${t.label} » sera toujours classé dans ${bankCat(cat).label}.`);
    } else {
      await update('bank_transactions', raw.id, { custom_category: cat });
    }
  }
  async function saveLabel(value = label) {
    if (value == null) return;
    const v = value.trim();
    if (v === t.label) { setLabel(null); return; }
    if (renameAll && same.length && t.key) {
      // Renomme toutes les opérations de ce marchand (passées et futures)
      if (rule) await update('bank_rules', rule.id, { label: v || null });
      else await insert('bank_rules', { pattern: t.key, label: v || null });
      if (raw.custom_label) await update('bank_transactions', raw.id, { custom_label: null });
    } else await update('bank_transactions', raw.id, { custom_label: v || null });
    haptic();
    toast(v ? `Renommé en « ${v} ».` : 'Nom de la banque rétabli.');
    setLabel(null);
  }
  const renamed = t.label !== t.autoLabel;
  // Plan validé qui couvre la date de l'opération : où est-elle rangée ?
  const datePlan = acc ? planForDate(monthPlans, t.booking_date) : null;
  const plan = datePlan && (planOut(datePlan.data, t) || planIn(datePlan.data, t)) && (datePlan.data.account || !acc.hidden) ? datePlan : null;
  const visibleIds = new Set(accounts.filter((a) => !a.hidden).map((a) => a.id));
  const planInfo = plan ? (() => {
    const actual = planActuals(plan.data, plan.data.account ? txs : txs.filter((x) => visibleIds.has(x.account_id)), periodOf(plan));
    return actual.where[t.id] ? { actual, colors: blockColors(plan.data.blocks), w: actual.where[t.id] } : null;
  })() : null;

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="row"><BackButton to={acc ? '/compte/' + acc.id : '/comptes'} /></header>

      <section className="view-card tx-hero">
        <span className="cat-ico xl" aria-hidden="true"><Icon name={c.icon} size={24} /></span>
        <b className={'tx-big' + (t.amount > 0 && !c.neutral ? ' plus' : '')}>{signed(t.amount)}</b>
        <b className="tx-name">{t.label}</b>
        <span className="muted small">{t.status === 'PDNG' ? 'À venir · ' : ''}{longDate(t.booking_date)}</span>
        <span className="muted small">{acc ? `${acc.bank_name} · ${accountName(acc)}` : ''}</span>
      </section>

      {planInfo && (
        <section className="stack" style={{ gap: 8 }}>
          <h2 className="caps">Dans mon plan du mois</h2>
          <button className="view-card plan-cta" onClick={() => setAssigning(true)}>
            <span className="dot" style={{ background: planInfo.w.how === 'regul' ? OTHER_COLOR : planInfo.w.block ? planInfo.colors[planInfo.w.block] : PLAN_COLORS.reste, width: 12, height: 12 }} aria-hidden="true" />
            <span className="grow" style={{ minWidth: 0 }}>
              <b className="ellipsis" style={{ display: 'block' }}>{targetLabel(plan.data, planInfo.w)}</b>
              <span className="muted small">{planInfo.w.how === 'regul' ? (plan.data.assign?.[t.id] ? 'Attribuée par toi : ne compte pas dans le plan' : 'Reconnue par son libellé : ne compte pas dans le plan') : planInfo.w.how === 'manual' || planInfo.w.how === 'vie' ? 'Attribuée par toi' : planInfo.w.how === 'ref' ? 'Reconnue d’après le marchand' : 'Rangée d’après sa catégorie'}</span>
            </span>
            <span className="btn sm">Changer</span>
          </button>
        </section>
      )}

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Nom de la dépense</h2>
        <form className="name-edit" onSubmit={(e) => { e.preventDefault(); e.currentTarget.querySelector('input')?.blur(); }}>
          <Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={17} />
          <input className="input" value={label ?? t.label} onChange={(e) => setLabel(e.target.value)} onBlur={() => saveLabel()} aria-label="Nom de la dépense" enterKeyHint="done" />
        </form>
        {same.length > 0 && <Toggle label={`Renommer aussi les ${same.length} autres opérations « ${t.autoLabel} »`} checked={renameAll} onChange={setRenameAll} />}
        {renamed && <button className="link" style={{ alignSelf: 'flex-start' }} onClick={() => saveLabel('')}>Rétablir « {t.autoLabel} »</button>}
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="caps">Catégorie</h2>
        <Toggle label={same.length ? `Appliquer à toutes les opérations « ${t.label} » (${same.length + 1})` : `Appliquer aussi aux prochaines « ${t.label} »`} checked={always} onChange={setAlways} />
        <div className="cat-grid" role="radiogroup" aria-label="Catégorie">
          {BANK_CATEGORIES.map((x) => (
            <button key={x.id} role="radio" aria-checked={t.category === x.id} className="cat-choice" onClick={() => setCategory(x.id)}>
              <Icon name={x.icon} size={18} />
              <span>{x.label}</span>
            </button>
          ))}
        </div>
        {c.neutral && <p className="muted small" style={{ margin: 0 }}>Cette opération n’est comptée ni comme une dépense ni comme un revenu.</p>}
      </section>

      {reimbOk && (() => {
        const linked = reimbs.find((r) => r.expense_tx === t.id || (r.received || []).some((x) => x.tx === t.id));
        const open = reimbs.filter((r) => leftOf(r) > 0 && !r.done);
        if (linked) return (
          <button className="item-row card" onClick={() => setReimb({ item: linked })}>
            <Icon name="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" size={18} />
            <span className="grow"><b>{linked.expense_tx === t.id ? 'Remboursement attendu' : 'Remboursement reçu'}</b><span className="muted small" style={{ display: 'block' }}>{linked.title}{linked.expense_tx === t.id ? ` · reste ${money(leftOf(linked))}` : ''}</span></span>
            <Icon name="right" size={16} />
          </button>
        );
        if (t.amount < 0) return (
          <button className="item-row card" onClick={() => setReimb({ prefill: { title: t.label, amount: String(-t.amount).replace('.', ','), spent_on: t.booking_date, expense_tx: t.id, kind: t.category === 'sante' ? 'sante' : 'autre', source: t.category === 'sante' ? 'Sécu' : '' } })}>
            <Icon name="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" size={18} />
            <span className="grow"><b>Attendre un remboursement</b><span className="muted small" style={{ display: 'block' }}>Sécu, mutuelle, note de frais, avance à quelqu’un…</span></span>
            <Icon name="plus" size={16} />
          </button>
        );
        if (t.amount > 0 && open.length) return (
          <label className="form-row card"><span>C’est un remboursement ?</span>
            <select value="" onChange={(e) => {
              const r = open.find((x) => x.id === e.target.value);
              if (!r) return;
              const received = [...(r.received || []), { tx: t.id, amount: Math.min(Number(t.amount), leftOf(r)), date: t.booking_date }];
              update('reimbursements', r.id, { received, done: received.reduce((x, y) => x + Number(y.amount), 0) >= Number(r.amount) - 0.005 });
              haptic('success'); toast(`Rattaché à « ${r.title} ».`);
            }} aria-label="Rattacher à un remboursement attendu">
              <option value="">Rattacher à…</option>
              {open.map((r) => <option key={r.id} value={r.id}>{r.title} · {money(leftOf(r))}</option>)}
            </select>
          </label>
        );
        return null;
      })()}
      {reimb && <ReimbSheet item={reimb.item} prefill={reimb.prefill} txs={txs} onClose={() => setReimb(null)} />}

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Note</h2>
        <input className="input" value={note ?? raw.note ?? ''} placeholder="Pour qui, pourquoi…" onChange={(e) => setNote(e.target.value)}
          onBlur={() => { if (note != null && note !== (raw.note || '')) update('bank_transactions', raw.id, { note: note.trim() || null }); }} />
      </section>

      <section className="view-card stack" style={{ gap: 6 }}>
        <span className="muted small">Libellé de la banque</span>
        <code className="raw-label">{t.raw_label || '—'}</code>
        {t.counterparty && <span className="muted small">Contrepartie : {t.counterparty}</span>}
        {t.twin && <span className="muted small">Repéré comme un mouvement entre tes comptes.</span>}
      </section>

      {same.length > 0 && (
        <section className="stack" style={{ gap: 8 }}>
          <h2 className="caps">Autres opérations « {t.label} »</h2>
          <div className="card-rows">
            {same.slice(0, 6).map((x) => (
              <a key={x.id} className="tx-row" href={href('/operation/' + x.id)}>
                <span className="grow muted small">{new Date(x.booking_date + 'T12:00:00').getDate()} {MOIS[new Date(x.booking_date + 'T12:00:00').getMonth()]}</span>
                <span className="tx-amount">{money(x.amount)}</span>
              </a>
            ))}
          </div>
        </section>
      )}
      {assigning && planInfo && <AssignSheet plan={plan} actual={planInfo.actual} colors={planInfo.colors} tx={t} onClose={() => setAssigning(false)} />}
    </main>
  );
}
