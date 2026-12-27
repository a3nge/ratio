import { ask } from '../lib/ask.js';
import { fuzzyMatch } from '../lib/fuzzy.js';
// Ratio — Bénéficiaires : les RIB à portée de main, pour les virements quand la banque ne garde pas les bénéficiaires.
import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { go } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { Icon, BackButton } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import ColorField from '../components/ColorField.jsx';
import { DayIcon, IconPicker } from '../components/DayParts.jsx';
import { paint } from '../lib/day.js';

const COPY = 'M9 9h10v12H9zM5 15V3h10';
const SHARE = 'M12 3v12M7 8l5-5 5 5M5 13v7h14v-7';
const EYE = 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z';
const EYE_OFF = 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A9.8 9.8 0 0 1 12 5c6 0 10 7 10 7a17 17 0 0 1-3 3.6M6.6 6.6C3.9 8.3 2 12 2 12s4 7 10 7a9.6 9.6 0 0 0 4.4-1.1';
const STAR = 'M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.5 2.9 1-6.1-4.4-4.3 6.1-.9z';

/** Banques françaises les plus courantes, d'après le code banque de l'IBAN */
const FR_BANKS = {
  30004: 'BNP Paribas', 30003: 'Société Générale', 30002: 'LCL', 20041: 'La Banque Postale', 30066: 'CIC',
  10278: 'Crédit Mutuel', 30056: 'HSBC', 40618: 'BoursoBank', 16958: 'Qonto', 28233: 'Revolut', 10107: 'BRED', 30076: 'Crédit du Nord',
};
export const cleanIban = (s) => (s || '').replace(/[^0-9a-z]/gi, '').toUpperCase();
export const formatIban = (s) => cleanIban(s).replace(/(.{4})/g, '$1 ').trim();
/** Contrôle de l'IBAN (clé ISO 13616, modulo 97) */
export function ibanValid(s) {
  const v = cleanIban(s);
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{10,30}$/.test(v)) return false;
  const moved = v.slice(4) + v.slice(0, 4);
  let rest = 0;
  for (const ch of moved) {
    const n = /[A-Z]/.test(ch) ? String(ch.charCodeAt(0) - 55) : ch;
    for (const d of n) rest = (rest * 10 + Number(d)) % 97;
  }
  return rest === 1;
}
const guessBank = (iban) => { const v = cleanIban(iban); return v.startsWith('FR') && v.length >= 9 ? FR_BANKS[v.slice(4, 9)] || null : null; };
const euros = (n) => Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });

async function copy(text, what, payee) {
  try {
    await navigator.clipboard.writeText(text);
    haptic('success');
    toast(`${what} copié.`);
    if (payee) update('payees', payee.id, { used_at: new Date().toISOString() });
  } catch { toast('Copie impossible : touche longuement le texte pour le sélectionner.'); }
}
const ribText = (p) => [p.name, `IBAN : ${formatIban(p.iban)}`, p.bic && `BIC : ${p.bic}`, p.bank && `Banque : ${p.bank}`, p.reference && `Référence : ${p.reference}`].filter(Boolean).join('\n');
async function share(p) {
  if (navigator.share) {
    try { await navigator.share({ title: `RIB de ${p.name}`, text: ribText(p) }); return; } catch (e) { if (e?.name === 'AbortError') return; }
  }
  copy(ribText(p), 'RIB', p);
}

function Avatar({ p, size = 44 }) {
  return (
    <span className="py-avatar" style={{ width: size, height: size, background: paint(p.color, 'grain') }}>
      <DayIcon icon={p.icon} color={inkFor(p.color)} size={size * 0.48} fallback={p.name} />
    </span>
  );
}

const TABS = [['beneficiaires', 'Bénéficiaires'], ['mes-rib', 'Mes RIB'], ['cartes', 'Mes cartes']];

