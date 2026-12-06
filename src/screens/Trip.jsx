import { useMemo, useState } from 'react';
import { useStore, insert, insertMany, update, remove, removeWhere, toast } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { ymd, parseYmd, hhmm, cap, longDay, shortDay } from '../lib/dates.js';
import { inkFor } from '../lib/colors.js';
import { makeLookup, spanOf } from '../lib/events.js';
import { BOOKING_KINDS, kindOf, EXPENSE_CATS, catOf, PACKING_TEMPLATES, eur, tripDays, isSpanEvent, budgetLines } from '../lib/trips.js';
import { Icon, Grain, BackButton, Toggle } from '../components/ui.jsx';
import { TripForm, dateRange, countdownLabel } from './Trips.jsx';

const TABS = ['Programme', 'Réservations', 'Budget', 'Valise'];

/* ---------- Programme ---------- */
function Programme({ trip }) {
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);
  const mine = events.filter((e) => e.trip_id === trip.id && !isSpanEvent(e, trip));
  const days = tripDays(trip);
  const extra = [...new Set(mine.map((e) => spanOf(e)[0]).filter((d) => d < trip.start_date || d > trip.end_date))].map(parseYmd);
  const all = [...days, ...extra].sort((a, b) => a - b);

  return (
    <section className="stack" style={{ gap: 14 }}>
      {all.map((d) => {
        const key = ymd(d);
        const list = mine.filter((e) => spanOf(e)[0] === key).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
        const n = days.findIndex((x) => ymd(x) === key);
        return (
          <div key={key} className="stack" style={{ gap: 8 }}>
            <div className="between">
              <h2 style={{ fontSize: 16 }}>{n >= 0 ? `Jour ${n + 1} · ` : ''}{longDay(d)}</h2>
              <a className="link" href={href(`/evenement/nouveau?jour=${key}&voyage=${trip.id}`)}>Ajouter</a>
            </div>
            {list.map((e) => (
              <a key={e.id} className="event-row" href={href('/evenement/' + e.id)}>
                <span className="time">{e.all_day ? 'Journée' : hhmm(new Date(e.starts_at))}{e.transport_mode && !e.all_day ? <span className="muted" style={{ display: 'block', fontWeight: 500 }}>→ {hhmm(new Date(e.ends_at))}</span> : null}</span>
                <span className="dot" style={{ background: lookup.color(e) }} />
                <span className="grow">
                  <span className="title" style={{ display: 'block' }}>{e.title}</span>
                  <span className="meta">{[e.transport_line, e.transport_mode && e.from_label && e.to_label ? `${e.from_label} → ${e.to_label}` : null, e.location].filter(Boolean).join(' · ') || lookup.source(e)}</span>
                </span>
              </a>
            ))}
            {!list.length && <p className="muted small" style={{ margin: 0 }}>Rien de prévu ce jour-là.</p>}
          </div>
        );
      })}
    </section>
  );
}

