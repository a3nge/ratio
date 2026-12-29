import { RubriqueGear } from '../components/RubriqueSettings.jsx';
import { ask } from '../lib/ask.js';
import { useLiveError, FieldError, checkEmail, checkCalUrl } from '../components/LiveError.jsx';
// Ratio — Ménage : le foyer, ses pièces, ses tâches récurrentes, qui les fait, et les échanges pour garder l'équilibre.
import { useMemo, useState, useRef } from 'react';
import { useStore, insert, update, remove, removeWhere, toast, houseInvite, setPrefs, getState, readLocalPrefs } from '../lib/store.js';
import { usePrefs } from '../lib/prefs.js';
import { go, href, back } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { inkFor, readableOnDark } from '../lib/colors.js';
import { paint, suggestStart } from '../lib/day.js';
import { ymd, parseYmd, addDays, mondayOf, JOURS_COURT, MOIS_COURT, cap, longDay } from '../lib/dates.js';
import {
  UNITS, todayIso, daysBetween, shiftIso, windowOf, stateOf, lateDays, assigneeOf, nextTurnOf, nextDue,
  occurrencesBetween, lastDoneOf, roomFreshness, planSwap, owed, myColors, everyLabel, WHOLE_HOUSE, PRODUCT_PROPS, SCENTS,
} from '../lib/menage.js';
import { Icon, BackButton, DragHandle, DateInput } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import ColorField from '../components/ColorField.jsx';
import { DayIcon, IconPicker } from '../components/DayParts.jsx';
import { useUserPhoto } from '../components/People.jsx';
import { useDragSort } from '../lib/dragSort.js';
import { GrainQuick } from '../components/GrainSettings.jsx';
import { NotifLink } from '../components/NotificationSettings.jsx';

