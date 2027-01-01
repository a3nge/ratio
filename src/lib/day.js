// Ratio — Journée : couleurs, textures, actions par défaut, calcul de la frise.

/** Palette large : les couleurs classiques, en teintes douces qui tiennent sur fond sombre */
/** Nuancier : 9 thèmes, chacun décliné en 5 teintes du plus clair au plus foncé.
    Les rangs sont harmonisés (même clarté à rang égal, couleurs moins criardes) pour aller ensemble côte à côte. */
export const NUANCIER = [
  { theme: 'Rouge', colors: [['#FFD4D0', 'Coquillage'], ['#FE666C', 'Corail'], ['#E42B29', 'Cramoisi'], ['#981118', 'Carmin'], ['#730504', 'Grenat']] },
  { theme: 'Orange', colors: [['#F5CF8B', 'Melon'], ['#F0B921', 'Ambre'], ['#F47416', 'Orange'], ['#DD5501', 'Kaki'], ['#AD0403', 'Sanguine']] },
  { theme: 'Jaune', colors: [['#FEE25F', 'Beurre'], ['#F9D11F', 'Tournesol'], ['#EDB20F', 'Mimosa'], ['#E09F19', 'Miel'], ['#D58715', 'Safran']] },
  { theme: 'Vert', colors: [['#E3EFCF', 'Rosée'], ['#A3C784', 'Tilleul'], ['#4E914C', 'Prairie'], ['#255534', 'Fougère'], ['#132B1D', 'Sapin']] },
  { theme: 'Océan', colors: [['#DFFBFF', 'Écume'], ['#8BC2EC', 'Ciel clair'], ['#428ECA', 'Lagon'], ['#0859A5', 'Myrtille'], ['#172E51', 'Abysses']] },
  { theme: 'Bleu', colors: [['#EAF6FF', 'Givre'], ['#C8DDEE', 'Glace'], ['#89A6C2', 'Bleu poussière'], ['#205391', 'Cobalt'], ['#112B4C', 'Marine']] },
  { theme: 'Violet', colors: [['#EFE5F9', 'Lilas pâle'], ['#D2B6F1', 'Glycine'], ['#A97BDB', 'Lavande'], ['#7D4BBE', 'Violet'], ['#4C2F84', 'Aubergine']] },
  { theme: 'Rose', colors: [['#F5B6D2', 'Dragée'], ['#ED93BC', 'Pivoine'], ['#E16EA4', 'Orchidée'], ['#D44A8C', 'Fuchsia'], ['#AB3C70', 'Framboise']] },
  { theme: 'Brun', colors: [['#F1E6D4', 'Crème'], ['#D2B899', 'Latte'], ['#AA7E52', 'Caramel'], ['#7D5F4A', 'Noyer'], ['#402F24', 'Moka']] },
].map((t) => ({ theme: t.theme, colors: t.colors.map(([c, name]) => ({ c, name })) }));
export const DAY_COLORS = NUANCIER.flatMap((t) => t.colors);
/** Première version du nuancier (trop terne) → teintes actuelles : appliqué une fois aux couleurs déjà choisies */
export const NUANCIER_REMAP = {"#FED6D2": "#FFD4D0", "#FF7C7D": "#FE666C", "#E14941": "#E42B29", "#A12525": "#981118", "#780E0A": "#730504", "#FAD490": "#F5CF8B", "#EFB81F": "#F0B921", "#F1700D": "#F47416", "#CE510B": "#DD5501", "#96261D": "#AD0403", "#F5E395": "#FEE25F", "#F5D13E": "#F9D11F", "#EAAF01": "#EDB20F", "#DC9A0B": "#E09F19", "#CE810D": "#D58715", "#E1EDCD": "#E3EFCF", "#A6C888": "#A3C784", "#589856": "#4E914C", "#336040": "#255534", "#1E3728": "#132B1D", "#DCF3F8": "#DFFBFF", "#8EC3EC": "#8BC2EC", "#4B92CC": "#428ECA", "#1460AC": "#0859A5", "#20365B": "#172E51", "#E6EDF5": "#EAF6FF", "#C0D4E4": "#C8DDEE", "#86A1BC": "#89A6C2", "#2B5C98": "#205391", "#1B3557": "#112B4C", "#EDE3F7": "#EFE5F9", "#D0B5ED": "#D2B6F1", "#A87CD8": "#A97BDB", "#7D4EBC": "#7D4BBE", "#4D3086": "#4C2F84", "#FDBEDB": "#F5B6D2", "#EF98C0": "#ED93BC", "#DC6FA2": "#E16EA4", "#C84483": "#D44A8C", "#9C3164": "#AB3C70", "#F0E5D3": "#F1E6D4", "#D2B99B": "#D2B899", "#AD8359": "#AA7E52", "#7F614D": "#7D5F4A", "#47362B": "#402F24"};
// Anciennes couleurs du nuancier : gardées pour nommer les tâches déjà créées
const OLD_NAMES = { '#E5605F': 'Coquelicot', '#F08A75': 'Corail', '#F2994A': 'Orange', '#F6B57A': 'Abricot', '#E9B44C': 'Ambre', '#F5C451': 'Tournesol', '#E3DC6B': 'Citron', '#A3B35A': 'Olive', '#8DB051': 'Pousse', '#5DB37E': 'Prairie', '#7FD1B2': 'Menthe', '#2FA37A': 'Émeraude', '#2E6B57': 'Sapin', '#3FB8C4': 'Lagon', '#7EC4EE': 'Ciel', '#6B94C8': 'Bleu', '#5A64C8': 'Indigo', '#A99BE8': 'Lavande', '#8B5CC7': 'Violet', '#7A3E6E': 'Prune', '#F29CB8': 'Rose', '#FCCCDC': 'Rose poudré', '#C76B86': 'Framboise', '#702F3B': 'Bordeaux', '#E4DDD3': 'Lin', '#C9A27E': 'Sable', '#9C8B76': 'Taupe', '#8A5A3C': 'Noisette', '#6B7A8C': 'Ardoise', '#4A4A4F': 'Graphite' };
export const dayColorName = (hex) => DAY_COLORS.find((x) => x.c.toUpperCase() === (hex || '').toUpperCase())?.name || OLD_NAMES[(hex || '').toUpperCase()] || hex;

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
  const H = (hex || '').toUpperCase();
  const t = NUANCIER.findIndex((x) => x.colors.some((y) => y.c === H));
  if (t < 0) return mixHex(hex, '#FFFFFF', 0.35);
  const i = NUANCIER[t].colors.findIndex((y) => y.c === H);
  return NUANCIER[(t + 1) % NUANCIER.length].colors[i].c;   // même rang, thème voisin
}
// Grain : bruit fractal en points sombres et clairs, en image de fond répétée
// k = intensité (1 = le grain d'origine, plus marqué)
const NOISE = (dark, k = 1) => `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns='http://www.w3.org/2000/svg' width='140' height='140'><filter id='n'><feTurbulence type='fractalNoise' baseFrequency='.9' numOctaves='3' stitchTiles='stitch' seed='${dark ? 3 : 7}'/><feColorMatrix values='0 0 0 0 ${dark ? 0 : 1}  0 0 0 0 ${dark ? 0 : 1}  0 0 0 0 ${dark ? 0 : 1}  ${dark ? `${(0.75 * k).toFixed(3)} 0 0 0 ${(-0.36 * k).toFixed(3)}` : `0 ${(0.75 * k).toFixed(3)} 0 0 ${(-0.4 * k).toFixed(3)}`}'/></filter><rect width='100%' height='100%' filter='url(#n)'/></svg>`,
)}")`;
/** Intensité du grain par défaut (réglable dans Réglages → Grain) */
export const GRAIN_DEFAULT = 0.5;
const layers = (k) => `${NOISE(true, k)}, ${NOISE(false, k)}`;

