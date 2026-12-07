import { useEffect, useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { isDemo } from '../lib/supabase.js';
import { href, go } from '../lib/router.js';
import {
  prepare, monthStats, detectRecurring, leftToLive, envelopes, balanceSeries, money, signed, monthOf, shiftMonth,
  accountName, isSavings, bankCat, SPENDING,
} from '../lib/bank.js';
import { listBanks, connectBank, syncBanks, disconnectBank } from '../lib/bankApi.js';
import { haptic } from '../lib/haptics.js';
import { Icon, Grain, BackButton } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import { Sparkline, CategoryBars, EnvelopeBar } from '../components/BankCharts.jsx';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const monthName = (key) => { const [y, m] = key.split('-').map(Number); return `${MOIS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const shortDate = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${d.getDate()} ${MOIS_COURT[d.getMonth()]}`; };
export const WALLET = 'M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h14V9H5a2 2 0 0 1-2-2zM16 14h.01';

/** Il y a combien de temps */
export function ago(iso) {
  if (!iso) return 'jamais';
  const m = Math.round((Date.now() - Date.parse(iso)) / 60000);
  if (m < 2) return 'à l’instant';
  if (m < 60) return `il y a ${m} min`;
  const h = Math.round(m / 60);
  if (h < 24) return `il y a ${h} h`;
  const d = Math.round(h / 24);
  return `il y a ${d} jour${d > 1 ? 's' : ''}`;
}

/** Données bancaires préparées (libellés, catégories, virements internes) */
export function useBank() {
  const connections = useStore((s) => s.bank_connections);
  const accounts = useStore((s) => s.bank_accounts);
  const transactions = useStore((s) => s.bank_transactions);
  const rules = useStore((s) => s.bank_rules);
  const budgets = useStore((s) => s.bank_budgets);
  const available = useStore((s) => s.bankAvailable);
  const txs = useMemo(() => prepare(transactions, accounts, rules)
    .sort((a, b) => b.booking_date.localeCompare(a.booking_date) || (a.status === 'PDNG' ? -1 : 1)), [transactions, accounts, rules]);
  const sortedAccounts = useMemo(() => [...accounts].sort((a, b) => a.position - b.position), [accounts]);
  return { connections, accounts: sortedAccounts, txs, rules, budgets, available };
}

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
  const norm = (s) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const shown = (banks || []).filter((b) => !q.trim() || norm(b.name).includes(norm(q.trim())));

  return (
    <div className="stack" style={{ gap: 14 }}>
      <section className="pop bank-hero" style={{ background: 'radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, #FCCCDC 45%, #C76B86 100%)', color: '#1A1214' }}>
        <Grain blend="multiply" />
        <span className="caps" style={{ color: '#1A1214', opacity: 0.75 }}>Comptes bancaires</span>
        <h1 style={{ fontSize: 30, marginTop: 4 }}>{renew ? 'Renouveler l’accès' : 'Relie ta banque'}</h1>
        <ul className="bank-points">
          <li><Icon name="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" size={16} />Lecture seule : aucun virement possible</li>
          <li><Icon name="M7 11V8a5 5 0 0 1 10 0v3M5 11h14v10H5z" size={16} />Tu valides dans l’application de ta banque</li>
          <li><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={16} />Accès renouvelable, 180 jours au plus</li>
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
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>Enveloppes</b>
          <button className="btn primary" style={{ height: 40 }} onClick={save}>Enregistrer</button>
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
          <button className="link" onClick={onClose}>Fermer</button>
        </div>
        <div className="card-rows" style={{ background: 'var(--bg)' }}>
          {list.map((t) => <TxRow key={t.id} t={t} />)}
        </div>
      </div>
    </Sheet>
  );
}

