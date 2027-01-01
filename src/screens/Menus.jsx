import { RubriqueGear } from '../components/RubriqueSettings.jsx';
import { ask } from '../lib/ask.js';
import { MorphButton } from '../components/Quick.jsx';
import { useMemo, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import { haptic } from '../lib/haptics.js';
import { useStore, insert, insertMany, update, remove, toast, getState, shareItem, unshareItem, updateWeekShares, readLocalPrefs } from '../lib/store.js';
import { ShareSheet, Faces, PEOPLE_ICON } from '../components/People.jsx';
import { href } from '../lib/router.js';
import { JOURS_COURT, MOIS_COURT, ymd, parseYmd, addDays, startOfDay, sameDay, cap, longDay } from '../lib/dates.js';
import { Icon, Grain, AutoText } from '../components/ui.jsx';
import { DurationField } from '../components/ListParts.jsx';
import { durationLabel } from '../lib/lists.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import ColorField from '../components/ColorField.jsx';
import { inkFor } from '../lib/colors.js';
import { guessAisle, aisleContext } from '../lib/aisles.js';
import { isPJ } from '../lib/design.js';
import Plate from '../components/Plate.jsx';
import MealComposer from '../components/MealComposer.jsx';

/** Éléments à poser dans l'assiette : ceux du repas, sinon son nom (repas d'avant) */
const plateOf = (m) => (m?.items?.length ? m.items : m?.title ? [{ n: m.title }] : []);

// Couleurs des repas : tirées de la couleur d'accent (midi en version douce, dîner en pleine couleur)
const SLOTS = [
  { id: 'midi', label: 'Midi', bg: 'linear-gradient(140deg, #F3EEE8, color-mix(in oklab, var(--pink) 38%, #E4DDD3))', ink: '#1A1214' },
  { id: 'diner', label: 'Dîner', bg: 'linear-gradient(140deg, color-mix(in oklab, var(--pink) 80%, white), var(--pink))', ink: 'var(--on-pink)' },
];
const CLOCK = 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z';
/** « ≈ 25 min · Végé » : temps de préparation puis étiquettes */
const mealMeta = (m) => [m.category || '', m.servings ? `${m.servings} pers.` : '', m.prep_minutes ? `≈ ${durationLabel(m.prep_minutes)}` : '', m.tags || ''].filter(Boolean).join(' · ');
const PERSON = 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0';
/** Couleur d'une catégorie de repas : choisie par chacun dans ses préférences (une catégorie inconnue reste neutre) */
const catColor = (name, cats) => (name && cats.find((c) => c.name.toLowerCase() === name.toLowerCase())?.color) || null;
const CAT_DEFAULTS = ['#A6C888', '#FAD490', '#EF98C0', '#8EC3EC', '#D0B5ED', '#D2B99B'];

/** Gérer les catégories de repas : nom et couleur */
function MealCategories({ onClose, startNew = false, onCreated }) {
  const cats = usePrefs().mealCategories || [];
  const [edit, setEdit] = useState(startNew ? 'new' : null);   // index, ou 'new'
  const [name, setName] = useState('');
  const [color, setColor] = useState(CAT_DEFAULTS[cats.length % CAT_DEFAULTS.length]);
  const open = (i) => { setEdit(i); setName(i === 'new' ? '' : cats[i].name); setColor(i === 'new' ? CAT_DEFAULTS[cats.length % CAT_DEFAULTS.length] : cats[i].color); };
  function save() {
    const n = name.trim();
    if (!n) { toast('Donne un nom à la catégorie.'); return; }
    if (cats.some((c, i) => i !== edit && c.name.toLowerCase() === n.toLowerCase())) { toast('Cette catégorie existe déjà.'); return; }
    const next = [...cats];
    if (edit === 'new') next.push({ name: n, color });
    else {
      const old = cats[edit].name;
      next[edit] = { name: n, color };
      // Renommer : les repas de cette catégorie suivent
      if (old !== n) getState().meals.filter((m) => m.category === old).forEach((m) => update('meals', m.id, { category: n }));
    }
    setPrefs({ mealCategories: next });
    haptic();
    if (edit === 'new' && onCreated) { onCreated(n); onClose(); return; }
    setEdit(null);
  }
  async function del() {
    if (!await ask(`Supprimer la catégorie « ${cats[edit].name} » ? Les repas la gardent comme simple étiquette.`)) return;
    setPrefs({ mealCategories: cats.filter((_, i) => i !== edit) });
    setEdit(null);
  }
  return (
    <Sheet title="Catégories de repas" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={edit == null || startNew ? onClose : () => setEdit(null)}>{edit == null ? 'Fermer' : 'Annuler'}</button>
          <b>{edit == null ? 'Catégories' : edit === 'new' ? 'Nouvelle catégorie' : 'Modifier'}</b>
          {edit == null ? <button className="link" style={{ minHeight: 44 }} onClick={() => open('new')}>+ Ajouter</button> : <button className="btn primary" style={{ minHeight: 44 }} onClick={save}>Enregistrer</button>}
        </div>
        {edit == null ? (
          cats.length ? (
            <div className="card-rows">
              {cats.map((c, i) => (
                <button key={c.name} className="item-row" onClick={() => open(i)}>
                  <span className="dot" style={{ background: c.color, width: 14, height: 14 }} aria-hidden="true" />
                  <span className="grow">{c.name}</span><Icon name="right" size={16} />
                </button>
              ))}
            </div>
          ) : <p className="muted small" style={{ margin: 0 }}>Par exemple Végé, Rapide, Plat du dimanche, Invités… Chaque repas peut en avoir une, avec sa couleur.</p>
        ) : (
          <>
            <label className="field"><span className="field-label">Nom</span>
              <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Végé, Rapide, Invités…" autoFocus /></label>
            <ColorField label="Couleur" value={color} onChange={setColor} />
            {edit !== 'new' && <button className="btn danger block" onClick={del}><Icon name="trash" size={18} />Supprimer la catégorie</button>}
          </>
        )}
      </div>
    </Sheet>
  );
}

/* ---------- Semaines de menus : date de début au choix, menus libres ou attribués ---------- */
const MODES = {
  attribues: { label: 'Attribués', long: 'Menus attribués', desc: 'Chaque plat a son jour : midi et dîner, jour par jour.' },
  libres: { label: 'Libres', long: 'Menus libres', desc: 'Une liste de plats pour la semaine, sans jour : tu choisis au moment.' },
};
/** Semaine qui contient le jour d : celle enregistrée, sinon une semaine qui commence le même jour que la dernière enregistrée (lundi par défaut) */
export function weekOf(d, saved = [], incoming = []) {
  const key = ymd(d);
  // Semaine partagée avec moi : son début, son type et la personne qui la partage
  const shared = incoming.find((x) => x.week_start <= key && key < ymd(addDays(parseYmd(x.week_start), 7)));
  if (shared) return { start: parseYmd(shared.week_start), mode: shared.mode || 'attribues', saved: true, owner: shared.owner_id, share: shared };
  const sorted = [...saved].sort((a, b) => b.start.localeCompare(a.start));
  const hit = sorted.find((w) => w.start <= key && key < ymd(addDays(parseYmd(w.start), 7)));
  if (hit) return { start: parseYmd(hit.start), mode: hit.mode, saved: true };
  // Même jour de début et même type de menus que la dernière semaine réglée avant celle-ci (sinon la plus récente)
  const ref = sorted.find((w) => w.start <= key) || sorted[0];
  const wd = ref ? parseYmd(ref.start).getDay() : 1;
  const start = addDays(startOfDay(d), -((d.getDay() - wd + 7) % 7));
  return { start, mode: ref?.mode || 'attribues', saved: false };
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
    if (mode === 'libres' && placed.length && !await ask(`${placed.length} plat${placed.length > 1 ? 's sont' : ' est'} déjà prévu${placed.length > 1 ? 's' : ''} sur un jour de cette semaine. ${placed.length > 1 ? 'Les' : 'Le'} remettre dans les menus libres ?`)) return;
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
    await updateWeekShares(from, { week_start: start, mode });
    onSaved(parseYmd(start));
    onClose();
  }
  return (
    <Sheet title="Régler la semaine" onClose={onClose}>
      <div className="stack" style={{ gap: 16 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Semaine de menus</b><span />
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
      
        <div className="q-foot"><button onClick={save} className="btn primary q-main">Enregistrer</button></div>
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

function MealForm({ meal, date, slot, onDone, onToPool, ownerId }) {
  const extras = useStore((st) => st.mealExtrasAvailable);
  const cats = usePrefs().mealCategories || [];
  const [servings, setServings] = useState(meal?.servings ?? null);
  const [category, setCategory] = useState(meal?.category || null);
  const [managing, setManaging] = useState(false);
  const [title, setTitle] = useState(meal?.title || '');
  const [tags, setTags] = useState(meal?.tags || '');
  const [ingredients, setIngredients] = useState(meal?.ingredients || '');
  const [notes, setNotes] = useState(meal?.notes || '');
  const [prep, setPrep] = useState(meal?.prep_minutes ?? null);
  const prepOk = useStore((st) => st.mealPrepAvailable);

  async function save(e) {
    e.preventDefault();
    if (!title.trim()) { toast('Indique le plat.'); return; }
    const row = { title: title.trim(), tags: tags.trim() || null, ingredients: ingredients.trim() || null, notes: notes.trim() || null, ...(prepOk ? { prep_minutes: prep } : {}), ...(extras ? { servings, category } : {}) };
    if (meal) await update('meals', meal.id, row);
    else await insert('meals', { ...row, date: ymd(date), slot, ...(ownerId ? { user_id: ownerId } : {}) });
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
        <AutoText className="input" value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Soupe de potimarron" autoFocus /></label>
      {extras && (
        <>
          <div className="field">
            <span className="field-label">Nombre de personnes</span>
            <div className="servings">
              <button type="button" className="icon-btn" aria-label="Une personne de moins" disabled={!servings} onClick={() => setServings(servings > 1 ? servings - 1 : null)}><Icon name="M5 12h14" size={18} /></button>
              <b aria-live="polite"><Icon name={PERSON} size={16} stroke={2.2} />{servings ? `${servings} personne${servings > 1 ? 's' : ''}` : 'Non précisé'}</b>
              <button type="button" className="icon-btn" aria-label="Une personne de plus" onClick={() => setServings(Math.min(99, (servings || 0) + 1))}><Icon name="plus" size={18} /></button>
            </div>
          </div>
          <div className="field">
            <span className="field-label between" style={{ display: 'flex' }}>Catégorie<button type="button" className="link" style={{ minHeight: 0, fontSize: 12.5 }} onClick={() => setManaging(true)}>Gérer</button></span>
            <div className="chips" role="radiogroup" aria-label="Catégorie" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              <button type="button" role="radio" aria-checked={!category} aria-pressed={!category} onClick={() => setCategory(null)}>Aucune</button>
              {cats.map((c) => (
                <button key={c.name} type="button" role="radio" aria-checked={category === c.name} aria-pressed={category === c.name} onClick={() => setCategory(c.name)}>
                  <span className="dot" style={{ background: c.color, width: 10, height: 10, marginRight: 6 }} aria-hidden="true" />{c.name}
                </button>
              ))}
              {category && !cats.some((c) => c.name === category) && <button type="button" role="radio" aria-checked aria-pressed>{category}</button>}
              <button type="button" onClick={() => setManaging('new')}><Icon name="plus" size={14} stroke={2.2} />Nouvelle</button>
            </div>
          </div>
          {managing && <MealCategories startNew={managing === 'new'} onCreated={setCategory} onClose={() => setManaging(false)} />}
        </>
      )}
      <label className="field"><span className="field-label">Étiquettes (facultatif)</span>
        <input className="input" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="Végé · À deux" /></label>
      {prepOk
        ? <DurationField label="Temps de préparation (environ)" value={prep} onChange={setPrep} />
        : <p className="muted small" style={{ margin: 0 }}>Pour noter le temps de préparation, lance la migration <b>022_menus_semaines.sql</b> dans Supabase (étape J du README).</p>}
      <label className="field"><span className="field-label">Ingrédients à acheter, un par ligne</span>
        <textarea className="input" rows={4} value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder={'Potimarron\nCrème fraîche'} /></label>
      <label className="field"><span className="field-label">Notes (facultatif)</span>
        <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Recette, lien, invités…" /></label>
      <div className="q-foot"><button className="btn primary block q-main">{meal ? 'Enregistrer' : 'Ajouter le repas'}</button></div>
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
  const pj = isPJ(usePrefs());
  async function place(d, slot) {
    const taken = get(d, slot);
    if (taken && !await ask(`« ${taken.title} » est déjà prévu ce ${SLOTS.find((s) => s.id === slot).label.toLowerCase()}. Le remettre dans les menus de la semaine ?`)) return;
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
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <button className="link" style={{ minHeight: 44 }} onClick={onEdit}>Modifier</button>
        </div>
        {pj && <div className="mc-hero"><Plate items={plateOf(meal)} size={180} /></div>}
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
  const pj = isPJ(usePrefs());
  async function take(m) {
    haptic();
    await update('meals', m.id, { date: ymd(date), slot });
    onClose();
  }
  return (
    <Sheet title="Piocher un menu" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{SLOTS.find((s) => s.id === slot).label} · {longDay(date)}</b>
          <span style={{ width: 60 }} />
        </div>
        <div className="menu-pool">
          {shuffled(pool).map((m) => (
            <button key={m.id} className={pj ? 'mp-plate' : 'menu-pool-card'} onClick={() => take(m)}>
              {pj && <Plate items={plateOf(m)} size={96} />}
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
    for (const line of [...(m.items || []).map((x) => x.n), ...(m.ingredients || '').split('\n')]) {
      const t = line.trim();
      if (t && !wanted.some((w) => w.toLowerCase() === t.toLowerCase())) wanted.push(t);
    }
  }
  if (!wanted.length) { toast('Aucun ingrédient renseigné dans les repas de la semaine.'); return false; }
  const st = getState();
  let list = [...st.lists].sort((a, b) => a.position - b.position).find((l) => l.kind === 'courses');
  if (!list) list = await insert('lists', { name: 'Courses', kind: 'courses', color: '#8DB051', position: st.lists.length });
  const existing = new Set(getState().list_items.filter((i) => i.list_id === list.id && !i.done).map((i) => i.text.toLowerCase()));
  const fresh = wanted.filter((t) => !existing.has(t.toLowerCase()));
  if (!fresh.length) { toast(`Tout est déjà dans « ${list.name} ».`); return false; }
  const last = Math.max(0, ...getState().list_items.filter((i) => i.list_id === list.id).map((i) => i.position));
  const ctx = aisleContext(getState(), { ...readLocalPrefs(), ...(getState().profile?.prefs || {}) }, list.id);
  await insertMany('list_items', fresh.map((text, k) => ({ list_id: list.id, text, section: guessAisle(text, ctx) || 'Pour les menus', detail: null, done: false, position: last + 1 + k })));
  toast(`${fresh.length} ingrédient${fresh.length > 1 ? 's' : ''} ajouté${fresh.length > 1 ? 's' : ''} à « ${list.name} ».`);
}

export default function Menus() {
  const allMeals = useStore((s) => s.meals);
  const me = useStore((s) => s.session?.user?.id);
  const shares = useStore((s) => s.shares);
  const collabOk = useStore((s) => s.collabAvailable);
  const prefs = usePrefs();
  const saved = prefs.menuWeeks || [];
  const cats = prefs.mealCategories || [];
  const incoming = useMemo(() => shares.filter((x) => x.kind === 'menu_week' && me && x.user_id === me), [shares, me]);
  const today = new Date();
  const [anchor, setAnchor] = useState(today);          // un jour de la semaine affichée
  const [sharing, setSharing] = useState(false);
  const wk = weekOf(anchor, saved, incoming);
  const owner = wk.owner || me;
  // Les repas de la semaine affichée : les miens, ou ceux de la personne qui la partage avec moi
  // + les repas d'un voyage partagé avec moi, pendant ses dates (menus du voyage)
  const trips = useStore((s) => s.trips);
  const tripRanges = useMemo(() => trips.filter((t) => me && t.user_id && t.user_id !== me).map((t) => ({ owner: t.user_id, a: t.start_date, b: t.end_date })), [trips, me]);
  const meals = useMemo(() => allMeals
    .filter((m) => !me || !m.user_id || m.user_id === owner || (owner === me && tripRanges.some((r) => r.owner === m.user_id && m.date >= r.a && m.date <= r.b)))
    .sort((x, y) => (x.user_id === owner ? 1 : 0) - (y.user_id === owner ? 1 : 0)), [allMeals, me, owner, tripRanges]);
  const ownerId = owner && owner !== me ? owner : null;
  const weekShares = shares.filter((x) => x.kind === 'menu_week' && (wk.share ? x.id === wk.share.id : x.owner_id === me && x.week_start === ymd(wk.start)));
  const people = wk.share ? [{ id: wk.share.owner_id, email: wk.share.owner_email }] : weekShares.map((x) => ({ id: x.user_id, email: x.email }));
  const days = Array.from({ length: 7 }, (_, i) => addDays(wk.start, i));
  const inWeek = (d) => days.some((x) => sameDay(x, d));
  const [selRaw, setSel] = useState(today);
  const sel = inWeek(selRaw) ? selRaw : (days.find((d) => sameDay(d, today)) || days[0]);
  const [editing, setEditing] = useState(null); // 'midi' | 'diner' | null
  const [sheet, setSheet] = useState(null);     // { type: 'place' | 'pick' | 'pool-edit' | 'pool-new' | 'week', … }
  const libres = wk.mode === 'libres';
  const pj = isPJ(prefs);
  const [composing, setComposing] = useState(null);   // Plein Jour : { meal?, date, slot }

  const byKey = useMemo(() => new Map(meals.map((m) => [`${m.date}|${m.slot}`, m])), [meals]);
  const get = (d, slot) => byKey.get(`${ymd(d)}|${slot}`);
  const others = days.filter((d) => d > sel && !sameDay(d, sel));
  const pool = meals.filter((m) => m.slot === POOL && m.date === ymd(wk.start));
  // Courses : tous les plats de la semaine (jours et menus libres)
  const weekMeals = [...days.flatMap((d) => SLOTS.map((s) => get(d, s.id)).filter(Boolean)), ...pool];
  const toPool = async (m) => { haptic(); await update('meals', m.id, { date: ymd(weekOf(parseYmd(m.date), saved, incoming).start), slot: POOL }); setEditing(null); };
  // Menus libres : les plats qu'on a quand même mis sur un jour
  const placedList = days.flatMap((d) => SLOTS.map((x) => get(d, x.id)).filter(Boolean).map((m) => ({ d, m })));
  const prepTotal = weekMeals.reduce((t, m) => t + (m.prep_minutes || 0), 0);

  function shiftWeek(k) {
    const next = weekOf(addDays(wk.start, 7 * k), saved, incoming);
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
        <button className="link" onClick={() => (pj ? setComposing({ date: wk.start, slot: POOL }) : setSheet({ type: 'pool-new' }))}>+ Ajouter</button>
      </div>
      <p className="muted small" style={{ margin: 0 }}>{libres ? 'Sans jour ni ordre : choisis selon ton envie et ton temps. Touche un plat pour le prévoir quand même un jour.' : 'Sans jour ni ordre : choisis selon ton envie du moment.'}</p>
      {sheet?.type === 'pool-new' && <MealForm date={wk.start} slot={POOL} ownerId={ownerId} onDone={() => setSheet(null)} />}
      {sheet?.type === 'pool-edit' && <MealForm key={sheet.meal.id} meal={sheet.meal} date={wk.start} slot={POOL} onDone={() => setSheet(null)} />}
      {pool.length > 0 ? (
        <>
          <div className="menu-pool">
            {shuffled(pool).map((m) => pj ? (
              <button key={m.id} className="mp-plate" onClick={() => setSheet({ type: 'place', meal: m })}>
                <Plate items={plateOf(m)} size={104} />
                <b>{m.title}</b>
                {mealMeta(m) && <span>{mealMeta(m)}</span>}
              </button>
            ) : (
              <button key={m.id} className="menu-pool-card" onClick={() => setSheet({ type: 'place', meal: m })}
                style={catColor(m.category, cats) ? { background: `linear-gradient(140deg, ${catColor(m.category, cats)}, color-mix(in oklab, ${catColor(m.category, cats)} 70%, #E4DDD3))`, color: inkFor(catColor(m.category, cats)), '--tile': catColor(m.category, cats) } : undefined}>
                <Grain />
                <b>{m.title}</b>
                {mealMeta(m) && <span>{mealMeta(m)}</span>}
              </button>
            ))}
          </div>
          {libres && pool.length > 1 && <button className="btn block" onClick={surprise}><Icon name="M4 7h3l10 10h3M4 17h3l3-3M14 10l3-3h3M17 4l3 3-3 3M17 14l3 3-3 3" size={18} />Une idée au hasard</button>}
        </>
      ) : sheet?.type !== 'pool-new' && (
        <button className="empty" style={{ background: 'transparent', width: '100%', cursor: 'pointer' }} onClick={() => (pj ? setComposing({ date: wk.start, slot: POOL }) : setSheet({ type: 'pool-new' }))}>
          Note ici les plats prévus cette semaine, sans leur donner de jour.
        </button>
      )}
    </section>
  );

  return (
    <main className="screen" style={{ gap: 14 }}>
      {/* En-tête simple : titre et trois actions ; dessous, la semaine (flèches) et son type */}
      <header className="between" style={{ flexWrap: 'wrap', rowGap: 8 }}>
        <h1 style={{ fontSize: 34 }}>Menus</h1>
        <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
          <RubriqueGear id="menus" />
          <button className={'ag-chip' + (people.length ? ' on' : '')} onClick={() => setSharing(true)}>
            {people.length ? <Faces people={people} size={20} /> : <Icon name={PEOPLE_ICON} size={16} />}{people.length ? 'Partagée' : 'Partager'}
          </button>
          <MorphButton className="ag-chip" onAction={() => sendToShopping(weekMeals)} done="Ajouté aux courses"><Icon name="cart" size={16} />Vers les courses</MorphButton>
        </div>
      </header>

      <div className="menu-week">
        <button className="icon-btn ghost" aria-label="Semaine précédente" onClick={() => shiftWeek(-1)}><Icon name="left" size={18} /></button>
        <button className="menu-week-mid" onClick={() => (wk.share ? setSharing(true) : setSheet({ type: 'week' }))} aria-label={`Semaine du ${longDay(wk.start)}, ${MODES[wk.mode].long.toLowerCase()} : régler`}>
          <b>{range}</b>
          <span>{MODES[wk.mode].long}{prepTotal ? ` · ≈ ${durationLabel(prepTotal)}` : ''}{wk.share ? ' · partagée avec toi' : ''}</span>
        </button>
        <button className="icon-btn ghost" aria-label="Semaine suivante" onClick={() => shiftWeek(1)}><Icon name="right" size={18} /></button>
      </div>

      {libres ? (
        <>
          {placedList.length > 0 && (
            <section className="stack" style={{ gap: 6 }} aria-label="Plats déjà prévus un jour">
              <h2>Déjà prévus</h2>
              {placedList.map(({ d, m }) => (
                <div key={m.id} className="placed-row">
                  {pj && <Plate items={plateOf(m)} size={48} />}
                  <span className="placed-day">{JOURS_COURT[d.getDay()]}. {d.getDate()}<span>{SLOTS.find((x) => x.id === m.slot).label}</span></span>
                  <span className="grow ellipsis">{m.title}</span>
                  <button className="link" onClick={() => toPool(m)}>Sans jour</button>
                </div>
              ))}
            </section>
          )}
          {poolSection}
        </>
      ) : (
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
            {pj && SLOTS.map((s) => {
              const m = get(sel, s.id);
              return (
                <div key={s.id} className={'mp-meal' + (m ? '' : ' is-empty')}>
                  <button type="button" className="mp-meal-main" onClick={() => setComposing({ meal: m, date: sel, slot: s.id })}
                    aria-label={m ? `${s.label} : ${m.title}. Modifier` : `${s.label} : composer l’assiette`}>
                    <Plate items={plateOf(m)} size={132} />
                    <span className="mp-meal-text">
                      <span className="caps">{s.label}{m?.category ? ` · ${m.category}` : ''}</span>
                      {m ? <b>{m.title}</b> : <b className="muted">Assiette vide</b>}
                      {m?.items?.length > 0 && m.title !== m.items.map((x) => x.n).join(' · ') && <span className="small mp-elems">{m.items.map((x) => x.n).join(' · ')}</span>}
                      {m ? (mealMeta(m) && <span className="muted small">{mealMeta(m)}</span>) : <span className="mp-add"><Icon name="plus" size={15} stroke={2.4} />Composer l’assiette</span>}
                    </span>
                  </button>
                  {!m && pool.length > 0 && <button type="button" className="btn sm mp-pick" onClick={() => setSheet({ type: 'pick', slot: s.id })}>Piocher dans la semaine · {pool.length}</button>}
                </div>
              );
            })}
            {!pj && SLOTS.map((s) => {
              const m = get(sel, s.id);
              if (editing === s.id) return <MealForm key={s.id + ymd(sel)} meal={m} date={sel} slot={s.id} ownerId={ownerId} onDone={() => setEditing(null)} onToPool={() => toPool(m)} />;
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
                  style={{ border: 'none', borderRadius: 22, padding: '14px 16px', textAlign: 'left', width: '100%',
                    ...(catColor(m.category, cats) ? { background: `linear-gradient(140deg, ${catColor(m.category, cats)}, color-mix(in oklab, ${catColor(m.category, cats)} 70%, #E4DDD3))`, color: inkFor(catColor(m.category, cats)), '--tile': catColor(m.category, cats) } : { background: s.bg, color: s.ink }) }}>
                  <Grain />
                  <span className="between" style={{ fontSize: 12, fontWeight: 600, letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    <span>{s.label}{m.category ? <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 600 }}> · {m.category}</span> : null}</span>
                    <span style={{ textTransform: 'none', letterSpacing: 0, fontWeight: 500, display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                      {m.servings ? <><Icon name={PERSON} size={13} stroke={2.2} />{m.servings}{m.prep_minutes || m.tags ? ' · ' : ''}</> : null}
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

        </>
      )}
      {sheet?.type === 'place' && (
        <PlaceMeal meal={sheet.meal} days={days} get={get} onClose={() => setSheet(null)} onEdit={() => (pj ? (setSheet(null), setComposing({ meal: sheet.meal, date: wk.start, slot: POOL })) : setSheet({ type: 'pool-edit', meal: sheet.meal }))} />
      )}
      {composing && (
        <MealComposer key={(composing.meal?.id || 'new') + ymd(composing.date) + composing.slot} meal={composing.meal} date={composing.date} slot={composing.slot} ownerId={ownerId}
          heading={composing.slot === POOL ? 'Plat de la semaine' : `${SLOTS.find((x) => x.id === composing.slot).label} · ${longDay(composing.date)}`}
          onDone={() => setComposing(null)} onToPool={composing.meal ? () => { toPool(composing.meal); setComposing(null); } : null} />
      )}
      {sheet?.type === 'pick' && <PickFromPool pool={pool} date={sel} slot={sheet.slot} onClose={() => setSheet(null)} />}
      {sharing && (
        <ShareSheet title="Partager la semaine" what={`la semaine du ${longDay(wk.start)}`} owner={!wk.share} available={collabOk}
          intro="Elle verra cette semaine de menus dans ses Menus et pourra ajouter, placer et modifier les plats."
          setupHint="Pour partager une semaine de menus, lance la migration 024_collaboration.sql dans Supabase (étape L du README)."
          ownerRef={wk.share ? { id: wk.share.owner_id, email: wk.share.owner_email } : null}
          people={wk.share ? [] : weekShares.map((x) => ({ id: x.user_id, email: x.email, key: x.id, share: x }))}
          onInvite={(email) => shareItem('menu_week', { week: ymd(wk.start), mode: wk.mode }, email)}
          onRemove={(m) => unshareItem(m.share.id)}
          onLeave={async () => { if (await unshareItem(wk.share.id)) setSharing(false); }}
          onClose={() => setSharing(false)} />
      )}
      {sheet?.type === 'week' && <WeekSheet wk={wk} saved={saved} meals={meals} onClose={() => setSheet(null)} onSaved={(d) => { setAnchor(d); setSel(d); }} />}
    </main>
  );
}