/* ---------- Réservations ---------- */
function BookingForm({ trip, booking, onDone }) {
  const [f, setF] = useState(() => ({
    kind: booking?.kind || 'vol', title: booking?.title || '', date: booking?.date || trip.start_date, time: booking?.time || '',
    details: booking?.details || '', reference: booking?.reference || '', status: booking?.status || 'a_reserver',
    deadline: booking?.deadline || '', amount: booking?.amount ?? '', paid: booking?.paid || false,
  }));
  const set = (p) => setF((x) => ({ ...x, ...p }));

  async function save(e) {
    e.preventDefault();
    if (!f.title.trim()) { toast('Donne un titre à la réservation.'); return; }
    const row = {
      kind: f.kind, title: f.title.trim(), date: f.date || null, time: f.time || null, details: f.details.trim() || null,
      reference: f.reference.trim() || null, status: f.status, deadline: f.status === 'a_reserver' && f.deadline ? f.deadline : null,
      amount: f.amount === '' ? null : Number(f.amount), paid: f.paid,
    };
    if (booking) await update('bookings', booking.id, row);
    else await insert('bookings', { ...row, trip_id: trip.id });
    onDone();
  }
  async function del() {
    if (!window.confirm(`Supprimer « ${booking.title} » ?`)) return;
    await remove('bookings', booking.id);
    onDone();
  }

  return (
    <form className="sheet" onSubmit={save}>
      <h2>{booking ? 'Modifier la réservation' : 'Nouvelle réservation'}</h2>
      <div className="chips" role="radiogroup" aria-label="Type" style={{ flexWrap: 'wrap', marginRight: 0 }}>
        {BOOKING_KINDS.map((k) => <button type="button" key={k.id} role="radio" aria-checked={f.kind === k.id} aria-pressed={f.kind === k.id} onClick={() => set({ kind: k.id })}>{k.label}</button>)}
      </div>
      <label className="field"><span className="field-label">Titre</span>
        <input className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Vol aller · ORY → LIS" /></label>
      <div className="row" style={{ gap: 8 }}>
        <label className="field grow"><span className="field-label">Date</span>
          <input className="input" type="date" value={f.date} onChange={(e) => set({ date: e.target.value })} /></label>
        <label className="field" style={{ width: 120 }}><span className="field-label">Heure</span>
          <input className="input" type="time" value={f.time} onChange={(e) => set({ time: e.target.value })} /></label>
      </div>
      <label className="field"><span className="field-label">Détails (facultatif)</span>
        <input className="input" value={f.details} onChange={(e) => set({ details: e.target.value })} placeholder="5 nuits, annulation gratuite jusqu’au…" /></label>
      <label className="field"><span className="field-label">Référence (facultatif)</span>
        <input className="input" value={f.reference} onChange={(e) => set({ reference: e.target.value })} autoCapitalize="characters" /></label>
      <div className="segmented" role="radiogroup" aria-label="Statut">
        <button type="button" role="radio" aria-checked={f.status === 'confirme'} aria-selected={f.status === 'confirme'} onClick={() => set({ status: 'confirme' })}>Confirmé</button>
        <button type="button" role="radio" aria-checked={f.status === 'a_reserver'} aria-selected={f.status === 'a_reserver'} onClick={() => set({ status: 'a_reserver' })}>À réserver</button>
      </div>
      {f.status === 'a_reserver' && (
        <label className="field"><span className="field-label">À réserver avant le (facultatif)</span>
          <input className="input" type="date" value={f.deadline} onChange={(e) => set({ deadline: e.target.value })} /></label>
      )}
      <label className="field"><span className="field-label">Montant en € (facultatif, compté dans le budget)</span>
        <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={f.amount} onChange={(e) => set({ amount: e.target.value })} /></label>
      {f.amount !== '' && <Toggle label="Déjà payé" checked={f.paid} onChange={(v) => set({ paid: v })} />}
      <button className="btn primary block">Enregistrer</button>
      <div className="between">
        <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={onDone}>Annuler</button>
        {booking && <button type="button" className="btn danger" onClick={del}><Icon name="trash" size={18} />Supprimer</button>}
      </div>
    </form>
  );
}

