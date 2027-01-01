import { useMemo, useState } from 'react';
import { tileVars } from '../lib/colors.js';
import { fuzzyMatch } from '../lib/fuzzy.js';
import { update } from '../lib/store.js';
import { balanceSeries, monthStats, money, signed, monthOf, shiftMonth, accountName, isSavings, bankCat, BANK_CATEGORIES } from '../lib/bank.js';
import { BackButton, Icon, Grain, Toggle } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import { BalanceChart, CategoryBars } from '../components/BankCharts.jsx';
import { TxRow } from './Bank.jsx';
import { useBank, ago, accountColor, strokeOf } from '../lib/bankData.js';
import { Swatches } from '../components/ui.jsx';
import { inkFor } from '../lib/colors.js';

const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const JOURS = ['Dimanche', 'Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi'];
const monthName = (key) => { const [y, m] = key.split('-').map(Number); return `${MOIS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`; };
const dayHead = (iso) => {
  const d = new Date(iso + 'T12:00:00');
  const today = new Date(); const y = new Date(); y.setDate(y.getDate() - 1);
  if (d.toDateString() === today.toDateString()) return 'Aujourd’hui';
  if (d.toDateString() === y.toDateString()) return 'Hier';
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
};

function AccountSettings({ account, onClose }) {
  const [name, setName] = useState(account.custom_name || '');
  return (
    <Sheet title="Réglages du compte" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Compte</b><span />
        </div>
        <label className="field"><span className="field-label">Nom dans Ratio</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={account.name || 'Compte'} /></label>
        <Swatches label="Couleur du compte" value={accountColor(account)} onChange={(c) => update('bank_accounts', account.id, { color: c })} />
        <Toggle label="Masquer des totaux et du reste à vivre" checked={account.hidden} onChange={(v) => update('bank_accounts', account.id, { hidden: v })} />
        <p className="muted small" style={{ margin: 0 }}>
          {account.bank_name}{account.iban ? ` · ${account.iban.replace(/(.{4})/g, '$1 ').trim()}` : ''}{account.product ? ` · ${account.product}` : ''}
        </p>
      
        <div className="q-foot"><button onClick={() => { update('bank_accounts', account.id, { custom_name: name.trim() || null }); onClose(); }} className="btn primary q-main">Enregistrer</button></div>
      </div>
    </Sheet>
  );
}