/** Types d'éléments grainés : chacun a sa variable CSS, réglable à part */
export const GRAIN_KINDS = [
  { id: 'zone', label: 'Activités et zones de couleur', desc: 'Capsules de la Journée, pièces, catégories, pastilles', css: '--grain' },
  { id: 'icon', label: 'Icônes en couleur', desc: 'Icône d’une activité pas encore faite', css: '--grain-icon' },
  { id: 'event', label: 'Événements de l’agenda', desc: 'Mois, semaine et liste du jour', css: '--grain-event' },
  { id: 'hero', label: 'Bandeaux et grandes cartes', desc: 'En-têtes colorés, cartes bancaires', css: '--grain-hero' },
  { id: 'badge', label: 'Étiquettes et icônes d’alerte', desc: 'Badges, alertes des comptes et du ménage', css: '--grain-badge' },
  { id: 'face', label: 'Initiales des personnes', desc: 'Quand il n’y a pas de photo', css: '--grain-face' },
];
/** Niveaux, par type et par rubrique */
export const GRAIN_LEVELS = [
  { id: 'off', label: 'Sans', f: 0 },
  { id: 'leger', label: 'Léger', f: 0.5 },
  { id: 'normal', label: 'Normal', f: 1 },
  { id: 'fort', label: 'Fort', f: 1.6 },
];
const factorOf = (lvl) => GRAIN_LEVELS.find((x) => x.id === lvl)?.f ?? 1;
export const GRAIN = 'var(--grain)';
const KIND_VAR = Object.fromEntries(GRAIN_KINDS.map((x) => [x.id, x.css]));

