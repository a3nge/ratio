// Ratio — Journée : couleurs, textures, actions par défaut, calcul de la frise.

/** Palette large : les couleurs classiques, en teintes douces qui tiennent sur fond sombre */
export const DAY_COLORS = [
  { c: '#E5605F', name: 'Coquelicot' }, { c: '#F08A75', name: 'Corail' }, { c: '#F2994A', name: 'Orange' }, { c: '#F6B57A', name: 'Abricot' },
  { c: '#E9B44C', name: 'Ambre' }, { c: '#F5C451', name: 'Tournesol' }, { c: '#E3DC6B', name: 'Citron' }, { c: '#A3B35A', name: 'Olive' },
  { c: '#8DB051', name: 'Pousse' }, { c: '#5DB37E', name: 'Prairie' }, { c: '#7FD1B2', name: 'Menthe' }, { c: '#2FA37A', name: 'Émeraude' },
  { c: '#2E6B57', name: 'Sapin' }, { c: '#3FB8C4', name: 'Lagon' }, { c: '#7EC4EE', name: 'Ciel' }, { c: '#6B94C8', name: 'Bleu' },
  { c: '#5A64C8', name: 'Indigo' }, { c: '#A99BE8', name: 'Lavande' }, { c: '#8B5CC7', name: 'Violet' }, { c: '#7A3E6E', name: 'Prune' },
  { c: '#F29CB8', name: 'Rose' }, { c: '#FCCCDC', name: 'Rose poudré' }, { c: '#C76B86', name: 'Framboise' }, { c: '#702F3B', name: 'Bordeaux' },
  { c: '#E4DDD3', name: 'Lin' }, { c: '#C9A27E', name: 'Sable' }, { c: '#9C8B76', name: 'Taupe' }, { c: '#8A5A3C', name: 'Noisette' },
  { c: '#6B7A8C', name: 'Ardoise' }, { c: '#4A4A4F', name: 'Graphite' },
];
export const dayColorName = (hex) => DAY_COLORS.find((x) => x.c.toUpperCase() === (hex || '').toUpperCase())?.name || hex;

/** Textures : aplat, grain, dégradé grainé, aurore (dégradé vers une teinte voisine) */
export const TEXTURES = [
  { id: 'uni', label: 'Uni' },
  { id: 'grain', label: 'Grain' },
  { id: 'degrade', label: 'Dégradé' },
  { id: 'aurore', label: 'Aurore' },
];

const hexRgb = (h) => [0, 2, 4].map((i) => parseInt(h.replace('#', '').slice(i, i + 2), 16));
export function mixHex(a, b, t) {
  const [x, y] = [hexRgb(a), hexRgb(b)];
  return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * t).toString(16).padStart(2, '0')).join('').toUpperCase();
}
/** Teinte voisine dans la palette (pour l'aurore) */
function neighbour(hex) {
  const i = DAY_COLORS.findIndex((x) => x.c.toUpperCase() === hex.toUpperCase());
  return i < 0 ? mixHex(hex, '#FFFFFF', 0.35) : DAY_COLORS[(i + 2) % DAY_COLORS.length].c;
}
// Grain : bruit fractal en points sombres et clairs, en image de fond répétée
const NOISE = (dark) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch' seed='${dark ? 3 : 7}'/><feColorMatrix values='0 0 0 0 ${dark ? 0 : 1}  0 0 0 0 ${dark ? 0 : 1}  0 0 0 0 ${dark ? 0 : 1}  ${dark ? '.75 0 0 0 -.36' : '0 .75 0 0 -.4'}'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`,
)}")`;
const GRAIN = `${NOISE(true)}, ${NOISE(false)}`;