/** Un compte (ou « tous ») : solde, courbe, dépenses du mois, opérations */
export default function BankAccount({ id }) {
  const { accounts, txs } = useBank();
  const all = id === 'tous';
  const account = all ? null : accounts.find((a) => a.id === id);
  const [month, setMonth] = useState(monthOf());
  const [q, setQ] = useState('');
  const [cat, setCat] = useState('');
  const [settings, setSettings] = useState(false);
  const [limit, setLimit] = useState(60);

  const scope = useMemo(() => (all ? txs.filter((t) => accounts.find((a) => a.id === t.account_id && !a.hidden)) : txs.filter((t) => t.account_id === id)), [txs, accounts, all, id]);
  const stats = useMemo(() => monthStats(scope, month), [scope, month]);
  const series = useMemo(() => (account ? balanceSeries(account.balance, scope, 90) : null), [account, scope]);

  if (!all && !account) {
    return <main className="screen no-tabs"><header className="row"><BackButton to="/comptes" /></header><p className="empty">Ce compte n’existe plus.</p></main>;
  }

  const filtered = scope.filter((t) => (!cat || t.category === cat) && (!q.trim() || fuzzyMatch(q, `${t.label} ${t.raw_label} ${t.note || ''}`) || String(Math.abs(t.amount)).includes(q.trim().replace(',', '.'))));
  const days = [];
  for (const t of filtered.slice(0, limit)) {
    const k = t.status === 'PDNG' ? 'pending' : t.booking_date;
    if (!days.length || days[days.length - 1].k !== k) days.push({ k, list: [] });
    days[days.length - 1].list.push(t);
  }
  const usedCats = BANK_CATEGORIES.filter((c) => scope.some((t) => t.category === c.id));
  const title = all ? 'Toutes les opérations' : accountName(account);

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="between">
        <BackButton to="/comptes" />
        {account && <button className="icon-btn settings-btn" aria-label="Réglages du compte" title="Réglages du compte" onClick={() => setSettings(true)}><Icon name="gear" size={20} /></button>}
      </header>

      {account ? (
        <section className="pop bank-total" style={{ background: `radial-gradient(130% 150% at 100% 0%, #E4DDD3 0%, ${accountColor(account)} 62%)`, color: inkFor(accountColor(account)), ...tileVars(accountColor(account))}}>
          <Grain blend={inkFor(accountColor(account)) === '#1A1214' ? 'multiply' : 'overlay'} />
          <span className="caps" style={{ color: 'inherit', opacity: 0.75 }}>{account.bank_name} · {isSavings(account) ? 'Épargne' : 'Compte courant'}</span>
          <h1 style={{ fontSize: 24, margin: '4px 0 2px', position: 'relative' }}>{title}</h1>
          <b className="big-money">{money(Number(account.balance), account.currency)}</b>
          <span className="small" style={{ position: 'relative' }}>Solde mis à jour {ago(account.balance_at)}</span>
        </section>
      ) : <h1 style={{ fontSize: 30 }}>{title}</h1>}

      {series && (
        <section className="view-card">
          <h2 style={{ fontSize: 15, margin: '0 0 8px' }}>Solde sur 90 jours</h2>
          <BalanceChart series={series} />
        </section>
      )}

      <section className="view-card stack" style={{ gap: 12 }}>
        <div className="between">
          <button className="icon-btn ghost sm" aria-label="Mois précédent" onClick={() => setMonth(shiftMonth(month, -1))}><Icon name="left" size={18} /></button>
          <h2 style={{ fontSize: 17, margin: 0 }}>{cap(monthName(month))}</h2>
          <button className="icon-btn ghost sm" aria-label="Mois suivant" disabled={month >= monthOf()} onClick={() => setMonth(shiftMonth(month, 1))}><Icon name="right" size={18} /></button>
        </div>
        <div className="month-sums">
          <span><span className="muted small">Dépensé</span><b>{money(stats.spent, 'EUR', true)}</b></span>
          <span><span className="muted small">Reçu</span><b className="plus">{money(stats.earned, 'EUR', true)}</b></span>
        </div>
        <CategoryBars cats={stats.cats} total={stats.spent} prev={monthStats(scope, shiftMonth(month, -1)).cats} onPick={(c) => { setCat(c); document.getElementById('ops')?.scrollIntoView({ behavior: 'smooth' }); }} />
      </section>

      <section id="ops" className="stack" style={{ gap: 10 }}>
        <h2 className="caps">Opérations</h2>
        <label className="search-field">
          <Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un libellé, un montant…" aria-label="Chercher une opération" />
        </label>
        {usedCats.length > 1 && (
          <div className="chips" role="group" aria-label="Filtrer par catégorie">
            <button aria-pressed={!cat} onClick={() => setCat('')}>Toutes</button>
            {usedCats.map((c) => <button key={c.id} aria-pressed={cat === c.id} onClick={() => setCat(cat === c.id ? '' : c.id)}>{c.label}</button>)}
          </div>
        )}
        {days.map((d) => {
          const sum = d.list.reduce((s, t) => s + (bankCat(t.category).neutral ? 0 : Number(t.amount)), 0);
          return (
            <div key={d.k} className="stack" style={{ gap: 6 }}>
              <div className="between day-head">
                <span>{d.k === 'pending' ? 'À venir (non comptabilisées)' : dayHead(d.k)}</span>
                <span className="muted small">{signed(Math.round(sum * 100) / 100)}</span>
              </div>
              <div className="card-rows">
                {d.list.map((t) => <TxRow key={t.id} t={t} account={all ? accounts.find((a) => a.id === t.account_id) : null} />)}
              </div>
            </div>
          );
        })}
        {!filtered.length && <p className="empty">Aucune opération ne correspond.</p>}
        {filtered.length > limit && <button className="btn block" onClick={() => setLimit((n) => n + 100)}>Afficher plus</button>}
      </section>

      {settings && account && <AccountSettings account={account} onClose={() => setSettings(false)} />}
    </main>
  );
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
