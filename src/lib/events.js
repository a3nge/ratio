import { ymd, parseYmd, addDays, startOfDay } from './dates.js';
import { hueMid } from './colors.js';
/** Couleur des événements « Aucune » catégorie : taupe neutre (nuance harmonisée) */
export const NO_CATEGORY = '#9C8B76';

const DAY = 86400000;

/** Un événement est « long » s'il dure toute la journée ou plus de 24 h. */
export function isLong(e) {
  if (e.all_day) return true;
  return new Date(e.ends_at) - new Date(e.starts_at) >= DAY;
}

/** Premier et dernier jour ('AAAA-MM-JJ', inclus) couverts par l'événement */
export function spanOf(e) {
  if (e.all_day) return [e.start_date, e.end_date || e.start_date];
  const s = new Date(e.starts_at);
  const end = new Date(Math.max(new Date(e.ends_at) - 1, s));
  return [ymd(s), ymd(end)];
}

export function eventStart(e) {
  return e.all_day ? parseYmd(e.start_date) : new Date(e.starts_at);
}

/** Événement qui représente un voyage (créé et mis à jour depuis le voyage) */
export const isTripEvent = (e) => typeof e.external_uid === 'string' && e.external_uid.startsWith('trip:');

/** Couleur des voyages dans l'agenda (sans catégorie) : indépendante de la couleur du voyage dans Voyages */
export const TRIP_AGENDA_DEFAULT = '#F59BB8';
let tripAgendaColor = TRIP_AGENDA_DEFAULT;
export const setTripAgendaColor = (c) => { tripAgendaColor = c || TRIP_AGENDA_DEFAULT; };
export const getTripAgendaColor = () => tripAgendaColor;

export function makeLookup(categories, calendars, trips = [], filter = null) {
  const cat = new Map(categories.map((c) => [c.id, c]));
  const cal = new Map(calendars.map((c) => [c.id, c]));
  const trip = new Map(trips.map((t) => [t.id, t]));
  return {
    cat, cal, trip,
    color(e) {
      // Un voyage prend la couleur de sa catégorie d'agenda si on lui en a donné une, sinon celle du voyage
      if (isTripEvent(e) && e.category_id && cat.get(e.category_id)) return cat.get(e.category_id).color;
      if (isTripEvent(e)) return tripAgendaColor;
      if (e.category_id && cat.get(e.category_id)) return cat.get(e.category_id).color;
      if (e.calendar_id && cal.get(e.calendar_id)) return cal.get(e.calendar_id).color;
      return NO_CATEGORY;
    },
    /** « Travail · Réunions » pour une sous-catégorie */
    categoryName(id) {
      const c = cat.get(id);
      if (!c) return '';
      const p = c.parent_id ? cat.get(c.parent_id) : null;
      return p ? `${p.name} · ${c.name}` : c.name;
    },
    source(e) {
      if (isTripEvent(e)) return 'Voyage';
      if (e.calendar_id) return cal.get(e.calendar_id)?.name || 'Calendrier abonné';
      return e.category_id ? this.categoryName(e.category_id) || 'Ratio' : 'Sans catégorie';
    },
    visible(e) {
      if (e.calendar_id && cal.get(e.calendar_id)?.visible === false) return false;
      if (e.show_in_agenda === false) return false;   // activité de voyage masquée de l'agenda
      return !filter || filter.size === 0 || filterKeys(e, cat).some((k) => filter.has(k));
    },
  };
}

/** Clés de filtre d'un événement : sa catégorie et la catégorie parente, ou voyage / abonné / sans catégorie */
export function filterKeys(e, cat) {
  if (isTripEvent(e)) return ['voyages'];
  if (e.calendar_id) return ['cal:' + e.calendar_id];
  const c = e.category_id && cat.get(e.category_id);
  if (!c) return ['aucune'];
  return c.parent_id ? [c.id, c.parent_id] : [c.id];
}