export default function Payees({ query = {} }) {
  const all = useStore((s) => s.payees);
  const ok = useStore((s) => s.payeesAvailable);
  const cardsOk = useStore((s) => s.cardsAvailable);
  const tab = TABS.some(([id]) => id === query.vue) ? query.vue : 'beneficiaires';
  const mine = tab === 'mes-rib';
  const payees = useMemo(() => all.filter((p) => !!p.mine === mine), [all, mine]);
  const [q, setQ] = useState('');
  const [hidden, setHidden] = useState(() => { try { return localStorage.getItem('ratio-rib-masques') === '1'; } catch { return false; } });
  const [sheet, setSheet] = useState(null);
  const toggleHidden = () => { const v = !hidden; setHidden(v); try { localStorage.setItem('ratio-rib-masques', v ? '1' : '0'); } catch { /* rien */ } };
  const list = useMemo(() => payees
    .filter((p) => !q.trim() || fuzzyMatch(q, [p.name, p.label, p.bank, p.reference].filter(Boolean).join(' ')))
    .sort((a, b) => (b.favorite - a.favorite) || (b.used_at || '').localeCompare(a.used_at || '') || a.name.localeCompare(b.name)), [payees, q]);

  return (
    <main className="screen payees" style={{ gap: 14 }}>
      <header className="between">
        <div className="row" style={{ gap: 8 }}><BackButton to="/comptes" /><h1 style={{ fontSize: 30 }}>RIB et cartes</h1></div>
        <div className="row" style={{ gap: 8 }}>
          {tab !== 'cartes' && payees.length > 0 && <button className={'ag-chip' + (hidden ? ' on' : '')} aria-pressed={hidden} onClick={toggleHidden}><Icon name={hidden ? EYE_OFF : EYE} size={16} />{hidden ? 'Afficher les IBAN' : 'Masquer'}</button>}
          {ok && tab !== 'cartes' && <button className="q-fab" onClick={() => setSheet({})}><Icon name="plus" size={20} stroke={2.4} />{mine ? 'Mon RIB' : 'Bénéficiaire'}</button>}
          {cardsOk && tab === 'cartes' && <button className="q-fab" onClick={() => setSheet({ card: {} })}><Icon name="plus" size={20} stroke={2.4} />Carte</button>}
        </div>
      </header>
      {ok && (
        <div className="segmented light" role="tablist" aria-label="RIB et cartes">
          {TABS.map(([id, label]) => <button key={id} role="tab" aria-selected={tab === id} onClick={() => go('/beneficiaires' + (id === 'beneficiaires' ? '' : '?vue=' + id), { replace: true })}>{label}</button>)}
        </div>
      )}
      {tab === 'cartes' ? <Cards ok={cardsOk} accounts={all.filter((p) => p.mine)} sheet={sheet} setSheet={setSheet} /> : <>
      {!ok && <p className="banner">Pour enregistrer des bénéficiaires, lance la migration <b>032_beneficiaires.sql</b> dans Supabase (étape T du README).</p>}
      {ok && mine && !cardsOk && <p className="banner">Pour enregistrer tes propres RIB, lance la migration <b>033_mes_rib_cartes.sql</b> dans Supabase (étape U du README).</p>}
      {ok && <p className="muted small" style={{ margin: 0 }}>{mine ? 'Tes propres RIB, prêts à copier ou à envoyer quand quelqu’un doit te faire un virement.' : 'Les RIB des personnes et organismes à qui tu fais des virements, prêts à copier quand ta banque ne garde pas les bénéficiaires.'} Visibles par toi seul.</p>}
      {payees.length > 4 && <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher un nom, une banque, un usage…" aria-label="Chercher un bénéficiaire" />}

      <div className="py-list">
        {list.map((p) => (
          <article key={p.id} className="py-card">
            <div className="py-head">
              <Avatar p={p} />
              <button className="py-name" onClick={() => setSheet({ payee: p })} aria-label={`Modifier ${p.name}`}>
                <b>{p.name}{p.favorite && <Icon name={STAR} size={14} stroke={2} />}</b>
                <span className="muted small">{[p.label, p.bank].filter(Boolean).join(' · ') || 'Bénéficiaire'}</span>
              </button>
              {p.amount != null && p.amount !== '' && <span className="py-amount">{euros(p.amount)}</span>}
            </div>
            <button className={'py-iban' + (hidden ? ' masked' : '')} onClick={() => copy(cleanIban(p.iban), 'IBAN', p)} aria-label={`Copier l’IBAN de ${p.name}`}>
              <span className="py-label">IBAN</span>
              <span className="py-code">{hidden ? `${cleanIban(p.iban).slice(0, 4)} •••• •••• •••• ${cleanIban(p.iban).slice(-4)}` : formatIban(p.iban)}</span>
              <Icon name={COPY} size={18} />
            </button>
            <div className="py-row">
              {p.bic && (
                <button className="py-chip" onClick={() => copy(p.bic, 'BIC', p)} aria-label={`Copier le BIC de ${p.name}`}>
                  <span className="py-label">BIC</span><span className="py-mono">{p.bic}</span><Icon name={COPY} size={14} />
                </button>
              )}
              {p.reference && (
                <button className="py-chip" onClick={() => copy(p.reference, 'Référence', p)} aria-label={`Copier la référence ${p.reference}`}>
                  <span className="py-label">Réf.</span><span>{p.reference}</span><Icon name={COPY} size={14} />
                </button>
              )}
              <span className="grow" />
              <button className="ag-chip" aria-label={`Afficher l’IBAN de ${p.name} en grand`} onClick={() => setSheet({ big: p })}><Icon name="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" size={15} />En grand</button>
              <button className="ag-chip" aria-label={`Partager le RIB de ${p.name}`} onClick={() => share(p)}><Icon name={SHARE} size={15} />Partager</button>
            </div>
          </article>
        ))}
      </div>
      {ok && !payees.length && !(mine && !cardsOk) && (
        <button className="empty list-empty" onClick={() => setSheet({})}>
          <Icon name="plus" size={22} />
          <b>{mine ? 'Aucun RIB à toi pour l’instant' : 'Aucun bénéficiaire pour l’instant'}</b>
          <span className="muted small">Ajoute un RIB : nom, IBAN, BIC. Tu pourras ensuite le copier en un geste.</span>
        </button>
      )}
      {ok && payees.length > 0 && !list.length && <p className="empty">Personne ne correspond.</p>}
      </>}

      {sheet && !sheet.big && !sheet.card && <PayeeSheet payee={sheet.payee} mine={mine} onClose={() => setSheet(null)} />}
      {sheet?.big && <BigIban p={sheet.big} onClose={() => setSheet(null)} />}
    </main>
  );
}

/** L'IBAN en grand, par blocs de 4, pour le recopier sur un autre appareil */
function BigIban({ p, onClose }) {
  const groups = formatIban(p.iban).split(' ');
  return (
    <Sheet title={`RIB de ${p.name}`} onClose={onClose}>
      <div className="stack" style={{ gap: 16 }}>
        <div className="between"><span style={{ width: 60 }} /><b>{p.name}</b><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button></div>
        <div className="py-big" aria-label={`IBAN ${formatIban(p.iban)}`}>
          {groups.map((g, i) => <span key={i}><small>{i + 1}</small>{g}</span>)}
        </div>
        {p.bic && <div className="between"><span className="muted">BIC</span><b className="py-mono" style={{ fontSize: 22 }}>{p.bic}</b></div>}
        {p.bank && <div className="between"><span className="muted">Banque</span><b>{p.bank}</b></div>}
        {p.reference && <div className="between"><span className="muted">Référence</span><b>{p.reference}</b></div>}
        <button className="btn primary block" onClick={() => copy(cleanIban(p.iban), 'IBAN', p)}><Icon name={COPY} size={18} />Copier l’IBAN</button>
      </div>
    </Sheet>
  );
}

function PayeeSheet({ payee, mine, onClose }) {
  const isNew = !payee;
  const [f, setF] = useState(() => payee ? { ...payee, iban: formatIban(payee.iban), amount: payee.amount ?? '' }
    : { name: '', iban: '', bic: '', bank: '', label: '', reference: '', amount: '', color: '#E4DDD3', icon: null, favorite: false });
  const [picker, setPicker] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const iban = cleanIban(f.iban);
  const valid = ibanValid(iban);
  const guess = guessBank(iban);
  function onIban(v) {
    const patch = { iban: formatIban(v) };
    const g = guessBank(v);
    if (g && (!f.bank || Object.values(FR_BANKS).includes(f.bank))) patch.bank = g;
    set(patch);
  }
  async function save(e) {
    e?.preventDefault();
    if (!f.name.trim()) { toast('Indique le nom du titulaire.'); return; }
    if (!iban) { toast('Indique l’IBAN.'); return; }
    if (!valid && !await ask('Cet IBAN ne passe pas le contrôle de validité : une erreur de frappe ? Enregistrer quand même ?')) return;
    haptic('success');
    const row = {
      name: f.name.trim(), iban, bic: cleanIban(f.bic) || null, bank: f.bank?.trim() || null, label: f.label?.trim() || null,
      reference: f.reference?.trim() || null, amount: f.amount === '' || f.amount == null ? null : Number(String(f.amount).replace(',', '.')) || null,
      color: f.color, icon: f.icon, favorite: !!f.favorite,
    };
    if (isNew) insert('payees', mine ? { ...row, mine: true } : row);
    else update('payees', payee.id, row);
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer le RIB de ${payee.name} ?`)) return;
    remove('payees', payee.id);
    onClose();
  }
  return (
    <Sheet title={isNew ? (mine ? 'Nouveau RIB à moi' : 'Nouveau bénéficiaire') : 'Modifier'} onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouveau bénéficiaire' : 'Modifier'}</b><span />
        </div>
        <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
          <button type="button" className="py-avatar" style={{ width: 56, height: 56, border: 'none', background: paint(f.color, 'grain') }} onClick={() => setPicker(true)} aria-label="Choisir une icône">
            <DayIcon icon={f.icon} color={inkFor(f.color)} size={26} fallback={f.name || 'B'} />
          </button>
          <label className="field grow"><span className="field-label">{mine ? 'Titulaire (toi)' : 'Titulaire du compte'}</span>
            <input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Nom, entreprise, organisme…" autoFocus={isNew} autoComplete="off" /></label>
        </div>
        <label className="field"><span className="field-label">IBAN</span>
          <input className="input py-mono" value={f.iban} onChange={(e) => onIban(e.target.value)} placeholder="FR76 3000 6000 0112 3456 7890 189" inputMode="text" autoCapitalize="characters" autoComplete="off" spellCheck={false} style={{ fontSize: 17, letterSpacing: '.02em' }} />
          {iban.length > 4 && <span className={'small ' + (valid ? 'py-ok' : 'py-ko')}>{valid ? '✓ IBAN valide' : 'IBAN incomplet ou erroné : vérifie chaque chiffre'}{guess && valid ? ` · ${guess}` : ''}</span>}
        </label>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span className="field-label">BIC</span>
            <input className="input py-mono" value={f.bic || ''} onChange={(e) => set({ bic: e.target.value.toUpperCase() })} placeholder="AGRIFRPP" autoCapitalize="characters" autoComplete="off" spellCheck={false} /></label>
          <label className="field grow"><span className="field-label">Banque</span>
            <input className="input" value={f.bank || ''} onChange={(e) => set({ bank: e.target.value })} placeholder="Nom de la banque" /></label>
        </div>
        <label className="field"><span className="field-label">À quoi il sert</span>
          <input className="input" value={f.label || ''} onChange={(e) => set({ label: e.target.value })} placeholder={mine ? 'Compte courant, livret, compte joint…' : 'Loyer, remboursement, nounou…'} /></label>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span className="field-label">Référence à indiquer</span>
            <input className="input" value={f.reference || ''} onChange={(e) => set({ reference: e.target.value })} placeholder="Libellé du virement" /></label>
          <label className="field" style={{ width: 120 }}><span className="field-label">Montant habituel</span>
            <input className="input" value={f.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="0,00 €" inputMode="decimal" /></label>
        </div>
        <ColorField label="Couleur" value={f.color} onChange={(c) => set({ color: c })} />
        <label className="form-row card"><span>Favori, en tête de liste</span>
          <input type="checkbox" checked={!!f.favorite} onChange={(e) => set({ favorite: e.target.checked })} style={{ width: 22, height: 22, accentColor: 'var(--pink)' }} /></label>
        {!isNew && <button type="button" className="btn danger block" onClick={del}>Supprimer le bénéficiaire</button>}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">{isNew ? 'Ajouter le bénéficiaire' : 'Enregistrer'}</button></div>
      </form>
      {picker && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}

/* ---------- Mes cartes bancaires : numéro et cryptogramme masqués, copiables d'un geste ---------- */
const NETWORKS = [['visa', 'Visa'], ['mastercard', 'Mastercard'], ['cb', 'CB'], ['amex', 'American Express']];
const digits = (v) => String(v || '').replace(/\D/g, '');
const groupCard = (n) => digits(n).replace(/(\d{4})(?=\d)/g, '$1 ');
function luhn(n) {
  const d = digits(n);
  if (d.length < 12) return false;
  let sum = 0;
  for (let i = 0; i < d.length; i++) {
    let x = Number(d[d.length - 1 - i]);
    if (i % 2) { x *= 2; if (x > 9) x -= 9; }
    sum += x;
  }
  return sum % 10 === 0;
}
function guessNetwork(n) {
  const d = digits(n);
  if (/^3[47]/.test(d)) return 'amex';
  if (/^(5[1-5]|2[2-7])/.test(d)) return 'mastercard';
  if (/^4/.test(d)) return 'visa';
  return null;
}
function expiryState(exp) {
  if (!/^\d{2}\/\d{2}$/.test(exp || '')) return null;
  const [m, y] = exp.split('/').map(Number);
  const end = new Date(2000 + y, m, 0, 23, 59);           // dernier jour du mois
  const days = Math.round((end - new Date()) / 86400000);
  if (days < 0) return { tone: 'ko', text: 'Expirée' };
  if (days <= 60) return { tone: 'warn', text: `Expire dans ${days} jour${days > 1 ? 's' : ''}` };
  return null;
}

function Cards({ ok, accounts, sheet, setSheet }) {
  const cards = useStore((s) => s.bank_cards).slice().sort((a, b) => a.position - b.position);
  const [shown, setShown] = useState(null);   // carte dont le numéro est affiché en clair
  if (!ok) return <p className="banner">Pour enregistrer tes cartes, lance la migration <b>033_mes_rib_cartes.sql</b> dans Supabase (étape U du README).</p>;
  return (
    <>
      <p className="muted small" style={{ margin: 0 }}>Touche le numéro ou le cryptogramme pour le copier. Ils restent masqués à l’écran : l’œil les affiche un instant.</p>
      <div className="bc-list">
        {cards.map((c) => {
          const acc = accounts.find((a) => a.id === c.account_id);
          const ex = expiryState(c.expiry);
          const open = shown === c.id;
          const last4 = c.number ? digits(c.number).slice(-4) : c.last4;
          return (
            <article key={c.id} className="bc-card" style={{ background: `linear-gradient(135deg, ${c.color}, color-mix(in srgb, ${c.color} 55%, #000))`, color: inkFor(c.color) }}>
              <span className="between" style={{ width: '100%' }}>
                <b>{c.label}</b>
                <span className="row" style={{ gap: 4 }}>
                  <span className="bc-net">{NETWORKS.find(([id]) => id === c.network)?.[1] || ''}</span>
                  {(c.number || c.cvv) && (
                    <button className="bc-icon" aria-label={open ? 'Masquer le numéro' : 'Afficher le numéro'} aria-pressed={open}
                      onClick={() => { setShown(open ? null : c.id); if (!open) setTimeout(() => setShown((x) => (x === c.id ? null : x)), 20000); }}>
                      <Icon name={open ? 'M3 3l18 18M10.6 6.1A9.8 9.8 0 0 1 12 6c5 0 9 6 9 6a17 17 0 0 1-3 3.4M6.6 6.6C4.3 8.1 3 12 3 12s4 6 9 6c1.6 0 3-.4 4.3-1' : 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z'} size={18} />
                    </button>
                  )}
                  <button className="bc-icon" aria-label={`Modifier la carte ${c.label}`} onClick={() => setSheet({ card: c })}><Icon name="M4 20h4L19 9l-4-4L4 16v4zM14 6l4 4" size={18} /></button>
                </span>
              </span>
              <span className="bc-chip" aria-hidden="true" />
              {c.number
                ? <button className="bc-num py-mono" onClick={() => copy(digits(c.number), 'Numéro de carte')} aria-label={`Copier le numéro de la carte ${c.label}`}>
                    {open ? groupCard(c.number) : `•••• •••• •••• ${last4}`}<Icon name={COPY} size={15} />
                  </button>
                : <span className="bc-num py-mono">•••• •••• •••• {last4 || '····'}</span>}
              <span className="between" style={{ width: '100%', alignItems: 'flex-end' }}>
                <span className="bc-small">{c.holder || ''}{c.bank ? <><br />{c.bank}</> : null}</span>
                <span className="row" style={{ gap: 6 }}>
                  {c.expiry && <button className="bc-pill" onClick={() => copy(c.expiry, 'Date d’expiration')} aria-label={`Copier l’expiration ${c.expiry}`}>Exp. <b>{c.expiry}</b></button>}
                  {c.cvv && <button className="bc-pill py-mono" onClick={() => copy(c.cvv, 'Cryptogramme')} aria-label={`Copier le cryptogramme de la carte ${c.label}`}>CVV <b>{open ? c.cvv : '•••'}</b></button>}
                </span>
              </span>
              {(acc || ex) && (
                <span className="bc-foot">
                  {acc && <span>Compte : {acc.label || acc.bank || acc.name}</span>}
                  {ex && <span className={'bc-badge ' + ex.tone}>{ex.text}</span>}
                </span>
              )}
            </article>
          );
        })}
      </div>
      {!cards.length && (
        <button className="empty list-empty" onClick={() => setSheet({ card: {} })}>
          <Icon name="plus" size={22} />
          <b>Aucune carte pour l’instant</b>
          <span className="muted small">Ajoute tes cartes : nom, numéro, expiration, cryptogramme.</span>
        </button>
      )}
      {sheet?.card && <CardSheet card={sheet.card.id ? sheet.card : null} accounts={accounts} count={cards.length} onClose={() => setSheet(null)} />}
    </>
  );
}

