import { useMemo, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import { haptic } from '../lib/haptics.js';
import { useStore, insert, insertMany, update, remove, toast, getState } from '../lib/store.js';
import { href } from '../lib/router.js';
import { JOURS_COURT, MOIS_COURT, ymd, parseYmd, addDays, startOfDay, sameDay, cap, longDay } from '../lib/dates.js';
import { Icon, Grain } from '../components/ui.jsx';
import { DurationField } from '../components/ListParts.jsx';
import { durationLabel } from '../lib/lists.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { guessAisle } from '../lib/aisles.js';

// Couleurs des repas : tirées de la couleur d'accent (midi en version douce, dîner en pleine couleur)
const SLOTS = [
  { id: 'midi', label: 'Midi', bg: 'linear-gradient(140deg, #F3EEE8, color-mix(in oklab, var(--pink) 38%, #E4DDD3))', ink: '#1A1214' },
  { id: 'diner', label: 'Dîner', bg: 'linear-gradient(140deg, color-mix(in oklab, var(--pink) 80%, white), var(--pink))', ink: 'var(--on-pink)' },
];
const CLOCK = 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z';
/** « ≈ 25 min · Végé » : temps de préparation puis étiquettes */
const mealMeta = (m) => [m.prep_minutes ? `≈ ${durationLabel(m.prep_minutes)}` : '', m.tags || ''].filter(Boolean).join(' · ');

/* ---------- Semaines de menus : date de début au choix, menus libres ou attribués ---------- */
const MODES = {
  attribues: { label: 'Attribués', long: 'Menus attribués', desc: 'Chaque plat a son jour : midi et dîner, jour par jour.' },
  libres: { label: 'Libres', long: 'Menus libres', desc: 'Une liste de plats pour la semaine, sans jour : tu choisis au moment.' },
};
/** Semaine qui contient le jour d : celle enregistrée, sinon une semaine qui commence le même jour que la dernière enregistrée (lundi par défaut) */
export function weekOf(d, saved = []) {
  const key = ymd(d);
  const sorted = [...saved].sort((a, b) => b.start.localeCompare(a.start));
  const hit = sorted.find((w) => w.start <= key && key < ymd(addDays(parseYmd(w.start), 7)));
  if (hit) return { start: parseYmd(hit.start), mode: hit.mode, saved: true };
  const wd = sorted.length ? parseYmd(sorted[0].start).getDay() : 1;
  const start = addDays(startOfDay(d), -((d.getDay() - wd + 7) % 7));
  return { start, mode: 'attribues', saved: false };
}

/** Régler la semaine : date de début et type de menus */
function WeekSheet({ wk, saved, meals, onClose, onSaved }) {
  const [start, setStart] = useState(ymd(wk.start));
  const [mode, setMode] = useState(wk.mode);
  const end = addDays(parseYmd(start), 6);
  async function save() {
    const from = ymd(wk.start);
    const days = Array.from({ length: 7 }, (_, i) => ymd(addDays(parseYmd(start), i)));
    const placed = meals.filter((m) => m.slot !== POOL && days.includes(m.date));
    if (mode === 'libres' && placed.length && !window.confirm(`${placed.length} plat${placed.length > 1 ? 's sont' : ' est'} déjà prévu${placed.length > 1 ? 's' : ''} sur un jour de cette semaine. ${placed.length > 1 ? 'Les' : 'Le'} remettre dans les menus libres ?`)) return;
    haptic();
    // Les plats sans jour suivent la nouvelle date de début
    if (start !== from) for (const m of meals.filter((x) => x.slot === POOL && x.date === from)) await update('meals', m.id, { date: start });
    if (mode === 'libres') for (const m of placed) await update('meals', m.id, { date: start, slot: POOL });
    // Une semaine en remplace une autre si elles se chevauchent
    const t = parseYmd(start).getTime();
    const next = saved.filter((w) => w.start !== from && Math.abs(parseYmd(w.start).getTime() - t) >= 7 * 86400000);
    next.push({ start, mode });
    next.sort((a, b) => a.start.localeCompare(b.start));
    await setPrefs({ menuWeeks: next.slice(-80) });
    onSaved(parseYmd(start));
    onClose();
  }
  return (
    <Sheet title="Régler la semaine" onClose={onClose}>
      <div className="stack" style={{ gap: 16 }}>
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={onClose}>Annuler</button>
          <b>Semaine de menus</b>
          <button className="btn primary" style={{ height: 40 }} onClick={save}>OK</button>
        </div>
        <label className="field">
          <span className="field-label">Elle commence le</span>
          <input className="input" type="date" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
          <span className="muted small">{cap(longDay(parseYmd(start)))} → {longDay(end)}. Les semaines suivantes commenceront aussi un {JOURS_LONG[parseYmd(start).getDay()]}.</span>
        </label>
        <div className="field">
          <span className="field-label">Menus</span>
          <div className="mode-cards" role="radiogroup" aria-label="Type de menus">
            {Object.entries(MODES).map(([id, m]) => (
              <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => setMode(id)}>
                <Icon name={id === 'libres' ? 'M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M17 4l3 3-3 3M17 14l3 3-3 3' : 'calendar'} size={20} />
                <b>{m.long}</b>
                <span>{m.desc}</span>
              </button>
            ))}
          </div>
        </div>
      </div>
    </Sheet>
  );
}
const JOURS_LONG = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];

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
  const [prep, setPrep] = useState(meal?.prep_minutes ?? null);
  const prepOk = useStore((st) => st.mealPrepAvailable);

  async function save(e) {
    e.preventDefault();
    if (!title.trim()) { toast('Indique le plat.'); return; }
    const row = { title: title.trim(), tags: tags.trim() || null, ingredients: ingredients.trim() || null, notes: notes.trim() || null, ...(prepOk ? { prep_minutes: prep } : {}) };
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
        <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Végé · À deux" /></label>
      {prepOk
        ? <DurationField label="Temps de préparation (environ)" value={prep} onChange={setPrep} />
        : <p className="muted small" style={{ margin: 0 }}>Pour noter le temps de préparation, lance la migration <b>022_menus_semaines.sql</b> dans Supabase (étape J du README).</p>}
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
          {mealMeta(meal) && <p className="muted small" style={{ margin: '4px 0 0' }}>{mealMeta(meal)}</p>}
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
              {mealMeta(m) && <span>{mealMeta(m)}</span>}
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
  const saved = usePrefs().menuWeeks || [];
  const today = new Date();
  const [anchor, setAnchor] = useState(today);          // un jour de la semaine affichée
  const wk = weekOf(anchor, saved);
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk.start, i));
  const inWeek = (d) => days.some((x) => sameDay(x, d));
  const [selRaw, setSel] = useState(today);
  const sel = inWeek(selRaw) ? selRaw : (days.find((d) => sameDay(d, today)) || days[0]);
  const [editing, setEditing] = useState(null); // 'midi' | 'diner' | null
  const [sheet, setSheet] = useState(null);     // { type: 'place' | 'pick' | 'pool-edit' | 'pool-new' | 'week', … }
  const libres = wk.mode === 'libres';

  const byKey = useMemo(() => new Map(meals.map((m) => [`${m.date}|${m.slot}`, m])), [meals]);
  const get = (d, slot) => byKey.get(`${ymd(d)}|${slot}`);
  const others = days.filter((d) => d > sel && !sameDay(d, sel));
  const pool = meals.filter((m) => m.slot === POOL && m.date === ymd(wk.start));
  // Courses : tous les plats de la semaine (jours et menus libres)
  const weekMeals = [...days.flatMap((d) => SLOTS.map((s) => get(d, s.id)).filter(Boolean)), ...pool];
  const toPool = async (m) => { haptic(); await update('meals', m.id, { date: ymd(weekOf(parseYmd(m.date), saved).start), slot: POOL }); setEditing(null); };
  const prepTotal = weekMeals.reduce((t, m) => t + (m.prep_minutes || 0), 0);

  function shiftWeek(k) {
    const next = weekOf(addDays(wk.start, 7 * k), saved);
    setAnchor(next.start);
    setSel(next.start);
    setEditing(null);
  }
  function surprise() {
    if (!pool.length) return;
    haptic();
    const m = pool[Math.floor(Math.random() * pool.length)];
    toast(`Et pourquoi pas « ${m.title} »${m.prep_minutes ? ` (≈ ${durationLabel(m.prep_minutes)})` : ''} ?`);
  }
  const range = `${days[0].getDate()}${days[0].getMonth() !== days[6].getMonth() ? ' ' + MOIS_COURT[days[0].getMonth()] : ''} – ${days[6].getDate()} ${MOIS_COURT[days[6].getMonth()]}`;

  const poolSection = (
    <section className="stack menu-pool-section" aria-label="Menus de la semaine, sans jour">
      <div className="between">
        <h2>{libres ? 'Plats de la semaine' : 'Menus de la semaine'}</h2>
        <button className="link" onClick={() => setSheet({ type: 'pool-new' })}>+ Ajouter</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>{libres ? 'Sans jour ni ordre : au moment de cuisiner, choisis selon ton envie et ton temps.' : 'Sans jour ni ordre : choisis selon ton envie du moment.'}</p>
      {sheet?.type === 'pool-new' && <MealForm date={wk.start} slot={POOL} onDone={() => setSheet(null)} />}
      {sheet?.type === 'pool-edit' && <MealForm key={sheet.meal.id} meal={sheet.meal} date={wk.start} slot={POOL} onDone={() => setSheet(null)} />}
      {pool.length > 0 ? (
        <>
          <div className="menu-pool">
            {shuffled(pool).map((m) => (
              <button key={m.id} className="menu-pool-card" onClick={() => setSheet(libres ? { type: 'pool-edit', meal: m } : { type: 'place', meal: m })}>
                <Grain />
                <b>{m.title}</b>
                {mealMeta(m) && <span>{mealMeta(m)}</span>}
              </button>
            ))}
          </div>
          {libres && pool.length > 1 && <button className="btn block" onClick={surprise}><Icon name="M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M17 4l3 3-3 3M17 14l3 3-3 3" size={18} />Une idée au hasard</button>}
        </>
      ) : sheet?.type !== 'pool-new' && (
        <button className="empty" style={{ background: 'transparent', width: '100%', cursor: 'pointer' }} onClick={() => setSheet({ type: 'pool-new' })}>
          Note ici les plats prévus cette semaine, sans leur donner de jour.
        </button>
      )}
    </section>
  );

  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between">
        <div style={{ minWidth: 0 }}>
          <div className="row" style={{ gap: 2, marginLeft: -12 }}>
            <button className="icon-btn ghost" aria-label="Semaine précédente" onClick={() => shiftWeek(-1)}><Icon name="left" size={18} /></button>
            <span className="eyebrow">{range}</span>
            <button className="icon-btn ghost" aria-label="Semaine suivante" onClick={() => shiftWeek(1)}><Icon name="right" size={18} /></button>
          </div>
          <h1 style={{ fontSize: 34 }}>Menus</h1>
        </div>
        <button className="btn primary" onClick={() => sendToShopping(weekMeals)} title="Ingrédients de tous les plats de la semaine"><Icon name="cart" size={18} />Vers les courses</button>
      </header>

      <button className="week-mode" onClick={() => setSheet({ type: 'week' })} aria-label={`Semaine du ${longDay(wk.start)}, ${MODES[wk.mode].long.toLowerCase()} : régler`}>
        <span className="week-mode-ico" aria-hidden="true"><Icon name={libres ? 'M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M17 4l3 3-3 3M17 14l3 3-3 3' : 'calendar'} size={18} /></span>
        <span className="grow">
          <b>{MODES[wk.mode].long}</b>
          <span>{wk.saved ? `Du ${longDay(wk.start)} au ${longDay(days[6])}` : 'Touche pour choisir le début de la semaine et le type de menus'}{prepTotal ? ` · ≈ ${durationLabel(prepTotal)} de cuisine` : ''}</span>
        </span>
        <Icon name="right" size={16} />
      </button>

      {libres ? poolSection : (
        <>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0, 1fr))', gap: 6 }}>
            {days.map((d) => {
              const on = sameDay(d, sel);
              const has = get(d, 'midi') || get(d, 'diner');
              return (
                <button key={ymd(d)} aria-pressed={on} aria-label={cap(longDay(d))} onClick={() => { setSel(d); setEditing(null); }}
                  style={{ height: 60, border: 'none', borderRadius: 14, padding: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 2,
                    background: on ? 'var(--pink)' : 'var(--surface)', color: on ? 'var(--on-pink)' : 'var(--text)', boxShadow: sameDay(d, today) && !on ? 'inset 0 0 0 1.5px var(--pink)' : 'none' }}>
                  <span style={{ fontSize: 11, fontWeight: 500 }}>{JOURS_COURT[d.getDay()]}</span>
                  <span style={{ fontFamily: 'var(--display)', fontSize: 17, fontWeight: 700 }}>{d.getDate()}</span>
                  <span aria-hidden="true" style={{ width: 4, height: 4, borderRadius: 2, background: has ? (on ? 'var(--on-pink)' : 'var(--pink-text, var(--pink))') : 'transparent' }} />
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
                  style={{ border: 'none', borderRadius: 22, padding: '14px 16px', background: s.bg, color: s.ink, textAlign: 'left', width: '100%' }}>
                  <Grain />
                  <span className="between" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    <span>{s.label}</span>
                    <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {m.prep_minutes ? <><Icon name={CLOCK} size={13} stroke={2.2} />{durationLabel(m.prep_minutes)}{m.tags ? ' · ' : ''}</> : null}{m.tags}
                    </span>
                  </span>
                  <span style={{ display: 'block', fontFamily: 'var(--display)', fontSize: 22, fontWeight: 700, lineHeight: 1.15, marginTop: 8 }}>{m.title}</span>
                  {m.ingredients && <span style={{ display: 'block', fontSize: 12, marginTop: 6, opacity: 0.85 }}>{m.ingredients.split('\n').filter(Boolean).join(' · ')}</span>}
                </button>
              );
            })}
          </section>

          {poolSection}

          {others.length > 0 && (
            <section className="stack" style={{ gap: 6 }}>
              <h2>Ensuite</h2>
              {others.map((d) => {
                const mi = get(d, 'midi'), di = get(d, 'diner');
                return (
                  <button key={ymd(d)} onClick={() => { setSel(d); setEditing(null); }} className="row"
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
          )}
        </>
      )}
      <a className="link" href={href('/listes?type=courses')} style={{ alignSelf: 'flex-start' }}>Voir mes listes de courses</a>
      {sheet?.type === 'place' && (
        <PlaceMeal meal={sheet.meal} days={days} get={get} onClose={() => setSheet(null)} onEdit={() => setSheet({ type: 'pool-edit', meal: sheet.meal })} />
      )}
      {sheet?.type === 'pick' && <PickFromPool pool={pool} date={sel} slot={sheet.slot} onClose={() => setSheet(null)} />}
      {sheet?.type === 'week' && <WeekSheet wk={wk} saved={saved} meals={meals} onClose={() => setSheet(null)} onSaved={(d) => { setAnchor(d); setSel(d); }} />}
    </main>
  );
}