/** Événements d'un jour, séparés en longs (journée / plusieurs jours) et avec horaire */
/* ---------- Récurrences ----------
 * e.recurrence = { freq: 'daily' | 'weekly' | 'monthly' | 'yearly', interval: 1, byday: [0-6] (semaine), until: 'AAAA-MM-JJ', count }
 * e.exdates = ['AAAA-MM-JJ', …] : occurrences supprimées une à une */
const ONE_DAY = 86400000;
const dnum = (iso) => Math.round(Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8, 10)) / ONE_DAY);
const isoOf = (n) => new Date(n * ONE_DAY).toISOString().slice(0, 10);
const wday = (iso) => new Date(dnum(iso) * ONE_DAY).getUTCDay();
/** La date c (AAAA-MM-JJ) est-elle le début d'une occurrence de la série qui commence le jour s ? */
function matchesRule(r, s, c) {
  const n = Math.max(1, Number(r.interval) || 1);
  const ds = dnum(s), dc = dnum(c);
  if (dc < ds) return false;
  switch (r.freq) {
    case 'daily': return (dc - ds) % n === 0;
    case 'weekly': {
      const days = r.byday?.length ? r.byday : [wday(s)];
      if (!days.includes(wday(c))) return false;
      const mon = (d) => d - ((new Date(d * ONE_DAY).getUTCDay() + 6) % 7);
      return ((mon(dc) - mon(ds)) / 7) % n === 0;
    }
    case 'monthly': {
      if (c.slice(8) !== s.slice(8)) return false;
      const months = (+c.slice(0, 4) - +s.slice(0, 4)) * 12 + (+c.slice(5, 7) - +s.slice(5, 7));
      return months % n === 0;
    }
    case 'yearly': return c.slice(5) === s.slice(5) && (+c.slice(0, 4) - +s.slice(0, 4)) % n === 0;
    default: return false;
  }
}
/** Rang de l'occurrence c dans la série (pour « n fois ») ; on compte jour par jour, borné */
function rankOf(r, s, c) {
  let k = 0;
  for (let d = dnum(s), end = dnum(c); d <= end && k < 5000; d++) if (matchesRule(r, s, isoOf(d))) k++;
  return k;
}
/** Occurrence d'un événement répété qui couvre le jour key (ou null) : l'événement décalé à cette date */
export function occurrenceOn(e, key) {
  const r = e.recurrence;
  const [a, b] = spanOf(e);
  if (!r?.freq) return key >= a && key <= b ? e : null;
  const len = dnum(b) - dnum(a);
  for (let k = 0; k <= len; k++) {
    const c = isoOf(dnum(key) - k);
    if (c < a || (r.until && c > r.until) || (e.exdates || []).includes(c) || !matchesRule(r, a, c)) continue;
    if (r.count && rankOf(r, a, c) > Number(r.count)) continue;
    if (c === a) return e;
    const shift = (dnum(c) - dnum(a)) * ONE_DAY;
    const occ = e.all_day
      ? { ...e, start_date: c, end_date: isoOf(dnum(c) + len) }
      : { ...e, starts_at: shiftIso(e.starts_at, dnum(c) - dnum(a)), ends_at: shiftIso(e.ends_at, dnum(c) - dnum(a)) };
    return { ...occ, occurrence: c, series_start: a, _shift: shift };
  }
  return null;
}
/** Décale une date-heure ISO de n jours en gardant l'heure locale (changement d'heure compris) */
function shiftIso(iso, n) {
  const d = new Date(iso);
  d.setDate(d.getDate() + n);
  return d.toISOString();
}
const RULE_LABELS = { daily: ['jour', 'jours'], weekly: ['semaine', 'semaines'], monthly: ['mois', 'mois'], yearly: ['an', 'ans'] };
const JOURS_L = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
/** « Toutes les 2 semaines (lun., jeu.) jusqu'au 30/06 » */
export function recurrenceLabel(r) {
  if (!r?.freq) return '';
  const n = Math.max(1, Number(r.interval) || 1);
  const [one, many] = RULE_LABELS[r.freq];
  let t = n === 1 ? (r.freq === 'daily' ? 'Chaque jour' : r.freq === 'yearly' ? 'Chaque année' : `Chaque ${one}`) : `Tous les ${n} ${many}`;
  if (r.freq === 'weekly' && n > 1) t = `Toutes les ${n} semaines`;
  if (r.freq === 'weekly' && r.byday?.length) t += ` (${[...r.byday].sort((x, y) => ((x + 6) % 7) - ((y + 6) % 7)).map((d) => JOURS_L[d]).join(' ')})`;
  if (r.until) t += `, jusqu’au ${r.until.slice(8)}/${r.until.slice(5, 7)}/${r.until.slice(0, 4)}`;
  else if (r.count) t += `, ${r.count} fois`;
  return t;
}

