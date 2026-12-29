/* Types de listes : un type porte un nom, une icône, ses champs (renommables) et sa façon de cocher (case ou statuts).
   Les types intégrés sont définis ici ; tes modifications d'un type intégré sont enregistrées dans list_types (colonne key).
   Les types que tu crées sont des lignes de list_types sans key. Une liste désigne son type par lists.type_ref
   (clé d'un type intégré ou id d'un type perso) ; sans type_ref, c'est le type intégré de lists.kind. */
import { getState, insert, update, useStore } from './store.js';

/* ---------- Genres de champs ---------- */
export const FIELD_KINDS = [
  { id: 'text', label: 'Texte', glyph: 'Aa' },
  { id: 'longtext', label: 'Texte long', glyph: '¶' },
  { id: 'choice', label: 'Choix', glyph: '☰' },
  { id: 'number', label: 'Nombre', glyph: '12' },
  { id: 'price', label: 'Prix', glyph: '€' },
  { id: 'quantity', label: 'Quantité', glyph: '×2' },
  { id: 'date', label: 'Date', glyph: '31' },
  { id: 'duration', label: 'Durée', glyph: '⏱' },
  { id: 'rating', label: 'Note', glyph: '★' },
  { id: 'link', label: 'Lien', glyph: '↗' },
  { id: 'place', label: 'Lieu', glyph: '⌖' },
  { id: 'photo', label: 'Photo', glyph: '▣' },
];
export const fieldKind = (id) => FIELD_KINDS.find((k) => k.id === id) || FIELD_KINDS[0];

// Champs « natifs » : rangés dans les colonnes historiques de list_items (renommables et masquables comme les autres)
export const NATIVE = {
  detail: { kind: 'text' },       // list_items.detail
  price: { kind: 'price' },       // price_min / price_max / price_approx
  duration: { kind: 'duration' }, // duration_minutes
  due: { kind: 'date' },          // due_date
  link: { kind: 'link' },         // link
  cover: { kind: 'photo' },       // cover
};
const nat = (id, label, show = false, extra = {}) => ({ id, native: true, kind: NATIVE[id].kind, label, show, ...extra });

export const DEFAULT_STATUSES = [
  { id: 'a-faire', label: 'À faire', color: '#8D8D93' },
  { id: 'en-cours', label: 'En cours', color: '#7EC4EE' },
  { id: 'termine', label: 'Terminé', color: '#9BD46A' },
];
const BUCKET_CATS = [
  { id: 'voyage', label: 'Voyage', color: '#7EC4EE' }, { id: 'film', label: 'Film', color: '#F59BB8' },
  { id: 'serie', label: 'Série', color: '#C9A2F0' }, { id: 'livre', label: 'Livre', color: '#E8C26B' },
  { id: 'experience', label: 'Expérience', color: '#FF9F6B' }, { id: 'restaurant', label: 'Restaurant', color: '#9BD46A' },
];

