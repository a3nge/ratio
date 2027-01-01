/* Ratio — pièces du programme de voyage : fiche d'un élément, choix de ce qu'on ajoute, carte d'un élément.
   Activités, visites, repas et dépenses (courses…) s'ajoutent ici, avec un lieu et un montant facultatifs ;
   le budget les reprend automatiquement. */
import { useMemo, useState } from 'react';
import Sheet from './Sheet.jsx';
import PlaceInput from './PlaceInput.jsx';
import { TimeField } from './TimeField.jsx';
import { Icon, Toggle, AutoText } from './ui.jsx';
import { useTripPeople, SplitFields } from './TripSplit.jsx';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { ask } from '../lib/ask.js';
import { haptic } from '../lib/haptics.js';
import { href, go } from '../lib/router.js';
import { mapRoute } from '../lib/maps.js';
import { ymd, parseYmd, hhmm, longDay, shortDay, cap } from '../lib/dates.js';
import { makeLookup, spanOf, transportSummary, TRANSPORTS, legsByDirection, legSummary } from '../lib/events.js';
import { tripDays, isSpanEvent, isTransportBooking, ITEM_KINDS, itemKindOf, MOMENTS, momentOf, itemSortKey, EXPENSE_CATS, eur, budgetLines } from '../lib/trips.js';

const PIN = 'M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12zM12 11.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5z';
const SKETCH = 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4M3 21h18';
const CAL = 'M5.5 5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 3v4M16 3v4';

/** Devine le type d'une idée tapée vite (« courses », « resto »…) */
export function guessKind(t) {
  const s = t.toLowerCase();
  if (/course|supermarch|march[ée]|souvenir|taxi|essence|pharmacie|achat/.test(s)) return { kind: 'depense', category: /course|supermarch|march/.test(s) ? 'repas' : 'divers' };
  if (/resto|restaurant|d[ée]jeuner|d[îi]ner|petit[- ]d[ée]j|brunch|caf[ée]|bar |pique|glace|past[ée]is/.test(s)) return { kind: 'repas', category: 'repas' };
  if (/mus[ée]e|visite|ch[âa]teau|cath[ée]drale|[ée]glise|tour |palais|quartier|monument|expo/.test(s)) return { kind: 'visite', category: 'activites' };
  return { kind: 'activite', category: 'activites' };
}