export function eventsOnDay(events, day, lookup) {
  const key = ymd(day);
  const longs = [];
  const timed = [];
  for (const raw of events) {
    if (!lookup.visible(raw)) continue;
    const e = raw.recurrence?.freq ? occurrenceOn(raw, key) : raw;
    if (!e) continue;
    const [a, b] = spanOf(e);
    if (key < a || key > b) continue;
    if (isLong(e)) longs.push(e);
    else timed.push(e);
  }
  longs.sort((x, y) => spanOf(x)[0].localeCompare(spanOf(y)[0]) || x.title.localeCompare(y.title));
  timed.sort((x, y) => new Date(x.starts_at) - new Date(y.starts_at));
  return { longs, timed };
}

/** Fond d'une case : couleur unie, ou dégradé vertical si plusieurs événements longs */
export function cellBackground(colors) {
  if (!colors.length) return null;
  if (colors.length === 1) return colors[0];
  // Entre deux couleurs, la teinte du milieu sur le cercle chromatique : pas de zone grise au milieu
  const stops = [colors[0]];
  for (let i = 1; i < colors.length; i++) {
    const mid = colors[i - 1].toUpperCase() === colors[i].toUpperCase() ? null : hueMid(colors[i - 1], colors[i]);
    if (mid) stops.push(mid);
    stops.push(colors[i]);
  }
  return `linear-gradient(180deg, ${stops.join(', ')})`;
}

/** Prochain compte à rebours (événement marqué, à venir ou en cours) */
export function nextCountdowns(events, now = new Date()) {
  const today = ymd(now);
  return events
    .filter((e) => e.countdown && spanOf(e)[1] >= today)
    .sort((a, b) => eventStart(a) - eventStart(b));
}

