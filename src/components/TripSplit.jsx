import { ask } from '../lib/ask.js';
import ColorButton from './ColorButton.jsx';
/* Ratio — voyages à plusieurs : voyageurs, « payé par / pour qui », équilibre et remboursements. */
import { useMemo, useState } from 'react';
import Sheet from './Sheet.jsx';
import { Icon } from './ui.jsx';
import { Face, personOf } from './People.jsx';
import { useStore, update, insert, toast } from '../lib/store.js';
import { tripPeople, shareOf, settle, eur, EXPENSE_CATS } from '../lib/trips.js';
import { haptic } from '../lib/haptics.js';

const GUEST_COLORS = ['#A6C888', '#8EC3EC', '#FAD490', '#D0B5ED', '#FF7C7D', '#D2B99B'];

/** Voyageurs d'un voyage, avec leur nom, couleur et photo ; « toi » pour soi */
export function useTripPeople(trip) {
  const shares = useStore((s) => s.shares);
  const me = useStore((s) => s.session?.user?.id);
  const collaborators = useStore((s) => s.collaborators);
  const profile = useStore((s) => s.profile);
  return useMemo(() => tripPeople(trip, shares, me).map((p) => {
    if (p.guest) return { ...p, avatar: null, short: p.name };
    const isMe = p.id === me || (!me && p.id === 'moi');
    const info = personOf(collaborators[p.id] || (isMe ? profile : null), p.email);
    if (isMe && !(collaborators[p.id] || profile)?.display_name) info.name = 'Toi';
    return { ...p, ...info, me: isMe, short: isMe ? 'Toi' : info.name };
  }), [trip, shares, me, collaborators, profile]);
}

/** Payé par … / pour … : à parts égales, en parts ou en montants */
export function SplitFields({ people, paidBy, split, amount, onChange }) {
  const ids = people.map((p) => p.id);
  const sp = split || { mode: 'egal', ids: null, values: {} };
  const who = sp.ids?.length ? sp.ids.filter((id) => ids.includes(id)) : ids;
  const payer = ids.includes(paidBy) ? paidBy : (people.find((p) => p.me)?.id || ids[0]);
  const setSplit = (patch) => onChange({ paid_by: payer, split: { ...sp, ...patch } });
  const toggle = (id) => {
    const next = who.includes(id) ? who.filter((x) => x !== id) : [...who, id];
    if (!next.length) return;
    setSplit({ ids: next.length === ids.length ? null : next });
  };
  const parts = shareOf({ amount: Number(amount) || 0, split: { ...sp, ids: who } }, ids);
  const sumMontants = who.reduce((s, id) => s + (Number(sp.values?.[id]) || 0), 0);
  return (
    <div className="split stack" style={{ gap: 10 }}>
      <div className="field">
        <span className="field-label">Payé par</span>
        <div className="chips" role="radiogroup" aria-label="Payé par" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {people.map((p) => (
            <button key={p.id} type="button" role="radio" aria-checked={payer === p.id} aria-pressed={payer === p.id} onClick={() => onChange({ paid_by: p.id, split: sp })}>
              <Face person={p} size={20} />{p.short}
            </button>
          ))}
        </div>
      </div>
      <div className="field">
        <span className="field-label">Pour</span>
        <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {people.map((p) => (
            <button key={p.id} type="button" aria-pressed={who.includes(p.id)} onClick={() => toggle(p.id)}><Face person={p} size={20} />{p.short}</button>
          ))}
        </div>
      </div>
      {who.length > 1 && (
        <>
          <div className="segmented light" role="radiogroup" aria-label="Répartition">
            {[['egal', 'À parts égales'], ['parts', 'En parts'], ['montants', 'En montants']].map(([m, l]) => (
              <button key={m} type="button" role="radio" aria-checked={(sp.mode || 'egal') === m} onClick={() => setSplit({ mode: m })}>{l}</button>
            ))}
          </div>
          <div className="split-rows">
            {people.filter((p) => who.includes(p.id)).map((p) => (
              <div key={p.id} className="split-row">
                <Face person={p} size={26} />
                <span className="grow">{p.short}</span>
                {sp.mode === 'parts' || sp.mode === 'montants' ? (
                  <input className="input" type="number" inputMode="decimal" min="0" step={sp.mode === 'parts' ? 1 : 0.01}
                    value={sp.values?.[p.id] ?? (sp.mode === 'parts' ? 1 : '')} aria-label={`${sp.mode === 'parts' ? 'Parts' : 'Montant'} pour ${p.short}`}
                    onChange={(e) => setSplit({ values: { ...(sp.values || {}), [p.id]: e.target.value } })} />
                ) : null}
                <b className="split-amount">{eur(parts[p.id] || 0)}</b>
              </div>
            ))}
          </div>
          {sp.mode === 'montants' && Math.abs(sumMontants - (Number(amount) || 0)) > 0.005 && (
            <p className="share-error" style={{ margin: 0 }}>Les montants font {eur(sumMontants)} pour une dépense de {eur(Number(amount) || 0)}.</p>
          )}
        </>
      )}
    </div>
  );
}