function Bookings({ trip }) {
  const all = useStore((s) => s.bookings);
  const [editing, setEditing] = useState(null); // id, 'new' ou null
  const list = all.filter((b) => b.trip_id === trip.id).sort((a, b) => String(a.date).localeCompare(String(b.date)) || String(a.time).localeCompare(String(b.time)));
  const ok = list.filter((b) => b.status === 'confirme').length;

  return (
    <section className="stack">
      <div className="between">
        <h2>{ok} confirmée{ok > 1 ? 's' : ''} · {list.length - ok} à réserver</h2>
        <button className="icon-btn primary" aria-label="Ajouter une réservation" onClick={() => setEditing('new')}><Icon name="plus" size={20} stroke={2} /></button>
      </div>
      {editing === 'new' && <BookingForm trip={trip} onDone={() => setEditing(null)} />}
      {list.map((b) => {
        if (editing === b.id) return <BookingForm key={b.id} trip={trip} booking={b} onDone={() => setEditing(null)} />;
        const k = kindOf(b.kind);
        const tile = k.cat === 'logement' ? '#E4DDD3' : k.cat === 'activites' ? '#C76B86' : '#FCCCDC';
        return (
          <button key={b.id} className="card row" onClick={() => setEditing(b.id)} style={{ alignItems: 'flex-start', gap: 12, border: 'none', textAlign: 'left', width: '100%' }}>
            <span aria-hidden="true" style={{ width: 40, height: 40, borderRadius: 12, background: tile, color: 'var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
              <Icon name={k.icon} size={20} stroke={1.7} />
            </span>
            <span className="grow">
              <span style={{ display: 'block', fontWeight: 500 }}>{b.title}</span>
              <span className="muted small" style={{ display: 'block', marginTop: 2 }}>
                {b.date ? cap(shortDay(parseYmd(b.date))) : 'Date à définir'}{b.time ? ` · ${b.time}` : ''}{b.amount != null ? ` · ${eur(b.amount)}` : ''}
              </span>
              {(b.details || b.reference) && <span className="muted small" style={{ display: 'block' }}>{[b.reference && `Réf. ${b.reference}`, b.details].filter(Boolean).join(' · ')}</span>}
              {b.status === 'a_reserver' && b.deadline && <span className="small" style={{ display: 'block', color: '#F2A7B5' }}>À réserver avant le {shortDay(parseYmd(b.deadline))}</span>}
            </span>
            {b.status === 'confirme'
              ? <span className="pill" style={{ background: 'rgba(141,176,81,0.16)', color: '#A9C878' }}>Confirmé</span>
              : <span className="pill" style={{ background: 'var(--wine)', color: 'var(--pink)' }}>À réserver</span>}
          </button>
        );
      })}
      {!list.length && editing !== 'new' && <p className="empty">Aucune réservation. Ajoute tes vols, trains, hébergements et activités.</p>}
    </section>
  );
}

/* ---------- Budget ---------- */
function ExpenseForm({ trip, expense, onDone }) {
  const [label, setLabel] = useState(expense?.label || '');
  const [category, setCategory] = useState(expense?.category || 'repas');
  const [amount, setAmount] = useState(expense?.amount ?? '');
  const [paid, setPaid] = useState(expense?.paid || false);
  async function save(e) {
    e.preventDefault();
    if (!label.trim() || amount === '') { toast('Indique un libellé et un montant.'); return; }
    const row = { label: label.trim(), category, amount: Number(amount), paid };
    if (expense) await update('expenses', expense.id, row);
    else await insert('expenses', { ...row, trip_id: trip.id });
    onDone();
  }
  return (
    <form className="sheet" onSubmit={save}>
      <h2>{expense ? 'Modifier la dépense' : 'Nouvelle dépense'}</h2>
      <label className="field"><span className="field-label">Libellé</span>
        <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Repas, musée, taxi…" /></label>
      <div className="row" style={{ gap: 8 }}>
        <label className="field grow"><span className="field-label">Catégorie</span>
          <select className="input" value={category} onChange={(e) => setCategory(e.target.value)}>
            {EXPENSE_CATS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
          </select></label>
        <label className="field" style={{ width: 130 }}><span className="field-label">Montant (€)</span>
          <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
      </div>
      <Toggle label="Déjà payé" checked={paid} onChange={setPaid} />
      <button className="btn primary block">Enregistrer</button>
      <div className="between">
        <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={onDone}>Annuler</button>
        {expense && <button type="button" className="btn danger" onClick={async () => { await remove('expenses', expense.id); onDone(); }}><Icon name="trash" size={18} />Supprimer</button>}
      </div>
    </form>
  );
}

function Budget({ trip, onTab }) {
  const bookings = useStore((s) => s.bookings);
  const expenses = useStore((s) => s.expenses);
  const [editing, setEditing] = useState(null);
  const { lines, planned, paid, byCat } = budgetLines(trip, bookings, expenses);
  const budget = trip.budget != null ? Number(trip.budget) : null;
  const left = budget != null ? budget - planned : null;

  return (
    <section className="stack" style={{ gap: 12 }}>
      <div className="pop" style={{ borderRadius: 22, padding: 16, background: 'linear-gradient(140deg,#FCCCDC,#E4DDD3)', color: 'var(--ink)' }}>
        <Grain />
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <div>
            <div className="caps" style={{ color: 'var(--ink)' }}>Déjà payé</div>
            <div style={{ fontFamily: 'var(--display)', fontSize: 40, fontWeight: 700, lineHeight: 1, marginTop: 4 }}>{eur(paid)}</div>
          </div>
          <div style={{ textAlign: 'right', fontSize: 13, lineHeight: 1.45 }}>
            <div>{eur(planned)} prévus</div>
            <div style={{ fontWeight: 600 }}>{budget != null ? `Budget ${eur(budget)}` : 'Pas de budget fixé'}</div>
          </div>
        </div>
        {left != null && (
          <div style={{ marginTop: 10, fontSize: 13, fontWeight: 600, color: left < 0 ? '#702F3B' : 'var(--ink)' }}>
            {left >= 0 ? `Marge restante : ${eur(left)}` : `Dépassement prévu : ${eur(-left)}`}
          </div>
        )}
      </div>

      {byCat.length > 0 && (
        <div className="card" style={{ padding: 14 }}>
          <div role="img" aria-label={'Répartition : ' + byCat.map((c) => `${c.label} ${eur(c.total)}`).join(', ')} style={{ display: 'flex', gap: 3, height: 12 }}>
            {byCat.map((c) => <span key={c.id} style={{ width: `${(c.total / planned) * 100}%`, minWidth: 6, borderRadius: 6, background: c.color }} />)}
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: '8px 16px', marginTop: 12, fontSize: 13 }}>
            {byCat.map((c) => (
              <div key={c.id} className="row" style={{ gap: 8 }}>
                <span aria-hidden="true" className="dot" style={{ width: 8, height: 8, background: c.color }} />
                <span className="grow">{c.label}</span><b>{eur(c.total)}</b>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="between">
        <h2>Dépenses</h2>
        <button className="icon-btn primary" aria-label="Ajouter une dépense" onClick={() => setEditing('new')}><Icon name="plus" size={20} stroke={2} /></button>
      </div>
      {editing === 'new' && <ExpenseForm trip={trip} onDone={() => setEditing(null)} />}
      {lines.length > 0 && (
        <div className="card-rows">
          {lines.map((l) => (editing === l.id && !l.booking
            ? <div key={l.id} style={{ padding: '12px 0' }}><ExpenseForm trip={trip} expense={expenses.find((x) => x.id === l.id)} onDone={() => setEditing(null)} /></div>
            : (
              <button key={l.id} className="item-row" onClick={() => (l.booking ? onTab(1) : setEditing(l.id))}
                style={{ width: '100%', border: 'none', background: 'transparent', padding: 0, textAlign: 'left', minHeight: 52 }}>
                <span aria-hidden="true" className="dot" style={{ width: 8, height: 8, background: catOf(l.category).color }} />
                <span className="grow"><span style={{ display: 'block', fontSize: 14 }}>{l.label}</span>{l.booking && <span className="muted small">Réservation</span>}</span>
                <span className="small" style={{ color: l.paid ? '#A9C878' : 'var(--muted)' }}>{l.paid ? 'Payé' : 'Prévu'}</span>
                <b style={{ width: 70, textAlign: 'right', fontSize: 14 }}>{eur(l.amount)}</b>
              </button>
            )))}
        </div>
      )}
      {!lines.length && editing !== 'new' && <p className="empty">Aucune dépense. Les montants de tes réservations s’ajoutent ici automatiquement.</p>}
    </section>
  );
}

/* ---------- Valise ---------- */
function Packing({ trip }) {
  const all = useStore((s) => s.packing);
  const [text, setText] = useState('');
  const [section, setSection] = useState('');
  const [templates, setTemplates] = useState(false);
  const items = all.filter((i) => i.trip_id === trip.id).sort((a, b) => a.position - b.position);
  const sections = [];
  items.forEach((i) => { const s = i.section || ''; if (!sections.includes(s)) sections.push(s); });
  sections.sort((a, b) => (a === '' ? -1 : b === '' ? 1 : 0));
  const done = items.filter((i) => i.done).length;
  const nextPos = () => Math.max(0, ...items.map((i) => i.position)) + 1;

  async function add(e) {
    e.preventDefault();
    if (!text.trim()) return;
    await insert('packing', { trip_id: trip.id, text: text.trim(), section: section.trim() || null, done: false, position: nextPos() });
    setText('');
  }
  async function useTemplate(t) {
    const have = new Set(items.map((i) => i.text.toLowerCase()));
    const fresh = t.items.filter(([x]) => !have.has(x.toLowerCase()));
    const p = nextPos();
    if (fresh.length) await insertMany('packing', fresh.map(([x, s], k) => ({ trip_id: trip.id, text: x, section: s, done: false, position: p + k })));
    toast(fresh.length ? `${fresh.length} objet${fresh.length > 1 ? 's' : ''} ajouté${fresh.length > 1 ? 's' : ''}.` : 'Tout y est déjà.');
    setTemplates(false);
  }

  return (
    <section className="stack" style={{ gap: 12 }}>
      <div className="row" style={{ gap: 10 }}>
        <span style={{ fontSize: 14, fontWeight: 600 }}>{done} / {items.length} prêts</span>
        <span className="grow" style={{ height: 6, borderRadius: 3, background: 'var(--surface-2)', overflow: 'hidden' }}>
          <span style={{ display: 'block', height: '100%', width: items.length ? `${(done / items.length) * 100}%` : 0, background: 'var(--green)', borderRadius: 3 }} />
        </span>
        <button className="btn" style={{ height: 36, fontSize: 13 }} onClick={() => setTemplates((v) => !v)} aria-expanded={templates}>Modèles</button>
      </div>
      {templates && (
        <div className="sheet" style={{ gap: 10 }}>
          <h2>Ajouter un modèle</h2>
          <p className="muted small" style={{ margin: 0 }}>Les objets déjà présents ne sont pas ajoutés en double.</p>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {PACKING_TEMPLATES.map((t) => <button key={t.id} onClick={() => useTemplate(t)}>{t.label}</button>)}
          </div>
        </div>
      )}
      {items.length > 0 && (
        <div className="card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {sections.map((s) => (
            <div key={s || '_'}>
              {s && <p className="section-title" style={{ color: 'var(--pink)' }}>{s}</p>}
              {items.filter((i) => (i.section || '') === s).map((i) => (
                <div key={i.id} className={'check-row' + (i.done ? ' done' : '')} style={{ borderBottom: '1px solid var(--line-soft)' }}>
                  <label className="row grow" style={{ gap: 12, minHeight: 44 }}>
                    <input type="checkbox" checked={i.done} onChange={() => update('packing', i.id, { done: !i.done })} style={{ accentColor: '#FCCCDC' }} />
                    <span className="txt grow">{i.text}</span>
                  </label>
                  <button className="icon-btn ghost" aria-label={`Retirer ${i.text}`} onClick={() => remove('packing', i.id)} style={{ color: 'var(--faint)', marginRight: -10 }}><Icon name="close" size={16} /></button>
                </div>
              ))}
            </div>
          ))}
        </div>
      )}
      {!items.length && <p className="empty">Valise vide. Ajoute des objets ou pars d’un modèle.</p>}
      <form className="sheet" onSubmit={add} style={{ gap: 10 }}>
        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <label className="field grow"><span className="field-label">Objet</span>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Adaptateur, livre…" /></label>
          <label className="field" style={{ width: 120 }}><span className="field-label">Groupe</span>
            <input className="input" list={'pk-' + trip.id} value={section} onChange={(e) => setSection(e.target.value)} />
            <datalist id={'pk-' + trip.id}>{sections.filter(Boolean).map((s) => <option key={s} value={s} />)}</datalist></label>
        </div>
        <button className="btn primary block"><Icon name="plus" size={18} stroke={2} />Ajouter</button>
        {done > 0 && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={() => removeWhere('packing', (i) => i.trip_id === trip.id && i.done)}>Retirer les objets cochés</button>}
      </form>
    </section>
  );
}

/* ---------- Écran du voyage ---------- */
export default function Trip({ id, query }) {
  const trip = useStore((s) => s.trips.find((t) => t.id === id));
  const [tab, setTab] = useState(() => Math.max(0, TABS.findIndex((t) => t.toLowerCase().startsWith((query.onglet || 'prog').slice(0, 4)))));
  const [editing, setEditing] = useState(false);
  const [exporting, setExporting] = useState(false);

  if (!trip) {
    return (
      <main className="screen">
        <p className="empty">Ce voyage n’existe plus.</p>
        <a className="btn" href={href('/voyages')}>Tous les voyages</a>
      </main>
    );
  }
  const ink = inkFor(trip.color);

  async function exportPdf() {
    setExporting(true);
    try {
      const { exportTripPdf } = await import('../lib/pdf.js');
      await exportTripPdf(trip);
    } catch (e) {
      console.error(e);
      toast('L’export PDF a échoué.');
    }
    setExporting(false);
  }
  async function delTrip() {
    if (!window.confirm(`Supprimer le voyage « ${trip.name} » avec ses réservations, son budget et sa valise ? Les événements du programme restent dans l’agenda.`)) return;
    await removeWhere('events', (e) => e.external_uid === 'trip:' + trip.id);
    await remove('trips', trip.id);
    go('/voyages');
  }

  return (
    <main className="screen" style={{ paddingTop: 0, gap: 16 }}>
      <header className="pop trip-hero" style={{
        background: `radial-gradient(120% 140% at 100% 0%, #E4DDD3 0%, ${trip.color} 55%)`, color: ink }}>
        <Grain />
        <div className="between">
          <BackButton to="/voyages" />
          <div className="row" style={{ gap: 6 }}>
            <button className="icon-btn" style={{ background: 'rgba(20,18,19,0.12)', border: 'none', color: ink }} aria-label="Modifier le voyage" onClick={() => setEditing((v) => !v)}>
              <Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={20} />
            </button>
            <button className="btn wine" onClick={exportPdf} disabled={exporting}>
              <Icon name="M7 3h7l5 5v13H7zM14 3v5h5M10 14h6M10 17h4" size={18} />{exporting ? 'Création…' : 'Exporter en PDF'}
            </button>
          </div>
        </div>
        <p className="caps" style={{ color: ink, marginTop: 14 }}>{dateRange(trip)} · {countdownLabel(trip)}</p>
        <h1 style={{ fontSize: 42, marginTop: 4 }}>{trip.name}</h1>
        {trip.destination && <p style={{ margin: '4px 0 0', fontSize: 14, fontWeight: 500 }}>{trip.destination}</p>}
      </header>

      {editing && (
        <>
          <TripForm trip={trip} onDone={() => setEditing(false)} />
          <button className="btn danger block" onClick={delTrip}><Icon name="trash" size={18} />Supprimer le voyage</button>
        </>
      )}

      <div className="segmented" role="tablist" aria-label="Sections du voyage">
        {TABS.map((t, i) => <button key={t} role="tab" aria-selected={tab === i} onClick={() => setTab(i)} style={{ padding: '0 4px', fontSize: 12.5 }}>{t}</button>)}
      </div>

      {tab === 0 && <Programme trip={trip} />}
      {tab === 1 && <Bookings trip={trip} />}
      {tab === 2 && <Budget trip={trip} onTab={setTab} />}
      {tab === 3 && <Packing trip={trip} />}
    </main>
  );
}