/** Distance à vol d'oiseau en km */
export function distanceKm(a, b) {
  const R = 6371;
  const toRad = (x) => (x * Math.PI) / 180;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export const TRANSPORTS = [
  { id: 'bus', label: 'Bus', speed: 25, d: 'M7 3h10a2 2 0 0 1 2 2v12H5V5a2 2 0 0 1 2-2zM5 11h14M8 17v3M16 17v3M8.5 14h.01M15.5 14h.01' },
  { id: 'car', label: 'Car', speed: 65, d: 'M3 6h16a2 2 0 0 1 2 2v8H3zM3 11h18M7 6v5M12 6v5M16 6v5M6 16v2.5M18 16v2.5' },
  { id: 'train', label: 'Train', speed: 110, d: 'M8 3h8a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2zM6 10h12M9 13h.01M15 13h.01M9 16l-2.5 5M15 16l2.5 5' },
  { id: 'avion', label: 'Avion', speed: 650, d: 'M12 2.5c.8 0 1.5.7 1.5 1.5v5.5l7.5 4.5v2l-7.5-2.5V18l2 1.5V21L12 20l-3.5 1v-1.5l2-1.5v-4.5L3 16v-2l7.5-4.5V4c0-.8.7-1.5 1.5-1.5z' },
  { id: 'bateau', label: 'Bateau', speed: 30, d: 'M3 15h18l-2 5H5zM6 15V9h12v6M12 9V4M9.5 6.5h5' },
  { id: 'voiture', label: 'Voiture', speed: 75, d: 'M4 16v-4l2.2-5h11.6l2.2 5v4zM4 12h16M7.5 16v2.5M16.5 16v2.5' },
  { id: 'pied', label: 'À pied', speed: 4.5, d: 'M13 4.5a1.5 1.5 0 1 1-3 0 1.5 1.5 0 0 1 3 0zM9.5 21l2-6.5L14 17v4M11.5 14.5l.8-4.3M12.3 10.2 9 11.5 8 14.5M12.3 10.2l2.7 2.3 2.5.5' },
  { id: 'velo', label: 'Vélo', speed: 15, d: 'M5.5 17.5a3 3 0 1 0 0-.01zM18.5 17.5a3 3 0 1 0 0-.01zM5.5 17.5 9 10h6l3.5 7.5M9 10l3 7.5M12 6.5h2.5L15 10' },
];

/** Durée estimée (texte) selon le mode et la distance à vol d'oiseau */
export function estimateDuration(mode, km) {
  const t = TRANSPORTS.find((x) => x.id === mode);
  if (!t || !km) return null;
  // Facteur de détour au sol ; l'avion ajoute décollage et atterrissage
  const hours = mode === 'avion' ? km / t.speed + 0.5 : (km * 1.25) / t.speed;
  const total = Math.max(5, Math.round(hours * 60 / 5) * 5);
  const h = Math.floor(total / 60);
  const m = total % 60;
  return h ? `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}` : `${m} min`;
}

export function dayRange(from, to) {
  const out = [];
  for (let d = startOfDay(from); d <= to; d = addDays(d, 1)) out.push(d);
  return out;
}

/* ---------- Trajets à étapes (aller / retour) ---------- */
const hm = (iso) => {
  const d = new Date(iso);
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};
const shortPlace = (p) => p?.label?.split(',')[0] || '';

/** Étapes d'un événement ; un ancien transport unique devient la 1re étape de l'aller */
export function legsOf(e) {
  if (Array.isArray(e.legs) && e.legs.length) return e.legs;
  if (!e.transport_mode) return [];
  return [{
    id: 'l0', direction: 'aller', mode: e.transport_mode, line: e.transport_line || '',
    depart_at: e.depart_at || null, arrive_at: e.arrive_at || null,
    from: e.from_label ? { label: e.from_label, lat: e.from_lat, lon: e.from_lon } : null,
    to: e.to_label ? { label: e.to_label, lat: e.to_lat, lon: e.to_lon } : null,
  }];
}
export const legsByDirection = (legs) => ({
  aller: legs.filter((l) => l.direction !== 'retour'),
  retour: legs.filter((l) => l.direction === 'retour'),
});

export function minutesLabel(min) {
  if (min == null || min < 0) return null;
  const h = Math.floor(min / 60), m = Math.round(min % 60);
  return h ? `${h} h${m ? ' ' + String(m).padStart(2, '0') : ''}` : `${m} min`;
}

/** « Train + Bus · 09:12 Paris → 13:40 Annecy » */
export function legSummary(legs) {
  if (!legs.length) return '';
  const modes = [...new Set(legs.map((l) => TRANSPORTS.find((t) => t.id === l.mode)?.label || l.mode))].join(' + ');
  const first = legs[0], last = legs[legs.length - 1];
  const dep = [first.depart_at && hm(first.depart_at), shortPlace(first.from)].filter(Boolean).join(' ');
  const arr = [last.arrive_at && hm(last.arrive_at), shortPlace(last.to)].filter(Boolean).join(' ');
  const route = [dep, arr].filter(Boolean).join(' → ');
  return [modes, route].filter(Boolean).join(' · ');
}

/** Résumé complet : « Aller : … · Retour : … » (ou juste le trajet s'il n'y a qu'un aller) */
export function transportSummary(e) {
  const { aller, retour } = legsByDirection(legsOf(e));
  if (!retour.length) return legSummary(aller);
  return [aller.length && `Aller : ${legSummary(aller)}`, `Retour : ${legSummary(retour)}`].filter(Boolean).join(' — ');
}
