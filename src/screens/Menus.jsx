import { useMemo, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import { haptic } from '../lib/haptics.js';
import { useStore, insert, insertMany, update, remove, toast, getState } from '../lib/store.js';
import { href } from '../lib/router.js';
import { JOURS_COURT, MOIS_COURT, ymd, addDays, mondayOf, sameDay, cap, longDay } from '../lib/dates.js';
import { Icon, Grain } from '../components/ui.jsx';
import { guessAisle } from '../lib/aisles.js';

const SLOTS = [
  { id: 'midi', label: 'Midi', bg: 'linear-gradient(140deg,#F3EEE8,#E4DDD3)' },
  { id: 'diner', label: 'Dîner', bg: 'linear-gradient(140deg,#B5CE8A,#8DB051)' },
];

const POOL = 'semaine';
/** Ordre au hasard, tiré une fois par ouverture de l'écran : rien ne pousse à choisir le premier */
const SEED = Math.random();
function shuffled(list) {
  const h = (s) => { let x = Math.floor(SEED * 1e9); for (const c of s) x = (x * 31 + c.charCodeAt(0)) >>> 0; return x; };
  return [...list].sort((a, b) => h(a.id) - h(b.id));
}

function MealForm({ meal, date, slot, onDone, onToPool }) {
  const [title, setTitle] = useState(meal?.title || '');
  const [tags, setTags] = useState(meal?.tags || '');
  const [ingredients, setIngredients] = useState(meal?.ingredients || '');
  const [notes, setNotes] = useState(meal?.notes || '');

  async function save(e) {
    e.preventDefault();
    if (!title.trim()) { toast('Indique le plat.'); return; }
    const row = { title: title.trim(), tags: tags.trim() || null, ingredients: ingredients.trim() || null, notes: notes.trim() || null };
    if (meal) await update('meals', meal.id, row);
    else await insert('meals', { ...row, date: ymd(date), slot });
    onDone();
  }
  async function del() {
    await remove('meals', meal.id);
    onDone();
  }

  return (
    <form className="sheet" onSubmit={save}>
      <h2>{slot === POOL ? 'Menu de la semaine, sans jour' : `${SLOTS.find((s) => s.id === slot).label} · ${longDay(date)}`}</h2>
      <label className="field"><span className="field-label">Plat</span>
        <input className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Soupe de potimarron" autoFocus /></label>
      <label className="field"><span className="field-label">Étiquettes (facultatif)</span>
        <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Végé · 30 min" /></label>
      <label className="field"><span className="field-label">Ingrédients à acheter, un par ligne</span>
        <textarea className="input" rows={4} value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder={'Potimarron\nCrème fraîche'} /></label>
      <label className="field"><span className="field-label">Notes (facultatif)</span>
        <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Recette, lien, invités…" /></label>
      <button className="btn primary block">Enregistrer</button>
      <div className="between">
        <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={onDone}>Annuler</button>
        {meal && <button type="button" className="btn danger" onClick={del}><Icon name="trash" size={18} />Supprimer</button>}
      </div>
      {meal && slot !== POOL && onToPool && <button type="button" className="link" style={{ alignSelf: 'flex-start' }} onClick={onToPool}>Remettre dans les menus de la semaine, sans jour</button>}
    </form>
  );
}

/** Prévoir un menu de la semaine pour un jour et un repas */
function PlaceMeal({ meal, days, get, onClose, onEdit }) {
  const [day, setDay] = useState(null);
  async function place(d, slot) {
    const taken = get(d, slot);
    if (taken && !window.confirm(`« ${taken.title} » est déjà prévu ce ${SLOTS.find((s) => s.id === slot).label.toLowerCase()}. Le remettre dans les menus de la semaine ?`)) return;
    haptic();
    if (taken) await update('meals', taken.id, { date: ymd(days[0]), slot: POOL });
    await update('meals', meal.id, { date: ymd(d), slot });
    toast(`« ${meal.title} » prévu ${longDay(d)}, ${SLOTS.find((s) => s.id === slot).label.toLowerCase()}.`);
    onClose();
  }
  return (
    <Sheet title={meal.title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Fermer</button>
          <button className="link" style={{ minHeight: 44 }} onClick={onEdit}>Modifier</button>
        </div>
        <div>
          <b style={{ fontFamily: 'var(--display)', fontSize: 24, lineHeight: 1.15 }}>{meal.title}</b>
          {meal.tags && <p className="muted small" style={{ margin: '4px 0 0' }}>{meal.tags}</p>}
          {meal.ingredients && <p className="small" style={{ margin: '8px 0 0' }}>{meal.ingredients.split('\n').filter(Boolean).join(' · ')}</p>}
        </div>
        <span className="field-label">Prévoir pour…</span>
        <div className="menu-days">
          {days.map((d) => (
            <button key={ymd(d)} aria-pressed={day && sameDay(d, day)} onClick={() => setDay(d)}>
              <span>{JOURS_COURT[d.getDay()]}</span><b>{d.getDate()}</b>
            </button>
          ))}
        </div>
        {day && (
          <div className="row" style={{ gap: 8 }}>
            {SLOTS.map((s) => (
              <button key={s.id} className="btn grow" onClick={() => place(day, s.id)}>
                {s.label}{get(day, s.id) ? <span className="muted small"> · {get(day, s.id).title}</span> : ''}
              </button>
            ))}
          </div>
        )}
        <p className="muted small" style={{ margin: 0 }}>Ou laisse-le ici : il reste dans les menus de la semaine, sans jour.</p>
      </div>
    </Sheet>
  );
}

/** Piocher dans les menus de la semaine pour un repas vide */
function PickFromPool({ pool, date, slot, onClose }) {
  async function take(m) {
    haptic();
    await update('meals', m.id, { date: ymd(date), slot });
    onClose();
  }
  return (
    <Sheet title="Piocher un menu" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>{SLOTS.find((s) => s.id === slot).label} · {longDay(date)}</b>
          <span style={{ width: 60 }} />
        </div>
        <div className="menu-pool">
          {shuffled(pool).map((m) => (
            <button key={m.id} className="menu-pool-card" onClick={() => take(m)}>
              <b>{m.title}</b>
              {m.tags && <span>{m.tags}</span>}
            </button>
          ))}
        </div>
        <button className="btn block" onClick={() => take(pool[Math.floor(Math.random() * pool.length)])}><Icon name="M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M17 4l3 3-3 3M17 14l3 3-3 3" size={18} />Au hasard</button>
      </div>
    </Sheet>
  );
}

/** Ajoute les ingrédients des repas de la semaine dans la liste de courses */
export async function sendToShopping(weekMeals) {
  const wanted = [];
  for (const m of weekMeals) {
    for (const line of (m.ingredients || '').split('\n')) {
      const t = line.trim();
      if (t && !wanted.some((w) => w.toLowerCase() === t.toLowerCase())) wanted.push(t);
    }
  }
  if (!wanted.length) { toast('Aucun ingrédient renseigné dans les repas de la semaine.'); return; }
  const st = getState();
  let list = [...st.lists].sort((a, b) => a.position - b.position).find((l) => l.kind === 'courses');
  if (!list) list = await insert('lists', { name: 'Courses', kind: 'courses', color: '#8DB051', position: st.lists.length });
  const existing = new Set(getState().list_items.filter((i) => i.list_id === list.id && !i.done).map((i) => i.text.toLowerCase()));
  const fresh = wanted.filter((t) => !existing.has(t.toLowerCase()));
  if (!fresh.length) { toast(`Tout est déjà dans « ${list.name} ».`); return; }
  const last = Math.max(0, ...getState().list_items.filter((i) => i.list_id === list.id).map((i) => i.position));
  await insertMany('list_items', fresh.map((text, k) => ({ list_id: list.id, text, section: guessAisle(text) || 'Pour les menus', detail: null, done: false, position: last + 1 + k })));
  toast(`${fresh.length} ingrédient${fresh.length > 1 ? 's' : ''} ajouté${fresh.length > 1 ? 's' : ''} à « ${list.name} ».`);
}

export default function Menus() {
  const meals = useStore((s) => s.meals);
  const today = new Date();
  const [sel, setSel] = useState(today);
  const [week, setWeek] = useState(mondayOf(today));
  const [editing, setEditing] = useState(null); // 'midi' | 'diner' | null
  const [sheet, setSheet] = useState(null);     // { type: 'place' | 'pick' | 'pool-edit' | 'pool-new', … }

  const days = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const byKey = useMemo(() => new Map(meals.map((m) => [`${m.date}|${m.slot}`, m])), [meals]);
  const get = (d, slot) => byKey.get(`${ymd(d)}|${slot}`);
  // Les 6 jours qui suivent le jour choisi, et les 7 jours à partir de lui pour les courses
  const others = Array.from({ length: 6 }, (_, i) => addDays(sel, i + 1));
  const pool = meals.filter((m) => m.slot === POOL && m.date === ymd(week));
  const weekMeals = [...[sel, ...others].flatMap((d) => SLOTS.map((s) => get(d, s.id)).filter(Boolean)), ...pool];
  const toPool = async (m) => { haptic(); await update('meals', m.id, { date: ymd(mondayOf(new Date(m.date + 'T12:00:00'))), slot: POOL }); setEditing(null); };

  function shiftWeek(k) {
    const w = addDays(week, 7 * k);
    setWeek(w);
    setSel(w);
    setEditing(null);
  }

  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between">
        <div>
          <div className="row" style={{ gap: 2, marginLeft: -12 }}>
            <button className="icon-btn ghost" aria-label="Semaine précédente" onClick={() => shiftWeek(-1)}><Icon name="left" size={18} /></button>
            <span className="eyebrow">Semaine du {week.getDate()} {MOIS_COURT[week.getMonth()]}</span>
            <button className="icon-btn ghost" aria-label="Semaine suivante" onClick={() => shiftWeek(1)}><Icon name="right" size={18} /></button>
          </div>
          <h1 style={{ fontSize: 34 }}>Menus</h1>
        </div>
        <button className="btn green" onClick={() => sendToShopping(weekMeals)} title="Ingrédients des 7 jours à partir du jour choisi"><Icon name="cart" size={18} />Vers les courses</button>
      </header>

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
        {days.map((d) => {
          const on = sameDay(d, sel);
          const has = get(d, 'midi') || get(d, 'diner');
          return (
            <button key={ymd(d)} aria-pressed={on} aria-label={cap(longDay(d))} onClick={() => { setSel(d); setEditing(null); }}
              style={{ height: 60, border: 'none', borderRadius: 14, padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
                background: on ? 'var(--pink)' : 'var(--surface)', color: on ? 'var(--ink)' : 'var(--text)', boxShadow: sameDay(d, today) && !on ? 'inset 0 0 0 1.5px var(--pink)' : 'none' }}>
              <span style={{ fontSize: 11, fontWeight: 500 }}>{JOURS_COURT[d.getDay()]}</span>
              <span style={{ fontFamily: 'var(--display)', fontSize: 17, fontWeight: 700 }}>{d.getDate()}</span>
              <span aria-hidden="true" style={{ width: 4, height: 4, borderRadius: 2, background: has ? (on ? 'var(--ink)' : 'var(--green)') : 'transparent' }} />
            </button>
          );
        })}
      </div>

      <section className="stack" aria-label={`Repas du ${longDay(sel)}`}>
        {SLOTS.map((s) => {
          const m = get(sel, s.id);
          if (editing === s.id) return <MealForm key={s.id + ymd(sel)} meal={m} date={sel} slot={s.id} onDone={() => setEditing(null)} onToPool={() => toPool(m)} />;
          if (!m) {
            return (
              <div key={s.id} className="empty meal-empty">
                <span className="caps">{s.label}</span>
                <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
                  <button className="btn sm" onClick={() => setEditing(s.id)}><Icon name="plus" size={14} stroke={2.2} />Nouveau plat</button>
                  {pool.length > 0 && <button className="btn sm" onClick={() => setSheet({ type: 'pick', slot: s.id })}>Piocher dans la semaine · {pool.length}</button>}
                </div>
              </div>
            );
          }
          return (
            <button key={s.id} className="pop" onClick={() => setEditing(s.id)}
              style={{ border: 'none', borderRadius: 22, padding: '14px 16px', background: s.bg, color: 'var(--ink)', textAlign: 'left', width: '100%' }}>
              <Grain />
              <span className="between" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                <span>{s.label}</span><span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500 }}>{m.tags}</span>
              </span>
              <span style={{ display: 'block', fontFamily: 'var(--display)', fontSize: 22, fontWeight: 700, lineHeight: 1.15, marginTop: 8 }}>{m.title}</span>
              {m.ingredients && <span style={{ display: 'block', fontSize: 12, marginTop: 6, opacity: 0.85 }}>{m.ingredients.split('\n').filter(Boolean).join(' · ')}</span>}
            </button>
          );
        })}
      </section>

      <section className="stack menu-pool-section" aria-label="Menus de la semaine, sans jour">
        <div className="between">
          <h2>Menus de la semaine</h2>
          <button className="link" onClick={() => setSheet({ type: 'pool-new' })}>+ Ajouter</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Sans jour ni ordre : choisis selon ton envie du moment.</p>
        {sheet?.type === 'pool-new' && <MealForm date={week} slot={POOL} onDone={() => setSheet(null)} />}
        {sheet?.type === 'pool-edit' && <MealForm key={sheet.meal.id} meal={sheet.meal} date={week} slot={POOL} onDone={() => setSheet(null)} />}
        {pool.length > 0 ? (
          <div className="menu-pool">
            {shuffled(pool).map((m) => (
              <button key={m.id} className="menu-pool-card" onClick={() => setSheet({ type: 'place', meal: m })}>
                <Grain />
                <b>{m.title}</b>
                {m.tags && <span>{m.tags}</span>}
              </button>
            ))}
          </div>
        ) : sheet?.type !== 'pool-new' && (
          <button className="empty" style={{ background: 'transparent', width: '100%', cursor: 'pointer' }} onClick={() => setSheet({ type: 'pool-new' })}>
            Note ici les plats prévus cette semaine, sans leur donner de jour.
          </button>
        )}
      </section>

      <section className="stack" style={{ gap: 6 }}>
        <h2>Ensuite</h2>
        {others.map((d) => {
          const mi = get(d, 'midi'), di = get(d, 'diner');
          return (
            <button key={ymd(d)} onClick={() => { setSel(d); setWeek(mondayOf(d)); setEditing(null); }} className="row"
              style={{ gap: 12, background: 'var(--surface)', border: 'none', borderRadius: 16, padding: '9px 14px', textAlign: 'left', width: '100%' }}>
              <span style={{ width: 54, fontSize: 12, fontWeight: 600, color: 'var(--pink-text, var(--pink))' }}>{JOURS_COURT[d.getDay()]}. {d.getDate()} {MOIS_COURT[d.getMonth()]}</span>
              <span className="grow" style={{ fontSize: 13, lineHeight: 1.35 }}>
                <span className="ellipsis" style={{ display: 'block' }}><span className="muted">Midi</span> {mi?.title || '—'}</span>
                <span className="ellipsis" style={{ display: 'block' }}><span className="muted">Dîner</span> {di?.title || '—'}</span>
              </span>
            </button>
          );
        })}
      </section>
      <a className="link" href={href('/listes?type=courses')} style={{ alignSelf: 'flex-start' }}>Voir mes listes de courses</a>
      {sheet?.type === 'place' && (
        <PlaceMeal meal={sheet.meal} days={days} get={get} onClose={() => setSheet(null)} onEdit={() => setSheet({ type: 'pool-edit', meal: sheet.meal })} />
      )}
      {sheet?.type === 'pick' && <PickFromPool pool={pool} date={sel} slot={sheet.slot} onClose={() => setSheet(null)} />}
    </main>
  );
}