const CHECK = 'M5 12l5 5L20 7';
const SWAP = 'M4 9h13l-3-3M20 15H7l3 3';
const PALETTE = 'M12 3a9 9 0 1 0 0 18c1.2 0 1.7-1 1.2-2-.6-1.2.2-2.5 1.6-2.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01';
const DURATIONS = [5, 10, 15, 20, 25, 30, 45, 60, 90];
const dur = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`);
const dayShort = (iso) => { const d = parseYmd(iso); return `${JOURS_COURT[d.getDay()].toLowerCase()}. ${d.getDate()}`; };
const dayLong = (iso, today = todayIso()) => {
  const n = daysBetween(today, iso);
  if (n === 0) return 'Aujourd’hui';
  if (n === 1) return 'Demain';
  if (n === -1) return 'Hier';
  const d = parseYmd(iso);
  return `${JOURS_COURT[d.getDay()]}. ${d.getDate()} ${MOIS_COURT[d.getMonth()]}`;
};

/* ---------- Données du foyer actif ---------- */
function useHouse() {
  const prefs = usePrefs();
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const households = useStore((s) => s.households);
  const allMembers = useStore((s) => s.house_members);
  const allRooms = useStore((s) => s.house_rooms);
  const allTasks = useStore((s) => s.house_tasks);
  const allDone = useStore((s) => s.house_done);
  const allSwaps = useStore((s) => s.house_swaps);
  const allProducts = useStore((s) => s.house_products);
  const productsOk = useStore((s) => s.productsAvailable);
  const scentOk = useStore((s) => s.scentAvailable);
  return useMemo(() => {
    const house = households.find((h) => h.id === prefs.menageHouse) || households[0] || null;
    const hid = house?.id;
    const members = allMembers.filter((m) => m.household_id === hid).sort((a, b) => a.position - b.position);
    const rooms = allRooms.filter((r) => r.household_id === hid).sort((a, b) => a.position - b.position);
    const tasks = allTasks.filter((t) => t.household_id === hid);
    const done = allDone.filter((x) => x.household_id === hid);
    const swaps = allSwaps.filter((x) => x.household_id === hid);
    const products = (allProducts || []).filter((x) => x.household_id === hid).sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    const mine = members.find((m) => m.user_id === me) || null;
    const C = myColors(prefs);
    const memberOf = (id) => members.find((m) => m.id === id) || null;
    // Pièces dans l'ordre du foyer, « Toute la maison » à la place choisie (dernière par défaut)
    const wp = Math.max(0, Math.min(rooms.length, Number.isInteger(house?.settings?.wholePos) ? house.settings.wholePos : rooms.length));
    const ordered = [...rooms.slice(0, wp), WHOLE_HOUSE, ...rooms.slice(wp)];
    return { house, households, members, rooms, ordered, tasks, done, swaps, products, productsOk, scentOk, mine, me, C, memberOf, prefs };
  }, [prefs, me, households, allMembers, allRooms, allTasks, allDone, allSwaps, allProducts, productsOk, scentOk]);
}

/* ---------- Petits éléments ---------- */
function MemberFace({ member, color, size }) {
  const photo = useUserPhoto(member.user_id);
  return (
    <span className={'mn-bubble' + (photo ? ' has-photo' : '')} title={member.name} style={{ width: size, height: size, fontSize: size * 0.44, background: photo ? undefined : paint(color, 'grain', 'face'), color: inkFor(color) }}>
      {photo ? <img src={photo} alt="" /> : member.name.trim().charAt(0).toUpperCase()}
    </span>
  );
}
function Bubble({ member, color, size = 26 }) {
  if (!member) return <span className="mn-bubble" style={{ width: size, height: size, background: '#2E2829', color: '#F3EEE8' }} title="Le premier libre">?</span>;
  return <MemberFace member={member} color={color} size={size} />;
}
function TaskPill({ t, color, faded, small }) {
  return (
    <span className={'mn-pill' + (small ? ' sm' : '')} style={{ background: paint(color, 'grain'), opacity: faded ? 0.5 : 1 }}>
      <DayIcon icon={t.icon} color={inkFor(color)} size={small ? 18 : 22} fallback={t.title} />
    </span>
  );
}
function Tabs({ tab }) {
  const items = [['aujourdhui', 'Aujourd’hui'], ['semaine', 'Semaine'], ['pieces', 'Pièces']];
  return (
    <div className="segmented light" role="tablist" aria-label="Vues du ménage">
      {items.map(([id, label]) => (
        <button key={id} role="tab" aria-selected={tab === id} onClick={() => { haptic(); go('/menage' + (id === 'aujourdhui' ? '' : '?vue=' + id), { replace: true }); }}>{label}</button>
      ))}
    </div>
  );
}

/* ---------- Créer son foyer ---------- */
function Setup() {
  const [name, setName] = useState('');
  const ok = useStore((s) => s.menageAvailable);
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const profile = useStore((s) => s.profile);
  async function create(e) {
    e.preventDefault();
    haptic('success');
    const h = await insert('households', { name: name.trim() || 'Mon foyer', owner_id: me, settings: { auto: true, tolerance: 5 } });
    await insert('house_members', { household_id: h.id, user_id: me, name: profile?.display_name?.trim() || 'Moi', color: profile?.color || '#FCCCDC', prefs: [], position: 0 });
    const rooms = [['Cuisine', 'ph:cooking-pot-fill', '#F5CF8B'], ['Salon', 'ph:couch-fill', '#F4A28C'], ['Salle de bain', 'ph:bathtub-fill', '#8BC2EC'], ['Chambre', 'ph:bed-fill', '#D2B6F1']];
    for (const [i, [n, icon, color]] of rooms.entries()) await insert('house_rooms', { household_id: h.id, name: n, icon, color, position: i });
    setPrefs({ menageHouse: h.id });
  }
  return (
    <main className="screen" style={{ gap: 16 }}>
      <header className="between"><h1 style={{ fontSize: 34 }}>Ménage</h1></header>
      {!ok ? (
        <p className="banner">Pour utiliser le ménage, lance la migration <b>029_menage.sql</b> dans Supabase (étape Q du README).</p>
      ) : (
        <form className="card stack" style={{ gap: 12 }} onSubmit={create}>
          <b style={{ fontFamily: 'var(--display)', fontSize: 22 }}>Crée ton foyer</b>
          <p className="muted small" style={{ margin: 0 }}>Tu pourras ensuite y inviter des personnes qui ont Ratio, ou ajouter des personnes sans compte. Si quelqu’un t’invite dans son foyer, il apparaîtra ici tout seul.</p>
          <label className="field"><span className="field-label">Nom du foyer</span>
            <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Appart, Maison…" /></label>
          <div className="q-foot"><button className="btn primary block q-main" type="submit">Créer le foyer</button></div>
        </form>
      )}
    </main>
  );
}

/* ---------- Écran principal ---------- */
export default function Menage({ query }) {
  const H = useHouse();
  const [sheet, setSheet] = useState(null);
  if (!H.house) return <Setup />;
  const tab = query.vue === 'semaine' ? 'semaine' : query.vue === 'pieces' ? 'pieces' : 'aujourdhui';
  return (
    <main className="screen menage" style={{ gap: 14 }}>
      <header className="between">
        <h1 style={{ fontSize: 34 }}>Ménage</h1>
        <div className="row" style={{ gap: 8 }}>
          <a className="mn-faces" href={href('/menage/foyer')} aria-label="Le foyer">
            {H.members.slice(0, 3).map((m) => <Bubble key={m.id} member={m} color={H.C.member(m)} size={30} />)}
          </a>
          <a className="ag-chip" href={href('/menage/couleurs')}><Icon name={PALETTE} size={16} />Couleurs</a>
          <RubriqueGear id="menage" />
          <button className="q-fab" onClick={() => setSheet({ type: 'task' })}><Icon name="plus" size={20} stroke={2.4} />Tâche</button>
        </div>
      </header>
      <Tabs tab={tab} />
      {tab === 'aujourdhui' && <Today H={H} onCheck={(t) => setSheet({ type: 'who', task: t })} onOpen={(t) => setSheet({ type: 'task', task: t })} />}
      {tab === 'semaine' && <Week H={H} onOpen={(t) => setSheet({ type: 'task', task: t })} />}
      {tab === 'pieces' && <Rooms H={H} onAdd={() => setSheet({ type: 'room' })} />}
      {sheet?.type === 'task' && <TaskSheet H={H} task={sheet.task} roomId={sheet.roomId} onClose={() => setSheet(null)} />}
      {sheet?.type === 'who' && <WhoSheet H={H} task={sheet.task} onClose={() => setSheet(null)} />}
      {sheet?.type === 'room' && <RoomSheet H={H} onClose={() => setSheet(null)} />}
    </main>
  );
}

/* ---------- Échange pour l'équilibre : une ligne discrète, à déplier ---------- */
function SwapNote({ H }) {
  const [open, setOpen] = useState(false);
  const [edit, setEdit] = useState(null);
  const since = new Date(Date.now() - 4 * 86400000).toISOString();
  const swaps = H.swaps.filter((s) => s.created_at >= since && H.mine && (s.helper === H.mine.id || s.debtor === H.mine.id)).sort((a, b) => (a.created_at < b.created_at ? 1 : -1));
  if (!swaps.length) return null;
  const s = swaps[0];
  const iOwe = s.debtor === H.mine.id;
  const other = H.memberOf(iOwe ? s.helper : s.debtor);
  const names = (s.items || []).map((x) => x.title);
  const list = names.length > 1 ? names.slice(0, -1).join(', ') + ' et ' + names.at(-1) : names[0];
  const done = H.done.find((d) => d.id === s.done_id);
  const doneTask = done && H.tasks.find((t) => t.id === done.task_id);
  const c = H.C.swap;
  const summary = names.length ? (iOwe ? `${list} passe${names.length > 1 ? 'nt' : ''} chez toi` : `${other?.name || 'L’autre'} prend ${list}`) : (iOwe ? `tu rends ${dur(s.remaining)} au prochain échange` : `${dur(s.remaining)} à te rendre au prochain échange`);
  return (
    <div className="mn-swap" style={{ '--c': c }}>
      <button className="mn-swap-head" aria-expanded={open} onClick={() => { haptic(); setOpen(!open); }}>
        <Icon name={SWAP} size={17} stroke={2.2} />
        <span className="grow"><b>Petit échange</b><span className="muted"> · {summary}</span></span>
        <Icon name="M6 9l6 6 6-6" size={16} stroke={2.2} />
      </button>
      {open && (
        <div className="mn-swap-body">
          <p>
            {iOwe
              ? `${other?.name || 'Quelqu’un'} s’est occupé·e de ${doneTask ? '« ' + doneTask.title + ' »' : 'une de tes tâches'} (${dur(s.minutes)}). Pour garder l’équilibre, ${names.length ? `tu prends ${list}` : 'tu lui rendras ce temps au prochain échange'}${s.remaining && names.length ? `, et il restera ${dur(s.remaining)} à rendre plus tard` : ''}. C’est déjà dans ta semaine.`
              : `Tu t’es occupé·e de ${doneTask ? '« ' + doneTask.title + ' »' : 'une de ses tâches'} à la place de ${other?.name || 'quelqu’un'} (${dur(s.minutes)}). En retour, ${names.length ? `${other?.name || 'cette personne'} prend ${list}` : `${dur(s.remaining)} te seront rendues au prochain échange`}.`}
          </p>
          <div className="row" style={{ gap: 8, alignItems: 'center' }}>
            <button className="btn sm" onClick={() => setEdit(s)}>Proposer un autre échange</button>
            <span className="muted small" style={{ whiteSpace: 'nowrap' }}>Accepté d’office</span>
          </div>
        </div>
      )}
      {edit && <SwapEditSheet H={H} swap={edit} onClose={() => setEdit(null)} />}
    </div>
  );
}

/** Choisir d'autres tâches pour rendre le temps */
function SwapEditSheet({ H, swap, onClose }) {
  const today = todayIso();
  const pool = H.tasks.filter((t) => t.due && t.due >= today && t.due <= shiftIso(today, 28) && (assigneeOf(t) === swap.helper || (swap.items || []).some((x) => x.task_id === t.id)))
    .sort((a, b) => (a.due < b.due ? -1 : 1));
  const [picked, setPicked] = useState(() => new Set((swap.items || []).map((x) => x.task_id)));
  const total = pool.filter((t) => picked.has(t.id)).reduce((s, t) => s + (Number(t.duration) || 0), 0);
  function save() {
    haptic('success');
    for (const x of swap.items || []) if (!picked.has(x.task_id)) { const t = H.tasks.find((y) => y.id === x.task_id); if (t?.next_assignee === swap.debtor) update('house_tasks', t.id, { next_assignee: null }); }
    const items = pool.filter((t) => picked.has(t.id)).map((t) => ({ task_id: t.id, title: t.title, due: t.due, minutes: Number(t.duration) || 0 }));
    for (const x of items) update('house_tasks', x.task_id, { next_assignee: swap.debtor });
    update('house_swaps', swap.id, { items, remaining: Math.max(0, swap.minutes - total) });
    toast('Échange modifié.');
    onClose();
  }
  return (
    <Sheet title="Autre échange" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Rendre {dur(swap.minutes)}</b><span />
        </div>
        <p className="muted small" style={{ margin: 0 }}>Coche les tâches de {H.memberOf(swap.helper)?.name || 'l’autre'} que {H.memberOf(swap.debtor)?.name === H.mine?.name ? 'tu prends' : (H.memberOf(swap.debtor)?.name || 'l’autre') + ' prend'} à la place. Choisi : {dur(total)}.</p>
        <div className="card-rows">
          {pool.map((t) => (
            <label key={t.id} className="form-row">
              <span className="row" style={{ gap: 10 }}><TaskPill t={t} color={H.C.task(t)} small /><span><b>{t.title}</b><span className="muted small" style={{ display: 'block' }}>{dayLong(t.due)} · {dur(t.duration)}</span></span></span>
              <input type="checkbox" checked={picked.has(t.id)} onChange={() => { const n = new Set(picked); if (n.has(t.id)) n.delete(t.id); else n.add(t.id); setPicked(n); }} style={{ width: 22, height: 22, accentColor: 'var(--pink)' }} />
            </label>
          ))}
          {!pool.length && <p className="muted small" style={{ padding: 12, margin: 0 }}>Aucune tâche à échanger dans les 4 semaines.</p>}
        </div>
      
        <div className="q-foot"><button onClick={save} className="btn primary q-main">Enregistrer</button></div>
      </div>
    </Sheet>
  );
}

/* ---------- Aujourd'hui ---------- */
function TaskLine({ H, t, onCheck, onOpen, done, meta, late }) {
  const color = H.C.task(t);
  const who = done ? H.memberOf(done.member_id) : H.memberOf(assigneeOf(t));
  return (
    <div className={'mn-item' + (done ? ' done' : '')}>
      <button className="mn-item-main" onClick={() => onOpen(t)}>
        <TaskPill t={t} color={color} faded={!!done} />
        <span className="grow" style={{ minWidth: 0 }}>
          <b className="mn-title">{t.title}</b>
          <span className="mn-meta" style={late ? { color: H.C.late, fontWeight: 600 } : undefined}>{meta}</span>
        </span>
      </button>
      {done && !done.member_id ? <span className="mn-bubble" style={{ width: 26, height: 26, background: '#2E2829', color: '#F3EEE8', fontSize: 10 }} title="À plusieurs">+</span> : <Bubble member={who} color={H.C.member(who)} />}
      {done ? (
        <button className="mn-ring on" aria-label={`Décocher « ${t.title} »`} onClick={() => undoDone(H, done)}><Icon name={CHECK} size={16} stroke={2.8} /></button>
      ) : (
        <button className="mn-ring" style={late ? { borderColor: H.C.late } : undefined} aria-label={`Cocher « ${t.title} »`} onClick={() => onCheck(t)} />
      )}
    </div>
  );
}

function Today({ H, onCheck, onOpen }) {
  const today = todayIso();
  const room = (t) => H.rooms.find((r) => r.id === t.room_id)?.name;
  const metaOf = (t) => [room(t), dur(t.duration)].filter(Boolean).join(' · ');
  const late = H.tasks.filter((t) => stateOf(t, today) === 'retard').sort((a, b) => (a.due < b.due ? -1 : 1));
  const day = H.tasks.filter((t) => stateOf(t, today) === 'jour').sort((a, b) => (a.due < b.due ? -1 : 1));
  const possible = H.tasks.filter((t) => stateOf(t, today) === 'possible').sort((a, b) => (a.due < b.due ? -1 : 1));
  const doneToday = H.done.filter((d) => d.done_at.slice(0, 10) === today || ymd(new Date(d.done_at)) === today)
    .map((d) => ({ d, t: H.tasks.find((t) => t.id === d.task_id) })).filter((x) => x.t);
  const load = new Map();
  for (const t of [...late, ...day]) { const a = assigneeOf(t); if (a) load.set(a, (load.get(a) || 0) + (Number(t.duration) || 0)); }
  const loadLine = H.members.filter((m) => load.get(m.id)).map((m) => `${m.id === H.mine?.id ? 'Toi' : m.name} ${dur(load.get(m.id))}`).join(' · ');
  const d = parseYmd(today);
  return (
    <div className="mn-today">
      <div className="mn-today-top">
      <SwapNote H={H} />
      {late.length > 0 && (
        <section className="mn-late" style={{ '--c': H.C.late }}>
          <span className="caps" style={{ color: readableOnDark(H.C.late, '#1F1B1C') }}>En retard</span>
          {late.map((t) => <TaskLine key={t.id} H={H} t={t} onCheck={onCheck} onOpen={onOpen} late
            meta={`Depuis ${lateDays(t, today)} jour${lateDays(t, today) > 1 ? 's' : ''} · ${dur(t.duration)}`} />)}
        </section>
      )}
      </div>
      <div className="mn-today-main">
      <div className="between" style={{ alignItems: 'baseline' }}>
        <span className="caps">Aujourd’hui · {JOURS_COURT[d.getDay()].toLowerCase()}. {d.getDate()}</span>
        {loadLine && <span className="muted small">{loadLine}</span>}
      </div>
      <section className="mn-rail">
        {day.map((t) => <TaskLine key={t.id} H={H} t={t} onCheck={onCheck} onOpen={onOpen} meta={(t.due < today ? `Prévue ${dayLong(t.due).toLowerCase()} · ` : '') + metaOf(t)} />)}
        {doneToday.map(({ d: x, t }) => <TaskLine key={x.id} H={H} t={t} done={x} onCheck={onCheck} onOpen={onOpen}
          meta={`Fait${x.member_id && x.member_id !== H.mine?.id ? ' par ' + (H.memberOf(x.member_id)?.name || '…') : ''} à ${new Date(x.done_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }).replace(':', ' h ')}`} />)}
        {!day.length && !doneToday.length && <p className="empty">Rien de prévu aujourd’hui.</p>}
      </section>
      </div>
      <div className="mn-today-bottom">
      {possible.length > 0 && (
        <>
          <span className="caps">Possible dès aujourd’hui</span>
          <section className="mn-rail soft">
            {possible.map((t) => <TaskLine key={t.id} H={H} t={t} onCheck={onCheck} onOpen={onOpen} meta={`Prévue ${dayLong(t.due).toLowerCase()} · ${dur(t.duration)}`} />)}
          </section>
        </>
      )}
      {!H.tasks.length && <p className="empty">Aucune tâche pour l’instant. Touche + pour en créer, ou ouvre une pièce.</p>}
      </div>
    </div>
  );
}

/* ---------- Cocher : qui l'a fait ? Et l'échange qui en découle ---------- */
function WhoSheet({ H, task, onClose }) {
  const planned = assigneeOf(task);
  const [who, setWho] = useState(H.mine?.id || planned || '');
  const tolerance = Number(H.house.settings?.tolerance ?? 5);
  const auto = H.house.settings?.auto !== false;
  const minutes = Number(task.duration) || 0;
  const swap = useMemo(() => {
    if (!auto || !planned || !who || who === '*' || who === planned) return null;
    // Ce que le prévu devait déjà au faiseur, ou l'inverse, s'ajoute
    const net = minutes + owed(H.swaps, who, planned);
    if (net <= 0) return { net, items: [], covered: 0, remaining: 0, helper: who, debtor: planned, settled: true };
    return { net, helper: who, debtor: planned, ...planSwap({ minutes: net, helper: who, debtor: planned, tasks: H.tasks, members: H.members, tolerance, exclude: task.id }) };
  }, [auto, planned, who, minutes, H.swaps, H.tasks, H.members, tolerance, task.id]);
  const c = H.C.task(task);
  const plannedM = H.memberOf(planned);

  async function validate() {
    haptic('success');
    await markDone(H, task, who === '*' ? null : who, swap);
    onClose();
  }
  const name = (id) => (id === H.mine?.id ? 'toi' : H.memberOf(id)?.name || '…');
  return (
    <Sheet title="Qui l’a fait ?" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="row" style={{ gap: 12 }}>
          <TaskPill t={task} color={c} />
          <div><b style={{ fontFamily: 'var(--display)', fontSize: 21 }}>{task.title}</b>
            <div className="muted small">{plannedM ? `Prévue pour ${name(planned)}` : 'Pour le premier libre'} · {dur(minutes)}</div></div>
        </div>
        <div className="mn-who" role="radiogroup" aria-label="Qui l’a fait">
          {H.members.map((m) => (
            <button key={m.id} role="radio" aria-checked={who === m.id} onClick={() => { haptic(); setWho(m.id); }}>
              <Bubble member={m} color={H.C.member(m)} size={42} /><span>{m.id === H.mine?.id ? 'Toi' : m.name}</span>
            </button>
          ))}
          <button role="radio" aria-checked={who === '*'} onClick={() => { haptic(); setWho('*'); }}>
            <span className="mn-bubble" style={{ width: 42, height: 42, background: '#2E2829', color: '#F3EEE8' }}><Icon name="M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5" size={20} /></span><span>À plusieurs</span>
          </button>
        </div>
        {swap && (
          <div className="mn-swap open" style={{ '--c': H.C.swap }}>
            <div className="mn-swap-head static"><Icon name={SWAP} size={17} stroke={2.2} /><b>Échange pour l’équilibre</b></div>
            <div className="mn-swap-body">
              {swap.settled ? (
                <p>{cap(name(who))} rattrape ainsi le temps que {name(planned)} avait déjà donné. Pas d’échange à faire.</p>
              ) : (
                <>
                  <p>{cap(name(who))} donne {dur(minutes)} à la place de {name(planned)}{swap.net !== minutes ? ` (${dur(swap.net)} avec le reste d’un échange précédent)` : ''}. {cap(name(planned))} rend le même temps, au plus tôt{swap.items.length ? ', avec :' : '.'}</p>
                  {swap.items.map((x) => (
                    <div key={x.task.id} className="mn-swap-item"><TaskPill t={x.task} color={H.C.task(x.task)} small /><span className="grow"><b>{x.task.title}</b><span className="muted small" style={{ display: 'block' }}>{dayLong(x.due)}</span></span><b className="small">{dur(x.minutes)}</b></div>
                  ))}
                  {swap.remaining > 0 && <div className="between small muted"><span>Reste à rendre</span><b style={{ color: 'var(--text)' }}>{dur(swap.remaining)}, au prochain échange</b></div>}
                </>
              )}
            </div>
          </div>
        )}
        {swap && !swap.settled && <span className="muted small" style={{ marginTop: -6 }}>Vous verrez tous les deux cet échange dans Aujourd’hui.</span>}
        <div className="row" style={{ gap: 8 }}>
          <button className="btn grow" onClick={onClose}>Annuler</button>
          <button className="btn primary grow" style={{ flex: 2 }} onClick={validate}>Valider</button>
        </div>
      </div>
    </Sheet>
  );
}

/** Crée une activité de la Journée reliée à cette tâche, le jour où elle est prévue (ou aujourd'hui) */
async function placeInDay(task, color) {
  const st = getState();
  const today = todayIso();
  const date = task.due && task.due > today ? task.due : today;
  const dayTasks = st.day_tasks.filter((x) => x.date === date);
  const row = { date, start: suggestStart(dayTasks, date), duration: Number(task.duration) || 15, title: task.title, color: color || task.color, texture: 'grain', icon: task.icon || null, done: false, people: [], subtasks: [] };
  if (st.dayHouseAvailable) row.house_task_ids = [task.id];
  await insert('day_tasks', row);
  haptic('success');
  toast(`« ${task.title} » est dans ta Journée ${date === today ? 'd’aujourd’hui' : 'du ' + new Date(date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })} à ${row.start}.`);
}

/** Marquer une tâche comme faite : historique, prochaine date, tour suivant, échange */
async function markDone(H, task, memberId, swap) {
  const today = todayIso();
  const planned = assigneeOf(task);
  const row = await insert('house_done', { household_id: task.household_id, task_id: task.id, member_id: memberId, assigned: planned, due: task.due, minutes: Number(task.duration) || 0, done_at: new Date().toISOString() });
  update('house_tasks', task.id, { due: nextDue(task, today), next_assignee: null, turn: task.mode === 'tour' ? (task.turn || 0) + 1 : task.turn || 0 });
  if (swap && !swap.settled) {
    // Les restes des échanges entre ces deux personnes sont repris dans celui-ci
    for (const s of H.swaps) if (s.remaining && ((s.helper === swap.helper && s.debtor === swap.debtor) || (s.helper === swap.debtor && s.debtor === swap.helper))) update('house_swaps', s.id, { remaining: 0 });
    for (const x of swap.items) update('house_tasks', x.task.id, { next_assignee: swap.debtor });
    insert('house_swaps', { household_id: task.household_id, helper: swap.helper, debtor: swap.debtor, minutes: swap.net, remaining: swap.remaining, done_id: row.id,
      items: swap.items.map((x) => ({ task_id: x.task.id, title: x.task.title, due: x.due, minutes: x.minutes })) });
    toast(`Fait. ${H.memberOf(swap.debtor)?.name || 'L’autre'} rend le temps avec ${swap.items.length ? swap.items.map((x) => x.task.title).join(' et ') : 'un prochain échange'}.`);
  } else if (swap?.settled) {
    for (const s of H.swaps) if (s.remaining && s.helper === swap.debtor && s.debtor === swap.helper) update('house_swaps', s.id, { remaining: 0 });
    toast('Fait, et l’équilibre est rattrapé.');
  } else toast(`« ${task.title} » : fait.`);
}
/** Décocher : on revient à la date prévue et on annule l'échange qui en découlait */
function undoDone(H, done) {
  haptic();
  const t = H.tasks.find((x) => x.id === done.task_id);
  if (t) update('house_tasks', t.id, { due: done.due || t.due, turn: t.mode === 'tour' ? Math.max(0, (t.turn || 0) - 1) : t.turn || 0 });
  const s = H.swaps.find((x) => x.done_id === done.id);
  if (s) {
    for (const x of s.items || []) { const tt = H.tasks.find((y) => y.id === x.task_id); if (tt?.next_assignee === s.debtor) update('house_tasks', tt.id, { next_assignee: null }); }
    remove('house_swaps', s.id);
  }
  remove('house_done', done.id);
}

/* ---------- Semaine : ses propres tâches, présentées comme l'agenda ---------- */
function Week({ H, onOpen }) {
  const [start, setStart] = useState(() => mondayOf(new Date()));
  const today = todayIso();
  const days = Array.from({ length: 7 }, (_, i) => ymd(addDays(start, i)));
  const meId = H.mine?.id;
  const mineTasks = H.tasks.filter((t) => meId && assigneeOf(t) === meId);
  const byDay = new Map(days.map((d) => [d, []]));
  let total = 0;
  for (const t of mineTasks) {
    if (stateOf(t, today) === 'retard' && byDay.has(today)) { byDay.get(today).push({ t, late: true }); total += Number(t.duration) || 0; continue; }
    for (const d of occurrencesBetween(t, days[0], days[6])) {
      // Les fois suivantes ne sont pour soi que si la tâche nous est attribuée tout le temps
      // (tour de rôle ou échange : seulement la prochaine fois)
      if (d !== t.due && !(t.mode === 'membre' && t.assignee === meId && !t.next_assignee)) continue;
      byDay.get(d).push({ t }); total += Number(t.duration) || 0;
    }
  }
  for (const x of H.done) {
    const d = ymd(new Date(x.done_at));
    if (x.member_id === meId && byDay.has(d)) { const t = H.tasks.find((y) => y.id === x.task_id); if (t) byDay.get(d).push({ t, done: true }); }
  }
  const s6 = parseYmd(days[6]);
  const heading = `${start.getDate()}${start.getMonth() !== s6.getMonth() ? ' ' + MOIS_COURT[start.getMonth()] : ''} – ${s6.getDate()} ${MOIS_COURT[s6.getMonth()]}`;
  const count = [...byDay.values()].reduce((s, l) => s + l.filter((x) => !x.done).length, 0);
  return (
    <>
      <div className="between">
        <div><b style={{ fontFamily: 'var(--display)', fontSize: 21 }}>{heading}</b><div className="muted small">Ta semaine · {dur(total)} · {count} tâche{count > 1 ? 's' : ''}</div></div>
        <div className="row" style={{ gap: 6 }}>
          <button className="icon-btn ghost" aria-label="Semaine précédente" onClick={() => setStart(addDays(start, -7))}><Icon name="back" size={18} /></button>
          <button className="icon-btn ghost" aria-label="Semaine suivante" onClick={() => setStart(addDays(start, 7))}><Icon name="right" size={18} /></button>
        </div>
      </div>
      <section className="stack week-stack mn-week" style={{ gap: 1 }} aria-label={'Semaine du ' + heading}>
        {days.map((d) => {
          const dd = parseYmd(d);
          const list = byDay.get(d);
          return (
            <div key={d} className="week-row">
              <span className={'day' + (d === today ? ' today' : '')}><span>{JOURS_COURT[dd.getDay()]}</span><b>{dd.getDate()}</b></span>
              <span className="items wrap">
                {list.map(({ t, late, done }, i) => {
                  const c = late ? H.C.late : H.C.task(t);
                  return (
                    <button key={t.id + i} className={'zone-w' + (done ? ' done' : '')} style={{ '--c': c }} onClick={() => onOpen(t)}>
                      <b>{dur(t.duration)}{late ? ' · en retard' : ''}</b><span>{t.title}</span>
                    </button>
                  );
                })}
                {!list.length && <span className="none">Rien pour toi</span>}
              </span>
            </div>
          );
        })}
      </section>
      <p className="muted small" style={{ margin: 0 }}>Seulement tes tâches. Celles des autres sont dans Aujourd’hui et dans chaque pièce.</p>
    </>
  );
}

/* ---------- Pièces ---------- */
function Rooms({ H, onAdd }) {
  const today = todayIso();
  const [sorting, setSorting] = useState(false);
  return (
    <>
      {H.rooms.length > 0 && (
        <div className="between" style={{ marginBottom: -4 }}>
          <span className="caps">{H.rooms.length + 1} pièces</span>
          <button className="link" onClick={() => setSorting(true)}><Icon name="M7 4v16M4 7l3-3 3 3M17 20V4M14 17l3 3 3-3" size={16} /> Réorganiser</button>
        </div>
      )}
      {sorting && <RoomsOrder H={H} onClose={() => setSorting(false)} />}
      <div className="mn-rooms">
        {H.ordered.map((r) => {
          if (r.id === WHOLE_HOUSE.id) return <WholeHouseCard key="maison" H={H} today={today} />;
          const c = H.C.room(r);
          const f = roomFreshness(r.id, H.tasks, H.done, today);
          const late = H.tasks.some((t) => t.room_id === r.id && stateOf(t, today) === 'retard');
          const ink = inkFor(c);
          return (
            <a key={r.id} className="mn-room" href={href('/menage/piece/' + r.id)} style={{ background: paint(c, 'grain'), color: ink, '--tile': c }}>
              {late && <span className="mn-flag" style={{ color: H.C.late }}>En retard</span>}
              <DayIcon icon={r.icon} color={ink} size={28} fallback={r.name} />
              <span className="stack" style={{ gap: 8 }}>
                <b>{r.name}</b>
                <span className="mn-bar" style={{ background: ink === '#FFFFFF' ? 'rgba(255,255,255,.25)' : 'rgba(26,18,20,.18)' }}><i style={{ width: `${Math.round(f * 100)}%`, background: ink }} /></span>
              </span>
            </a>
          );
        })}
      </div>
      <p className="muted small" style={{ margin: 0 }}>La barre se vide au fil des jours et se remplit quand les tâches de la pièce sont faites.</p>
      <button className="btn dashed block" onClick={onAdd}>+ Ajouter une pièce</button>
      <a className="mn-products-link" href={href('/menage/produits')}>
        <span className="row">
          {H.products.slice(0, 4).map((p) => <span key={p.id} className="mn-pill sm" style={{ background: paint(H.C.product(p), 'grain'), marginRight: -8, boxShadow: '0 0 0 2px var(--surface)' }}><DayIcon icon={p.icon} color={inkFor(H.C.product(p))} size={16} fallback={p.name} /></span>)}
          {!H.products.length && <span className="mn-pill sm" style={{ background: 'var(--surface-2)' }}><Icon name="M9 3h6v4l2 3v11H7V10l2-3z" size={18} /></span>}
        </span>
        <span className="grow" style={{ marginLeft: 14 }}><b>Produits d’entretien</b><span className="muted small" style={{ display: 'block' }}>{H.products.length ? `${H.products.length} produit${H.products.length > 1 ? 's' : ''}` : 'Ajoute tes produits et relie-les aux tâches'}</span></span>
        <Icon name="right" size={18} />
      </a>
    </>
  );
}

/** Carte « Toute la maison » : les tâches sans pièce */
function WholeHouseCard({ H, today }) {
  const r = WHOLE_HOUSE;
  const c = H.C.room(r);
  const ink = inkFor(c);
  const list = H.tasks.filter((t) => !t.room_id);
  const f = list.length ? list.reduce((s, t) => s + roomFreshness('__', [{ ...t, room_id: '__' }], H.done, today), 0) / list.length : 1;
  const late = list.some((t) => stateOf(t, today) === 'retard');
  return (
    <a className="mn-room" href={href('/menage/piece/maison')} style={{ background: paint(c, 'grain'), color: ink, '--tile': c }}>
      {late && <span className="mn-flag" style={{ color: H.C.late }}>En retard</span>}
      <DayIcon icon={r.icon} color={ink} size={28} fallback={r.name} />
      <span className="stack" style={{ gap: 8 }}>
        <b>{r.name}</b>
        <span className="mn-bar" style={{ background: ink === '#FFFFFF' ? 'rgba(255,255,255,.25)' : 'rgba(26,18,20,.18)' }}><i style={{ width: `${Math.round(f * 100)}%`, background: ink }} /></span>
      </span>
    </a>
  );
}

/** Ranger les pièces : on fait glisser ≡ ; l'ordre est le même pour tout le foyer */
function RoomsOrder({ H, onClose }) {
  const listRef = useRef(null);
  const dnd = useDragSort((ids) => {
    const rest = ids.filter((id) => id !== WHOLE_HOUSE.id);
    rest.forEach((id, i) => update('house_rooms', id, { position: i }));
    update('households', H.house.id, { settings: { ...(H.house.settings || {}), wholePos: ids.indexOf(WHOLE_HOUSE.id) } });
  });
  return (
    <Sheet title="Réorganiser les pièces" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="between"><span style={{ width: 60 }} /><b>Réorganiser les pièces</b><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button></div>
        <p className="muted small" style={{ margin: 0 }}>Fais glisser ≡ pour changer l’ordre. Il est le même pour tout le foyer.</p>
        <div className="card-rows" ref={listRef}>
          {H.ordered.map((r) => {
            const c = H.C.room(r);
            return (
              <div key={r.id} data-id={r.id} className="drag-row item-row">
                <span className="mn-pill sm" style={{ background: paint(c, 'grain') }}><DayIcon icon={r.icon} color={inkFor(c)} size={18} fallback={r.name} /></span>
                <span className="grow">{r.name}</span>
                <DragHandle dnd={dnd} id={r.id} box={() => listRef.current} label={`${r.name}`} />
              </div>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}

function RoomSheet({ H, room, onClose }) {
  const [name, setName] = useState(room?.name || '');
  const [icon, setIcon] = useState(room?.icon || null);
  const [color, setColor] = useState(room ? H.C.room(room) : '#F5CF8B');
  const [picker, setPicker] = useState(false);
  function save(e) {
    e.preventDefault();
    if (!name.trim()) return;
    haptic('success');
    if (room) {
      update('house_rooms', room.id, { name: name.trim(), icon });
      if (color !== H.C.room(room)) setColorPref('room', room.id, color);
    } else insert('house_rooms', { household_id: H.house.id, name: name.trim(), icon, color, position: H.rooms.length });
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer la pièce « ${room.name} » ? Ses tâches restent, sans pièce.`)) return;
    remove('house_rooms', room.id);
    back('/menage?vue=pieces');
    onClose();
  }
  return (
    <Sheet title={room ? 'Modifier la pièce' : 'Nouvelle pièce'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="row" style={{ gap: 12 }}>
          <button type="button" className="mn-pill" style={{ background: paint(color, 'grain'), width: 56, height: 56, borderRadius: 18, border: 'none' }} onClick={() => setPicker(true)} aria-label="Choisir une icône">
            <DayIcon icon={icon} color={inkFor(color)} size={28} fallback={name || 'P'} />
          </button>
          <label className="field grow"><span className="field-label">Nom</span><input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Cuisine, Bureau…" autoFocus={!room} /></label>
        </div>
        <ColorField label={room ? 'Couleur (chez toi)' : 'Couleur'} value={color} onChange={setColor} />
        <div className="q-foot"><button className="btn primary block q-main" type="submit">{room ? 'Enregistrer' : 'Ajouter la pièce'}</button></div>
        {room && <button type="button" className="btn danger block" onClick={del}>Supprimer la pièce</button>}
      </form>
      {picker && <IconPicker value={icon} color={color} onPick={setIcon} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}

/** Une pièce : ses tâches, avec la prochaine date, la fenêtre et la dernière fois */
export function MenageRoom({ id }) {
  const H = useHouse();
  const [sheet, setSheet] = useState(null);
  const whole = id === 'maison';
  const r = whole ? WHOLE_HOUSE : H.rooms.find((x) => x.id === id);
  if (!r) return <main className="screen"><BackButton to="/menage?vue=pieces" /><p className="empty">Pièce introuvable.</p></main>;
  const today = todayIso();
  const c = H.C.room(r);
  const ink = inkFor(c);
  const f = whole ? roomFreshness('__', H.tasks.filter((t) => !t.room_id).map((t) => ({ ...t, room_id: '__' })), H.done, today) : roomFreshness(r.id, H.tasks, H.done, today);
  const tasks = H.tasks.filter((t) => (whole ? !t.room_id : t.room_id === r.id)).sort((a, b) => {
    const la = stateOf(a, today) === 'retard' ? 0 : 1, lb = stateOf(b, today) === 'retard' ? 0 : 1;
    return la - lb || ((a.due || '9') < (b.due || '9') ? -1 : 1);
  });
  return (
    <main className="screen menage" style={{ gap: 14, paddingTop: 0 }}>
      <div className="mn-room-head" style={{ background: paint(c, 'grain'), color: ink, '--tile': c }}>
        <div className="between">
          <button className="link" style={{ color: ink, fontWeight: 600, padding: '10px 0' }} onClick={() => back('/menage?vue=pieces')}>‹ Pièces</button>
          <button className="icon-btn" style={{ background: 'rgba(26,18,20,.12)', color: ink }} aria-label={whole ? 'Couleur de Toute la maison' : 'Modifier la pièce'} onClick={() => setSheet({ type: whole ? 'wholeColor' : 'room' })}><Icon name="M4 20h4L19 9l-4-4L4 16z" size={18} /></button>
        </div>
        <div className="between" style={{ alignItems: 'flex-end' }}>
          <div><h1 style={{ fontSize: 30, color: ink }}>{r.name}</h1><span style={{ fontSize: 13.5, fontWeight: 600 }}>Propre à {Math.round(f * 100)} % · {tasks.length} tâche{tasks.length > 1 ? 's' : ''}</span></div>
          <DayIcon icon={r.icon} color={ink} size={40} fallback={r.name} />
        </div>
        <span className="mn-bar" style={{ background: 'rgba(26,18,20,.18)' }}><i style={{ width: `${Math.round(f * 100)}%`, background: ink }} /></span>
      </div>
      <div className="mn-room-tasks">
        {tasks.map((t) => {
          const st = stateOf(t, today);
          const [a, b] = windowOf(t);
          const last = lastDoneOf(t.id, H.done);
          const who = H.memberOf(assigneeOf(t));
          const when = !t.due ? 'Faite, ne revient pas'
            : st === 'retard' ? `En retard de ${lateDays(t, today)} jour${lateDays(t, today) > 1 ? 's' : ''} · prévue ${dayShort(t.due)}${a !== b ? ` (${a === t.due ? '' : '−' + t.before_days + ' j'}${a !== t.due && b !== t.due ? ' / ' : ''}${b === t.due ? '' : '+' + t.after_days + ' j'})` : ''}`
              : `${dayLong(t.due, today)}${a !== b ? ` · entre ${dayShort(a)} et ${dayShort(b)}` : ''}`;
          return (
            <button key={t.id} className={'mn-task-card' + (st === 'retard' ? ' late' : '')} style={st === 'retard' ? { '--c': H.C.late } : undefined} onClick={() => setSheet({ type: 'task', task: t })}>
              <TaskPill t={t} color={H.C.task(t)} small />
              <span className="grow" style={{ minWidth: 0 }}>
                <b className="mn-title">{t.title}</b>
                <span className="mn-ln" style={st === 'retard' ? { color: readableOnDark(H.C.late, '#1F1B1C'), fontWeight: 600 } : undefined}><Icon name="calendar" size={14} stroke={2.2} />{when}</span>
                {(t.products || []).length > 0 && <ProductChips H={H} ids={t.products} />}
                <span className="mn-ln"><Icon name={CHECK} size={14} stroke={2.2} />{last ? `Dernière fois : ${dayLong(ymd(new Date(last.done_at)), today).toLowerCase()}${last.member_id ? ', par ' + (last.member_id === H.mine?.id ? 'toi' : H.memberOf(last.member_id)?.name || '…') : ', à plusieurs'}` : 'Jamais faite pour l’instant'}</span>
              </span>
              <Bubble member={who} color={H.C.member(who)} />
            </button>
          );
        })}
        <button className="btn dashed block" onClick={() => setSheet({ type: 'task', roomId: whole ? null : r.id })}>+ Ajouter une tâche {whole ? 'pour toute la maison' : 'dans cette pièce'}</button>
      </div>
      {sheet?.type === 'task' && <TaskSheet H={H} task={sheet.task} roomId={whole ? null : sheet.roomId || r.id} noRoom={whole} onClose={() => setSheet(null)} />}
      {sheet?.type === 'room' && <RoomSheet H={H} room={r} onClose={() => setSheet(null)} />}
      {sheet?.type === 'wholeColor' && (
        <Sheet title="Toute la maison" onClose={() => setSheet(null)}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="between"><span style={{ width: 60 }} /><b>Toute la maison</b><button type="button" className="q-x" aria-label="Fermer" onClick={() => setSheet(null)}><Icon name="close" size={18} /></button></div>
            <p className="muted small" style={{ margin: 0 }}>Les tâches sans pièce se retrouvent ici. Cette couleur ne change que chez toi.</p>
            <ColorField label="Couleur" value={H.C.room(WHOLE_HOUSE)} onChange={(c) => setColorPref('room', 'maison', c)} />
          </div>
        </Sheet>
      )}
    </main>
  );
}

/* ---------- Créer ou modifier une tâche ---------- */
function Stepper({ value, onChange, min = 0, max = 60, label, format }) {
  return (
    <span className="mn-step">
      <button type="button" aria-label={`Moins (${label})`} onClick={() => { haptic(); onChange(Math.max(min, value - 1)); }}>−</button>
      <b>{format ? format(value) : value}</b>
      <button type="button" aria-label={`Plus (${label})`} onClick={() => { haptic(); onChange(Math.min(max, value + 1)); }}>+</button>
    </span>
  );
}

function TaskSheet({ H, task, roomId, noRoom, onClose }) {
  const isNew = !task;
  const [f, setF] = useState(() => task ? { ...task, color: H.C.task(task) } : {
    title: '', icon: null, color: '#8BC2EC', duration: 15, due: todayIso(), before_days: 0, after_days: 1, every: 1, unit: 'semaines', from_done: true,
    mode: 'membre', assignee: H.mine?.id || null, rotation: H.members.map((m) => m.id), room_id: noRoom ? null : roomId || H.rooms[0]?.id || null, products: [],
  });
  const [picker, setPicker] = useState(false);
  const [prodNew, setProdNew] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const once = !f.every;
  const [a, b] = windowOf(f);
  const strip = f.due ? Array.from({ length: Math.min(15, (f.before_days || 0) + (f.after_days || 0) + 3) }, (_, i) => shiftIso(a, i - 1)) : [];

  function save(e) {
    e?.preventDefault();
    if (!f.title.trim()) { toast('Donne un nom à la tâche.'); return; }
    haptic('success');
    const row = {
      title: f.title.trim(), icon: f.icon, duration: Number(f.duration) || 15, due: f.due || null,
      before_days: Number(f.before_days) || 0, after_days: Number(f.after_days) || 0, every: Number(f.every) || 0, unit: f.unit,
      from_done: !!f.from_done, mode: f.mode, assignee: f.mode === 'membre' ? f.assignee : null,
      rotation: f.mode === 'tour' ? (f.rotation?.length ? f.rotation : H.members.map((m) => m.id)) : [], room_id: f.room_id || null,
    };
    if (H.productsOk) row.products = (f.products || []).filter((id) => H.products.some((p) => p.id === id));
    if (isNew) insert('house_tasks', { ...row, color: f.color, household_id: H.house.id, turn: 0, next_assignee: null, position: H.tasks.length });
    else {
      update('house_tasks', task.id, row);
      if (f.color !== H.C.task(task)) setColorPref('task', task.id, f.color);
    }
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer « ${task.title} » et son historique ?`)) return;
    removeWhere('house_done', (x) => x.task_id === task.id);
    remove('house_tasks', task.id);
    onClose();
  }
  const turnNow = task ? H.memberOf(assigneeOf(task)) : null;
  const turnNext = task ? H.memberOf(nextTurnOf(task)) : null;
  return (
    <Sheet title={isNew ? 'Nouvelle tâche' : 'Modifier la tâche'} onClose={onClose}>
      <form className="stack mn-editor" style={{ gap: 12 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouvelle tâche' : 'Modifier la tâche'}</b><span />
        </div>
        <div className="row" style={{ gap: 12 }}>
          <button type="button" className="mn-pill big" style={{ background: paint(f.color, 'grain') }} onClick={() => setPicker(true)} aria-label="Choisir une icône">
            <DayIcon icon={f.icon} color={inkFor(f.color)} size={28} fallback={f.title || 'T'} />
          </button>
          <label className="field grow"><span className="field-label">Tâche</span>
            <input className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Nettoyer la douche…" autoFocus={isNew} style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 18 }} /></label>
        </div>

        <span className="field-label">Quand</span>
        <div className="card-rows">
          <label className="form-row"><span>{once ? 'Date' : 'Prochaine fois'}</span><DateInput value={f.due || ''} onChange={(v) => set({ due: v || '' })} label={once ? 'Date' : 'Prochaine fois'} style={{ width: 'auto', maxWidth: 210 }} /></label>
          <div className="form-row"><span>Au plus tôt</span><Stepper label="jours avant" value={f.before_days || 0} max={30} onChange={(v) => set({ before_days: v })} format={(v) => (v ? `${v} j avant` : 'le jour même')} /></div>
          <div className="form-row"><span>Au plus tard</span><Stepper label="jours après" value={f.after_days || 0} max={30} onChange={(v) => set({ after_days: v })} format={(v) => (v ? `${v} j après` : 'le jour même')} /></div>
          {strip.length > 0 && (
            <div className="mn-strip" role="img" aria-label={`Entre ${dayShort(a)} et ${dayShort(b)}, prévue ${dayShort(f.due)}`}>
              {strip.map((d) => {
                const inW = d >= a && d <= b;
                return <span key={d} className={d === f.due ? 'on' : inW ? 'in' : ''} style={{ '--c': f.color }}><i />{d === f.due || d === a || d === b ? dayShort(d) : ''}</span>;
              })}
            </div>
          )}
        </div>
        <div className="card-rows">
          <div className="form-row"><span>Revient</span>
            {once ? <button type="button" className="btn sm" onClick={() => set({ every: 1 })}>Une seule fois · changer</button>
              : <Stepper label="fréquence" value={f.every} min={1} max={99} onChange={(v) => set({ every: v })} format={(v) => `tous les ${v} ${v > 1 ? UNITS.find((u) => u.id === f.unit).many : UNITS.find((u) => u.id === f.unit).one}`.replace('tous les 1 ', 'chaque ')} />}
          </div>
          {!once && (
            <div className="segmented light" style={{ margin: '0 12px 10px' }} role="radiogroup" aria-label="Unité">
              {UNITS.map((u) => <button key={u.id} type="button" role="radio" aria-checked={f.unit === u.id} onClick={() => set({ unit: u.id })}>{cap(u.many)}</button>)}
            </div>
          )}
          {!once && <label className="form-row"><span className="muted" style={{ fontSize: 13.5 }}>La suivante se cale sur le jour où elle est faite</span><input type="checkbox" checked={!!f.from_done} onChange={(e) => set({ from_done: e.target.checked })} style={{ width: 22, height: 22, accentColor: 'var(--pink)' }} /></label>}
          {!once && <button type="button" className="form-row" onClick={() => set({ every: 0 })}><span className="muted" style={{ fontSize: 13.5 }}>Faire une seule fois</span><Icon name="right" size={16} /></button>}
        </div>

        <span className="field-label">Qui s’en charge</span>
        <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {H.members.map((m) => (
            <button key={m.id} type="button" aria-pressed={f.mode === 'membre' && f.assignee === m.id} onClick={() => set({ mode: 'membre', assignee: m.id })}>
              <Bubble member={m} color={H.C.member(m)} size={20} />{m.id === H.mine?.id ? 'Toi' : m.name}
            </button>
          ))}
          <button type="button" aria-pressed={f.mode === 'tour'} onClick={() => set({ mode: 'tour', rotation: f.rotation?.length ? f.rotation : H.members.map((m) => m.id) })}><Icon name={SWAP} size={15} stroke={2.2} />À tour de rôle</button>
          <button type="button" aria-pressed={f.mode === 'libre'} onClick={() => set({ mode: 'libre' })}>Le premier libre</button>
        </div>
        {f.mode === 'tour' && (
          <div className="stack" style={{ gap: 6 }}>
            <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {H.members.map((m) => {
                const on = (f.rotation || []).includes(m.id);
                return <button key={m.id} type="button" aria-pressed={on} onClick={() => set({ rotation: on ? f.rotation.filter((x) => x !== m.id) : [...(f.rotation || []), m.id] })}><Bubble member={m} color={H.C.member(m)} size={18} />{m.id === H.mine?.id ? 'Toi' : m.name}</button>;
              })}
            </div>
            {turnNow && <span className="muted small">Cette fois : {turnNow.id === H.mine?.id ? 'toi' : turnNow.name}.{turnNext ? ` La prochaine : ${turnNext.id === H.mine?.id ? 'toi' : turnNext.name}.` : ''}</span>}
          </div>
        )}

        <div className="card-rows">
          <div className="form-row"><span>Durée</span><Stepper label="durée" value={DURATIONS.indexOf(Number(f.duration)) >= 0 ? DURATIONS.indexOf(Number(f.duration)) : 2} max={DURATIONS.length - 1} onChange={(i) => set({ duration: DURATIONS[i] })} format={(i) => dur(DURATIONS[i])} /></div>
          <label className="form-row"><span>Pièce</span>
            <select value={f.room_id || ''} onChange={(e) => set({ room_id: e.target.value || null })} aria-label="Pièce">
              <option value="">Toute la maison</option>
              {H.rooms.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
            </select>
          </label>
        </div>
        {H.productsOk && (
          <>
            <span className="field-label">Produits</span>
            <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {H.products.map((p) => {
                const on = (f.products || []).includes(p.id);
                return (
                  <button key={p.id} type="button" aria-pressed={on} onClick={() => set({ products: on ? f.products.filter((x) => x !== p.id) : [...(f.products || []), p.id] })}>
                    <span className="mn-dot" style={{ background: paint(H.C.product(p), 'grain') }}><DayIcon icon={p.icon} color={inkFor(H.C.product(p))} size={12} fallback={p.name} /></span>{p.name}
                  </button>
                );
              })}
              <button type="button" onClick={() => setProdNew(true)}><Icon name="plus" size={14} stroke={2.4} />Nouveau produit</button>
            </div>
          </>
        )}
        <ColorField label={isNew ? 'Couleur' : 'Couleur (chez toi)'} value={f.color} onChange={(c) => set({ color: c })} />
        {!isNew && <span className="muted small">{everyLabel(f)}{f.due ? ` · prochaine fois ${dayLong(f.due).toLowerCase()}` : ''}</span>}
        {!isNew && <button type="button" className="btn block" onClick={() => placeInDay(task, H.C.task(task))}><Icon name="M12 3v18M8 7h8M8 12h8M8 17h8" size={18} />Placer dans ma Journée</button>}
        {!isNew && <button type="button" className="q-danger" style={{ display: 'flex', margin: '0 auto' }} onClick={del}><Icon name="trash" size={17} />Supprimer la tâche</button>}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">{isNew ? 'Ajouter la tâche' : 'Enregistrer'}</button></div>
      </form>
      {picker && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(false)} />}
      {prodNew && <ProductSheet H={H} onClose={() => setProdNew(false)} onCreated={(p) => set({ products: [...(f.products || []), p.id] })} />}
    </Sheet>
  );
}

/* ---------- Produits d'entretien ---------- */
function ProductChips({ H, ids }) {
  const list = ids.map((id) => H.products.find((p) => p.id === id)).filter(Boolean);
  if (!list.length) return null;
  return (
    <span className="mn-prod-chips">
      {list.map((p) => (
        <span key={p.id} className="mn-prod-chip" title={p.scent ? `Odeur : ${p.scent}` : undefined}><span className="mn-dot" style={{ background: paint(H.C.product(p), 'grain') }}><DayIcon icon={p.icon} color={inkFor(H.C.product(p))} size={11} fallback={p.name} /></span>{p.name}</span>
      ))}
    </span>
  );
}

function ProductSheet({ H, product, onClose, onCreated }) {
  const isNew = !product;
  const [f, setF] = useState(() => product ? { ...product, color: H.C.product(product), props: product.props || [] } : { brand: '', name: '', scent: '', props: [], icon: null, color: '#8BC2EC' });
  const [tasks, setTasks] = useState(() => new Set(product ? H.tasks.filter((t) => (t.products || []).includes(product.id)).map((t) => t.id) : []));
  const [prop, setProp] = useState('');
  const [picker, setPicker] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const addProp = (v) => { const x = v.trim(); if (x && !f.props.includes(x)) set({ props: [...f.props, x] }); setProp(''); };
  async function save(e) {
    e?.preventDefault();
    if (!f.name.trim()) { toast('Donne un nom au produit.'); return; }
    haptic('success');
    const row = { brand: f.brand?.trim() || null, name: f.name.trim(), props: f.props, icon: f.icon };
    if (H.scentOk) row.scent = f.scent?.trim() || null;
    let id = product?.id;
    if (isNew) { const p = await insert('house_products', { ...row, color: f.color, household_id: H.house.id }); id = p.id; onCreated?.(p); }
    else {
      update('house_products', id, row);
      if (f.color !== H.C.product(product)) setColorPref('product', id, f.color);
    }
    // Tâches reliées
    for (const t of H.tasks) {
      const has = (t.products || []).includes(id);
      if (tasks.has(t.id) && !has) update('house_tasks', t.id, { products: [...(t.products || []), id] });
      if (!tasks.has(t.id) && has) update('house_tasks', t.id, { products: t.products.filter((x) => x !== id) });
    }
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer « ${product.name} » ?`)) return;
    for (const t of H.tasks) if ((t.products || []).includes(product.id)) update('house_tasks', t.id, { products: t.products.filter((x) => x !== product.id) });
    remove('house_products', product.id);
    onClose();
  }
  return (
    <Sheet title={isNew ? 'Nouveau produit' : 'Modifier le produit'} onClose={onClose}>
      <form className="stack mn-editor" style={{ gap: 12 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouveau produit' : 'Modifier le produit'}</b><span />
        </div>
        <div className="row" style={{ gap: 12, alignItems: 'flex-end' }}>
          <button type="button" className="mn-pill big" style={{ background: paint(f.color, 'grain') }} onClick={() => setPicker(true)} aria-label="Choisir une icône">
            <DayIcon icon={f.icon} color={inkFor(f.color)} size={28} fallback={f.name || 'P'} />
          </button>
          <div className="stack grow" style={{ gap: 8 }}>
            <label className="field"><span className="field-label">Marque</span><input className="input" value={f.brand || ''} onChange={(e) => set({ brand: e.target.value })} placeholder="Briochin, La Croix…" /></label>
          </div>
        </div>
        <label className="field"><span className="field-label">Nom</span><input className="input" value={f.name} onChange={(e) => set({ name: e.target.value })} placeholder="Savon noir, Javel…" autoFocus={isNew} style={{ fontFamily: 'var(--display)', fontWeight: 700, fontSize: 18 }} /></label>
        {H.scentOk && (
          <div className="stack" style={{ gap: 8 }}>
            <label className="field"><span className="field-label">Odeur</span>
              <input className="input" value={f.scent || ''} onChange={(e) => set({ scent: e.target.value })} placeholder="Citron, lavande, sans parfum…" /></label>
            <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {SCENTS.map((x) => <button key={x} type="button" aria-pressed={(f.scent || '').toLowerCase() === x.toLowerCase()} onClick={() => set({ scent: (f.scent || '').toLowerCase() === x.toLowerCase() ? '' : x })}>{x}</button>)}
            </div>
          </div>
        )}
        <span className="field-label">Propriétés importantes</span>
        <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {[...new Set([...PRODUCT_PROPS, ...f.props])].map((x) => {
            const on = f.props.includes(x);
            return <button key={x} type="button" aria-pressed={on} onClick={() => set({ props: on ? f.props.filter((y) => y !== x) : [...f.props, x] })}>{x}</button>;
          })}
        </div>
        <div className="row" style={{ gap: 8 }}>
          <input className="input grow" value={prop} onChange={(e) => setProp(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addProp(prop); } }} placeholder="Autre propriété (dosage, surface…)" aria-label="Autre propriété" />
          <button type="button" className="btn sm" onClick={() => addProp(prop)}>Ajouter</button>
        </div>
        <ColorField label={isNew ? 'Couleur' : 'Couleur (chez toi)'} value={f.color} onChange={(c) => set({ color: c })} />
        {H.tasks.length > 0 && (
          <>
            <span className="field-label">Pour les tâches</span>
            <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {H.tasks.slice().sort((a, b) => a.title.localeCompare(b.title)).map((t) => {
                const on = tasks.has(t.id);
                return <button key={t.id} type="button" aria-pressed={on} onClick={() => { const n = new Set(tasks); if (on) n.delete(t.id); else n.add(t.id); setTasks(n); }}>{t.title}</button>;
              })}
            </div>
          </>
        )}
        {!isNew && <button type="button" className="btn danger block" onClick={del}>Supprimer le produit</button>}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">{isNew ? 'Ajouter le produit' : 'Enregistrer'}</button></div>
      </form>
      {picker && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}

/** La liste des produits d'entretien du foyer */
export function MenageProducts() {
  const H = useHouse();
  const [sheet, setSheet] = useState(null);
  if (!H.house) return <Setup />;
  return (
    <main className="screen menage" style={{ gap: 12 }}>
      <header className="between">
        <div className="row" style={{ gap: 8 }}><BackButton to="/menage?vue=pieces" /><h1 style={{ fontSize: 26 }}>Produits d’entretien</h1></div>
      </header>
      {H.productsOk && <button className="q-fab" onClick={() => setSheet({})}><Icon name="plus" size={20} stroke={2.4} />Produit</button>}
      {!H.productsOk && <p className="banner">Pour ajouter des produits, lance la migration <b>030_menage_produits.sql</b> dans Supabase (étape R du README).</p>}
      {H.products.map((p) => {
        const c = H.C.product(p);
        const used = H.tasks.filter((t) => (t.products || []).includes(p.id));
        return (
          <button key={p.id} className="mn-task-card" onClick={() => setSheet({ product: p })}>
            <span className="mn-pill sm" style={{ background: paint(c, 'grain') }}><DayIcon icon={p.icon} color={inkFor(c)} size={18} fallback={p.name} /></span>
            <span className="grow" style={{ minWidth: 0 }}>
              <b className="mn-title">{p.name}{p.brand && <span className="muted" style={{ fontWeight: 500 }}> · {p.brand}</span>}</b>
              {p.scent && <span className="mn-ln"><Icon name="M3 8h11a3 3 0 1 0-3-3M3 12h16a3 3 0 1 1-3 3M3 16h8" size={14} stroke={2} />Odeur : {p.scent}</span>}
              {(p.props || []).length > 0 && <span className="mn-props">{p.props.map((x) => <span key={x}>{x}</span>)}</span>}
              <span className="mn-ln">{used.length ? 'Pour : ' + used.map((t) => t.title).join(', ') : 'Relié à aucune tâche'}</span>
            </span>
            <Icon name="right" size={16} />
          </button>
        );
      })}
      {H.productsOk && !H.products.length && <p className="empty">Aucun produit pour l’instant. Touche + pour en ajouter.</p>}
      {sheet && <ProductSheet H={H} product={sheet.product} onClose={() => setSheet(null)} />}
    </main>
  );
}

/* ---------- Couleurs personnelles ---------- */
function setColorPref(kind, id, color) {
  const st = { ...readLocalPrefs(), ...(getState().profile?.prefs || {}) };
  const m = { ...(st.menage || {}) };
  if (kind === 'swap' || kind === 'late') m[kind] = color;
  else m[kind] = { ...(m[kind] || {}), [id]: color };
  setPrefs({ menage: m });
}

export function MenageColors() {
  const H = useHouse();
  const [edit, setEdit] = useState(null);
  if (!H.house) return <Setup />;
  const rows = [
    { kind: 'swap', label: 'Échanges pour équilibrer', color: H.C.swap },
    { kind: 'late', label: 'Tâches en retard', color: H.C.late },
  ];
  const Row = ({ kind, id, label, color, round }) => (
    <button className="form-row" onClick={() => setEdit({ kind, id, label, color })}>
      <span className="row" style={{ gap: 12 }}><span className="mn-sw" style={{ background: paint(color, 'grain'), borderRadius: round ? 15 : 10 }} />{label}</span>
      <Icon name="right" size={16} />
    </button>
  );
  return (
    <main className="screen menage" style={{ gap: 12 }}>
      <header className="row" style={{ gap: 8 }}><BackButton to="/menage" /><h1 style={{ fontSize: 26 }}>Mes couleurs</h1></header>
      <p className="muted small" style={{ margin: 0 }}>Ces couleurs ne changent que chez toi. Les autres membres du foyer gardent les leurs.</p>
      <span className="caps">Messages</span>
      <div className="card-rows">{rows.map((r) => <Row key={r.kind} {...r} />)}</div>
      <span className="caps">Personnes</span>
      <div className="card-rows">{H.members.map((m) => <Row key={m.id} kind="member" id={m.id} label={m.id === H.mine?.id ? 'Toi' : m.name} color={H.C.member(m)} round />)}</div>
      <span className="caps">Pièces</span>
      <div className="card-rows">{H.ordered.map((r) => <Row key={r.id} kind="room" id={r.id} label={r.name} color={H.C.room(r)} />)}</div>
      {H.products.length > 0 && <><span className="caps">Produits</span>
      <div className="card-rows">{H.products.map((p) => <Row key={p.id} kind="product" id={p.id} label={p.name} color={H.C.product(p)} />)}</div></>}
      <span className="caps">Tâches</span>
      <div className="card-rows">{H.tasks.slice().sort((a, b) => a.title.localeCompare(b.title)).map((t) => <Row key={t.id} kind="task" id={t.id} label={t.title} color={H.C.task(t)} />)}</div>
      <button className="btn block" onClick={async () => { if (await ask('Revenir aux couleurs d’origine ?')) setPrefs({ menage: {} }); }}>Revenir aux couleurs d’origine</button>
      {edit && (
        <Sheet title={edit.label} onClose={() => setEdit(null)}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="between"><span style={{ width: 60 }} /><b>{edit.label}</b><button type="button" className="q-x" aria-label="Fermer" onClick={() => setEdit(null)}><Icon name="close" size={18} /></button></div>
            <ColorField label="Couleur" value={edit.color} onChange={(c) => { setColorPref(edit.kind, edit.id, c); setEdit({ ...edit, color: c }); }} />
          </div>
        </Sheet>
      )}
    </main>
  );
}

/* ---------- Le foyer : membres, préférences, échanges ---------- */
export function MenageHouse() {
  const H = useHouse();
  const [email, setEmail] = useState('');
  const emailErr = useLiveError(email, checkEmail);
  const [guest, setGuest] = useState('');
  const [busy, setBusy] = useState(false);
  const prefsRef = useRef(null);
  const prefsDnd = useDragSort((ids) => { if (H.mine) update('house_members', H.mine.id, { prefs: ids }); });
  if (!H.house) return <Setup />;
  const settings = H.house.settings || {};
  const prefsOrder = (() => {
    const ids = H.mine?.prefs || [];
    const known = ids.filter((id) => H.tasks.some((t) => t.id === id));
    return [...known, ...H.tasks.filter((t) => !known.includes(t.id)).sort((a, b) => a.title.localeCompare(b.title)).map((t) => t.id)];
  })();
  const move = (i, k) => {
    const next = prefsOrder.slice();
    const j = i + k;
    if (j < 0 || j >= next.length) return;
    [next[i], next[j]] = [next[j], next[i]];
    haptic();
    update('house_members', H.mine.id, { prefs: next });
  };
  async function invite(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try { await houseInvite(H.house.id, email.trim()); toast('Invitation envoyée : la personne voit maintenant le foyer.'); setEmail(''); }
    catch (err) { toast(err.message); }
    setBusy(false);
  }
  function addGuest(e) {
    e.preventDefault();
    if (!guest.trim()) return;
    haptic('success');
    insert('house_members', { household_id: H.house.id, user_id: null, name: guest.trim(), color: '#E4DDD3', prefs: [], position: H.members.length });
    setGuest('');
  }
  async function removeMember(m) {
    if (!await ask(m.user_id ? `Retirer ${m.name} du foyer ?` : `Supprimer ${m.name} ?`)) return;
    remove('house_members', m.id);
  }
  const balance = (m) => {
    if (!H.mine || m.id === H.mine.id) return null;
    const n = owed(H.swaps, H.mine.id, m.id);   // ce que m me doit
    return n > 0 ? `te doit ${dur(n)}` : n < 0 ? `tu lui dois ${dur(-n)}` : 'équilibré';
  };
  return (
    <main className="screen menage" style={{ gap: 12 }}>
      <header className="row" style={{ gap: 8 }}><BackButton to="/menage" /><h1 style={{ fontSize: 26 }}>Le foyer</h1></header>
      <div className="mn-house-card" style={{ background: paint(H.C.member(H.mine) || '#FCCCDC', 'grain'), color: inkFor(H.C.member(H.mine) || '#FCCCDC'), '--tile': H.C.member(H.mine) || '#FCCCDC' }}>
        <input className="mn-house-name" value={H.house.name} onChange={(e) => update('households', H.house.id, { name: e.target.value })} aria-label="Nom du foyer" style={{ color: 'inherit' }} />
        <span style={{ fontSize: 13, fontWeight: 600 }}>{H.members.length} personne{H.members.length > 1 ? 's' : ''} · {H.tasks.length} tâche{H.tasks.length > 1 ? 's' : ''} · {H.rooms.length} pièce{H.rooms.length > 1 ? 's' : ''}</span>
      </div>
      {H.households.length > 1 && (
        <div className="chips" style={{ marginRight: 0 }}>
          {H.households.map((h) => <button key={h.id} aria-pressed={h.id === H.house.id} onClick={() => setPrefs({ menageHouse: h.id })}>{h.name}</button>)}
        </div>
      )}

      <span className="caps">Membres</span>
      <div className="card-rows">
        {H.members.map((m) => (
          <div key={m.id} className="form-row">
            <span className="row" style={{ gap: 12 }}><Bubble member={m} color={H.C.member(m)} size={34} />
              <span><b>{m.id === H.mine?.id ? 'Toi' : m.name}</b><span className="muted small" style={{ display: 'block' }}>{m.user_id ? 'Compte Ratio' : 'Sans compte · tu coches pour elle ou lui'}</span></span></span>
            <span className="row" style={{ gap: 6 }}>
              {balance(m) && <span className="muted small">{balance(m)}</span>}
              {m.id !== H.mine?.id && <button className="icon-btn sm ghost" aria-label={`Retirer ${m.name}`} onClick={() => removeMember(m)}><Icon name="close" size={16} /></button>}
            </span>
          </div>
        ))}
        <form className="form-row" onSubmit={invite}>
          <input className="input" type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail d’un compte Ratio" aria-label="Adresse e-mail à inviter" aria-invalid={!!emailErr} />
          <button className="btn sm" type="submit" disabled={busy}>Inviter</button>
        </form>
        <FieldError msg={emailErr} />
        <form className="form-row" onSubmit={addGuest}>
          <input className="input" value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Personne sans compte" aria-label="Nom de la personne sans compte" />
          <button className="btn sm" type="submit">Ajouter</button>
        </form>
      </div>

      {H.mine && H.tasks.length > 0 && (
        <>
          <div className="between"><span className="caps">Tes préférences</span><span className="muted small">De la préférée à la moins aimée</span></div>
          <div className="card-rows" ref={prefsRef}>
            {prefsOrder.map((id, i) => {
              const t = H.tasks.find((x) => x.id === id);
              return (
                <div key={id} data-id={id} className="drag-row form-row mn-pref">
                  <span className="row" style={{ gap: 10, minWidth: 0 }}><b className="muted small" style={{ width: 18, textAlign: 'right' }}>{i + 1}</b><TaskPill t={t} color={H.C.task(t)} small /><span className="ellipsis">{t.title}</span></span>
                  <span className="row" style={{ gap: 4 }}>
                    <span className="muted small">{dur(t.duration)}</span>
                    <DragHandle dnd={prefsDnd} id={id} box={() => prefsRef.current} label={t.title} />
                  </span>
                </div>
              );
            })}
          </div>
        </>
      )}

      <span className="caps">Échanges</span>
      <div className="card-rows">
        <label className="form-row"><span>Compenser automatiquement</span>
          <input type="checkbox" checked={settings.auto !== false} onChange={(e) => update('households', H.house.id, { settings: { ...settings, auto: e.target.checked } })} style={{ width: 22, height: 22, accentColor: 'var(--pink)' }} /></label>
        <div className="form-row"><span>Écart toléré</span><Stepper label="écart toléré" value={Number(settings.tolerance ?? 5)} max={30} onChange={(v) => update('households', H.house.id, { settings: { ...settings, tolerance: v } })} format={(v) => `± ${v} min`} /></div>
        <p className="muted small" style={{ margin: 0, padding: '4px 14px 12px', lineHeight: 1.45 }}>Quand quelqu’un fait une tâche prévue pour une autre personne, celle-ci rend le même temps de ménage, au plus tôt, avec des tâches de la première, en commençant par celles qu’elle préfère.</p>
      </div>

      <span className="caps">Apparence et rappels</span>
      <GrainQuick section="menage" title="Grain dans le Ménage" />
      <NotifLink section="menage" label="Notifications du ménage" />
    </main>
  );
}