/** Le grain d'un type d'élément, prêt à mettre dans un fond CSS (même valeur que celle de la page) */
export const grainOf = (kind = 'zone') => `var(${KIND_VAR[kind] || '--grain'})`;
/** Valeur CSS d'un grain d'intensité k (pour les aperçus) */
export const grainLayers = (k) => (k > 0.01 ? layers(Math.min(1.5, k)) : 'none');

/**
 * Applique le grain à tout le site. k = intensité générale ; kinds = niveau par type ; section = niveau de la rubrique affichée.
 */
const last = {};
export function applyGrain(k = GRAIN_DEFAULT, kinds = {}, section = 'normal', zones = {}, objs = {}, sectionId = '') {
  if (typeof document === 'undefined') return;
  for (const x of GRAIN_KINDS) {
    const v = grainLayers(k * factorOf(kinds[x.id] || 'normal') * factorOf(section || 'normal') * factorOf(zones[x.id] || 'normal'));
    if (last[x.css] === v) continue;
    last[x.css] = v;
    document.documentElement.style.setProperty(x.css, v);
  }
  // Types d'objets de la rubrique affichée : chacun son propre grain
  ensureObjectCss();
  document.documentElement.dataset.rub = sectionId || '';
  for (const o of GRAIN_OBJECTS[sectionId] || []) {
    const v = grainLayers(k * factorOf(kinds[o.base] || 'normal') * factorOf(section || 'normal') * factorOf(zones[o.base] || 'normal') * factorOf(objs[o.id] || 'normal'));
    const css = '--g-' + o.id;
    if (last[css] === v) continue;
    last[css] = v;
    document.documentElement.style.setProperty(css, v);
  }
}

/*
 * Types d'objets réglables un à un dans chaque rubrique (ex. Agenda : événements courts, événements longs).
 * Chaque type redéfinit, sur ses propres éléments, les variables de grain qu'ils utilisent.
 */