function CardSheet({ card, accounts, count, onClose }) {
  const isNew = !card;
  const [f, setF] = useState(() => card
    ? { ...card, number: groupCard(card.number), cvv: card.cvv || '' }
    : { label: '', bank: '', network: 'visa', number: '', cvv: '', expiry: '', holder: '', color: '#702F3B', account_id: accounts[0]?.id || null });
  const [peek, setPeek] = useState(isNew);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  function onNumber(v) {
    const d = digits(v).slice(0, 19);
    const net = guessNetwork(d);
    set({ number: groupCard(d), ...(net ? { network: net } : {}) });
  }
  function onExpiry(v) {
    let d = v.replace(/\D/g, '').slice(0, 4);
    if (d.length >= 3) d = d.slice(0, 2) + '/' + d.slice(2);
    set({ expiry: d });
  }
  const num = digits(f.number);
  const numBad = num.length >= 12 && !luhn(num);
  function save(e) {
    e?.preventDefault();
    if (!f.label.trim()) { toast('Donne un nom à la carte.'); return; }
    if (num && (num.length < 12 || num.length > 19)) { toast('Le numéro de carte doit compter de 12 à 19 chiffres.'); return; }
    if (f.cvv && !/^\d{3,4}$/.test(f.cvv)) { toast('Le cryptogramme compte 3 ou 4 chiffres.'); return; }
    if (f.expiry && !/^(0[1-9]|1[0-2])\/\d{2}$/.test(f.expiry)) { toast('Expiration au format MM/AA.'); return; }
    haptic('success');
    const row = { label: f.label.trim(), bank: f.bank?.trim() || null, network: f.network || null, number: num || null, last4: num ? num.slice(-4) : (card?.last4 || null), cvv: f.cvv || null, expiry: f.expiry || null, holder: f.holder?.trim() || null, color: f.color, account_id: f.account_id || null };
    if (isNew) insert('bank_cards', { ...row, position: count });
    else update('bank_cards', card.id, row);
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer la carte « ${card.label} » ?`)) return;
    remove('bank_cards', card.id);
    onClose();
  }
  return (
    <Sheet title={isNew ? 'Nouvelle carte' : 'Modifier la carte'} onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={save} autoComplete="off">
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouvelle carte' : 'Modifier'}</b><span />
        </div>
        <label className="field"><span className="field-label">Nom de la carte</span>
          <input className="input" value={f.label} onChange={(e) => set({ label: e.target.value })} placeholder="Carte perso, carte du compte joint…" autoFocus={isNew} /></label>
        <label className="field"><span className="field-label between">Numéro de carte
          <button type="button" className="link small" onClick={() => setPeek((x) => !x)}>{peek ? 'Masquer' : 'Afficher'}</button></span>
          <input className={'input py-mono' + (peek ? '' : ' masked-input')} value={f.number} onChange={(e) => onNumber(e.target.value)} placeholder="1234 5678 9012 3456" inputMode="numeric" autoComplete="off" name="ratio-card-number" /></label>
        {numBad && <p className="muted small" style={{ margin: '-6px 0 0', color: '#F5CF8B' }}>Ce numéro semble incorrect : vérifie-le chiffre par chiffre.</p>}
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span className="field-label">Expiration</span>
            <input className="input py-mono" value={f.expiry || ''} onChange={(e) => onExpiry(e.target.value)} placeholder="MM/AA" inputMode="numeric" autoComplete="off" /></label>
          <label className="field grow"><span className="field-label">Cryptogramme</span>
            <input className={'input py-mono' + (peek ? '' : ' masked-input')} value={f.cvv || ''} onChange={(e) => set({ cvv: digits(e.target.value).slice(0, 4) })} placeholder="123" inputMode="numeric" autoComplete="off" name="ratio-card-cvv" /></label>
        </div>
        <span className="field-label">Réseau</span>
        <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {NETWORKS.map(([id, label]) => <button key={id} type="button" aria-pressed={f.network === id} onClick={() => set({ network: id })}>{label}</button>)}
        </div>
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span className="field-label">Titulaire</span><input className="input" value={f.holder || ''} onChange={(e) => set({ holder: e.target.value })} placeholder="Nom sur la carte" /></label>
          <label className="field grow"><span className="field-label">Banque</span><input className="input" value={f.bank || ''} onChange={(e) => set({ bank: e.target.value })} placeholder="Nom de la banque" /></label>
        </div>
        {accounts.length > 0 && (
          <label className="form-row card"><span>Compte relié</span>
            <select value={f.account_id || ''} onChange={(e) => set({ account_id: e.target.value || null })} aria-label="Compte relié">
              <option value="">Aucun</option>
              {accounts.map((a) => <option key={a.id} value={a.id}>{a.label || a.bank || a.name}</option>)}
            </select>
          </label>
        )}
        <ColorField label="Couleur" value={f.color} onChange={(c) => set({ color: c })} />
        <p className="muted small" style={{ margin: 0 }}>Visibles par toi seul, derrière ta connexion à deux facteurs. Ils ne sont jamais envoyés ailleurs.</p>
        {!isNew && <button type="button" className="btn danger block" onClick={del}>Supprimer la carte</button>}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">{isNew ? 'Ajouter la carte' : 'Enregistrer'}</button></div>
      </form>
    </Sheet>
  );
}