/** Fond CSS d'une couleur avec sa texture */
export function paint(color, texture = 'uni') {
  if (texture === 'grain') return `${GRAIN}, ${color}`;
  if (texture === 'degrade') return `${GRAIN}, linear-gradient(160deg, ${mixHex(color, '#FFFFFF', 0.28)} 0%, ${color} 55%, ${mixHex(color, '#1A1214', 0.22)} 100%)`;
  if (texture === 'aurore') return `${GRAIN}, radial-gradient(120% 90% at 0% 0%, ${mixHex(neighbour(color), '#FFFFFF', 0.15)} 0%, transparent 65%), linear-gradient(170deg, ${color}, ${mixHex(color, neighbour(color), 0.55)})`;
  return color;
}

/** Actions par défaut (modifiables dans les réglages) */
export const DEFAULT_PRESETS = [
  { title: 'Se réveiller', duration: 15, color: '#F5C451', texture: 'degrade', icon: 'ph:sun-horizon-fill' },
  { title: 'Petit-déjeuner', duration: 20, color: '#F6B57A', texture: 'grain', icon: 'ph:coffee-fill' },
  { title: 'Douche', duration: 15, color: '#7EC4EE', texture: 'uni', icon: 'ph:shower-fill' },
  { title: 'Travail', duration: 240, color: '#6B94C8', texture: 'uni', icon: 'ph:briefcase-fill' },
  { title: 'Déjeuner', duration: 45, color: '#F2994A', texture: 'grain', icon: 'ph:fork-knife-fill' },
  { title: 'Sport', duration: 60, color: '#5DB37E', texture: 'degrade', icon: 'ph:barbell-fill' },
  { title: 'Courses', duration: 45, color: '#8DB051', texture: 'uni', icon: 'ph:shopping-cart-fill' },
  { title: 'Ménage', duration: 30, color: '#A99BE8', texture: 'uni', icon: 'ph:broom-fill' },
  { title: 'Cuisiner', duration: 40, color: '#E5605F', texture: 'grain', icon: 'ph:cooking-pot-fill' },
  { title: 'Dîner', duration: 45, color: '#F08A75', texture: 'grain', icon: 'ph:fork-knife-fill' },
  { title: 'Lecture', duration: 30, color: '#C9A27E', texture: 'grain', icon: 'ph:book-open-fill' },
  { title: 'Se coucher', duration: 15, color: '#5A64C8', texture: 'aurore', icon: 'ph:moon-stars-fill' },
];

export const DURATIONS = [5, 10, 15, 20, 30, 45, 60, 90, 120, 180];

/* ---------- Heures ---------- */
export const toMin = (hm) => { if (!hm) return null; const [h, m] = hm.split(':').map(Number); return h * 60 + m; };
export const fromMin = (m) => { const x = ((Math.round(m) % 1440) + 1440) % 1440; return `${String(Math.floor(x / 60)).padStart(2, '0')}:${String(x % 60).padStart(2, '0')}`; };
export const nowMin = (d = new Date()) => d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60;
export const ymdLocal = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
/** « 1 h 30 », « 45 min » */
export function durLabel(min) {
  const m = Math.round(min);
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}
export const endOf = (t) => toMin(t.start) + (Number(t.duration) || 0);

/** État d'une tâche par rapport à l'heure : passée, en cours (avec avancement), à venir */
export function timing(t, date, now = new Date()) {
  const today = ymdLocal(now);
  if (t.start == null) return { state: 'unplaced', progress: t.done ? 1 : 0 };
  if (date < today) return { state: 'past', progress: 1 };
  if (date > today) return { state: 'future', progress: 0 };
  const n = nowMin(now), s = toMin(t.start), e = endOf(t);
  if (n >= e) return { state: 'past', progress: 1 };
  if (n < s) return { state: 'future', progress: 0, inMin: s - n };
  return { state: 'current', progress: (n - s) / Math.max(1, e - s), left: e - n };
}

/**
 * Regroupe les tâches placées en « blocs » : les tâches qui se chevauchent vont dans le même bloc,
 * réparties en colonnes (affichées côte à côte).
 */
