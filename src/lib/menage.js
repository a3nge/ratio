// Ratio — Ménage : dates et fenêtres des tâches, qui s'en charge, fraîcheur des pièces, échanges pour l'équilibre.
import { ymd, parseYmd, addDays } from './dates.js';

export const DEFAULT_SWAP_COLOR = '#A6C888';
export const DEFAULT_LATE_COLOR = '#F4A28C';
/** « Toute la maison » : les tâches sans pièce */
export const WHOLE_HOUSE = { id: 'maison', name: 'Toute la maison', icon: 'ph:house-fill', color: '#E4DDD3' };
export const SCENTS = ['Sans parfum', 'Citron', 'Lavande', 'Eucalyptus', 'Pin', 'Menthe', 'Fleurs blanches', 'Savon de Marseille', 'Agrumes', 'Vinaigre'];
export const PRODUCT_PROPS = ['Toxique', 'Irritant', 'Inflammable', 'Porter des gants', 'Aérer la pièce', 'Ne pas mélanger avec un autre produit', 'Bien rincer', 'Écologique', 'Surfaces délicates', 'Hors de portée des enfants'];
export const UNITS = [
  { id: 'jours', one: 'jour', many: 'jours' },
  { id: 'semaines', one: 'semaine', many: 'semaines' },
  { id: 'mois', one: 'mois', many: 'mois' },
];

const DAY = 86400000;
export const todayIso = () => ymd(new Date());
export const daysBetween = (a, b) => Math.round((parseYmd(b) - parseYmd(a)) / DAY);
export const shiftIso = (iso, n) => ymd(addDays(parseYmd(iso), n));

/** Ajoute n jours, semaines ou mois à une date AAAA-MM-JJ */
export function addPeriod(iso, every, unit) {
  const d = parseYmd(iso);
  if (unit === 'mois') {
    const day = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + every);
    d.setDate(Math.min(day, new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()));
    return ymd(d);
  }
  return ymd(addDays(d, every * (unit === 'semaines' ? 7 : 1)));
}
/** Durée d'une période, en jours (approximative pour les mois) */
export const periodDays = (t) => (t.every > 0 ? t.every * (t.unit === 'mois' ? 30 : t.unit === 'semaines' ? 7 : 1) : 30);
export function everyLabel(t) {
  if (!t.every) return 'Une seule fois';
  const u = UNITS.find((x) => x.id === t.unit) || UNITS[1];
  if (t.every === 1) return t.unit === 'jours' ? 'Chaque jour' : t.unit === 'mois' ? 'Chaque mois' : 'Chaque semaine';
  return `Tous les ${t.every} ${t.every > 1 ? u.many : u.one}`;
}

/** Fenêtre où la tâche peut être faite */
export const windowOf = (t) => (t.due ? [shiftIso(t.due, -(t.before_days || 0)), shiftIso(t.due, t.after_days || 0)] : [null, null]);

/** État de la tâche aujourd'hui : en retard, à faire aujourd'hui, possible dès aujourd'hui, plus tard, ou terminée */
export function stateOf(t, today = todayIso()) {
  if (!t.due) return 'finie';
  const [a, b] = windowOf(t);
  if (today > b) return 'retard';
  if (today >= t.due) return 'jour';
  if (today >= a) return 'possible';
  return 'plus-tard';
}
/** Jours de retard après la fin de la fenêtre */
export const lateDays = (t, today = todayIso()) => (t.due ? Math.max(0, daysBetween(windowOf(t)[1], today)) : 0);

/** Qui s'en charge la prochaine fois (id de membre, ou null pour « le premier libre ») */
export function assigneeOf(t) {
  if (t.next_assignee) return t.next_assignee;
  if (t.mode === 'tour') return t.rotation?.length ? t.rotation[(t.turn || 0) % t.rotation.length] : null;
  if (t.mode === 'libre') return null;
  return t.assignee || null;
}
/** Qui s'en chargera la fois d'après (tour de rôle) */
export function nextTurnOf(t) {
  if (t.mode !== 'tour' || !t.rotation?.length) return null;
  return t.rotation[((t.turn || 0) + 1) % t.rotation.length];
}

/** Prochaine date une fois la tâche faite le jour doneIso */
export function nextDue(t, doneIso) {
  if (!t.every) return null;
  const base = t.from_done ? doneIso : (t.due || doneIso);
  let next = addPeriod(base, t.every, t.unit);
  // Jamais dans le passé : on avance tant que la date est déjà passée
  for (let i = 0; i < 400 && next <= doneIso; i++) next = addPeriod(next, t.every, t.unit);
  return next;
}

/** Dates prévues de la tâche entre deux jours (la prochaine fois, puis les suivantes, projetées) */
export function occurrencesBetween(t, from, to) {
  if (!t.due) return [];
  const out = [];
  let d = t.due;
  for (let i = 0; i < 400 && d <= to; i++) {
    if (d >= from) out.push(d);
    if (!t.every) break;
    d = addPeriod(d, t.every, t.unit);
  }
  return out;
}

/**
 * Toutes les fois prévues entre deux jours, avec qui s'en charge, même avant que la tâche soit faite :
 * une tâche en retard est comptée comme faite aujourd'hui pour projeter les suivantes.
 * Renvoie [{ date, who, k, late }] (k = 0 pour la prochaine fois, puis 1, 2… pour les suivantes, projetées).
 */