const ALL_VARS = ['--grain', '--grain-icon', '--grain-event', '--grain-hero', '--grain-badge', '--grain-face'];
const HERO = { id: 'bandeaux', label: 'Bandeaux', desc: 'Grandes cartes colorées en haut des pages', base: 'hero', vars: ALL_VARS, sel: '.pop, .hero' };
const FACES = { id: 'visages', label: 'Initiales des personnes', desc: 'Quand il n’y a pas de photo', base: 'face', vars: ['--grain-face', '--grain'], sel: '.avatar, .mn-bubble' };
const obj = (sec, o) => ({ ...o, id: `${sec}-${o.id}` });
export const GRAIN_OBJECTS = Object.fromEntries(Object.entries({
  accueil: [
    { id: 'rebours', label: 'Compte à rebours', desc: 'Le module du prochain événement', base: 'hero', vars: ALL_VARS, sel: '.cd-hero' },
    { id: 'modules', label: 'Modules', desc: 'Cartes de l’accueil et leurs pastilles', base: 'zone', vars: ALL_VARS, sel: '.home-card' },
  ],
  agenda: [
    { id: 'court', label: 'Événements courts', desc: 'Avec une heure, moins d’une journée', base: 'event', vars: ['--grain-event', '--grain'], sel: '.cell .zone, .zone-w, .aday-ev, .event-row .dot' },
    { id: 'long', label: 'Événements longs', desc: 'Journée entière ou plusieurs jours', base: 'event', vars: ALL_VARS, sel: '.cell.long > .grain, .week-row > .grain, .aday-longs, .event-row .bar' },
  ],
  journee: [
    { id: 'activites', label: 'Activités à heure fixe', desc: 'Capsules de la frise', base: 'zone', vars: ['--grain', '--grain-icon'], sel: '.tlx-item, .tl-pill' },
    { id: 'caser', label: 'Méli-mélo et à caser', desc: 'Activités sans horaire', base: 'zone', vars: ['--grain', '--grain-icon'], sel: '.mm-row, .drag-row' },
    { id: 'actions', label: 'Actions rapides', desc: 'Pastilles pour ajouter en un geste', base: 'zone', vars: ['--grain', '--grain-icon'], sel: '.preset, .preset-pill, .task-big-pill' },
    FACES,
  ],
  listes: [
    { id: 'cartes', label: 'Cartes de listes', desc: 'Sur la page Listes', base: 'hero', vars: ALL_VARS, sel: '.list-card:not([data-folder])' },
    { id: 'dossiers', label: 'Dossiers', desc: 'Cartes des dossiers', base: 'hero', vars: ALL_VARS, sel: '.list-card[data-folder]' },
    { id: 'intelligentes', label: 'Listes intelligentes', desc: 'Petites tuiles en haut', base: 'zone', vars: ALL_VARS, sel: '.smart-tile' },
    HERO,
  ],
  routines: [HERO], menus: [HERO],
  menage: [
    { id: 'taches', label: 'Tâches', desc: 'Pastilles et cases de la semaine', base: 'zone', vars: ['--grain', '--grain-event', '--grain-icon'], sel: '.mn-pill, .zone-w, .hm-ico' },
    { id: 'pieces', label: 'Pièces', desc: 'Cartes des pièces', base: 'zone', vars: ALL_VARS, sel: '.mn-room' },
    { id: 'alertes', label: 'Alertes', desc: 'Retards et échanges', base: 'badge', vars: ['--grain-badge'], sel: '.mn-late, .mn-swap-head' },
    FACES,
  ],
  partage: [
    { id: 'groupes', label: 'Groupes', desc: 'Bandeau du groupe', base: 'hero', vars: ALL_VARS, sel: '.sp-hero' },
    { id: 'categories', label: 'Catégories de dépenses', desc: 'Pastilles des catégories', base: 'zone', vars: ALL_VARS, sel: '.sp-ico' },
    FACES,
  ],
  voyages: [
    { id: 'cartes', label: 'Cartes de voyages', desc: 'Sur la page Voyages', base: 'hero', vars: ALL_VARS, sel: '.trip-grid > *, .trip-preview' },
    HERO,
  ],
  comptes: [
    { id: 'cartes', label: 'Cartes bancaires', desc: 'RIB et cartes', base: 'hero', vars: ALL_VARS, sel: '.bc-card' },
    { id: 'alertes', label: 'Alertes', desc: 'Prélèvements et rachats', base: 'badge', vars: ['--grain-badge'], sel: '.plan-alert, .restock-alert, .today-ico' },
    HERO,
  ],
  outils: [FACES, HERO],
}).map(([sec, list]) => [sec, list.map((o) => obj(sec, o))]));
let objectCss = false;
function ensureObjectCss() {
  if (objectCss || typeof document === 'undefined') return;
  objectCss = true;
  const rules = [];
  for (const [sec, list] of Object.entries(GRAIN_OBJECTS)) {
    for (const o of list) {
      const sel = o.sel.split(',').map((x) => `html[data-rub="${sec}"] ${x.trim()}`).join(', ');
      rules.push(`${sel} { ${o.vars.map((v) => `${v}: var(--g-${o.id});`).join(' ')} }`);
    }
  }
  const st = document.createElement('style');
  st.id = 'grain-objects';
  st.textContent = rules.join('\n');
  document.head.appendChild(st);
}
/** Niveaux par type d'objet pour une rubrique */
export const sectionObjects = (prefs, id) => (id && prefs.grainObjects?.[id]) || {};
applyGrain();