/* ---------- Fiche d'un élément du programme ---------- */
export function ItemSheet({ trip, item, preset = {}, onClose }) {
  const people = useTripPeople(trip);
  const splitOk = useStore((s) => s.tripSplitAvailable);
  const days = tripDays(trip).map(ymd);
  const isNew = !item?.id;
  const [f, setF] = useState(() => ({
    kind: item?.kind || preset.kind || 'activite', title: item?.title || '', status: item?.status || preset.status || 'prevu',
    day: item?.day ?? preset.day ?? null, moment: item?.moment || preset.moment || null, time: item?.time || '',
    place: item?.place ? { label: item.place, name: item.place.split(',')[0], lat: item.place_lat ?? null, lon: item.place_lon ?? null } : null,
    amount: item?.amount ?? '', category: item?.category || itemKindOf(item?.kind || preset.kind || 'activite').cat,
    paid: item?.paid || false, note: item?.note || '',
  }));
  const [who, setWho] = useState({ paid_by: item?.paid_by || null, split: item?.split || null });
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const k = itemKindOf(f.kind);

  async function save(toAgenda = false) {
    const title = f.title.trim();
    if (!title) { toast('Donne un nom à cet élément.'); return; }
    const row = {
      kind: f.kind, title, status: f.status, day: f.day || null, moment: f.moment || null, time: f.time || null,
      place: f.place?.label || null, place_lat: f.place?.lat ?? null, place_lon: f.place?.lon ?? null,
      amount: f.amount === '' ? null : Number(f.amount), category: f.category, paid: f.amount === '' ? false : f.paid, note: f.note.trim() || null,
      ...(splitOk && people.length > 1 && f.amount !== '' ? { paid_by: who.paid_by || people.find((p) => p.me)?.id || people[0].id, split: who.split } : {}),
    };
    let saved = item;
    if (isNew) saved = await insert('trip_items', { ...row, trip_id: trip.id, position: Date.now() / 1000 });
    else await update('trip_items', item.id, row);
    const evId = item?.event_id;
    // Déjà dans l'agenda : l'événement suit les changements
    if (evId && row.day) await update('events', evId, eventRow(trip, row));
    if (toAgenda && row.day && !evId) {
      const ev = await insert('events', { ...eventRow(trip, row), trip_id: trip.id, category_id: null, countdown: false, show_in_agenda: true });
      if (ev?.id && saved?.id) await update('trip_items', saved.id, { event_id: ev.id, status: 'prevu' });
      toast('Ajouté à l’agenda.');
    }
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer « ${item.title} » ?`, { ok: 'Supprimer', danger: true })) return;
    await remove('trip_items', item.id);
    onClose();
  }
  const title = isNew ? (f.status === 'idee' ? 'Nouvelle idée' : `Ajouter : ${k.label.toLowerCase()}`) : 'Modifier';
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span style={{ width: 44 }} /></div>
        <div className="chips plan-kinds" role="radiogroup" aria-label="Type" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {ITEM_KINDS.map((x) => (
            <button type="button" key={x.id} role="radio" aria-checked={f.kind === x.id} aria-pressed={f.kind === x.id}
              onClick={() => set({ kind: x.id, category: f.category === k.cat ? x.cat : f.category })}><Icon name={x.icon} size={15} />{x.label}</button>
          ))}
        </div>
        <label className="field"><span className="field-label">Nom</span>
          <AutoText className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder={k.ph} autoFocus={isNew} /></label>

        <div className="segmented" role="radiogroup" aria-label="Où en est-ce ?">
          <button type="button" role="radio" aria-checked={f.status === 'idee'} onClick={() => set({ status: 'idee' })}>Idée, peut-être</button>
          <button type="button" role="radio" aria-checked={f.status === 'prevu'} onClick={() => set({ status: 'prevu' })}>Prévu</button>
        </div>
        <span className="muted small" style={{ marginTop: -8 }}>{f.status === 'idee' ? 'Une idée reste dans l’esquisse : rien n’est figé, tu peux la placer ou la déplacer quand tu veux.' : 'Prévu : apparaît dans le programme du jour choisi.'}</span>

        <div className="stack" style={{ gap: 8 }}>
          <span className="field-label">Jour</span>
          <div className="chips plan-days" role="radiogroup" aria-label="Jour">
            <button type="button" role="radio" aria-checked={!f.day} onClick={() => set({ day: null })}>Pas encore</button>
            {days.map((d, i) => <button type="button" key={d} role="radio" aria-checked={f.day === d} onClick={() => set({ day: d })}>J{i + 1} · {shortDay(parseYmd(d))}</button>)}
          </div>
        </div>
        <div className="stack" style={{ gap: 8 }}>
          <span className="field-label">Moment (facultatif)</span>
          <div className="chips" role="radiogroup" aria-label="Moment" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {MOMENTS.map((m) => <button type="button" key={m.id} role="radio" aria-checked={f.moment === m.id} onClick={() => set({ moment: f.moment === m.id ? null : m.id })}>{m.label}</button>)}
            <div className="field" style={{ marginLeft: 'auto' }}><TimeField compact allowEmpty label="Heure précise" value={f.time} onChange={(v) => set({ time: v })} /></div>
          </div>
        </div>

        <div className="card-rows" style={{ background: 'var(--surface-2)' }}>
          <PlaceInput label="Lieu" value={f.place} allowFreeText placeholder={f.kind === 'depense' ? 'Supermarché, boutique…' : 'Adresse, lieu…'}
            onPick={(p) => set({ place: p })} onClear={() => set({ place: null })} />
        </div>

        <div className="row" style={{ gap: 8, alignItems: 'flex-end' }}>
          <label className="field" style={{ width: 140 }}><span className="field-label">{f.status === 'idee' ? 'Coût estimé (€)' : 'Montant (€)'}</span>
            <input className="input" type="number" inputMode="decimal" min="0" step="0.01" value={f.amount} onChange={(e) => set({ amount: e.target.value })} placeholder="Facultatif" /></label>
          <label className="field grow"><span className="field-label">Dans le budget</span>
            <select className="input" value={f.category} onChange={(e) => set({ category: e.target.value })}>
              {EXPENSE_CATS.map((c) => <option key={c.id} value={c.id}>{c.label}</option>)}
            </select></label>
        </div>
        {f.amount !== '' && f.status === 'prevu' && <Toggle label="Déjà payé" checked={f.paid} onChange={(v) => set({ paid: v })} />}
        {f.amount !== '' && splitOk && people.length > 1 && <SplitFields people={people} paidBy={who.paid_by} split={who.split} amount={f.amount} onChange={setWho} />}
        <label className="field"><span className="field-label">Note (facultatif)</span>
          <AutoText className="input" multiline value={f.note} onChange={(e) => set({ note: e.target.value })} placeholder="Horaires, à réserver sur place, avec qui…" /></label>

        {f.day && !item?.event_id && (
          <button type="button" className="btn" onClick={() => save(true)}><Icon name={CAL} size={17} />Enregistrer et ajouter à l’agenda</button>
        )}
        {item?.event_id && <span className="muted small"><Icon name={CAL} size={13} /> Dans l’agenda : il suit tes changements.</span>}
        {!isNew && <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer</button>}
        <div className="q-foot"><button className="btn primary block q-main">{isNew ? (f.status === 'idee' ? 'Ajouter l’idée' : 'Ajouter au programme') : 'Enregistrer'}</button></div>
      </form>
    </Sheet>
  );
}

/** Événement d'agenda correspondant à un élément du programme */
function eventRow(trip, row) {
  const at = row.time || null;
  if (at) {
    const s = new Date(`${row.day}T${at}`);
    const e = new Date(s.getTime() + 60 * 60 * 1000);
    return { title: row.title, all_day: false, starts_at: s.toISOString(), ends_at: e.toISOString(), start_date: null, end_date: null, location: row.place, location_lat: row.place_lat, location_lon: row.place_lon };
  }
  return { title: row.title, all_day: true, start_date: row.day, end_date: row.day, starts_at: null, ends_at: null, location: row.place, location_lat: row.place_lat, location_lon: row.place_lon };
}

/* ---------- Choisir quoi ajouter à un jour ---------- */
export function AddChooser({ trip, day, onPick, onClose }) {
  const opts = [
    ...ITEM_KINDS.filter((k) => k.id !== 'autre').map((k) => ({ id: k.id, label: k.id === 'depense' ? 'Dépense (courses…)' : k.label, icon: k.icon, do: () => onPick({ kind: k.id }) })),
    { id: 'idee', label: 'Une idée, sans engagement', icon: SKETCH, do: () => onPick({ kind: 'activite', status: 'idee' }) },
    { id: 'trajet', label: 'Trajet', icon: TRANSPORTS[2].d, do: () => onPick({ trajet: true }) },
    { id: 'event', label: 'Événement à l’heure (agenda)', icon: CAL, do: () => go(`/evenement/nouveau?jour=${day}&voyage=${trip.id}`) },
  ];
  return (
    <Sheet title="Ajouter" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Ajouter · {cap(longDay(parseYmd(day)))}</b><span style={{ width: 44 }} /></div>
        <div className="plan-add-grid">
          {opts.map((o) => <button key={o.id} type="button" onClick={() => { haptic(); o.do(); }}><span className="plan-add-ico"><Icon name={o.icon} size={20} /></span>{o.label}</button>)}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Carte d'un élément ---------- */
export function ItemCard({ x, onOpen, compact = false }) {
  const k = itemKindOf(x.kind);
  const when = x.time || momentOf(x.moment)?.label || '';
  return (
    <div className={'plan-item' + (x.status === 'idee' ? ' idea' : '') + (compact ? ' compact' : '')}>
      <button type="button" className="plan-item-main" onClick={onOpen} aria-label={`${x.status === 'idee' ? 'Idée' : k.label} : ${x.title}`}>
        <span className="plan-item-ico" aria-hidden="true"><Icon name={k.icon} size={16} /></span>
        <span className="grow" style={{ minWidth: 0 }}>
          <span className="title" style={{ display: 'block' }}>{x.title}{x.status === 'idee' && <span className="plan-idea-tag">idée</span>}</span>
          <span className="meta">{[when, x.place && x.place.split(',')[0], x.amount != null && x.amount !== '' && (x.status === 'idee' ? `~${eur(x.amount)}` : eur(x.amount))].filter(Boolean).join(' · ') || k.label}</span>
        </span>
      </button>
      {x.place && !compact && (
        <a className="plan-item-go" target="_blank" rel="noopener" href={mapRoute(x.place, x.place_lat, x.place_lon)} aria-label={`Itinéraire vers ${x.place}`}><Icon name={PIN} size={16} /></a>
      )}
    </div>
  );
}