export function plannedTurns(t, from, to, today = todayIso()) {
  if (!t.due) return [];
  const out = [];
  const late = stateOf(t, today) === 'retard';
  const whoAt = (k) => {
    if (k === 0) return assigneeOf(t);
    if (t.mode === 'tour' && t.rotation?.length) return t.rotation[((t.turn || 0) + k) % t.rotation.length];
    if (t.mode === 'libre') return null;
    return t.assignee || null;
  };
  let d = late ? today : t.due;
  if (d >= from && d <= to) out.push({ date: d, who: whoAt(0), k: 0, late });
  if (!t.every) return out;
  d = late ? nextDue(t, today) : (t.from_done ? nextDue(t, t.due) : addPeriod(t.due, t.every, t.unit));
  for (let k = 1; k < 400 && d && d <= to; k++) {
    if (d >= from) out.push({ date: d, who: whoAt(k), k, late: false });
    d = addPeriod(d, t.every, t.unit);
  }
  return out;
}

/** Dernière fois que la tâche a été faite */
export function lastDoneOf(taskId, done) {
  let best = null;
  for (const x of done) if (x.task_id === taskId && (!best || x.done_at > best.done_at)) best = x;
  return best;
}

/** Propreté d'une tâche entre 0 et 1 : 1 juste après l'avoir faite, 0 une fois en retard */
export function freshness(t, done, today = todayIso()) {
  if (!t.due) return 1;
  if (stateOf(t, today) === 'retard') return 0;
  const last = lastDoneOf(t.id, done);
  const since = last ? daysBetween(last.done_at.slice(0, 10), today) : periodDays(t);
  const span = periodDays(t) + (t.after_days || 0);
  return Math.max(0, Math.min(1, 1 - since / Math.max(1, span)));
}
export function roomFreshness(roomId, tasks, done, today = todayIso()) {
  const list = tasks.filter((t) => t.room_id === roomId && t.due);
  if (!list.length) return 1;
  return list.reduce((s, t) => s + freshness(t, done, today), 0) / list.length;
}

/**
 * Échange pour l'équilibre : « helper » a fait une tâche prévue pour « debtor ».
 * debtor rend le même temps, au plus tôt, avec les tâches prévues pour helper dans les 3 semaines,
 * en choisissant d'abord, à date égale, celles qu'il ou elle préfère.
 * Renvoie { items: [{ task, due, minutes }], covered, remaining }.
 */
export function planSwap({ minutes, helper, debtor, tasks, members, tolerance = 5, today = todayIso(), exclude = null }) {
  const prefs = members.find((m) => m.id === debtor)?.prefs || [];
  const rank = (id) => { const i = prefs.indexOf(id); return i < 0 ? 999 : i; };
  const horizon = shiftIso(today, 21);
  const pool = tasks
    .filter((t) => t.id !== exclude && t.due && t.due >= today && t.due <= horizon && assigneeOf(t) === helper)
    .sort((a, b) => (a.due === b.due ? rank(a.id) - rank(b.id) : a.due < b.due ? -1 : 1));
  const items = [];
  let covered = 0;
  for (const t of pool) {
    if (covered >= minutes - tolerance) break;
    const d = Number(t.duration) || 0;
    if (covered + d > minutes + tolerance) continue;
    items.push({ task: t, due: t.due, minutes: d });
    covered += d;
  }
  return { items, covered, remaining: Math.max(0, minutes - covered) };
}

/** Minutes encore dues par debtor à helper (positif) d'après les échanges passés */
export function owed(swaps, helper, debtor) {
  let n = 0;
  for (const s of swaps) {
    if (s.helper === helper && s.debtor === debtor) n += s.remaining || 0;
    if (s.helper === debtor && s.debtor === helper) n -= s.remaining || 0;
  }
  return n;
}

/** Couleurs personnelles (jamais partagées) : préférences « menage » */
export function myColors(prefs) {
  const m = prefs.menage || {};
  return {
    task: (t) => m.task?.[t.id] || t.color,
    room: (r) => m.room?.[r.id] || r.color,
    product: (x) => m.product?.[x.id] || x.color,
    member: (x) => (x ? m.member?.[x.id] || x.color : '#3A3335'),
    swap: m.swap || DEFAULT_SWAP_COLOR,
    late: m.late || DEFAULT_LATE_COLOR,
  };
}

/** Fait depuis la Journée : historique et prochaine date, sans échange (celui-ci se règle dans Ménage) */
export async function houseDoneQuick(task, memberId) {
  const { insert, update } = await import('./store.js');
  const today = todayIso();
  await insert('house_done', { household_id: task.household_id, task_id: task.id, member_id: memberId || null, assigned: assigneeOf(task), due: task.due, minutes: Number(task.duration) || 0, done_at: new Date().toISOString() });
  await update('house_tasks', task.id, { due: nextDue(task, today), next_assignee: null, turn: task.mode === 'tour' ? (task.turn || 0) + 1 : task.turn || 0 });
}
/** Annuler un « fait » donné depuis la Journée */
export async function houseUndoQuick(task, done) {
  const { update, remove } = await import('./store.js');
  await update('house_tasks', task.id, { due: done.due || task.due, turn: task.mode === 'tour' ? Math.max(0, (task.turn || 0) - 1) : task.turn || 0 });
  await remove('house_done', done.id);
}
/** La fois « faite » d'une tâche pour un jour donné (fait ce jour-là) */
export const houseDoneOn = (taskId, done, iso) => done.find((d) => d.task_id === taskId && ymd(new Date(d.done_at)) === iso) || null;