/** Les rubriques où l'on peut régler le grain */
export const GRAIN_SECTIONS = [
  { id: 'accueil', label: 'Accueil', routes: [''] },
  { id: 'agenda', label: 'Agenda', routes: ['agenda', 'evenement', 'calendriers', 'categories'] },
  { id: 'journee', label: 'Journée', routes: ['journee'] },
  { id: 'listes', label: 'Listes', routes: ['listes', 'liste', 'element'] },
  { id: 'menus', label: 'Menus', routes: ['menus'] },
  { id: 'voyages', label: 'Voyages', routes: ['voyages', 'voyage'] },
  { id: 'comptes', label: 'Comptes, RIB et cartes', routes: ['comptes', 'compte', 'operation', 'beneficiaires'] },
  { id: 'partage', label: 'Partage', routes: ['partage'] },
  { id: 'routines', label: 'Routines', routes: ['routines', 'routine'] },
  { id: 'menage', label: 'Ménage', routes: ['menage'] },
  { id: 'outils', label: 'Outils d’autiste', routes: ['outils', 'personne'] },
  { id: 'reglages', label: 'Réglages', routes: ['reglages'] },
];
/** Les zones grainées présentes dans chaque rubrique (réglables une à une, sans toucher au reste de la rubrique) */
export const SECTION_KINDS = {
  accueil: ['hero', 'zone', 'event', 'badge'], agenda: ['event', 'hero', 'zone'], journee: ['zone', 'icon', 'hero', 'face'],
  listes: ['hero', 'zone', 'badge'], menus: ['hero', 'zone'], voyages: ['hero', 'zone', 'badge'], comptes: ['hero', 'badge'],
  partage: ['hero', 'face', 'badge'], routines: ['hero', 'zone'], menage: ['zone', 'badge', 'face', 'hero'], outils: ['hero', 'face', 'zone'], reglages: ['hero', 'zone'],
};
/** Niveaux par zone pour une rubrique */
export const sectionZones = (prefs, id) => (id && prefs.grainZones?.[id]) || {};
export const grainSectionOf = (route) => GRAIN_SECTIONS.find((x) => x.routes.includes(route || ''))?.id || null;
/** Niveau de grain d'une rubrique, d'après les préférences (gère l'ancien réglage grainOff) */
export function sectionGrain(prefs, id) {
  if (!id) return 'normal';
  const v = prefs.grainSections?.[id];
  if (v) return v;
  return (prefs.grainOff || []).includes(id) ? 'off' : 'normal';
}

/** Fond CSS d'une couleur avec sa texture */
export function paint(color, texture = 'uni', kind = 'zone') {
  const GRAIN = grainOf(kind);
  if (texture === 'uni' || !texture) return color;
  if (texture === 'grain') return `${GRAIN}, ${color}`;
  if (texture === 'degrade') return `${GRAIN}, linear-gradient(160deg, ${mixHex(color, '#FFFFFF', 0.28)} 0%, ${color} 55%, ${mixHex(color, '#1A1214', 0.22)} 100%)`;
  if (texture === 'aurore') return `${GRAIN}, radial-gradient(120% 90% at 0% 0%, ${mixHex(neighbour(color), '#FFFFFF', 0.15)} 0%, transparent 65%), linear-gradient(170deg, ${color}, ${mixHex(color, neighbour(color), 0.55)})`;
  return color;
}

/** Actions par défaut (modifiables dans les réglages) */
export const DEFAULT_PRESETS = [
  { title: 'Se réveiller', duration: 15, color: '#F9D11F', texture: 'degrade', icon: 'ph:sun-horizon-fill' },
  { title: 'Petit-déjeuner', duration: 20, color: '#F5CF8B', texture: 'grain', icon: 'ph:coffee-fill' },
  { title: 'Douche', duration: 15, color: '#8BC2EC', texture: 'uni', icon: 'ph:shower-fill' },
  { title: 'Travail', duration: 240, color: '#428ECA', texture: 'uni', icon: 'ph:briefcase-fill' },
  { title: 'Déjeuner', duration: 45, color: '#F47416', texture: 'grain', icon: 'ph:fork-knife-fill' },
  { title: 'Sport', duration: 60, color: '#4E914C', texture: 'degrade', icon: 'ph:barbell-fill' },
  { title: 'Courses', duration: 45, color: '#A3C784', texture: 'uni', icon: 'ph:shopping-cart-fill' },
  { title: 'Ménage', duration: 30, color: '#A97BDB', texture: 'uni', icon: 'ph:broom-fill' },
  { title: 'Cuisiner', duration: 40, color: '#E42B29', texture: 'grain', icon: 'ph:cooking-pot-fill' },
  { title: 'Dîner', duration: 45, color: '#FE666C', texture: 'grain', icon: 'ph:fork-knife-fill' },
  { title: 'Lecture', duration: 30, color: '#AA7E52', texture: 'grain', icon: 'ph:book-open-fill' },
  { title: 'Se coucher', duration: 15, color: '#7D4BBE', texture: 'aurore', icon: 'ph:moon-stars-fill' },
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

/** Plein Jour : aucun grain (toutes les variables à « none ») */
export function clearGrain() {
  if (typeof document === 'undefined') return;
  const root = document.documentElement.style;
  for (const v of ['--grain', '--grain-icon', '--grain-event', '--grain-hero', '--grain-badge', '--grain-face']) root.setProperty(v, 'none');
  for (const list of Object.values(GRAIN_OBJECTS)) for (const o of list) root.setProperty('--g-' + o.id, 'none');
}
