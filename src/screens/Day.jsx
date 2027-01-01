import { ask } from '../lib/ask.js';
/* Ratio — Journée : la frise des tâches du jour, avec l'heure qui avance. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { TimeField, DateTimeField } from '../components/TimeField.jsx';
import { mapPlace } from '../lib/maps.js';
import PlaceInput from '../components/PlaceInput.jsx';
import { useStore, insert, update, remove, toast, shareItem, unshareItem, getState, readLocalPrefs } from '../lib/store.js';
import { usePrefs, setPrefs, getPrefs } from '../lib/prefs.js';
import { isPJ } from '../lib/design.js';
import Plate from '../components/Plate.jsx';
import { makeLookup, eventsOnDay, isLong, isTripEvent } from '../lib/events.js';
import { ShareSheet, Face, Faces, usePerson, PEOPLE_ICON } from '../components/People.jsx';
import { go, href } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { inkFor, readableOnDark } from '../lib/colors.js';
import { MOIS, MOIS_COURT, JOURS } from '../lib/dates.js';
import {
  paint, toMin, fromMin, nowMin, ymdLocal, durLabel, endOf, timing, clusters, heightFor, suggestStart, newSubId,
  DEFAULT_PRESETS, DURATIONS, scheduleSequence, branchLanes,
} from '../lib/day.js';
import { useDragSort } from '../lib/dragSort.js';
import { BUNDLED } from '../lib/dayIcons.js';
import { Icon, BackButton, Toggle, DragHandle, AutoText } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import PdfExport from '../components/PdfSheet.jsx';
import { DateChips, TimeRange, Fold, More, Foot } from '../components/Quick.jsx';
import { houseDoneQuick, houseUndoQuick, houseDoneOn, assigneeOf as houseAssignee } from '../lib/menage.js';
import { DayIcon, IconPicker, ColorPicker, LookSheet, PaintDot, Avatar, loadIconLib, PaintedIcon, TaskBadge } from '../components/DayParts.jsx';

const euro = (n) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
const addDaysIso = (iso, n) => { const d = new Date(iso + 'T12:00:00'); d.setDate(d.getDate() + n); return ymdLocal(d); };
const mondayIso = (iso) => addDaysIso(iso, -((new Date(iso + 'T12:00:00').getDay() + 6) % 7));
const shortDay = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${JOURS[d.getDay()].slice(0, 3)}. ${d.getDate()}`; };
/** Mettre une activité sans jour sur un jour : elle rejoint le méli-mélo de ce jour */
async function assignDay(t, iso, all) {
  haptic();
  const max = all.filter((x) => x.date === iso && x.start == null).reduce((m, x) => Math.max(m, x.position || 0), -1);
  await update('day_tasks', t.id, { date: iso, start: null, backlog_week: null, position: max + 1 });
  toast(`« ${t.title} » mis au ${shortDay(iso)}, dans le méli-mélo.`);
}
/** Retirer le jour d'une tâche : elle repart dans « À caser », pour la semaine de ce jour */
async function unassignDay(t) {
  haptic();
  await update('day_tasks', t.id, { date: null, start: null, backlog_week: t.date ? mondayIso(t.date) : null });
}
const CHECK = 'M5 12l5 5L20 7';

/**
 * Les activités de la Journée, vues par soi : les siennes, et celles qu'on nous partage
 * (avec notre propre couleur, texture et icône : la personnalisation n'est jamais synchronisée).
 */
export function useDayTasks() {
  const raw = useStore((s) => s.day_tasks);
  const me = useStore((s) => s.session?.user?.id);
  const prefs = usePrefs();
  return useMemo(() => {
    const looks = prefs.dayLooks || {};
    const hidden = new Set(prefs.dayHidden || []);
    const out = [];
    for (const t of raw) {
      const foreign = !!(me && t.user_id && t.user_id !== me);
      if (foreign && (!t.date || hidden.has(t.id) || prefs.dayShowShared === false)) continue;
      out.push(foreign ? { ...t, ...(looks[t.id] || {}), foreign: true } : t);
    }
    return out;
  }, [raw, me, prefs]);
}
/** Changer l'apparence d'une activité qu'on nous partage : seulement chez soi */
function currentPrefs() {
  const st = getState();
  return { ...readLocalPrefs(), ...(st.profile?.prefs || {}) };
}
/** Masquer chez soi une activité qu'on nous partage */
function hideShared(t) {
  const p = currentPrefs();
  haptic();
  setPrefs({ dayHidden: [...new Set([...(p.dayHidden || []), t.id])] });
  toast(`« ${t.title} » est masquée de ta Journée.`);
}
function setLook(id, look) {
  const prefs = currentPrefs();
  return setPrefs({ dayLooks: { ...(prefs.dayLooks || {}), [id]: { ...((prefs.dayLooks || {})[id] || {}), ...look } } });
}
const MEAL_SLOT = { midi: 'Déjeuner', diner: 'Dîner', semaine: 'Cette semaine' };
/** Petit visage de la personne qui partage une activité */
function OwnerFace({ id, size = 18 }) {
  const shares = useStore((s) => s.shares);
  const email = shares.find((x) => x.kind === 'day' && x.owner_id === id)?.owner_email;
  const p = usePerson(id, email);
  return <Face person={p} size={size} />;
}

/** Actions par défaut : celles de l'utilisateur, sinon celles livrées avec Ratio */
/** Actions rangées : celles sans catégorie, puis chaque catégorie suivie de ses actions dérivées */
export function groupPresets(presets) {
  const cats = presets.filter((p) => p.kind === 'categorie');
  const ids = new Set(cats.map((c) => c.id));
  const loose = presets.filter((p) => p.kind !== 'categorie' && !ids.has(p.parent_id));
  return { cats, loose, childrenOf: (id) => presets.filter((p) => p.kind !== 'categorie' && p.parent_id === id) };
}
export function orderedPresets(presets) {
  const g = groupPresets(presets);
  return [...g.loose, ...g.cats.flatMap((c) => [c, ...g.childrenOf(c.id)])];
}
export function usePresets() {
  const stored = useStore((s) => s.day_presets);
  return useMemo(() => (stored.length ? [...stored].sort((a, b) => a.position - b.position) : DEFAULT_PRESETS.map((p, i) => ({ ...p, id: 'def-' + i, builtin: true }))), [stored]);
}

/** L'heure courante, rafraîchie toutes les 30 s */
function useNow() {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => { const t = setInterval(() => setNow(new Date()), 30000); return () => clearInterval(t); }, []);
  return now;
}

/* ---------- Une capsule de la frise : grise avec l'icône en couleur, puis en couleur une fois faite ---------- */
function Pill({ t, tm, onClick, width }) {
  // Faite : sa couleur ; pas faite : gris, icône peinte de sa couleur ; en cours : la couleur monte avec l'avancement
  const p = t.done ? 1 : tm.state === 'current' ? tm.progress : 0;
  return (
    <button className={'tl-pill' + (tm.state === 'current' ? ' live' : '')} style={{ background: paint(t.color, t.texture), width }} onClick={onClick}
      aria-label={`${t.title}${tm.state === 'current' ? `, en cours, ${Math.round(p * 100)} %` : ''}`}>
      {p < 1 && <span className="tl-rest" style={{ height: `${(1 - p) * 100}%` }} aria-hidden="true" />}
      <span className="tl-ico">{p >= 0.5
        ? <DayIcon icon={t.icon} color={inkFor(t.color)} size={width && width < 48 ? 20 : 26} fallback={t.title} />
        : <PaintedIcon icon={t.icon} color={t.color} texture={t.texture} size={width && width < 48 ? 20 : 26} fallback={t.title} />}</span>
    </button>
  );
}

/** Les tâches de Ménage reliées suivent l'activité : cochée → faites aujourd'hui ; décochée → annulées */
function syncHouse(t, done) {
  const ids = t.house_task_ids || [];
  if (!ids.length) return;
  const st = getState();
  const iso = ymdLocal(new Date());
  const mine = st.house_members.find((m) => m.user_id === st.session?.user?.id) || st.house_members.find((m) => m.user_id === 'demo') || null;
  let n = 0;
  for (const id of ids) {
    const ht = st.house_tasks.find((x) => x.id === id);
    if (!ht) continue;
    const d = houseDoneOn(id, st.house_done, iso);
    if (done && !d) { houseDoneQuick(ht, mine?.id || houseAssignee(ht)); n++; }
    if (!done && d) { houseUndoQuick(ht, d); n++; }
  }
  if (n) toast(done ? `${n > 1 ? `${n} tâches` : '1 tâche'} de Ménage marquée${n > 1 ? 's' : ''} faite${n > 1 ? 's' : ''}.` : 'Ménage : remis à faire.');
}

function CheckButton({ t, small }) {
  // Activité de quelqu'un d'autre : on ne la coche pas, on voit qui la fait
  if (t.foreign) return <span className={'tl-check tl-owner' + (small ? ' sm' : '')} title="Partagée avec toi"><OwnerFace id={t.user_id} size={small ? 20 : 28} /></span>;
  return (
    <button className={'tl-check' + (t.done ? ' on' : '') + (small ? ' sm' : '')}
      style={{ '--c': readableOnDark(t.color, '#141213', 1.5), ...(t.done ? { background: paint(t.color, t.texture), color: inkFor(t.color), borderColor: 'transparent' } : {}) }}
      aria-label={t.done ? `Décocher « ${t.title} »` : `Cocher « ${t.title} »`} aria-pressed={t.done}
      onClick={(e) => { e.stopPropagation(); haptic(t.done ? 'tap' : 'success'); update('day_tasks', t.id, { done: !t.done, done_at: t.done ? null : new Date().toISOString() }); syncHouse(t, !t.done); }}>
      {t.done && <Icon name={CHECK} size={small ? 13 : 16} stroke={2.6} />}
    </button>
  );
}

/** Petites infos d'une tâche : sous-tâches, lieu, prix, liste, personnes */
function Meta({ t, people, lists }) {
  const subs = t.subtasks || [];
  const list = lists.find((l) => l.id === t.list_id);
  const who = (t.people || []).map((id) => people.find((p) => p.id === id)).filter(Boolean);
  const shared = t.foreign || t.shared_with?.length > 0;
  if (!subs.length && !t.place && t.price == null && !list && !who.length && !shared && !t.house_task_ids?.length) return null;
  return (
    <span className="tl-meta-row">
      {t.foreign && <span className="tl-chip tl-shared"><OwnerFace id={t.user_id} size={14} />pour info</span>}
      {!t.foreign && t.shared_with?.length > 0 && <span className="tl-chip tl-shared"><Faces people={t.shared_with.map((id) => ({ id }))} size={14} /></span>}
      {subs.length > 0 && <span className="tl-chip"><Icon name="M4 12l4 4 8-8" size={12} stroke={2.4} />{subs.filter((s) => s.done).length}/{subs.length}</span>}
      {who.length > 0 && <span className="tl-people">{who.map((p) => <Avatar key={p.id} person={p} size={18} />)}</span>}
      {t.price != null && <span className="tl-chip">{euro(t.price)}</span>}
      {t.place && <a className="tl-chip ellipsis tl-place" href={mapPlace(t.place, t.place_lat, t.place_lon)} target="_blank" rel="noopener" onClick={(e) => e.stopPropagation()} aria-label={`${t.place}, ouvrir dans Google Maps`}><Icon name="pin" size={11} />{t.place}</a>}
      {list && <span className="tl-chip ellipsis"><Icon name="M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01" size={11} />{list.name}</span>}
      {t.house_task_ids?.length > 0 && <HouseChip t={t} />}
    </span>
  );
}