/* ---------- Types intégrés ---------- */
export const BUILTINS = [
  { key: 'todo', base: 'todo', name: 'À faire', icon: 'M4 12.5l5 5L20 6.5', color: '#702F3B', desc: 'Tâches, avec durée, échéance et sous-tâches',
    item: 'tâche', art: 'une', fields: [nat('detail', 'Note', true), nat('duration', 'Durée', true), nat('due', 'Échéance', true), nat('link', 'Lien'), nat('cover', 'Photo')] },
  { key: 'courses', base: 'courses', name: 'Courses', icon: 'M3 4h2l2.4 11h10.6l2-8H6.2M9 19.5h.01M17 19.5h.01', color: '#8DB051', desc: 'Rangée par rayon, avec quantités',
    item: 'article', art: 'un', fields: [nat('detail', 'Quantité', true), nat('link', 'Lien', true), nat('cover', 'Photo')] },
  { key: 'achats', base: 'achats', name: 'Achats', icon: 'M5 8h14l-1 12H6L5 8zM9 8V6.5a3 3 0 0 1 6 0V8', color: '#E4DDD3', desc: 'Idées, prix et liens',
    item: 'idée', art: 'une', fields: [nat('price', 'Prix', true), nat('link', 'Lien', true), nat('cover', 'Photo'), nat('detail', 'Note', false, { hidden: true })] },
  { key: 'chansons', base: 'chansons', name: 'Chansons', icon: 'M9 18V5l11-2v13M6.5 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17.5 13.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z', color: '#FCCCDC', desc: 'Titres et artistes',
    item: 'chanson', art: 'une', fields: [nat('detail', 'Artiste', true), nat('link', 'Lien', true), nat('cover', 'Photo')] },
  { key: 'bucket', base: 'autre', name: 'Bucket list', icon: 'M12 3l1.8 4.7 4.7 1.8-4.7 1.8L12 16l-1.8-4.7L5.5 9.5l4.7-1.8z', color: '#E8C9A0', desc: 'Voyages, films, séries, expériences : avec statuts',
    item: 'envie', art: 'une', mode: 'status', statuses: [{ id: 'a-faire', label: 'À faire', color: '#8D8D93' }, { id: 'planifie', label: 'Planifié', color: '#E8C26B' }, { id: 'fait', label: 'Fait', color: '#9BD46A' }],
    fields: [
      { id: 'categorie', kind: 'choice', label: 'Catégorie', show: true, options: BUCKET_CATS },
      { id: 'lieu', kind: 'text', label: 'Lieu', show: true },
      { id: 'avec', kind: 'text', label: 'Avec qui', show: false },
      { id: 'note', kind: 'rating', label: 'Note', show: true },
      { id: 'fait-le', kind: 'date', label: 'Fait le', show: false },
      nat('cover', 'Photo'), nat('link', 'Lien'), nat('detail', 'Note libre', false),
    ] },
  { key: 'recettes', base: 'autre', name: 'Recettes', icon: 'M4 13h16M6 13v6h12v-6M8 13V9a4 4 0 0 1 8 0v4', color: '#E07A4F', desc: 'Photo, temps, portions, ingrédients et étapes',
    item: 'recette', art: 'une', fields: [
      nat('cover', 'Photo'),
      { id: 'temps', kind: 'duration', label: 'Temps', show: true },
      { id: 'portions', kind: 'number', label: 'Portions', show: true },
      { id: 'note', kind: 'rating', label: 'Note', show: true },
      { id: 'ingredients', kind: 'longtext', label: 'Ingrédients', show: false },
      { id: 'etapes', kind: 'longtext', label: 'Étapes', show: false },
      nat('link', 'Source'), nat('detail', 'Note libre', false),
    ] },
  { key: 'autre', base: 'autre', name: 'Autre', icon: 'M5 6h14M5 12h14M5 18h9', color: '#B4B4BA', desc: 'Une liste simple',
    item: 'élément', art: 'un', fields: [nat('price', 'Prix', true), nat('duration', 'Durée', true), nat('due', 'Échéance', true), nat('link', 'Lien'), nat('cover', 'Photo'), nat('detail', 'Note', false, { hidden: true })] },
];
const BY_KEY = Object.fromEntries(BUILTINS.map((b) => [b.key, b]));
export const LEGACY_KINDS = ['todo', 'achats', 'courses', 'chansons', 'autre'];

/** Type complet (intégré + tes modifications, ou type perso) d'une clé ou d'un id */
export function resolveType(ref, st = getState()) {
  const rows = st.list_types || [];
  const b = BY_KEY[ref];
  if (b) {
    const o = rows.find((r) => r.key === ref);
    const t = { ...b, builtin: true, ref, mode: b.mode || 'check', statuses: b.statuses || DEFAULT_STATUSES };
    if (o) {
      if (o.name) t.name = o.name;
      if (o.icon) t.icon = o.icon;
      if (o.color) t.color = o.color;
      if (Array.isArray(o.fields) && o.fields.length) t.fields = mergeNatives(o.fields, b.fields);
      if (o.status_mode) t.mode = o.status_mode;
      if (Array.isArray(o.statuses) && o.statuses.length) t.statuses = o.statuses;
      t.rowId = o.id;
    }
    return t;
  }
  const c = rows.find((r) => r.id === ref);
  if (c) {
    return { key: c.id, ref: c.id, base: c.base || 'autre', name: c.name, icon: c.icon, color: c.color || '#B4B4BA', desc: c.description || 'Type personnalisé',
      item: 'élément', art: 'un', custom: true, rowId: c.id, fields: c.fields || [], mode: c.status_mode || 'check', statuses: (c.statuses && c.statuses.length) ? c.statuses : DEFAULT_STATUSES };
  }
  return resolveType('autre', st);
}
// Un champ natif disparu d'une sauvegarde (nouvelle version) revient, masqué
function mergeNatives(saved, defaults) {
  const out = [...saved];
  defaults.filter((d) => d.native && !out.some((f) => f.id === d.id)).forEach((d) => out.push({ ...d, hidden: true }));
  return out;
}

export const typeRefOf = (list) => (list?.type_ref || list?.kind || 'autre');
export const typeOfList = (list, st) => resolveType(typeRefOf(list), st);
export function useListType(list) {
  const rows = useStore((s) => s.list_types);
  return typeOfList(list, { ...getState(), list_types: rows });
}
export function useAllTypes() {
  const rows = useStore((s) => s.list_types);
  return allTypes({ ...getState(), list_types: rows });
}
export function allTypes(st = getState()) {
  const out = BUILTINS.map((b) => resolveType(b.key, st));
  (st.list_types || []).filter((r) => !r.key).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).forEach((r) => out.push(resolveType(r.id, st)));
  return out;
}