export function clusters(tasks) {
  const placed = tasks.filter((t) => t.start != null).sort((a, b) => toMin(a.start) - toMin(b.start) || b.duration - a.duration);
  const out = [];
  for (const t of placed) {
    const s = toMin(t.start), e = Math.max(s + 1, endOf(t));
    const last = out[out.length - 1];
    if (last && s < last.end) {
      last.tasks.push(t);
      last.end = Math.max(last.end, e);
    } else out.push({ start: s, end: e, tasks: [t] });
  }
  for (const c of out) {
    const colEnd = [];
    c.cols = [];
    for (const t of c.tasks) {
      const s = toMin(t.start);
      let i = colEnd.findIndex((e) => e <= s);
      if (i < 0) { i = colEnd.length; colEnd.push(0); c.cols.push([]); }
      colEnd[i] = Math.max(s + 1, endOf(t));
      c.cols[i].push(t);
    }
  }
  return out;
}

/**
 * Branches d'un bloc en parallèle : une par personne (la première de la tâche), dans l'ordre d'arrivée ;
 * une personne qui fait deux choses à la fois a deux branches. Les tâches sans personne ont les leurs.
 */
export function branchLanes(c, people = []) {
  const groups = new Map();
  for (const t of [...c.tasks].sort((a, b) => toMin(a.start) - toMin(b.start))) {
    const who = (t.people || [])[0] || null;
    if (!groups.has(who)) groups.set(who, []);
    groups.get(who).push(t);
  }
  const rank = (id) => (id == null ? 999 : people.findIndex((p) => p.id === id) + 1 || 998);
  const lanes = [];
  for (const [who, list] of [...groups.entries()].sort((a, b) => rank(a[0]) - rank(b[0]))) {
    const ends = [];
    const mine = [];
    for (const t of list) {
      const s = toMin(t.start);
      let i = ends.findIndex((e) => e <= s);
      if (i < 0) { i = ends.length; ends.push(0); mine.push({ person: who, tasks: [] }); }
      ends[i] = Math.max(s + 1, endOf(t));
      mine[i].tasks.push(t);
    }
    lanes.push(...mine);
  }
  return lanes;
}

/** Hauteur à l'écran d'une durée (non linéaire : lisible pour 10 min comme pour 4 h) */
export const heightFor = (min) => Math.round(Math.min(300, Math.max(64, 30 + Math.sqrt(Math.max(0, min)) * 14)));

/** Heure proposée pour une nouvelle tâche : après la dernière, sinon le prochain quart d'heure */
export function suggestStart(tasks, date, now = new Date()) {
  const placed = tasks.filter((t) => t.start != null);
  const lastEnd = placed.length ? Math.max(...placed.map(endOf)) : null;
  const q = Math.ceil(nowMin(now) / 15) * 15;
  if (date === ymdLocal(now)) return fromMin(Math.max(q, lastEnd ?? 0) >= 1440 ? q : Math.max(q, lastEnd ?? q));
  return fromMin(lastEnd ?? 9 * 60);
}

/**
 * Méli-mélo → horaires : place les tâches dans l'ordre, à partir de `startMin`, avec une pause entre chacune.
 * `avoid` : saute les créneaux déjà occupés par des tâches placées. Rend [{ id, start }] et ce qui déborde après minuit.
 */
export function scheduleSequence(items, placed, startMin, pause = 0, avoid = true) {
  const busy = placed.map((t) => [toMin(t.start), endOf(t)]).sort((a, b) => a[0] - b[0]);
  let cur = startMin;
  const out = [], overflow = [];
  for (const t of items) {
    const dur = Math.max(5, Number(t.duration) || 30);
    if (avoid) {
      let moved = true;
      while (moved) {
        moved = false;
        for (const [s, e] of busy) if (cur < e && cur + dur > s) { cur = e; moved = true; }
      }
    }
    if (overflow.length || cur + dur > 1440) { overflow.push(t); continue; } // l'ordre est gardé : la suite reste au méli-mélo
    out.push({ id: t.id, start: fromMin(cur) });
    cur += dur + pause;
  }
  return { out, overflow };
}

export const newSubId = () => Math.random().toString(36).slice(2, 10);