function HouseChip({ t }) {
  const tasks = useStore((s) => s.house_tasks);
  const done = useStore((s) => s.house_done);
  const linked = (t.house_task_ids || []).map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
  if (!linked.length) return null;
  const iso = t.date || ymdLocal(new Date());
  const ok = linked.filter((x) => houseDoneOn(x.id, done, iso)).length;
  return <span className="tl-chip ellipsis" title={linked.map((x) => x.title).join(', ')}><Icon name="M3 21l6-6M14 4l6 6-8 8-6-6zM9 9l6 6" size={11} />Ménage {ok}/{linked.length} · {linked.map((x) => x.title).join(', ')}</span>;
}

function timeText(t, tm) {
  if (t.start == null) return durLabel(t.duration);
  if (tm.state === 'current' && !t.done) return `Il reste ${durLabel(Math.max(1, Math.round(tm.left)))}`;
  return `${t.start} – ${fromMin(endOf(t))} (${durLabel(t.duration)})`;
}

/** Largeur d'un élément, suivie quand l'écran change */
function useWidth(ref) {
  const [w, setW] = useState(0);
  useEffect(() => {
    if (!ref.current) return undefined;
    const ro = new ResizeObserver(([e]) => setW(Math.round(e.contentRect.width)));
    ro.observe(ref.current);
    return () => ro.disconnect();
  }, [ref]);
  return w;
}

/* ---------- Bloc en parallèle : la frise se sépare en branches (une par personne) puis se rejoint ---------- */
const SPLIT = 26;      // niveau du trait horizontal qui sépare (et rejoint) les branches
const HEAD = 46;       // place de la pastille de la personne sous ce trait
function Branches({ c, date, now, today, people, lists, onOpen }) {
  const ref = useRef(null);
  const width = useWidth(ref);
  const lanes = branchLanes(c, people);
  const n = lanes.length;
  const span = c.end - c.start;
  const nm = nowMin(now);
  // Échelle du temps commune ; chaque branche décale ses tâches si elles se touchent
  const scale = Math.max(heightFor(span) * 1.3, Math.max(...lanes.map((l) => l.tasks.length)) * 118) / span;
  const top0 = SPLIT + HEAD;
  let bottom = top0;
  const placed = lanes.map((l) => {
    let prev = top0 - 14;
    return l.tasks.map((t) => {
      const y = Math.max(top0 + (toMin(t.start) - c.start) * scale, prev + 14);
      const h = Math.max(n >= 3 ? 112 : 104, t.duration * scale - 14); // place pour l'heure, deux lignes de titre et la case
      prev = y + h;
      bottom = Math.max(bottom, prev);
      return { t, y, h };
    });
  });
  const H = bottom + SPLIT + 18;
  const X0 = 32;                                   // centre de la ligne principale (dans la zone des branches)
  const lane = n > 1 ? Math.min(300, (width - X0 + 20) / n) : width;
  const xs = lanes.map((_, k) => X0 + k * lane);
  const nowY = today && nm >= c.start && nm < c.end ? top0 + (nm - c.start) * scale : null;
  return (
    <div className="tl-row branch" style={{ height: H }}>
      <div className="tl-times">
        <span style={{ position: 'absolute', top: top0 - 6, right: 0 }}>{fromMin(c.start)}</span>
        {nowY != null && <b className="tl-now-label" style={{ top: nowY }}>{fromMin(nm)}</b>}
        <span style={{ position: 'absolute', top: bottom - 14, right: 0 }}>{fromMin(c.end)}</span>
      </div>
      <div className="tl-branches" ref={ref}>
        {width > 0 && (
          <>
            <svg className="tl-branch-lines" width={width} height={H} viewBox={`0 0 ${width} ${H}`} aria-hidden="true" fill="none">
              <path d={`M${X0} 0 V${H}`} />
              {xs.slice(1).map((x, k) => (
                <path key={k} d={`M${X0} ${SPLIT} H${x} V${H - SPLIT} H${X0}`} />
              ))}
            </svg>
            {lanes.map((l, k) => {
              const p = people.find((x) => x.id === l.person);
              return p
                ? <span key={'a' + k} className="tl-branch-head" style={{ left: xs[k] - 13, top: SPLIT + 10 }}><Avatar person={p} size={26} />{lane >= 150 && <b>{p.name}</b>}</span>
                : <span key={'a' + k} className="tl-branch-dot" style={{ left: xs[k] - 5, top: SPLIT + 18 }} aria-hidden="true" />;
            })}
            {placed.map((items, k) => items.map(({ t, y, h }) => {
              const tm = timing(t, date, now);
              // Texte : de la capsule jusqu'à la branche suivante (ou au bord pour la dernière)
              const textW = Math.max(40, (k === n - 1 ? width - xs[k] - 30 : lane - 62));
              const others = (t.people || []).slice(1).map((id) => people.find((x) => x.id === id)).filter(Boolean);
              return (
                <div key={t.id} className={'tl-branch-task' + (t.done ? ' done' : '') + (t.foreign ? ' foreign' : '') + (n >= 3 ? ' tight' : '')} style={{ left: xs[k] - 18, top: y, height: h, width: textW + 48 }} onClick={() => onOpen(t)}>
                  <Pill t={t} tm={tm} width={36} onClick={(e) => { e.stopPropagation(); onOpen(t); }} />
                  <div className="tl-body" style={{ width: textW }}>
                    <span className={'tl-time tl-time-tokens' + (tm.state === 'current' && !t.done ? ' live' : '')}>
                      {tm.state === 'current' && !t.done ? <span>reste {durLabel(Math.round(tm.left))}</span> : <><span>{t.start}</span>{textW >= 120 && <span className="dur">{durLabel(t.duration)}</span>}</>}
                    </span>
                    <b className="tl-title">{t.title}</b>
                    <span className="tl-meta-row">
                      <CheckButton t={t} small />
                      {(t.subtasks || []).length > 0 && <span className="tl-chip"><Icon name="M4 12l4 4 8-8" size={12} stroke={2.4} />{t.subtasks.filter((x) => x.done).length}/{t.subtasks.length}</span>}
                      {others.length > 0 && <span className="tl-people">{others.map((x) => <Avatar key={x.id} person={x} size={18} />)}</span>}
                    </span>
                  </div>
                </div>
              );
            }))}
          </>
        )}
      </div>
    </div>
  );
}

/* ---------- Frise ----------
   Les capsules ne sont pas à l'échelle : leur hauteur croît doucement avec la durée, juste assez pour leur texte.
   Les activités en parallèle qui commencent ou finissent en même temps restent alignées ; les heures pleines sont marquées.
   Seuls les longs temps libres (plus de 2 h) sont raccourcis, avec une coupure bien visible et leur durée écrite.
   Les textes ne déforment jamais l'échelle : s'ils se chevauchent, ils se décalent avec un petit trait de rappel. */