/** Voyageurs sans compte Ratio : prénom et couleur */
export function TravelersSheet({ trip, people, onClose }) {
  const [name, setName] = useState('');
  const guests = trip.travelers || [];
  function add(e) {
    e.preventDefault();
    const n = name.trim();
    if (!n) return;
    haptic();
    update('trips', trip.id, { travelers: [...guests, { id: 'x:' + Math.random().toString(36).slice(2, 10), name: n, color: GUEST_COLORS[guests.length % GUEST_COLORS.length] }] });
    setName('');
  }
  return (
    <Sheet title="Voyageurs" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Voyageurs</b><span />
        </div>
        <p className="muted small" style={{ margin: 0 }}>Les personnes invitées sur le voyage y sont déjà. Ajoute ici celles qui n’ont pas de compte Ratio, pour partager les dépenses avec elles.</p>
        <div className="card-rows">
          {people.map((p) => (
            <div key={p.id} className="item-row">
              <Face person={p} size={30} />
              <span className="grow">{p.short}{p.guest ? <span className="muted small"> · sans compte</span> : null}</span>
              {p.guest && <ColorButton size={28} label={`Couleur de ${p.name}`} value={p.color} onChange={(c) => update('trips', trip.id, { travelers: guests.map((g) => (g.id === p.id ? { ...g, color: c } : g)) })} />}
              {p.guest && <button className="icon-btn ghost" aria-label={`Retirer ${p.name}`} onClick={async () => await ask(`Retirer ${p.name} du voyage ? Ses parts de dépenses seront réparties entre les autres.`) && update('trips', trip.id, { travelers: guests.filter((g) => g.id !== p.id) })}><Icon name="close" size={18} /></button>}
            </div>
          ))}
        </div>
        <form className="share-invite" onSubmit={add}>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Prénom" aria-label="Prénom du voyageur" />
          <button className="btn primary" disabled={!name.trim()}>Ajouter</button>
        </form>
        {!name.trim() && <span className="q-why">Indique un prénom pour ajouter ce voyageur.</span>}
      </div>
    </Sheet>
  );
}