/* ---------- Champs ---------- */
export const activeFields = (t) => t.fields.filter((f) => !f.hidden);
export const hiddenFields = (t) => t.fields.filter((f) => f.hidden);
export const fieldOf = (t, id) => t.fields.find((f) => f.id === id && !f.hidden) || null;
/** Champs affichés sur la ligne (3 au maximum, dans l'ordre du type) */
export const lineFields = (t) => activeFields(t).filter((f) => f.show && f.id !== 'cover').slice(0, 3);
export const MAX_LINE = 3;
export const hasNative = (t, id) => !!fieldOf(t, id);
export const supportsSubtasks = (t) => t.base === 'todo' || (t.key === 'autre');
export const usesAisles = (t) => t.base === 'courses';

/* ---------- Statuts ---------- */
export const isStatusMode = (t) => t.mode === 'status';
export function statusOf(item, t) {
  const s = t.statuses;
  return s.find((x) => x.id === item.status) || (item.done ? s[s.length - 1] : s[0]);
}
export const isLastStatus = (t, id) => t.statuses[t.statuses.length - 1]?.id === id;
export function nextStatus(item, t) {
  const s = t.statuses;
  const i = s.indexOf(statusOf(item, t));
  return s[(i + 1) % s.length];
}

/* ---------- Valeurs ---------- */
const euro = (n) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }) + ' €';
export function durText(min) {
  const m = Number(min);
  if (!m || m <= 0) return '';
  const h = Math.floor(m / 60), r = m % 60;
  return h ? `${h} h${r ? ' ' + String(r).padStart(2, '0') : ''}` : `${r} min`;
}
const MOIS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function dateText(v) {
  if (!v) return '';
  const [y, m, d] = String(v).split('-').map(Number);
  if (!y || !m || !d) return String(v);
  return `${d} ${MOIS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`;
}
/** Valeur lisible d'un champ perso (les champs natifs sont affichés par la liste elle-même) */
export function valueText(f, v) {
  if (v == null || v === '') return '';
  switch (f.kind) {
    case 'price': return euro(v);
    case 'duration': return durText(v);
    case 'date': return dateText(v);
    case 'rating': return '★'.repeat(Math.max(0, Math.min(5, Number(v) || 0)));
    case 'choice': return f.options?.find((o) => o.id === v)?.label || '';
    case 'link': return String(v).replace(/^https?:\/\/(www\.)?/, '').replace(/\/$/, '');
    case 'photo': return '';
    case 'place': return typeof v === 'object' ? (v.label || '') : String(v);
    case 'number': return /s$/i.test(f.label) ? `${v} ${f.label.toLowerCase()}` : `${f.label} ${v}`;
    default: return String(v);
  }
}
export const choiceOf = (f, v) => f.options?.find((o) => o.id === v) || null;

/* ---------- Enregistrement ---------- */
const slug = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 24) || 'champ';
export function newFieldId(t, label) {
  let id = slug(label), n = 2;
  while (t.fields.some((f) => f.id === id) || NATIVE[id]) id = `${slug(label)}-${n++}`;
  return id;
}
export const typesAvailable = () => !!getState().listTypesAvailable;

/** Enregistre un type : intégré → ligne key (créée au besoin), perso → mise à jour */
export async function saveType(t, patch) {
  const row = {};
  if ('name' in patch) row.name = patch.name;
  if ('icon' in patch) row.icon = patch.icon;
  if ('color' in patch) row.color = patch.color;
  if ('fields' in patch) row.fields = patch.fields;
  if ('mode' in patch) row.status_mode = patch.mode;
  if ('statuses' in patch) row.statuses = patch.statuses;
  if (t.rowId) return update('list_types', t.rowId, row);
  return insert('list_types', { key: t.builtin ? t.key : null, base: t.base, name: t.name, icon: t.icon, color: t.color, fields: t.fields, status_mode: t.mode, statuses: t.statuses, ...row });
}
export async function createType({ name, from }) {
  const src = from ? resolveType(from) : null;
  const fields = src ? src.fields.filter((f) => !f.hidden).map((f) => ({ ...f })) : [nat('detail', 'Note', true), nat('link', 'Lien'), nat('cover', 'Photo')];
  const pos = (getState().list_types || []).filter((r) => !r.key).length;
  return insert('list_types', {
    key: null, base: src?.base === 'courses' ? 'courses' : (src?.base === 'todo' ? 'todo' : 'autre'), name, icon: src?.icon || 'M5 6h14M5 12h14M5 18h9', color: src?.color || '#B4B4BA',
    fields, status_mode: src?.mode || 'check', statuses: src?.statuses || DEFAULT_STATUSES, position: pos,
  });
}
/** Colonnes kind / type_ref d'une liste de ce type */
export function listColumns(t) {
  const kind = LEGACY_KINDS.includes(t.key) ? t.key : (LEGACY_KINDS.includes(t.base) ? t.base : 'autre');
  return { kind, type_ref: LEGACY_KINDS.includes(t.key) ? null : t.ref };
}
export const countLists = (t, lists) => lists.filter((l) => typeRefOf(l) === t.ref).length;