const GAP_CAP = 90;       // un temps libre plus long que 1 h 30 est raccourci…
const GAP_PX = 100;       // … et dessiné sur cette hauteur
const LABEL_H = 38;       // place d'un texte (horaire + titre)
const META_H = 22;        // ligne d'infos en plus (sous-tâches, lieu…)
function Timeline({ tasks, date, now, people, lists, onOpen }) {
  const ref = useRef(null);
  const width = useWidth(ref);
  const today = date === ymdLocal(now);
  const nm = nowMin(now);
  const cs = clusters(tasks);
  if (!cs.length) return null;
  // L'échelle s'adapte à la journée : la plus courte activité (10 min au moins) a juste la place de son texte,
  // ainsi chaque texte reste en face de sa capsule et les durées restent comparables entre elles.
  const minDur = Math.max(10, Math.min(...tasks.filter((t) => t.start != null).map((t) => Number(t.duration) || 30)));
  const PPM = Math.min(4, Math.max(1.5, (LABEL_H + 2) / minDur));
  // Échelle : les activités gardent exactement leur durée. Les traits qui les relient (temps libres) ne sont pas
  // à l'échelle : ils s'allongent pour que chaque texte tienne en face de sa capsule, avec de l'air entre les groupes
  // (zones touchables de 44 px), et les longs temps libres sont raccourcis avec une coupure.
  const X_RAIL = 58;   // début de la zone des capsules (après les heures)
  const SPINE = X_RAIL + 20;
  const LABEL_SPACE = 48; // un texte et sa zone touchable (44 px) + un peu d'air
  const BRANCH = 18;   // place d'un départ ou d'un retour de branche
  const lanesOf = cs.map((c) => (c.tasks.length > 1 ? branchLanes(c, people) : [{ tasks: c.tasks }]));
  const segs = []; // { from, to, y, k, cut? }
  const items = [];
  const branches = [];
  let y = 14 + (lanesOf[0].length > 1 ? BRANCH : 0);
  let labelsBottom = 0;
  const lineH = (t) => LABEL_SPACE + (t.subtasks?.length || t.place || t.list_id || t.house_task_ids?.length || t.price != null || t.people?.length ? META_H : 0);
  cs.forEach((c, i) => {
    const lanes = lanesOf[i];
    const n = lanes.length;
    if (i > 0) {
      const prevEnd = segs[segs.length - 1].to;
      const g = Math.max(0, c.start - prevEnd);
      const prevPar = lanesOf[i - 1].length > 1, nextPar = n > 1;
      const text = g >= 10 ? 26 : 0;
      const minPx = Math.max(14, (prevPar ? BRANCH : 0) + text + (text ? 8 : 0) + (nextPar ? BRANCH : 0));
      let px = g > GAP_CAP ? Math.max(GAP_PX, minPx) : Math.max(g * PPM, minPx);
      const topFree = Math.max(y + (prevPar ? BRANCH : 0), labelsBottom - 4);
      px = Math.max(px, topFree - y + text + (text ? 4 : 6) + (nextPar ? BRANCH : 0));
      segs.push({ from: prevEnd, to: c.start, y, k: g ? px / g : 0, h: px, cut: g > GAP_CAP, gap: { g, top: topFree, bottom: y + px - (nextPar ? BRANCH : 0) } });
      y += px;
    }
    const cy = y;
    const laneW = n > 1 ? Math.max(96, (Math.max(width, 300) - X_RAIL) / n) : Math.max(width, 300) - X_RAIL;
    // Hauteurs non proportionnelles : chaque intervalle entre deux débuts ou fins d'activité reçoit une hauteur qui croît
    // doucement avec sa durée, puis chaque activité est agrandie si son texte n'y tient pas. Comme la frise passe par
    // les mêmes repères, deux activités en parallèle qui commencent (ou finissent) à la même heure restent alignées.
    const bps = [...new Set([c.start, c.end, ...c.tasks.flatMap((t) => [toMin(t.start), endOf(t)])])].sort((a, b) => a - b);
    const hs = bps.slice(1).map((b, i) => { const m = b - bps[i]; return m <= 0 ? 0 : 34 + 24 * Math.log2(1 + m / 10); });
    const needOf = (t) => Math.max(64, n > 1 ? LABEL_SPACE + 10 + (laneW < 160 ? 34 : 0) : lineH(t) + 12);
    [...c.tasks].sort((a, b) => toMin(a.start) - toMin(b.start)).forEach((t) => {
      const a = bps.indexOf(toMin(t.start)), b = bps.indexOf(endOf(t));
      if (b <= a) return;
      let sum = 0;
      for (let i = a; i < b; i++) sum += hs[i];
      const need = needOf(t);
      if (sum < need) for (let i = a; i < b; i++) hs[i] += (need - sum) * (sum ? hs[i] / sum : 1 / (b - a));
    });
    const cSegs = [];
    bps.slice(1).forEach((b, i) => {
      const len = b - bps[i];
      if (len <= 0) return;
      const sg = { from: bps[i], to: b, y, k: hs[i] / len };
      segs.push(sg); cSegs.push(sg); y += hs[i];
    });
    const Yc = (m) => {
      const sg = cSegs.find((x) => m >= x.from && m <= x.to) || (m < c.start ? cSegs[0] : cSegs[cSegs.length - 1]);
      return sg ? sg.y + (Math.min(Math.max(m, sg.from), sg.to) - sg.from) * sg.k : cy;
    };
    let bottom = y;
    lanes.forEach((l, k) => {
      let prevBottom = -1;
      const laneX = X_RAIL + k * laneW;
      [...l.tasks].sort((a2, b2) => toMin(a2.start) - toMin(b2.start)).forEach((t) => {
        const top = Yc(toMin(t.start));
        const h = Math.max(4, Yc(endOf(t)) - top);
        // Texte centré sur la hauteur de la capsule ; décalé plus bas seulement s'il chevaucherait le précédent
        const lh = n > 1 ? LABEL_SPACE + 10 + (laneW < 160 ? 34 : 0) : lineH(t);
        const mid = isPJ(getPrefs()) ? top + Math.max(0, (h - lh) / 2) : top;
        const ly = Math.max(mid, prevBottom + 4);
        prevBottom = ly + lh;
        items.push({ t, top, h, ly, laneX, laneW, n, person: l.person, pushed: ly > mid + 2 || (!isPJ(getPrefs()) && ly > top + 2) });
      });
      bottom = Math.max(bottom, prevBottom);
    });
    labelsBottom = bottom;
    if (n > 1) {
      const fork = cy - 10, merge = bottom + 6;
      labelsBottom = merge + 4;
      for (let k = 1; k < n; k++) branches.push({ cx: X_RAIL + k * laneW + 20, fork, merge });
    }
  });
  const total = y;
  // Y d'un instant ; à une frontière, « fin » prend le premier morceau et « début » le dernier
  const Y = (m, end) => {
    const list = end ? segs : [...segs].reverse();
    const sg = list.find((x) => m >= x.from && m <= x.to) || (m < segs[0].from ? segs[0] : segs[segs.length - 1]);
    return sg.y + (Math.min(Math.max(m, sg.from), sg.to) - sg.from) * sg.k;
  };
  // Heures pleines (sauf dans une coupure)
  const ticks = [];
  for (let h = Math.ceil(cs[0].start / 60) * 60; h <= cs[cs.length - 1].end; h += 60) {
    const sg = segs.find((x) => h >= x.from && h <= x.to);
    if (sg && !sg.cut) ticks.push(h);
  }
  const gapMids = segs.filter((x) => x.gap && x.gap.g >= 10 && x.gap.bottom - x.gap.top >= 24).map((x) => (x.gap.top + x.gap.bottom) / 2);
  const H = Math.max(total, labelsBottom, ...items.map((it) => it.ly + LABEL_SPACE)) + 10;
  const nowY = today && nm >= cs[0].start - 60 && nm <= cs[cs.length - 1].end + 60 ? Y(nm) : null;
  // Temps libres entre les blocs
  const gaps = [];
  segs.forEach((sg, i) => {
    if (!sg.gap || sg.gap.g < 10) return;
    const next = cs.find((c) => c.start === sg.to);
    gaps.push({ from: sg.from, to: sg.to, top: sg.gap.top, bottom: sg.gap.bottom, inGap: today && nm >= sg.from && nm < sg.to, next: next.tasks[0] });
  });
  // Branches des activités en parallèle : traits droits, coins arrondis
  const R = 10;
  const branchPath = ({ cx, fork, merge }) => `M${SPINE} ${fork - R}Q${SPINE} ${fork} ${SPINE + R} ${fork}L${cx - R} ${fork}Q${cx} ${fork} ${cx} ${fork + R}L${cx} ${merge - R}Q${cx} ${merge} ${cx - R} ${merge}L${SPINE + R} ${merge}Q${SPINE} ${merge} ${SPINE} ${merge - R}`;
  return (
    <div className="tlx" ref={ref} style={{ height: H }}>
      {ticks.map((h) => (
        <div key={h} className={'tlx-tick' + (gapMids.some((m) => Math.abs(m - Y(h)) < 13) ? ' bare' : '')} style={{ top: Y(h) }}><span>{fromMin(h)}</span></div>
      ))}
      {segs.filter((x) => x.cut).map((x) => (
        <div key={'cut' + x.from} className="tlx-cut" style={{ top: x.y, height: GAP_PX }} aria-hidden="true"><i /><i /></div>
      ))}
      {gaps.map((g) => {
        const mid = (g.top + g.bottom) / 2;
        if (g.bottom - g.top < 24) return null;
        return (
          <div key={'g' + g.from} className="tlx-gap" style={{ top: mid - 11, left: X_RAIL + 52 }}>
            <Icon name={g.inGap ? 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z' : 'M5 12h14'} size={14} />
            {g.inGap ? <span><b>{durLabel(Math.ceil(g.to - nm))}</b> avant « {g.next.title} »</span> : <span><b>{durLabel(g.to - g.from)}</b> de libre · {fromMin(g.from)} – {fromMin(g.to)}</span>}
          </div>
        );
      })}
      <span className="tlx-spine" style={{ left: SPINE - 1, top: 14, height: total - 14 }} aria-hidden="true" />
      {branches.length > 0 && (
        <svg className="tlx-branches" width="100%" height={H} aria-hidden="true">
          {branches.map((b2, i) => <path key={i} d={branchPath(b2)} />)}
        </svg>
      )}
      {items.map(({ t, top, h, ly, laneX, laneW, n, person, pushed }) => {
        const tm = timing(t, date, now);
        const pw = n > 1 ? 32 : 40;
        const x = laneX + (40 - pw) / 2;
        const p = person && people.find((q) => q.id === person);
        return (
          <div key={t.id} className={'tlx-item' + (t.done ? ' done' : '') + (t.foreign ? ' foreign' : '') + (tm.state === 'past' && !t.done ? ' missed' : '')}>
            <span className="tlx-pill-wrap" style={{ top, left: x, height: h, width: pw }}>
              <Pill t={t} tm={tm} width={pw} onClick={() => onOpen(t)} />
            </span>
            {pushed && <span className="tlx-leader" style={{ top: top + Math.min(h, 12) / 2, left: x + pw + 2, height: ly - top + 8 - Math.min(h, 12) / 2 }} aria-hidden="true" />}
            <div lang="fr" className={'tlx-label' + (n > 1 ? ' lane' : '') + (n > 1 && laneW < 160 ? ' narrow' : '')} style={{ top: ly, left: x + pw + (n > 1 && laneW < 160 ? 6 : 10), width: laneX + laneW - x - pw - (n > 1 && laneW < 160 ? 4 : 14) }} onClick={() => onOpen(t)} role="button" tabIndex={0}
              onKeyDown={(e) => { if (e.key === 'Enter') onOpen(t); }}>
              <span className={'tl-time' + (tm.state === 'current' && !t.done ? ' live' : '')}>{p && <Avatar person={p} size={14} />}<span className="ellipsis">{n > 1 ? (laneW < 160 ? t.start : `${t.start} · ${durLabel(t.duration)}`) : timeText(t, tm)}</span></span>
              <b className="tl-title">{t.title}</b>
              {n === 1 && <Meta t={t} people={people} lists={lists} />}
            </div>
            {n === 1 ? <span className="tlx-check" style={{ top: ly }}><CheckButton t={t} /></span>
              : <span className="tlx-check" style={laneW < 160 ? { top: ly + 48, left: x + pw + 6, right: 'auto' } : { top: ly + 2, left: laneX + laneW - 36, right: 'auto' }}><CheckButton t={t} small /></span>}
          </div>
        );
      })}
      {nowY != null && <div className="tlx-now" style={{ top: nowY }}><b>{fromMin(nm)}</b></div>}
    </div>
  );
}

/* ---------- Fiche d'une tâche ---------- */
function TaskView({ t, onEdit, onClose, onParallel, onPlace, viewDate }) {
  const allTasks = useDayTasks();
  const meals = useStore((s) => s.meals);
  const routines = useStore((s) => s.routines);
  const backlogOk = useStore((s) => s.dayBacklogAvailable);
  const people = useStore((s) => s.day_people);
  const lists = useStore((s) => s.lists);
  const items = useStore((s) => s.list_items);
  const events = useStore((s) => s.events);
  const now = useNow();
  const tm = timing(t, t.date, now);
  const subs = [...(t.subtasks || [])].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'));
  const list = lists.find((l) => l.id === t.list_id);
  const ev = events.find((e) => e.id === t.event_id);
  const meal = meals.find((m) => m.id === t.meal_id);
  const routine = routines.find((r) => r.id === t.routine_id);
  const who = (t.people || []).map((id) => people.find((p) => p.id === id)).filter(Boolean);
  const listItems = list ? items.filter((i) => i.list_id === list.id) : [];
  const setSub = (id, patch) => update('day_tasks', t.id, { subtasks: (t.subtasks || []).map((s) => (s.id === id ? { ...s, ...patch } : s)) });
  const shift = (m) => { haptic(); update('day_tasks', t.id, { start: fromMin(toMin(t.start) + m) }); };
  return (
    <Sheet title={t.title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <button className="link" onClick={onEdit}>{t.foreign ? 'Couleur et icône' : 'Modifier'}</button>
        </div>
        <div className="task-head">
          <span className="task-big-pill" style={{ background: paint(t.color, t.texture) }}><DayIcon icon={t.icon} color={inkFor(t.color)} size={30} fallback={t.title} /></span>
          <span className="grow" style={{ minWidth: 0 }}>
            <span className={'tl-time' + (tm.state === 'current' ? ' live' : '')} style={{ display: 'block' }}>{t.start ? `${t.start} – ${fromMin(endOf(t))} · ${durLabel(t.duration)}` : `Sans horaire · ${durLabel(t.duration)}`}</span>
            <b style={{ fontSize: 22, display: 'block', overflowWrap: 'anywhere' }}>{t.title}</b>
            {tm.state === 'current' && !t.done && <span className="small" style={{ color: t.color }}>En cours · il reste {durLabel(Math.round(tm.left))}</span>}
          </span>
          <CheckButton t={t} />
        </div>
        {tm.state === 'current' && <span className="task-progress" style={{ '--c': t.color }}><i style={{ width: `${tm.progress * 100}%` }} /></span>}
        {t.foreign ? null : !t.date ? (
          <div className="stack" style={{ gap: 8 }}>
            <span className="muted small">{t.backlog_week ? `À caser la semaine du ${shortDay(t.backlog_week)}` : 'À caser plus tard'} · sans jour</span>
            <div className="row" style={{ gap: 8 }}>
              <button className="btn primary grow" onClick={async () => { await assignDay(t, viewDate, allTasks); onClose(); }}>Mettre au {shortDay(viewDate)}</button>
              <label className="btn date-btn"><Icon name="calendar" size={16} />Autre jour
                <input type="date" onChange={async (e) => { if (e.target.value) { await assignDay(t, e.target.value, allTasks); onClose(); } }} aria-label="Choisir le jour" /></label>
            </div>
          </div>
        ) : !t.start && <button className="btn primary block" onClick={onPlace}>Placer dans la journée</button>}
        {!t.foreign && t.date && !t.start && backlogOk && <button className="link" style={{ alignSelf: 'flex-start', marginTop: -6 }} onClick={async () => { await unassignDay(t); onClose(); }}>Retirer le jour (remettre « à caser »)</button>}
        {t.start && !t.foreign && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button className="btn sm" onClick={() => shift(-15)}>− 15 min</button>
            <button className="btn sm" onClick={() => shift(15)}>+ 15 min</button>
            <button className="btn sm" onClick={onParallel}><Icon name="M8 4v16M16 4v16" size={14} stroke={2.2} />En parallèle</button>
            <button className="btn sm" onClick={() => { haptic(); update('day_tasks', t.id, { start: null, position: 999 }); onClose(); }}>Retirer l’horaire</button>
          </div>
        )}
        {who.length > 0 && !t.foreign && (
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            {who.map((p) => <span key={p.id} className="person-chip"><Avatar person={p} size={20} />{p.name}</span>)}
          </div>
        )}
        {t.foreign && (
          <div className="shared-info">
            <span className="person-chip shared-by"><OwnerFace id={t.user_id} size={20} />Pour info : c’est ce que fait cette personne</span>
            <span className="muted small">Ce n’est pas dans ton agenda. Elle te le partage pour que tu le saches.</span>
            <button className="btn block" onClick={() => { hideShared(t); onClose(); }}><Icon name="M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A9.8 9.8 0 0 1 12 5c5 0 9 5 9 7a10 10 0 0 1-2.4 3.4M6.6 6.6C4.4 8 3 10.4 3 12c0 2 4 7 9 7a9.5 9.5 0 0 0 4.4-1.1" size={17} />Masquer de ma Journée</button>
          </div>
        )}
        {!t.foreign && t.shared_with?.length > 0 && (
          <span className="person-chip shared-by"><Faces people={t.shared_with.map((id) => ({ id }))} size={20} />Partagée</span>
        )}
        {subs.length > 0 && (
          <section className="stack" style={{ gap: 6 }}>
            <h3 className="caps" style={{ margin: 0 }}>Sous-tâches · {subs.filter((s) => s.done).length}/{subs.length}</h3>
            <div className="card-rows">
              {subs.map((s) => {
                const p = people.find((x) => x.id === s.person);
                return (
                  <label key={s.id} className="item-row sub-row" style={{ '--c': t.color }}>
                    <input type="checkbox" checked={!!s.done} onChange={() => { haptic(); setSub(s.id, { done: !s.done }); }} />
                    <span className={'grow' + (s.done ? ' muted' : '')} style={{ textDecoration: s.done ? 'line-through' : 'none' }}>{s.title}</span>
                    {s.time && <span className="muted small">{s.time}</span>}
                    {p && <Avatar person={p} size={20} />}
                  </label>
                );
              })}
            </div>
          </section>
        )}
        {(t.place || t.price != null || list || ev || meal || routine) && (
          <div className="card-rows">
            {t.place && (
              <a className="item-row" href={mapPlace(t.place, t.place_lat, t.place_lon)} target="_blank" rel="noreferrer">
                <Icon name="pin" size={18} /><span className="grow">{t.place}<span className="muted small" style={{ display: 'block' }}>Ouvrir dans Google Maps</span></span><Icon name="right" size={16} />
              </a>
            )}
            {t.price != null && <div className="item-row"><Icon name="M15 6.5A5.5 5.5 0 1 0 15 17.5M4 10.5h8M4 13.5h8" size={18} /><span className="grow">Coût</span><b>{euro(t.price)}</b></div>}
            {list && (
              <a className="item-row" href={href('/liste/' + list.id)}>
                <span className="dot" style={{ background: list.color, width: 10, height: 10 }} aria-hidden="true" />
                <span className="grow">{list.name}<span className="muted small"> · {listItems.filter((i) => !i.done).length} à faire</span></span>
                <Icon name="right" size={16} />
              </a>
            )}
            {meal && (
              <a className="item-row" href={href('/menus')}>
                <Icon name="M7 3v8a2 2 0 0 0 2 2v8M7 3v5M11 3v5M17 3c-1.7 0-3 2-3 5s1.3 4 3 4v9" size={18} />
                {isPJ(getPrefs()) && <Plate items={meal.items?.length ? meal.items : [{ n: meal.title }]} size={44} />}
                <span className="grow">{meal.title}<span className="muted small"> · {MEAL_SLOT[meal.slot] || 'Repas'} dans les Menus</span></span>
                <Icon name="right" size={16} />
              </a>
            )}
            {routine && (
              <a className="item-row" href={href('/routine/' + routine.id)}>
                <span className="dot" style={{ background: routine.color, width: 10, height: 10 }} aria-hidden="true" />
                <span className="grow">{routine.name}<span className="muted small"> · {(routine.steps || []).length} étape{(routine.steps || []).length > 1 ? 's' : ''}</span></span>
                <Icon name="right" size={16} />
              </a>
            )}
            {ev && (
              <a className="item-row" href={href('/evenement/' + ev.id)}>
                <Icon name="calendar" size={18} />
                <span className="grow">{ev.title}<span className="muted small"> · {ev.all_day ? 'journée' : new Date(ev.starts_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</span></span>
                <Icon name="right" size={16} />
              </a>
            )}
          </div>
        )}
        {t.house_task_ids?.length > 0 && <HouseLinks t={t} />}
        {t.notes && <p style={{ margin: 0, whiteSpace: 'pre-wrap' }}>{t.notes}</p>}
      </div>
    </Sheet>
  );
}

/** Tâches de Ménage reliées : on peut les cocher une par une */
function HouseLinks({ t }) {
  const tasks = useStore((s) => s.house_tasks);
  const done = useStore((s) => s.house_done);
  const rooms = useStore((s) => s.house_rooms);
  const members = useStore((s) => s.house_members);
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const mine = members.find((m) => m.user_id === me);
  const iso = t.date || ymdLocal(new Date());
  const linked = (t.house_task_ids || []).map((id) => tasks.find((x) => x.id === id)).filter(Boolean);
  if (!linked.length) return null;
  return (
    <section className="stack" style={{ gap: 6 }}>
      <span className="caps">Ménage</span>
      <div className="card-rows">
        {linked.map((x) => {
          const d = houseDoneOn(x.id, done, iso);
          const room = rooms.find((r) => r.id === x.room_id);
          return (
            <div key={x.id} className="form-row" style={{ gap: 12 }}>
              <button type="button" className={'tl-check sm' + (d ? ' on' : '')} style={{ '--c': x.color, ...(d ? { background: x.color, color: inkFor(x.color), borderColor: 'transparent' } : {}) }}
                aria-pressed={!!d} aria-label={d ? `Remettre « ${x.title} » à faire` : `Marquer « ${x.title} » faite`}
                onClick={() => { haptic(d ? 'tap' : 'success'); d ? houseUndoQuick(x, d) : houseDoneQuick(x, mine?.id || houseAssignee(x)); }}>
                {d && <Icon name={CHECK} size={13} stroke={2.6} />}
              </button>
              <a className="grow" href={href('/menage')} style={{ color: 'inherit', textDecoration: 'none' }}>{x.title}<span className="muted small">{room ? ` · ${room.name}` : ''} · {durLabel(x.duration)}</span></a>
            </div>
          );
        })}
      </div>
    </section>
  );
}

/** Une personne à qui j'ai partagé ma Journée, à cocher pour lui partager une activité */
function FriendChip({ share, on, onClick }) {
  const p = usePerson(share.user_id, share.email);
  return <button type="button" aria-pressed={on} onClick={onClick}><Face person={p} size={18} />{p.name}</button>;
}

/* ---------- Création / modification ---------- */
const f0 = (task, initial) => ({ ...task, ...initial });
export function TaskEditor({ task, date, tasks, onClose, initial = {} }) {
  const people = useStore((s) => s.day_people);
  const lists = useStore((s) => s.lists);
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const meals = useStore((s) => s.meals);
  const routines = useStore((s) => s.routines);
  const shares = useStore((s) => s.shares);
  const me = useStore((s) => s.session?.user?.id);
  const linksOk = useStore((s) => s.dayLinksAvailable);
  const routinesOk = useStore((s) => s.routinesAvailable);
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);
  const presets = usePresets();
  const isNew = !task;
  const foreign = !!task?.foreign;
  // Personnes à qui j'ai partagé ma Journée : on choisit, activité par activité, avec qui la partager
  const dayFriends = shares.filter((x) => x.kind === 'day' && x.owner_id === me);
  const [f, setF] = useState(() => ({
    title: '', duration: 30, color: '#F29CB8', texture: 'grain', icon: null, notes: '', price: '', place: '', subtasks: [], people: [], list_id: null, event_id: null, meal_id: null, routine_id: null, shared_with: [], house_task_ids: [],
    date, start: suggestStart(tasks, date), ...task, ...initial,
    price: task?.price != null ? String(task.price).replace('.', ',') : initial.price ?? '',
  }));
  const [picker, setPicker] = useState(null);
  const [newPerson, setNewPerson] = useState(null);
  const backlogOk = useStore((s) => s.dayBacklogAvailable);
  const placeOk = useStore((s) => s.tripSplitAvailable);   // colonnes place_lat / place_lon (025)
  // Quand : un jour précis, cette semaine (sans jour) ou plus tard
  const [when, setWhen] = useState(() => (f0(task, initial).date === null ? (f0(task, initial).backlog_week ? 'semaine' : 'plus-tard') : 'jour'));
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const setSub = (id, p) => set({ subtasks: f.subtasks.map((s) => (s.id === id ? { ...s, ...p } : s)) });
  const dayEvents = useMemo(() => {
    if (!f.date) return [];
    const { longs, timed } = eventsOnDay(events, new Date(f.date + 'T12:00:00'), lookup);
    return [...longs, ...timed];
  }, [events, lookup, f.date]);
  const dayMeals = meals.filter((m) => (m.slot === 'semaine' ? mondayIso(m.date) === mondayIso(f.date || date) : m.date === (f.date || date))).sort((a, b) => (a.slot === 'midi' ? 0 : 1) - (b.slot === 'midi' ? 0 : 1));
  const usableLists = lists.filter((l) => !l.archived);
  const houseOk = useStore((s) => s.dayHouseAvailable);
  const houseTasks = useStore((s) => s.house_tasks);
  const houseRooms = useStore((s) => s.house_rooms);
  // Tâches de Ménage proposées : celles prévues le plus près du jour de l'activité
  const houseChoices = useMemo(() => {
    const d0 = f.date || date;
    const dist = (t) => (t.due ? Math.abs(new Date(t.due) - new Date(d0)) : 9e15);
    return [...houseTasks].sort((a, b) => dist(a) - dist(b)).slice(0, 24);
  }, [houseTasks, f.date, date]);
  const toggleHouse = (t) => {
    const ids = f.house_task_ids || [];
    const on = ids.includes(t.id);
    const next = on ? ids.filter((x) => x !== t.id) : [...ids, t.id];
    const patch = { house_task_ids: next };
    // Nouvelle activité sans nom : elle prend le nom, la durée et la couleur des tâches choisies
    if (isNew && !on) {
      const picked = houseTasks.filter((x) => next.includes(x.id));
      if (!f.title.trim() || f.title.startsWith('Ménage') || houseTasks.some((x) => x.title === f.title)) patch.title = picked.length === 1 ? picked[0].title : 'Ménage : ' + picked.map((x) => x.title.toLowerCase()).join(', ');
      patch.duration = picked.reduce((n, x) => n + (Number(x.duration) || 0), 0) || f.duration;
      if (next.length === 1) { patch.color = t.color || f.color; if (t.icon) patch.icon = t.icon; }
    }
    haptic(); set(patch);
  };

  async function save() {
    const title = f.title.trim();
    if (!title) { toast('Donne un nom à l’activité.'); return; }
    const price = String(f.price ?? '').trim() ? Number(String(f.price).replace(/\s|€/g, '').replace(',', '.')) : null;
    if (price != null && !Number.isFinite(price)) { toast('Le prix n’est pas un nombre.'); return; }
    const dated = when === 'jour';
    const row = {
      date: dated ? (f.date || date) : null, start: dated ? f.start || null : null,
      ...(backlogOk ? { backlog_week: when === 'semaine' ? mondayIso(f.backlog_week || f.date || date) : null } : {}), duration: Math.min(1440, Math.max(1, Math.round(Number(f.duration)) || 30)), title, color: f.color, texture: f.texture, icon: f.icon,
      notes: f.notes?.trim() || null, price, place: f.place?.trim() || null,
      ...(placeOk ? { place_lat: f.place?.trim() ? f.place_lat ?? null : null, place_lon: f.place?.trim() ? f.place_lon ?? null : null } : {}), list_id: f.list_id || null, event_id: f.event_id || null,
      people: f.people, subtasks: f.subtasks.filter((s) => s.title.trim()).map((s) => ({ ...s, title: s.title.trim() })),
    };
    if (houseOk) row.house_task_ids = f.house_task_ids || [];
    if (linksOk) Object.assign(row, { meal_id: f.meal_id || null, routine_id: f.routine_id || null, shared_with: (f.shared_with || []).filter((id) => dayFriends.some((x) => x.user_id === id)) });
    haptic();
    if (foreign) {
      // Activité partagée avec moi : son apparence ne change que chez moi, le reste est commun
      const { color, texture, icon, list_id, event_id, people, meal_id, routine_id, shared_with, ...common } = row;
      setLook(task.id, { color, texture, icon });
      await update('day_tasks', task.id, common);
    } else if (isNew) await insert('day_tasks', { ...row, done: false });
    else await update('day_tasks', task.id, row);
    onClose();
  }
  function applyPreset(p) {
    haptic();
    set({ title: p.title, duration: p.duration, color: p.color, texture: p.texture, icon: p.icon });
  }
  function pickEvent(id) {
    const e = events.find((x) => x.id === id);
    if (!e) { set({ event_id: null }); return; }
    const patch = { event_id: id };
    if (!f.title.trim()) patch.title = e.title;
    // Couleur de l'agenda par défaut ; la changer ici ne touche pas l'agenda
    if (isNew) patch.color = lookup.color(e);
    if (isLong(e)) patch.start = null;
    if (!e.all_day && !isLong(e)) {
      const s = new Date(e.starts_at), en = new Date(e.ends_at);
      patch.start = fromMin(s.getHours() * 60 + s.getMinutes());
      patch.duration = Math.max(1, Math.round((en - s) / 60000));
    }
    set(patch);
  }
  function pickMeal(id) {
    const m = meals.find((x) => x.id === id);
    const patch = { meal_id: id || null };
    if (m && !f.title.trim()) patch.title = m.slot === 'semaine' ? m.title : `${MEAL_SLOT[m.slot]} · ${m.title}`;
    if (m && isNew && m.prep_minutes && Number(f.duration) === 30) patch.duration = m.prep_minutes;
    set(patch);
  }
  function pickRoutine(id) {
    const r = routines.find((x) => x.id === id);
    const patch = { routine_id: id || null };
    if (r && !f.title.trim()) patch.title = r.name;
    if (r && isNew) patch.color = r.color;
    set(patch);
  }
  async function addPerson() {
    const name = (newPerson || '').trim();
    if (!name) { setNewPerson(null); return; }
    const colors = ['#F29CB8', '#7EC4EE', '#F5C451', '#5DB37E', '#A99BE8', '#F2994A'];
    const p = await insert('day_people', { name, color: colors[people.length % colors.length], position: people.length });
    set({ people: [...f.people, p.id] });
    setNewPerson(null);
  }

  // Activité qu'on nous partage, pour info : seule son apparence change, et seulement chez soi
  if (foreign) return (
    <Sheet title="Couleur et icône" onClose={onClose}>
      <div className="stack task-editor" style={{ gap: 14 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Chez toi</b><span />
        </div>
        <div className="task-title-row">
          <button type="button" className="task-big-pill" style={{ background: paint(f.color, f.texture) }} onClick={() => setPicker('look')} aria-label="Changer l’icône et la couleur">
            <DayIcon icon={f.icon} color={inkFor(f.color)} size={30} fallback={f.title} />
          </button>
          <b className="grow" style={{ fontSize: 20 }}>{f.title}</b>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Touche la pastille pour changer l’icône et la couleur. Activité partagée avec toi pour info. Ta couleur et ton icône ne changent que chez toi.</p>
        <button type="button" className="btn block" onClick={() => { hideShared(task); onClose(); }}>Masquer de ma Journée</button>
      
        <div className="q-foot"><button type="button" onClick={() => { haptic(); setLook(task.id, { color: f.color, texture: f.texture, icon: f.icon }); onClose(); }} className="btn primary q-main">Enregistrer</button></div>
      </div>
      {(picker === 'look' || picker === 'icon' || picker === 'color') && <LookSheet look={f} name={f.title} textures start={picker === 'color' ? 'color' : 'icon'} onChange={set} onClose={() => setPicker(null)} />}
    </Sheet>
  );
  const mode = when !== 'jour' ? 'plus-tard' : f.start ? 'heure' : 'sans';
  const setMode = (m) => {
    haptic();
    if (m === 'heure') { setWhen('jour'); set({ date: f.date || date, start: f.start || suggestStart(tasks, f.date || date) }); }
    else if (m === 'sans') { setWhen('jour'); set({ date: f.date || date, start: null }); }
    else setWhen(backlogOk ? 'semaine' : 'jour');
  };
  const dur = Math.min(1440, Math.max(1, Math.round(Number(f.duration)) || 30));
  const linkCount = [f.meal_id, f.routine_id, f.list_id, f.event_id].filter(Boolean).length + (f.house_task_ids?.length || 0);
  const hasMore = !!(f.subtasks?.length || f.price || f.notes || linkCount || (f.shared_with || []).length);
  const [more, setMore] = useState(hasMore);
  const peopleLabel = f.people.length ? people.filter((p) => f.people.includes(p.id)).map((p) => p.name).join(', ') : 'Moi seul·e';
  return (
    <Sheet title={isNew ? 'Nouvelle activité' : 'Modifier l’activité'} onClose={onClose}>
      <form className="stack task-editor" style={{ gap: 16 }} onSubmit={(e) => { e.preventDefault(); save(); }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouvelle activité' : 'Modifier l’activité'}</b><span />
        </div>

        {isNew && (
          <div className="preset-row" role="list" aria-label="Activités habituelles">
            {orderedPresets(presets).map((p) => (
              <button type="button" key={p.id} role="listitem" className={'preset' + (f.title === p.title ? ' on' : '') + (p.kind === 'categorie' ? ' is-cat' : '')} onClick={() => applyPreset(p)}>
                <span className="preset-pill" style={{ background: paint(p.color, p.texture) }}><DayIcon icon={p.icon} color={inkFor(p.color)} size={20} fallback={p.title} /></span>
                <span className="ellipsis">{p.title}</span>
                <span className="muted">{durLabel(p.duration)}</span>
              </button>
            ))}
          </div>
        )}

        <div className="task-title-row">
          <button type="button" className="task-big-pill" style={{ background: paint(f.color, f.texture) }} onClick={() => setPicker('look')} aria-label="Changer l’icône et la couleur">
            <DayIcon icon={f.icon} color={inkFor(f.color)} size={30} fallback={f.title || '+'} />
          </button>
          <AutoText className="q-title grow" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Que fais-tu ?" aria-label="Nom de l’activité" enterKeyHint="done" onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.currentTarget.blur(); } }} />
        </div>

        <section className="q-sec">
          <div className="segmented light when-seg" role="radiogroup" aria-label="Quand">
            {[['heure', 'À une heure'], ['sans', 'Sans horaire'], ...(backlogOk ? [['plus-tard', 'Plus tard']] : [])].map(([id, l]) => (
              <button key={id} type="button" role="radio" aria-checked={mode === id} onClick={() => setMode(id)}>{l}</button>
            ))}
          </div>
          {mode === 'plus-tard' ? (
            <>
              <div className="q-chips" role="radiogroup" aria-label="Plus tard">
                {[['semaine', 'Cette semaine'], ['plus-tard', 'Un jour, plus tard']].map(([id, l]) => (
                  <button key={id} type="button" role="radio" aria-checked={when === id} className={when === id ? 'on' : ''} onClick={() => setWhen(id)}>{l}</button>
                ))}
              </div>
              <span className="q-why" style={{ textAlign: 'left' }}>{when === 'semaine'
                ? `Elle attend dans « À caser » pour la semaine du ${shortDay(mondayIso(f.backlog_week || f.date || date))}.`
                : 'Elle attend dans « À caser », onglet Plus tard.'}</span>
            </>
          ) : (
            <>
              <DateChips label="Jour" value={f.date || date} onChange={(d) => set({ date: d })} />
              {mode === 'heure'
                ? <TimeRange start={f.start} duration={dur} onChange={({ start, duration }) => set({ start, duration })} durations={[15, 30, 45, 60, 120]} />
                : (
                  <div className="q-sec" style={{ gap: 6 }}>
                    <span className="q-lab">Durée · dans le méli-mélo</span>
                    <div className="q-chips" role="radiogroup" aria-label="Durée">
                      {[15, 30, 45, 60, 120].map((d) => <button type="button" key={d} role="radio" aria-checked={dur === d} className={dur === d ? 'on' : ''} onClick={() => set({ duration: d })}>{durLabel(d)}</button>)}
                      <label className="dur-custom"><input type="number" inputMode="numeric" min="1" max="1440" step="1" value={f.duration} onChange={(e) => set({ duration: e.target.value })} aria-label="Durée en minutes" /> min</label>
                    </div>
                  </div>
                )}
            </>
          )}
          {mode === 'plus-tard' && (
            <div className="q-chips" role="radiogroup" aria-label="Durée">
              {[15, 30, 45, 60, 120].map((d) => <button type="button" key={d} role="radio" aria-checked={dur === d} className={dur === d ? 'on' : ''} onClick={() => set({ duration: d })}>{durLabel(d)}</button>)}
            </div>
          )}
        </section>

        <div className="q-group">
          {!foreign && (
            <Fold icon={PEOPLE_ICON} label="Avec qui" value={peopleLabel}>
              <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
                {people.map((p) => (
                  <button type="button" key={p.id} aria-pressed={f.people.includes(p.id)}
                    onClick={() => set({ people: f.people.includes(p.id) ? f.people.filter((x) => x !== p.id) : [...f.people, p.id] })}>
                    <Avatar person={p} size={18} />{p.name}
                  </button>
                ))}
                {newPerson == null
                  ? <button type="button" onClick={() => setNewPerson('')}><Icon name="plus" size={14} stroke={2.2} />Personne</button>
                  : <input className="input" style={{ width: 150, height: 36 }} autoFocus value={newPerson} placeholder="Prénom" aria-label="Prénom de la personne"
                      onChange={(e) => setNewPerson(e.target.value)} onBlur={addPerson} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addPerson(); } }} />}
              </div>
              {!people.length && <span className="muted small">Ajoute des personnes pour répartir les tâches faites à plusieurs.</span>}
            </Fold>
          )}
          <div style={{ padding: '0 14px' }}>
            <PlaceInput label="Lieu" value={f.place ? { label: f.place, name: f.place.split(',')[0], lat: f.place_lat ?? null, lon: f.place_lon ?? null } : null} allowFreeText
              placeholder="Adresse, magasin, parc…" onPick={(p) => set({ place: p.label, place_lat: p.lat ?? null, place_lon: p.lon ?? null })} onClear={() => set({ place: '', place_lat: null, place_lon: null })} />
          </div>
        </div>
        {f.place && <a className="link" style={{ alignSelf: 'flex-start', marginTop: -6 }} href={mapPlace(f.place, f.place_lat, f.place_lon)} target="_blank" rel="noopener">Voir sur Google Maps</a>}

        {foreign && (
          <p className="banner soft" style={{ margin: 0 }}>Partagée avec toi : l’heure, le nom et les sous-tâches sont communs. La couleur et l’icône que tu choisis ne changent que chez toi.</p>
        )}

        <More open={more} onToggle={() => setMore(!more)} hint={'sous-tâches, prix, lier à un repas ou une liste, notes' + (linkCount ? ` (${linkCount} lien${linkCount > 1 ? 's' : ''})` : '')} />
        {more && <>
        {!foreign && linksOk && dayFriends.length > 0 && (
          <section className="stack" style={{ gap: 6 }}>
            <span className="q-lab">Partager cette activité avec</span>
            <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {dayFriends.map((x) => <FriendChip key={x.id} share={x} on={(f.shared_with || []).includes(x.user_id)}
                onClick={() => { haptic(); set({ shared_with: (f.shared_with || []).includes(x.user_id) ? f.shared_with.filter((id) => id !== x.user_id) : [...(f.shared_with || []), x.user_id] }); }} />)}
            </div>
            <span className="muted small">Elle la voit « pour info », sans que ce soit dans son agenda. Les autres activités restent privées.</span>
          </section>
        )}
        <section className="stack" style={{ gap: 8 }}>
          <span className="q-lab">Sous-tâches</span>
          {f.subtasks.map((s) => (
            <div key={s.id} className="sub-edit" style={{ '--c': f.color }}>
              <input type="checkbox" checked={!!s.done} onChange={() => setSub(s.id, { done: !s.done })} aria-label="Fait" />
              <input className="input grow" value={s.title} onChange={(e) => setSub(s.id, { title: e.target.value })} placeholder="Sous-tâche" aria-label="Sous-tâche" />
              <TimeField compact allowEmpty label="Heure de la sous-tâche" value={s.time || ''} onChange={(v) => setSub(s.id, { time: v || null })} />
              {people.length > 0 && (
                <select className="input sub-person" value={s.person || ''} onChange={(e) => setSub(s.id, { person: e.target.value || null })} aria-label="Qui s’en charge">
                  <option value="">—</option>
                  {people.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              )}
              <button type="button" className="icon-btn sm ghost" aria-label="Retirer la sous-tâche" onClick={() => set({ subtasks: f.subtasks.filter((x) => x.id !== s.id) })}><Icon name="M6 6l12 12M18 6L6 18" size={14} /></button>
            </div>
          ))}
          <button type="button" className="btn" onClick={() => set({ subtasks: [...f.subtasks, { id: newSubId(), title: '', time: null, done: false, person: null }] })}>
            <Icon name="plus" size={16} stroke={2} />Ajouter une sous-tâche
          </button>
        </section>
        <label className="field price-field"><span className="q-lab">Prix</span><span className="price-input"><input className="input" inputMode="decimal" value={f.price} onChange={(e) => set({ price: e.target.value })} placeholder="0,00" aria-label="Prix" /><span aria-hidden="true">€</span></span></label>
        {!foreign && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Lier à</span><div className="card-rows">
          {linksOk && (
            <label className="form-row">
              <span>Un repas</span>
              <select value={f.meal_id || ''} onChange={(e) => pickMeal(e.target.value)} aria-label="Repas des Menus lié">
                <option value="">{dayMeals.length ? 'Aucun' : 'Aucun repas ce jour-là'}</option>
                {dayMeals.map((m) => <option key={m.id} value={m.id}>{MEAL_SLOT[m.slot] || 'Repas'} · {m.title}</option>)}
                {f.meal_id && !dayMeals.some((m) => m.id === f.meal_id) && <option value={f.meal_id}>{meals.find((m) => m.id === f.meal_id)?.title || 'Repas'}</option>}
              </select>
            </label>
          )}
          {linksOk && routinesOk && (
            <label className="form-row">
              <span>Un soin</span>
              <select value={f.routine_id || ''} onChange={(e) => pickRoutine(e.target.value)} aria-label="Soin lié">
                <option value="">Aucun</option>
                {routines.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}
              </select>
            </label>
          )}
          <label className="form-row">
            <span>Une liste</span>
            <select value={f.list_id || ''} onChange={(e) => set({ list_id: e.target.value || null })} aria-label="Liste liée">
              <option value="">Aucune</option>
              {usableLists.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select>
          </label>
          <label className="form-row">
            <span>Un événement</span>
            <select value={f.event_id || ''} onChange={(e) => pickEvent(e.target.value)} aria-label="Événement lié">
              <option value="">Aucun</option>
              {dayEvents.map((e) => <option key={e.id} value={e.id}>{e.title}{e.all_day ? '' : ' · ' + new Date(e.starts_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</option>)}
              {f.event_id && !dayEvents.some((e) => e.id === f.event_id) && <option value={f.event_id}>{events.find((e) => e.id === f.event_id)?.title || 'Événement'}</option>}
            </select>
          </label>
        </div></div>}
        {!foreign && houseOk && houseTasks.length > 0 && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="q-lab">Tâches de Ménage faites pendant cette activité</span>
            <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              {houseChoices.map((t) => {
                const on = (f.house_task_ids || []).includes(t.id);
                const room = houseRooms.find((r) => r.id === t.room_id);
                return (
                  <button type="button" key={t.id} aria-pressed={on} onClick={() => toggleHouse(t)}>
                    <span className="dot" style={{ width: 9, height: 9, background: t.color }} aria-hidden="true" />{t.title}
                    <span className="muted" style={{ fontWeight: 600 }}>{room ? ` · ${room.name}` : ''}{t.due ? ` · ${new Date(t.due + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })}` : ''}</span>
                  </button>
                );
              })}
            </div>
            <span className="muted small">Cocher l’activité les marque faites dans Ménage.</span>
          </div>
        )}
        <label className="field"><span className="q-lab">Notes</span><textarea className="input" rows={3} value={f.notes || ''} onChange={(e) => set({ notes: e.target.value })} aria-label="Notes" /></label>
        </>}

        {foreign && (
          <button type="button" className="btn block" onClick={() => { const p = currentPrefs(); setPrefs({ dayHidden: [...(p.dayHidden || []), task.id] }); toast(`« ${task.title} » n’apparaît plus dans ta Journée.`); onClose(); }}>Retirer de ma Journée</button>
        )}
        {!isNew && !foreign && (
          <div className="row" style={{ gap: 8, justifyContent: 'center' }}>
            <button type="button" className="btn" onClick={async () => { const { id, created_at, foreign: _f, ...rest } = task; await insert('day_tasks', { ...rest, done: false, done_at: null }); toast('Activité dupliquée.'); onClose(); }}>Dupliquer</button>
            <button type="button" className="q-danger" onClick={async () => { if (!await ask(`Supprimer « ${task.title} » ?`)) return; await remove('day_tasks', task.id); onClose(); }}><Icon name="trash" size={17} />Supprimer</button>
          </div>
        )}
        <Foot label={isNew ? 'Ajouter à la journée' : 'Enregistrer'} missing={!f.title.trim() ? 'Donne un nom à l’activité pour l’ajouter.' : null} />
      </form>
      {(picker === 'look' || picker === 'icon' || picker === 'color') && <LookSheet look={f} name={f.title} textures start={picker === 'color' ? 'color' : 'icon'} onChange={set} onClose={() => setPicker(null)} />}
    </Sheet>
  );
}

/* ---------- Méli-mélo : les tâches sans horaire, dans l'ordre voulu, avant de les placer ---------- */
const MM_COLORS = ['#F29CB8', '#7EC4EE', '#F5C451', '#5DB37E', '#A99BE8', '#F08A75', '#7FD1B2', '#C9A27E'];
const foldTxt = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
/** Une action par défaut ou une icône dont les mots-clés correspondent au texte saisi */
async function guessFrom(title, presets) {
  const f = foldTxt(title);
  const p = presets.find((x) => foldTxt(x.title) === f) || presets.find((x) => f.includes(foldTxt(x.title)));
  if (p) return { color: p.color, texture: p.texture, icon: p.icon, duration: p.duration };
  const words = f.split(/[^a-z0-9]+/).filter((w) => w.length > 3);
  const fits = (kw) => words.some((w) => foldTxt(kw).split(/\s+/).some((k) => k === w || (w.length > 4 && k.length > 3 && (k.startsWith(w.slice(0, -1)) || w.startsWith(k)))));
  const hit = Object.entries(BUNDLED).find(([, v]) => fits(v.k));
  if (hit) return { icon: hit[0] };
  // Bibliothèque complète : mots-clés français des icônes du quotidien et des activités
  try {
    const lib = await loadIconLib();
    const names = new Set(lib.SECTIONS.filter((s) => s.id === 'courant' || s.id === 'activites').flatMap((s) => s.names));
    const found = lib.INDEX.find(([n, text]) => names.has(n) && fits(text));
    return found ? { icon: found[0] } : {};
  } catch { return {}; }
}

function Melimelo({ items, date, onOpen, onPlace, onPlan }) {
  const presets = usePresets();
  const [text, setText] = useState('');
  const listRef = useRef(null);
  const dnd = useDragSort((ids) => ids.forEach((id, i) => update('day_tasks', id, { position: i })));
  async function add() {
    const title = text.trim();
    if (!title) return;
    haptic();
    setText('');
    const max = items.reduce((m, t) => Math.max(m, t.position || 0), -1);
    await insert('day_tasks', {
      date, start: null, duration: 30, title, color: MM_COLORS[items.length % MM_COLORS.length], texture: 'grain', icon: null,
      subtasks: [], people: [], done: false, position: max + 1, ...(await guessFrom(title, presets)),
    });
  }
  const total = items.reduce((s, t) => s + (Number(t.duration) || 0), 0);
  return (
    <section className="melimelo">
      <div className="between">
        <h2 className="caps" style={{ whiteSpace: 'nowrap' }}>Méli-mélo{items.length ? ` · ${durLabel(total)}` : ''}</h2>
        {items.length > 0 && <button className="btn sm mm-plan" onClick={onPlan}><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={15} />Horaires</button>}
      </div>
      {items.length > 0 && (
        <div className="mm-list" ref={listRef}>
          {items.map((t) => (
            <div key={t.id} data-id={t.id} className={'drag-row mm-row' + (t.done ? ' done' : '')}>
              <button className="mm-main" onClick={() => onOpen(t)}>
                <TaskBadge t={t} size={17} />
                <span className="grow ellipsis">{t.title}</span>
                <span className="muted small">{durLabel(t.duration)}</span>
              </button>
              <button className="link mm-place" onClick={() => onPlace(t)} aria-label={`Placer « ${t.title} » dans la journée`}><Icon name="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" size={16} /><span className="txt">Placer</span></button>
              <DragHandle dnd={dnd} id={t.id} box={() => listRef.current} label={`${t.title}`} />
            </div>
          ))}
        </div>
      )}
      <form className="mm-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Icon name="plus" size={18} stroke={2} />
        <AutoText className="input" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done"
          placeholder={items.length ? 'Ajouter…' : 'En vrac, sans horaire…'} aria-label="Ajouter au méli-mélo" />
        {text.trim() && <button className="btn sm primary">Ajouter</button>}
      </form>
      {items.length > 1 && <p className="muted small mm-help" style={{ margin: 0 }}>Glisse ≡ pour l’ordre, puis « Horaires » les place à la suite.</p>}
    </section>
  );
}

/** Place tout le méli-mélo à la suite, à partir d'une heure, en sautant les créneaux déjà pris */
function PlanSheet({ items, placed, date, onClose }) {
  const [start, setStart] = useState(() => suggestStart(placed, date));
  const [pause, setPause] = useState(5);
  const [avoid, setAvoid] = useState(true);
  const { out, overflow } = scheduleSequence(items, placed, toMin(start) ?? 540, pause, avoid);
  async function apply() {
    haptic();
    await Promise.all(out.map((x) => update('day_tasks', x.id, { start: x.start })));
    toast(`${out.length} tâche${out.length > 1 ? 's placées' : ' placée'} dans la journée.`);
    onClose();
  }
  return (
    <Sheet title="Donner des horaires" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>Donner des horaires</b>
          <span style={{ width: 60 }} />
        </div>
        <div className="card-rows">
          <div className="form-row"><span>Commencer à</span><TimeField label="Heure de début" value={start} onChange={(v) => v && setStart(v)} /></div>
        </div>
        <div className="stack" style={{ gap: 6 }}>
          <span className="field-label">Pause entre deux tâches</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {[0, 5, 10, 15, 30].map((m) => <button key={m} aria-pressed={pause === m} onClick={() => setPause(m)}>{m ? durLabel(m) : 'Aucune'}</button>)}
          </div>
        </div>
        {placed.length > 0 && (
          <Toggle label="Éviter les tâches déjà placées" checked={avoid} onChange={setAvoid} />
        )}
        <div className="card-rows">
          {out.map((x) => {
            const t = items.find((i) => i.id === x.id);
            return (
              <div key={x.id} className="item-row" style={{ gap: 10 }}>
                <span className="muted small" style={{ width: 92, fontVariantNumeric: 'tabular-nums' }}>{x.start} – {fromMin(toMin(x.start) + t.duration)}</span>
                <span className="dot" style={{ background: t.color, width: 10, height: 10 }} aria-hidden="true" />
                <span className="grow ellipsis">{t.title}</span>
              </div>
            );
          })}
        </div>
        {overflow.length > 0 && <p className="small minus" style={{ margin: 0 }}>{overflow.length} tâche{overflow.length > 1 ? 's dépassent' : ' dépasse'} minuit et resteront dans le méli-mélo.</p>}
        <div className="q-foot"><button className="btn primary block q-main" onClick={apply} disabled={!out.length}>Placer {out.length} tâche{out.length > 1 ? 's' : ''}</button></div>
        {!out.length && <span className="q-why">Coche au moins une tâche à placer.</span>}
      </div>
    </Sheet>
  );
}

/** Placer une seule tâche du méli-mélo */
function PlaceSheet({ t, placed, date, onClose }) {
  const [start, setStart] = useState(() => suggestStart(placed, date));
  return (
    <Sheet title="Placer" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={async (e) => { e.preventDefault(); haptic(); await update('day_tasks', t.id, { start }); onClose(); }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b className="ellipsis" style={{ maxWidth: '60%' }}>{t.title}</b><span />
        </div>
        <div className="card-rows">
          <div className="form-row"><span>Début</span><TimeField label="Heure de début" value={start} onChange={(v) => v && setStart(v)} /></div>
          <div className="form-row"><span>Fin</span><span className="muted">{fromMin(toMin(start) + t.duration)} · {durLabel(t.duration)}</span></div>
        </div>
        <div className="q-foot"><button type="submit" className="btn primary block q-main">Placer à {start}</button></div>
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">Placer</button></div>
      </form>
    </Sheet>
  );
}

/** Export PDF : préparé d'abord (icônes dessinées), puis partagé d'un geste (exigence d'iOS) */
function PdfSheet({ date, tasks, onClose }) {
  return <PdfExport what="La journée en PDF" build={() => import('../lib/dayPdf.js').then((m) => m.buildDayPdf(date, tasks))} onClose={onClose} />;
}

/* ---------- Écran ---------- */
/* ---------- À caser : activités sans jour, pour la semaine ou plus tard ---------- */
function Backlog({ items, monday, date, all, onOpen }) {
  const presets = usePresets();
  const ok = useStore((s) => s.dayBacklogAvailable);
  const week = items.filter((t) => t.backlog_week && t.backlog_week <= monday);
  const later = items.filter((t) => !t.backlog_week || t.backlog_week > monday);
  const [tab, setTab] = useState(() => (week.length || !later.length ? 'semaine' : 'plus-tard'));
  const [text, setText] = useState('');
  const shown = (tab === 'semaine' ? week : later).sort((a, b) => (a.backlog_week || '9').localeCompare(b.backlog_week || '9') || a.created_at.localeCompare(b.created_at));
  async function add() {
    const title = text.trim();
    if (!title) return;
    haptic();
    setText('');
    await insert('day_tasks', {
      date: null, backlog_week: tab === 'semaine' ? monday : null, start: null, duration: 30, title,
      color: MM_COLORS[items.length % MM_COLORS.length], texture: 'grain', icon: null, subtasks: [], people: [], done: false, position: 0,
      ...(await guessFrom(title, presets)),
    });
  }
  if (!ok) return null;
  return (
    <section className="melimelo backlog">
      <div className="between">
        <h2 className="caps">À caser</h2>
        <div className="segmented light backlog-tabs" role="tablist" aria-label="Quand">
          <button role="tab" aria-selected={tab === 'semaine'} onClick={() => setTab('semaine')}>Semaine{week.length ? ` · ${week.length}` : ''}</button>
          <button role="tab" aria-selected={tab === 'plus-tard'} onClick={() => setTab('plus-tard')}>Plus tard{later.length ? ` · ${later.length}` : ''}</button>
        </div>
      </div>
      {shown.length > 0 && (
        <div className="mm-list">
          {shown.map((t) => (
            <div key={t.id} className={'mm-row backlog-row' + (t.done ? ' done' : '')}>
              <button className="mm-main" onClick={() => onOpen(t)}>
                <TaskBadge t={t} size={17} />
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="ellipsis" style={{ display: 'block' }}>{t.title}</span>
                  <span className="muted small" style={{ fontWeight: 400 }}>{durLabel(t.duration)}{tab === 'plus-tard' && t.backlog_week ? ` · semaine du ${shortDay(t.backlog_week)}` : ''}{tab === 'semaine' && t.backlog_week < monday ? ' · reportée' : ''}</span>
                </span>
              </button>
              <button className="link mm-place" onClick={() => assignDay(t, date, all)} aria-label={`Mettre « ${t.title} » au ${shortDay(date)}`}><Icon name="M5 12h14M13 6l6 6-6 6" size={16} /><span className="txt">{shortDay(date)}</span></button>
            </div>
          ))}
        </div>
      )}
      <form className="mm-add" onSubmit={(e) => { e.preventDefault(); add(); }}>
        <Icon name="plus" size={18} stroke={2} />
        <AutoText className="input" value={text} onChange={(e) => setText(e.target.value)} enterKeyHint="done"
          placeholder="Ajouter…" aria-label={tab === 'semaine' ? 'Ajouter pour cette semaine' : 'Ajouter pour plus tard'} />
        {text.trim() && <button className="btn sm primary">Ajouter</button>}
      </form>
      {shown.length > 0 && <p className="muted small mm-help" style={{ margin: 0 }}>« → {shortDay(date)} » la met dans le méli-mélo du jour affiché ; touche-la pour choisir un autre jour.</p>}
    </section>
  );
}

/** Les événements de l'agenda ce jour-là, pas encore dans la Journée : un appui les ajoute comme activité */
function FromAgenda({ date, tasks }) {
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);
  const list = useMemo(() => {
    const { longs, timed } = eventsOnDay(events, new Date(date + 'T12:00:00'), lookup);
    const linked = new Set(tasks.map((t) => t.event_id).filter(Boolean));
    return [...timed, ...longs].filter((e) => !linked.has(e.id) && !isTripEvent(e));
  }, [events, lookup, date, tasks]);
  if (!list.length) return null;
  async function add(e) {
    haptic('success');
    const long = isLong(e) || e.all_day;
    const s = long ? null : new Date(e.starts_at);
    const max = tasks.filter((t) => t.start == null).reduce((m, t) => Math.max(m, t.position || 0), -1);
    await insert('day_tasks', {
      date, title: e.title, color: lookup.color(e), texture: 'grain', icon: null, event_id: e.id,
      start: s ? fromMin(s.getHours() * 60 + s.getMinutes()) : null,
      duration: s ? Math.max(1, Math.round((new Date(e.ends_at) - s) / 60000)) : 60,
      position: s ? 0 : max + 1, place: e.location || null, subtasks: [], people: [], done: false,
    });
    toast(`« ${e.title} » ajouté à la Journée${s ? '' : ', dans le méli-mélo'}.`);
  }
  return (
    <section className="from-agenda" aria-label="Événements de l’agenda à ajouter">
      <span className="caps">Dans ton agenda</span>
      <div className="from-agenda-row">
        {list.map((e) => (
          <button key={e.id + (e.occurrence || '')} className="from-agenda-chip" style={{ '--c': lookup.color(e) }} onClick={() => add(e)}
            aria-label={`Ajouter « ${e.title} » à la Journée`}>
            <b>{isLong(e) || e.all_day ? 'Journée' : new Date(e.starts_at).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })}</b>
            <span>{e.title}</span>
            <Icon name="plus" size={14} stroke={2.4} />
          </button>
        ))}
      </div>
    </section>
  );
}

/** Partager sa Journée : les personnes invitées ne voient que les activités qu'on leur partage une à une */
function DayShare({ onClose }) {
  const shares = useStore((s) => s.shares);
  const me = useStore((s) => s.session?.user?.id);
  const linksOk = useStore((s) => s.dayLinksAvailable);
  const collabOk = useStore((s) => s.collabAvailable);
  const mine = shares.filter((x) => x.kind === 'day' && x.owner_id === me);
  const incoming = shares.filter((x) => x.kind === 'day' && x.user_id === me);
  const prefs = usePrefs();
  const hiddenN = (prefs.dayHidden || []).length;
  return (
    <ShareSheet title="Partager ma Journée" what="ta Journée" owner available={linksOk && collabOk}
      intro={`Ensuite, choisis activité par activité ce que tu lui partages (« Partager cette activité avec », dans l’activité) : elle la verra « pour info », sans que ce soit dans son agenda, et pourra la masquer. Chacun garde ses couleurs et icônes.${incoming.length ? ` ${incoming.map((x) => x.owner_email).filter(Boolean).join(', ')} te partage${incoming.length > 1 ? 'nt' : ''} déjà sa Journée.` : ''}`}
      setupHint="Pour partager ta Journée, lance la migration 028_journee_liens_partage.sql dans Supabase (étape P du README)."
      people={mine.map((x) => ({ id: x.user_id, email: x.email, key: x.id, share: x }))}
      onInvite={(email) => shareItem('day', {}, email)}
      onRemove={(m) => unshareItem(m.share.id)}
      onClose={onClose}>
    {incoming.length > 0 && (
      <div className="day-share-in">
        <span className="field-label">Ce qu’on te partage</span>
        <Toggle checked={prefs.dayShowShared !== false} onChange={(v) => setPrefs({ dayShowShared: v })} label="Voir les activités qu’on me partage" />
        {hiddenN > 0 && <button className="link" onClick={() => setPrefs({ dayHidden: [] })}>Réafficher les {hiddenN} activité{hiddenN > 1 ? 's' : ''} masquée{hiddenN > 1 ? 's' : ''}</button>}
      </div>
    )}
    </ShareSheet>
  );
}

export default function Day({ query }) {
  const all = useDayTasks();
  const prefsNow = usePrefs();
  const linksOk = useStore((s) => s.dayLinksAvailable);
  // Une activité qu'on nous partage garde, chez nous, l'apparence qu'elle avait en arrivant
  useEffect(() => {
    const looks = prefsNow.dayLooks || {};
    const fresh = all.filter((t) => t.foreign && !looks[t.id]);
    if (!fresh.length) return;
    const next = { ...looks };
    for (const t of fresh) next[t.id] = { color: t.color, texture: t.texture, icon: t.icon };
    setPrefs({ dayLooks: next });
  }, [all]); // eslint-disable-line react-hooks/exhaustive-deps
  const people = useStore((s) => s.day_people);
  const lists = useStore((s) => s.lists);
  const available = useStore((s) => s.dayAvailable);
  const now = useNow();
  const todayIso = ymdLocal(now);
  const [date, setDate] = useState(query.jour || todayIso);
  const [sheet, setSheet] = useState(null);
  const tasks = useMemo(() => all.filter((t) => t.date === date), [all, date]);
  const backlog = useMemo(() => all.filter((t) => !t.date), [all]);
  const own = tasks.filter((t) => !t.foreign);
  const placed = tasks.filter((t) => t.start != null);
  const sharedLoose = tasks.filter((t) => t.foreign && t.start == null);
  const unplaced = own.filter((t) => t.start == null).sort((a, b) => (a.position || 0) - (b.position || 0) || a.created_at.localeCompare(b.created_at));
  const d = new Date(date + 'T12:00:00');
  const monday = addDaysIso(date, -((d.getDay() + 6) % 7));
  const week = Array.from({ length: 7 }, (_, i) => addDaysIso(monday, i));
  const cost = own.reduce((s, t) => s + (t.price != null ? Number(t.price) : 0), 0);
  const done = own.filter((t) => t.done).length;
  const open = (t) => setSheet({ type: 'view', id: t.id });
  const viewed = sheet?.id ? all.find((t) => t.id === sheet.id) : null;
  const changeDate = (iso) => { haptic(); setDate(iso); window.history.replaceState(null, '', window.location.pathname + window.location.search + '#/journee' + (iso === todayIso ? '' : '?jour=' + iso)); };

  // Maintenant : tâche(s) en cours, sinon la prochaine
  const live = date === todayIso ? placed.filter((t) => !t.foreign && timing(t, date, now).state === 'current' && !t.done) : [];
  const next = date === todayIso ? placed.filter((t) => !t.foreign && timing(t, date, now).state === 'future').sort((a, b) => toMin(a.start) - toMin(b.start))[0] : null;

  if (!available) {
    return (
      <main className="screen" style={{ gap: 16 }}>
        <h1 style={{ fontSize: 34 }}>Journée</h1>
        <p className="banner">Pour activer la Journée, lance une fois <b>019_journee.sql</b> dans Supabase (SQL Editor → New query → Run), puis recharge l’app.</p>
      </main>
    );
  }

  return (
    <main className="screen day-screen" style={{ gap: 14 }}>
      <header className="between day-header" style={{ flexWrap: 'wrap', rowGap: 8 }}>
        <BackButton to="/" />
        <label className="day-title grow">
          <span><span className="m-long">{d.getDate()} {MOIS[d.getMonth()]}</span><span className="m-short">{d.getDate()} {MOIS_COURT[d.getMonth()]}</span> <em>{d.getFullYear()}</em></span>
          <Icon name="right" size={20} stroke={2.4} />
          <input type="date" value={date} onChange={(e) => e.target.value && changeDate(e.target.value)} aria-label="Choisir le jour" />
        </label>

        {isPJ(getPrefs()) && <a className="icon-btn settings-btn" href={href('/journee/reglages')} aria-label="Réglages de la journée" title="Réglages de la journée"><Icon name="gear" size={20} /></a>}
        <div className="row day-tools" style={{ gap: 8 }}>
          {date !== todayIso && <button className="ag-chip" onClick={() => changeDate(todayIso)}>Aujourd’hui</button>}
          {linksOk && <button className="ag-chip" onClick={() => setSheet({ type: 'share' })}><Icon name={PEOPLE_ICON} size={16} />Partager</button>}
          <button className="ag-chip" onClick={() => (tasks.length ? setSheet({ type: 'pdf' }) : toast('Ajoute une activité pour exporter la journée en PDF.'))}>
            <Icon name="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8zM14 3v5h5M12 11v6M9.5 14.5L12 17l2.5-2.5" size={16} />PDF
          </button>
          {!isPJ(getPrefs()) && <a className="icon-btn" href={href('/journee/reglages')} aria-label="Réglages de la journée"><Icon name="M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z" size={20} /></a>}
        </div>
      </header>

      <div className="week-strip" role="tablist" aria-label="Jours de la semaine">
        <button className="icon-btn ghost sm" aria-label="Semaine précédente" onClick={() => changeDate(addDaysIso(date, -7))}><Icon name="M15 6l-6 6 6 6" size={16} /></button>
        {week.map((iso) => {
          const dd = new Date(iso + 'T12:00:00');
          const dots = all.filter((t) => t.date === iso).slice(0, 5);
          return (
            <button key={iso} role="tab" aria-selected={iso === date} className={'week-day' + (iso === date ? ' on' : '') + (iso === todayIso ? ' today' : '')} onClick={() => changeDate(iso)}>
              <span className="wd">{JOURS[dd.getDay()].slice(0, 3)}.</span>
              <b>{dd.getDate()}</b>
              <span className="week-dots">{dots.map((t) => <i key={t.id} style={{ background: t.color }} />)}</span>
            </button>
          );
        })}
        <button className="icon-btn ghost sm" aria-label="Semaine suivante" onClick={() => changeDate(addDaysIso(date, 7))}><Icon name="M9 6l6 6-6 6" size={16} /></button>
      </div>

      <div className="day-body">
      <div className="day-side">
      {(live.length > 0 || next) && (
        <section className="now-card" style={{ '--c': (live[0] || next).color }}>
          {live.length > 0 ? live.map((t) => {
            const tm = timing(t, date, now);
            return (
              <button key={t.id} className="now-row" onClick={() => open(t)}>
                <TaskBadge t={t} size={22} className="now-ico" />
                <span className="grow" style={{ minWidth: 0 }}>
                  <span className="caps" style={{ color: t.color }}>Maintenant · il reste {durLabel(Math.round(tm.left))}</span>
                  <b className="ellipsis" style={{ display: 'block', fontSize: 17 }}>{t.title}</b>
                  <span className="task-progress" style={{ '--c': t.color }}><i style={{ width: `${tm.progress * 100}%` }} /></span>
                </span>
              </button>
            );
          }) : (
            <button className="now-row" onClick={() => open(next)}>
              <TaskBadge t={next} size={22} className="now-ico" />
              <span className="grow" style={{ minWidth: 0 }}>
                <span className="caps" style={{ color: next.color }}>Ensuite · dans {durLabel(Math.max(1, Math.round(toMin(next.start) - nowMin(now))))}</span>
                <b className="ellipsis" style={{ display: 'block', fontSize: 17 }}>{next.title}</b>
                <span className="muted small">{next.start} – {fromMin(endOf(next))}</span>
              </span>
            </button>
          )}
        </section>
      )}

      {isPJ(getPrefs()) && unplaced.filter((t) => !t.done).length > 0 && (
        <section className="tl-caser" aria-label="À caser aujourd’hui">
          <span className="caps">À caser · touche pour placer</span>
          <div className="tl-caser-row">
            {unplaced.filter((t) => !t.done).map((t) => (
              <button key={t.id} type="button" className="tl-caser-chip" onClick={() => { haptic(); setSheet({ type: 'place', id: t.id }); }}>
                <i style={{ background: t.color }} aria-hidden="true" /><b className="ellipsis">{t.title}</b><span>{durLabel(t.duration)}</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {own.length > 0 && (
        <div className="between small muted day-summary">
          <span>{done}/{own.length} fait{done > 1 ? 'es' : 'e'}{placed.length ? ` · de ${placed.map((t) => t.start).sort()[0]} à ${fromMin(Math.max(...placed.map(endOf)))}` : ''}</span>
          {cost > 0 && <span>Coût prévu : <b style={{ color: 'var(--text)' }}>{euro(cost)}</b></span>}
        </div>
      )}

      <FromAgenda date={date} tasks={tasks} />

      {sharedLoose.length > 0 && (
        <section className="shared-loose" aria-label="Partagé avec toi, sans horaire">
          <span className="caps">Pour info · sans horaire</span>
          {sharedLoose.map((t) => (
            <div key={t.id} className="shared-loose-row">
              <button className="mm-main" onClick={() => open(t)}>
                <TaskBadge t={t} size={16} />
                <span className="grow ellipsis">{t.title}</span>
                <OwnerFace id={t.user_id} size={20} />
              </button>
              <button className="icon-btn sm ghost" aria-label={`Masquer « ${t.title} »`} onClick={() => hideShared(t)}><Icon name="close" size={16} /></button>
            </div>
          ))}
        </section>
      )}

      <div className="mm-pair">
        <Melimelo items={unplaced} date={date} onOpen={open} onPlace={(t) => setSheet({ type: 'place', id: t.id })} onPlan={() => setSheet({ type: 'plan' })} />
        <Backlog items={backlog} monday={monday} date={date} all={all} onOpen={open} />
      </div>
      </div>

      <div className="day-main">
      <Timeline tasks={tasks} date={date} now={now} people={people} lists={lists} onOpen={open} />

      {!placed.length && (
        <button className="empty list-empty" onClick={() => setSheet({ type: 'new' })}>
          <Icon name="plus" size={22} />
          <b>Aucune tâche à heure fixe {date === todayIso ? 'aujourd’hui' : 'ce jour-là'}</b>
          <span className="muted small">Ajoute une tâche avec +, ou place celles du méli-mélo.</span>
        </button>
      )}
      </div>
      </div>

      <button className="q-fab" onClick={() => { haptic(); setSheet({ type: 'new' }); }}><Icon name="plus" size={20} stroke={2.4} />Activité</button>

      {sheet?.type === 'view' && viewed && (
        <TaskView t={viewed} viewDate={date} onClose={() => setSheet(null)} onEdit={() => setSheet({ type: 'edit', id: viewed.id })}
          onParallel={() => setSheet({ type: 'new', initial: { start: viewed.start, duration: viewed.duration } })} onPlace={() => setSheet({ type: 'place', id: viewed.id })} />
      )}
      {sheet?.type === 'edit' && viewed && <TaskEditor task={viewed} date={date} tasks={tasks} onClose={() => setSheet({ type: 'view', id: viewed.id })} />}
      {sheet?.type === 'plan' && <PlanSheet items={unplaced} placed={placed.filter((t) => !t.foreign)} date={date} onClose={() => setSheet(null)} />}
      {sheet?.type === 'place' && viewed && <PlaceSheet t={viewed} placed={placed} date={date} onClose={() => setSheet(null)} />}
      {sheet?.type === 'share' && <DayShare onClose={() => setSheet(null)} />}
      {sheet?.type === 'pdf' && <PdfSheet date={date} tasks={tasks} onClose={() => setSheet(null)} />}
      {sheet?.type === 'new' && <TaskEditor date={date} tasks={tasks} initial={sheet.initial} onClose={() => setSheet(null)} />}
    </main>
  );
}