/** Équilibre : ce que chacun a payé et consommé, puis les remboursements pour être quittes */
export function Balance({ trip, lines, people, onTravelers }) {
  const expenses = useStore((s) => s.expenses);
  const transfers = useMemo(() => expenses.filter((x) => x.trip_id === trip.id && x.is_transfer), [expenses, trip.id]);
  const { by, moves } = useMemo(() => settle(lines, transfers, people), [lines, transfers, people]);
  const [open, setOpen] = useState(null); // id de la personne dont on voit le détail
  const pending = lines.filter((l) => !l.paid).reduce((s, l) => s + l.amount, 0);
  const name = (id) => people.find((p) => p.id === id)?.short || '?';
  const max = Math.max(1, ...people.map((p) => Math.max(by[p.id]?.spent || 0, by[p.id]?.share || 0)));
  async function repaid(m) {
    if (!await ask(`${name(m.from)} a remboursé ${eur(m.amount)} à ${name(m.to)} ?`)) return;
    haptic();
    await insert('expenses', { trip_id: trip.id, label: `Remboursement ${name(m.from)} → ${name(m.to)}`, category: 'divers', amount: m.amount, paid: true, is_transfer: true, paid_by: m.from, split: { mode: 'egal', ids: [m.to] } });
    toast('Remboursement noté.');
  }
  return (
    <div className="card balance stack" style={{ gap: 12, padding: 14 }}>
      <div className="between">
        <h2 style={{ fontSize: 16 }}>Qui doit quoi</h2>
        <button className="link" onClick={onTravelers}>Voyageurs · {people.length}</button>
      </div>
      {moves.length ? (
        <div className="stack" style={{ gap: 6 }}>
          {moves.map((m, i) => {
            const from = people.find((p) => p.id === m.from), to = people.find((p) => p.id === m.to);
            return (
              <div key={i} className="move-row">
                <Face person={from} size={28} />
                <span className="grow"><b>{from.short}</b> {from.me ? 'dois' : 'doit'} <b>{eur(m.amount)}</b> à <b>{to.me ? 'toi' : to.short}</b></span>
                <button className="btn sm" onClick={() => repaid(m)}>Remboursé</button>
              </div>
            );
          })}
          {moves.length > 1 && <p className="muted small" style={{ margin: 0 }}>{moves.length} remboursements suffisent pour être quittes.</p>}
        </div>
      ) : (
        <p className="muted small" style={{ margin: 0 }}>{lines.some((l) => l.paid) ? 'Tout le monde est quitte.' : 'Rien de payé pour l’instant.'}</p>
      )}
      <div className="stack" style={{ gap: 8 }}>
        <span className="field-label">Par personne (dépenses payées)</span>
        {people.map((p) => {
          const b = by[p.id] || { spent: 0, share: 0, net: 0, byCat: {} };
          return (
            <button key={p.id} type="button" className="person-stat" onClick={() => setOpen(open === p.id ? null : p.id)} aria-expanded={open === p.id}>
              <span className="row" style={{ gap: 8 }}>
                <Face person={p} size={24} />
                <span className="grow" style={{ textAlign: 'left' }}>{p.short}</span>
                <b className={b.net > 0.004 ? 'pos' : b.net < -0.004 ? 'neg' : ''}>{b.net > 0.004 ? '+' : ''}{eur(b.net)}</b>
              </span>
              {max > 0 && <span className="stat-bars" aria-hidden="true">
                <i className="paid" style={{ width: `${(b.spent / max) * 100}%` }} />
                <i className="owed" style={{ width: `${(b.share / max) * 100}%` }} />
              </span>}
              <span className="muted small" style={{ textAlign: 'left' }}>A payé {eur(b.spent)} · sa part {eur(b.share)}{Math.abs(b.net) > 0.004 ? (b.net > 0 ? (p.me ? ' · on te doit ' : ' · on lui doit ') + eur(b.net) : (p.me ? ' · tu dois ' : ' · doit ') + eur(-b.net)) : ' · quitte'}</span>
              {open === p.id && (
                <span className="stat-cats">
                  {EXPENSE_CATS.filter((c) => b.byCat[c.id]).map((c) => (
                    <span key={c.id} className="row" style={{ gap: 6 }}><span className="dot" style={{ width: 8, height: 8, background: c.color }} /><span className="grow">{c.label}</span>{eur(b.byCat[c.id])}</span>
                  ))}
                  {!Object.keys(b.byCat).length && <span className="muted small">Aucune part pour l’instant.</span>}
                </span>
              )}
            </button>
          );
        })}
        <span className="stat-legend muted small"><i className="paid" />a payé <i className="owed" />sa part</span>
      </div>
      {pending > 0 && <p className="muted small" style={{ margin: 0 }}>{eur(pending)} de dépenses prévues ne comptent pas encore : elles compteront une fois marquées « payé ».</p>}
    </div>
  );
}