export function TxRow({ t, account }) {
  const c = bankCat(t.category);
  return (
    <a className="tx-row" href={href('/operation/' + t.id)}>
      <span className="cat-ico lg" aria-hidden="true"><Icon name={c.icon} size={17} /></span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{t.label}</span>
        <span className="muted small ellipsis" style={{ display: 'block' }}>
          {t.status === 'PDNG' ? 'À venir · ' : ''}{c.label}{account ? ` · ${account}` : ''}{t.note ? ' · ' + t.note : ''}
        </span>
      </span>
      <span className={'tx-amount' + (t.amount > 0 && !c.neutral ? ' plus' : '') + (c.neutral ? ' neutral' : '')}>{signed(t.amount)}</span>
    </a>
  );
}

/* ---------- Écran Comptes ---------- */
export default function Bank({ query }) {
  const { connections, accounts, txs, budgets, available } = useBank();
  const [month, setMonth] = useState(monthOf());
  const [adding, setAdding] = useState(!!query.ajouter);
  const [renew, setRenew] = useState(null);
  const [editingBudgets, setEditingBudgets] = useState(false);
  const [catOpen, setCatOpen] = useState(null);
  const [busy, setBusy] = useState(false);
  const active = connections.filter((c) => accounts.some((a) => a.connection_id === c.id));

  // Actualisation automatique à l'ouverture si la dernière date de plus d'une heure
  useEffect(() => {
    if (!active.length || isDemo) return;
    const last = Math.max(...active.map((c) => Date.parse(c.last_sync_at || 0) || 0));
    if (Date.now() - last > 3600000) refresh(true);
  }, []); // eslint-disable-line

  async function refresh(silent = false) {
    if (busy) return;
    setBusy(true);
    try { await syncBanks(); if (!silent) toast('Comptes à jour.'); } catch (e) { if (!silent) toast(e.message); }
    setBusy(false);
  }

  const visible = accounts.filter((a) => !a.hidden);
  const ids = new Set(visible.map((a) => a.id));
  const scoped = txs.filter((t) => ids.has(t.account_id));
  const stats = useMemo(() => monthStats(scoped, month), [scoped, month]);
  const recurring = useMemo(() => detectRecurring(scoped), [scoped]);
  const ltl = useMemo(() => leftToLive(visible, recurring), [visible, recurring]);
  const envs = useMemo(() => envelopes(budgets, monthStats(scoped, monthOf())), [budgets, scoped]);
  const total = visible.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const savings = visible.filter(isSavings).reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const lastSync = active.map((c) => c.last_sync_at).filter(Boolean).sort().pop();

  if (!available) {
    return (
      <main className="screen" style={{ gap: 14 }}>
        <header className="row" style={{ gap: 8 }}><BackButton to="/" /><h1 style={{ fontSize: 30 }}>Comptes</h1></header>
        <p className="banner">Les comptes bancaires ne sont pas encore installés : lance le fichier <b>015_comptes_bancaires.sql</b> dans Supabase (voir le guide).</p>
      </main>
    );
  }
  if (!active.length || adding || renew) {
    return (
      <main className="screen" style={{ gap: 14 }}>
        <header className="row" style={{ gap: 8 }}>
          <BackButton to={active.length ? '/comptes' : '/'} onClick={active.length ? () => { setAdding(false); setRenew(null); } : undefined} />
          <h1 style={{ fontSize: 30 }}>Comptes</h1>
        </header>
        <Connect renew={renew} onCancel={active.length ? () => { setAdding(false); setRenew(null); } : null} onDone={() => { setAdding(false); setRenew(null); }} />
      </main>
    );
  }

  const byBank = active.map((c) => ({ c, accs: accounts.filter((a) => a.connection_id === c.id) }));
  const upcoming = recurring.filter((r) => !r.done);
  const regular = recurring.filter((r) => r.done);

  return (
    <main className="screen" style={{ gap: 16 }}>
      <header className="between">
        <h1 style={{ fontSize: 34 }}>Comptes</h1>
        <div className="row" style={{ gap: 8 }}>
          <button className={'icon-btn' + (busy ? ' spinning' : '')} aria-label="Actualiser les comptes" onClick={() => refresh()} disabled={busy}>
            <Icon name="M20 12a8 8 0 1 1-2.3-5.6M20 4v5h-5" size={20} />
          </button>
          <button className="icon-btn primary" aria-label="Relier une autre banque" onClick={() => setAdding(true)}><Icon name="plus" size={20} stroke={2} /></button>
        </div>
      </header>

      <section className="pop bank-total" style={{ background: 'radial-gradient(130% 150% at 100% 0%, #E4DDD3 0%, #FCCCDC 50%, #E8A3B8 100%)', color: '#1A1214' }}>
        <Grain blend="multiply" />
        <span className="caps" style={{ color: '#1A1214', opacity: 0.7 }}>Total{visible.length < accounts.length ? ' des comptes suivis' : ''}</span>
        <b className="big-money">{money(total)}</b>
        <span className="small" style={{ position: 'relative' }}>
          {savings ? `dont ${money(savings, 'EUR', true)} d’épargne · ` : ''}mis à jour {ago(lastSync)}
        </span>
      </section>

      <section className="view-card ltl-card">
        <div className="between" style={{ alignItems: 'flex-start' }}>
          <div>
            <span className="muted small">Reste à vivre jusqu’au {shortDate(ltl.until)}{ltl.nextIncome ? ` (${ltl.nextIncome.label})` : ''}</span>
            <b className={'ltl-amount' + (ltl.left < 0 ? ' neg' : '')}>{money(ltl.left, 'EUR', true)}</b>
            <span className="small muted">≈ {money(Math.max(0, ltl.perDay), 'EUR', true)} par jour pendant {ltl.days} jour{ltl.days > 1 ? 's' : ''}</span>
          </div>
          <span className="ltl-badge" aria-hidden="true"><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={20} /></span>
        </div>
        <p className="muted small" style={{ margin: '10px 0 0' }}>
          Solde des comptes courants ({money(ltl.balance, 'EUR', true)}){ltl.due ? ` moins ${money(ltl.due, 'EUR', true)} encore à prélever` : ', aucun prélèvement attendu d’ici là'}.
        </p>
        {ltl.upcoming.length > 0 && (
          <div className="upcoming">
            {ltl.upcoming.map((r) => (
              <span key={r.key} className="upcoming-item">
                <span className="muted">{shortDate(r.next)}</span> {r.label} <b>{money(-r.amount, 'EUR', true)}</b>
              </span>
            ))}
          </div>
        )}
      </section>

      {byBank.map(({ c, accs }) => {
        const days = c.valid_until ? Math.round((Date.parse(c.valid_until) - Date.now()) / 86400000) : null;
        const expired = c.status === 'expired' || (days != null && days < 0);
        return (
          <section key={c.id} className="stack" style={{ gap: 8 }}>
            <div className="between">
              <h2 className="caps">{c.aspsp_name}</h2>
              {expired
                ? <button className="link" style={{ color: '#F2A7B5' }} onClick={() => setRenew(c)}>Accès expiré · renouveler</button>
                : days != null && days <= 14 ? <button className="link" onClick={() => setRenew(c)}>Expire dans {days} j · renouveler</button> : null}
            </div>
            <div className="account-grid">
              {accs.map((a) => {
                const series = balanceSeries(a.balance, txs.filter((t) => t.account_id === a.id), 30);
                return (
                  <a key={a.id} className={'account-card' + (a.hidden ? ' hidden-acc' : '')} href={href('/compte/' + a.id)}>
                    <span className="row" style={{ gap: 8, justifyContent: 'space-between' }}>
                      <span className="muted small">{isSavings(a) ? 'Épargne' : 'Compte courant'}{a.hidden ? ' · masqué' : ''}</span>
                      <Sparkline series={series} width={70} height={22} />
                    </span>
                    <b className="ellipsis" style={{ display: 'block', marginTop: 6 }}>{accountName(a)}</b>
                    <span className={'acc-balance' + (Number(a.balance) < 0 ? ' neg' : '')}>{money(Number(a.balance), a.currency)}</span>
                  </a>
                );
              })}
            </div>
            {c.last_error && !expired && <p className="muted small" style={{ margin: 0 }}>Dernière actualisation en échec : {c.last_error}</p>}
          </section>
        );
      })}

      <section className="view-card stack" style={{ gap: 12 }}>
        <div className="between">
          <button className="icon-btn ghost sm" aria-label="Mois précédent" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="left" size={18} /></button>
          <h2 style={{ fontSize: 17, margin: 0 }}>Dépenses de {monthName(month)}</h2>
          <button className="icon-btn ghost sm" aria-label="Mois suivant" disabled={month >= monthOf()} onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="right" size={18} /></button>
        </div>
        <div className="month-sums">
          <span><span className="muted small">Dépensé</span><b>{money(stats.spent, 'EUR', true)}</b></span>
          <span><span className="muted small">Reçu</span><b className="plus">{money(stats.earned, 'EUR', true)}</b></span>
          <span><span className="muted small">Solde du mois</span><b className={stats.earned - stats.spent < 0 ? 'minus' : 'plus'}>{signed(Math.round(stats.earned - stats.spent))}</b></span>
        </div>
        <CategoryBars cats={stats.cats} total={stats.spent} onPick={setCatOpen} />
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h2 className="caps">Enveloppes de {monthName(monthOf())}</h2>
          <button className="link" onClick={() => setEditingBudgets(true)}>{envs.length ? 'Modifier' : 'Définir'}</button>
        </div>
        {envs.length ? (
          <div className="view-card stack" style={{ gap: 14 }}>{envs.map((e) => <EnvelopeBar key={e.id} e={e} />)}</div>
        ) : (
          <button className="empty list-empty" style={{ padding: 18 }} onClick={() => setEditingBudgets(true)}>
            Fixe un montant par mois pour les courses, les sorties… et vois où tu en es.
          </button>
        )}
      </section>

      {(upcoming.length > 0 || regular.length > 0) && (
        <section className="stack" style={{ gap: 8 }}>
          <h2 className="caps">Revenus et prélèvements réguliers</h2>
          <div className="card-rows">
            {[...upcoming, ...regular].map((r) => (
              <div key={r.key} className="item-row recur-row">
                <span className="cat-ico lg" aria-hidden="true"><Icon name={bankCat(r.category).icon} size={17} /></span>
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{r.label}</span>
                  <span className="muted small">Vers le {r.day} du mois · {r.done ? `prochain le ${shortDate(r.next)}` : `attendu le ${shortDate(r.next)}`}</span>
                </span>
                <span className={'tx-amount' + (r.income ? ' plus' : '')}>{signed(r.amount)}</span>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h2 className="caps">Dernières opérations</h2>
          <a className="link" href={href('/compte/tous')}>Tout voir</a>
        </div>
        <div className="card-rows">
          {scoped.slice(0, 8).map((t) => <TxRow key={t.id} t={t} account={accounts.length > 1 ? accountName(accounts.find((a) => a.id === t.account_id) || {}) : null} />)}
        </div>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Banques reliées</h2>
        <div className="card-rows">
          {active.map((c) => (
            <div key={c.id} className="item-row" style={{ gap: 10 }}>
              <span className="grow" style={{ minWidth: 0 }}>
                <span style={{ display: 'block', fontWeight: 600 }}>{c.aspsp_name}</span>
                <span className="muted small">Accès jusqu’au {c.valid_until ? new Date(c.valid_until).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' }) : '—'} · actualisé {ago(c.last_sync_at)}</span>
              </span>
              <button className="link" onClick={() => setRenew(c)}>Renouveler</button>
              <button className="link" style={{ color: 'var(--muted)' }} onClick={async () => {
                if (!window.confirm(`Déconnecter ${c.aspsp_name} ? Ses comptes et opérations seront retirés de Ratio.`)) return;
                try { await disconnectBank(c); toast('Banque déconnectée.'); if (connections.length <= 1) go('/'); } catch (e) { toast(e.message); }
              }}>Déconnecter</button>
            </div>
          ))}
        </div>
      </section>

      {editingBudgets && <BudgetSheet budgets={budgets} onClose={() => setEditingBudgets(false)} />}
      {catOpen && <CategorySheet cat={catOpen} month={month} txs={scoped} onClose={() => setCatOpen(null)} />}
    </main>
  );
}
