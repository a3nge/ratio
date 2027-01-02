/* Listes intelligentes : elles ne contiennent rien, elles rassemblent les éléments de toutes tes listes qui suivent des règles.
   Cocher un élément depuis une liste intelligente le coche dans sa vraie liste. */
import { getState, insert, update, remove, useStore } from './store.js';
import { typeOfList, typeRefOf, statusOf, isStatusMode, allTypes, dateText, durText } from './listTypes.js';
import { ymdOf } from './lists.js';
import { subtreeIds } from './folders.js';

export const BUILTIN_SMART = [
  { key: 'en-retard', name: 'En retard', icon: 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', color: '#FF8C9A', rules: [{ field: 'due', op: 'late' }] },
  { key: 'aujourdhui', name: 'Aujourd’hui', icon: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', color: '#7EC4EE', rules: [{ field: 'due', op: 'today' }] },
  { key: 'semaine', name: 'Cette semaine', icon: 'M4 6h16M4 12h16M4 18h10', color: '#C9A2F0', rules: [{ field: 'due', op: 'within', value: 7 }] },
];

/* Règles possibles : champ, opérateur, valeur (value, value2 pour « entre », values pour plusieurs choix).
   Les options de la liste (ordre, terminés, nombre…) sont rangées dans scope, sans nouvelle colonne. */
export const RULE_GROUPS = [['item', 'L’élément'], ['dates', 'Dates'], ['nums', 'Chiffres'], ['org', 'Rangement'], ['custom', 'Champs de tes types']];
export const RULE_FIELDS = [
  { id: 'text', group: 'item', label: 'Nom', ops: [['has', 'contient'], ['nothas', 'ne contient pas'], ['starts', 'commence par'], ['eq', 'est exactement']] },
  { id: 'detail', group: 'item', label: 'Note', ops: [['has', 'contient'], ['nothas', 'ne contient pas'], ['set', 'est remplie'], ['unset', 'est vide']] },
  { id: 'tag', group: 'item', label: 'Étiquettes', ops: [['any', 'contiennent l’une de'], ['all', 'contiennent toutes'], ['none', 'ne contiennent aucune de'], ['set', 'au moins une'], ['unset', 'aucune étiquette']] },
  { id: 'status', group: 'item', label: 'Statut', ops: [['open', 'n’est pas terminé'], ['done', 'est terminé'], ['in', 'est l’un de'], ['notin', 'n’est aucun de']] },
  { id: 'has', group: 'item', label: 'Contenu', ops: [['yes', 'a'], ['no', 'n’a pas']] },
  { id: 'due', group: 'dates', label: 'Échéance', ops: [['late', 'est dépassée'], ['today', 'est aujourd’hui'], ['tomorrow', 'est demain'], ['within', 'dans les prochains'], ['week', 'est cette semaine'], ['month', 'est ce mois-ci'], ['before', 'avant le'], ['after', 'après le'], ['between', 'entre le'], ['set', 'est renseignée'], ['unset', 'n’est pas renseignée']] },
  { id: 'created', group: 'dates', label: 'Ajouté', ops: [['last', 'dans les derniers'], ['older', 'il y a plus de']] },
  { id: 'price', group: 'nums', label: 'Prix', ops: [['lt', 'moins de'], ['gt', 'plus de'], ['between', 'entre'], ['set', 'est renseigné'], ['unset', 'n’est pas renseigné']] },
  { id: 'duration', group: 'nums', label: 'Durée', ops: [['lt', 'moins de'], ['gt', 'plus de'], ['between', 'entre'], ['set', 'est renseignée'], ['unset', 'n’est pas renseignée']] },
  { id: 'list', group: 'org', label: 'Liste', ops: [['in', 'est l’une de'], ['notin', 'n’est aucune de']] },
  { id: 'type', group: 'org', label: 'Type de liste', ops: [['in', 'est l’un de'], ['notin', 'n’est aucun de']] },
];
const CUSTOM_OPS = {
  text: [['has', 'contient'], ['nothas', 'ne contient pas'], ['set', 'est rempli'], ['unset', 'est vide']],
  choice: [['in', 'est l’un de'], ['notin', 'n’est aucun de'], ['set', 'est rempli'], ['unset', 'est vide']],
  num: [['eq', 'égal à'], ['lt', 'moins de'], ['gt', 'plus de'], ['between', 'entre'], ['set', 'est rempli'], ['unset', 'est vide']],
  date: [['before', 'avant le'], ['after', 'après le'], ['between', 'entre le'], ['within', 'dans les prochains'], ['last', 'dans les derniers'], ['set', 'est remplie'], ['unset', 'est vide']],
  bool: [['set', 'est rempli'], ['unset', 'est vide']],
};
export const customFamily = (kind) => (['text', 'longtext', 'place'].includes(kind) ? 'text' : kind === 'choice' ? 'choice' : ['number', 'price', 'quantity', 'rating', 'duration'].includes(kind) ? 'num' : kind === 'date' ? 'date' : 'bool');
export const HAS_OPTS = [['link', 'un lien'], ['cover', 'une photo'], ['detail', 'une note'], ['subtasks', 'des sous-tâches'], ['subopen', 'des sous-tâches à faire']];
/* Opérateurs qui ne demandent aucune valeur */
export const NO_VALUE = ['late', 'today', 'tomorrow', 'week', 'month', 'set', 'unset', 'done', 'open'];
export const SORTS = [['list', 'Par liste'], ['due', 'Échéance'], ['name', 'Nom'], ['price', 'Prix'], ['created', 'Date d’ajout'], ['position', 'Ordre des listes']];

/** Champs perso de tous tes types, regroupés par identifiant et genre */
export function customFields(st = getState()) {
  const out = new Map();
  allTypes(st).forEach((t) => (t.fields || []).filter((f) => !f.native && !f.hidden && f.kind !== 'photo').forEach((f) => {
    const k = f.id + '|' + f.kind;
    const o = out.get(k) || { key: k, id: f.id, kind: f.kind, label: f.label, options: [], types: [] };
    (f.options || []).forEach((x) => { if (!o.options.some((y) => y.id === x.id)) o.options.push(x); });
    o.types.push(t.name);
    out.set(k, o);
  }));
  return [...out.values()];
}
export function ruleField(id, key, st) {
  if (id === 'custom') {
    const cf = customFields(st).find((c) => c.key === key);
    return { id: 'custom', group: 'custom', label: cf?.label || 'Champ', cf, ops: CUSTOM_OPS[customFamily(cf?.kind)] };
  }
  return RULE_FIELDS.find((r) => r.id === id) || RULE_FIELDS[0];
}
/** Valeurs multiples : accepte l'ancien format (value seule) */
export const valuesOf = (r) => (Array.isArray(r.values) ? r.values : r.value != null && r.value !== '' ? [r.value] : []);
export function ruleComplete(r) {
  if (NO_VALUE.includes(r.op)) return true;
  if (['in', 'notin', 'any', 'all', 'none'].includes(r.op)) return valuesOf(r).length > 0;
  if (r.field === 'has') return valuesOf(r).length > 0;
  if (r.op === 'between') return r.value != null && r.value !== '' && r.value2 != null && r.value2 !== '';
  return r.value != null && r.value !== '';
}

const today0 = () => { const n = new Date(); return new Date(n.getFullYear(), n.getMonth(), n.getDate()); };
const daysTo = (ymd) => {
  const [y, m, d] = String(ymd).slice(0, 10).split('-').map(Number);
  return Math.round((new Date(y, m - 1, d) - today0()) / 86400000);
};
const low = (v) => String(v ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const empty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);
const num = (v) => (v == null || v === '' ? null : Number(v));
function textTest(op, have, want) {
  const h = low(have), w = low(want);
  if (op === 'set') return !!h.trim();
  if (op === 'unset') return !h.trim();
  if (op === 'nothas') return !h.includes(w);
  if (op === 'starts') return h.startsWith(w);
  if (op === 'eq') return h.trim() === w.trim();
  return h.includes(w);
}
function numTest(op, have, r) {
  if (op === 'set') return have != null;
  if (op === 'unset') return have == null;
  if (have == null) return false;
  const a = Number(r.value), b = Number(r.value2);
  if (op === 'lt') return have < a;
  if (op === 'gt') return have > a;
  if (op === 'eq') return have === a;
  if (op === 'between') return have >= Math.min(a, b) && have <= Math.max(a, b);
  return false;
}
function dateTest(op, ymd, r) {
  if (op === 'set') return !!ymd;
  if (op === 'unset') return !ymd;
  if (!ymd) return false;
  const d = String(ymd).slice(0, 10), n = daysTo(d), t = today0();
  switch (op) {
    case 'late': return d < ymdOf(t);
    case 'today': return n === 0;
    case 'tomorrow': return n === 1;
    case 'within': return n >= 0 && n <= (Number(r.value) || 7);
    case 'last': return n <= 0 && n >= -(Number(r.value) || 7);
    case 'week': { const dow = (t.getDay() + 6) % 7; return n >= -dow && n <= 6 - dow; }
    case 'month': return d.slice(0, 7) === ymdOf(t).slice(0, 7);
    case 'before': return d < r.value;
    case 'after': return d > r.value;
    case 'between': { const [a, b] = [r.value, r.value2].sort(); return d >= a && d <= b; }
    default: return false;
  }
}
function test(rule, item, list, type, ctx) {
  const v = rule.value, op = rule.op, vals = valuesOf(rule);
  switch (rule.field) {
    case 'text': return textTest(op, item.text, v);
    case 'detail': return textTest(op, item.detail, v);
    case 'tag': {
      const mine = (item.tags || []).map(low);
      if (op === 'set') return mine.length > 0;
      if (op === 'unset') return !mine.length;
      const want = vals.map(low);
      if (op === 'all') return want.every((w) => mine.includes(w));
      if (op === 'none' || op === 'not') return !want.some((w) => mine.includes(w));
      return want.some((w) => mine.includes(w)); // any, is
    }
    case 'status': {
      if (op === 'done') return !!item.done;
      if (op === 'open') return !item.done;
      const lab = low(isStatusMode(type) ? statusOf(item, type).label : item.done ? 'Terminé' : 'À faire');
      const hit = vals.map(low).includes(lab);
      return op === 'notin' ? !hit : hit; // in, is
    }
    case 'has': {
      const subs = ctx.subs.get(item.id) || [];
      const ok = (k) => (k === 'subtasks' ? subs.length > 0 : k === 'subopen' ? subs.some((x) => !x.done) : !empty(item[k]));
      return op === 'no' ? !vals.some(ok) : vals.every(ok);
    }
    case 'due':
      if (op === 'unset') return !item.due_date;
      if (['late', 'today', 'within'].includes(op) && item.done) return false;
      return dateTest(op, item.due_date, rule);
    case 'created': {
      if (!item.created_at) return false;
      const n = -daysTo(ymdOf(new Date(item.created_at)));
      return op === 'older' ? n > (Number(v) || 30) : n <= (Number(v) || 7);
    }
    case 'price': return numTest(op, num(item.price_min ?? item.price_max), rule);
    case 'duration': return numTest(op, num(item.duration_minutes), rule);
    case 'list': { const hit = vals.includes(list.id); return op === 'notin' ? !hit : hit; }
    case 'type': { const hit = vals.includes(typeRefOf(list)); return op === 'notin' ? !hit : hit; } // in, is
    case 'custom': {
      const [fid, kind] = String(rule.key || '').split('|');
      if (!(type.fields || []).some((f) => f.id === fid && f.kind === kind)) return op === 'unset' || op === 'notin' || op === 'nothas';
      let have = item.fields?.[fid];
      const fam = customFamily(kind);
      if (fam === 'text') return textTest(op, typeof have === 'object' && have ? have.label : have, v);
      if (fam === 'choice') { if (op === 'set') return !empty(have); if (op === 'unset') return empty(have); const hit = vals.includes(have); return op === 'notin' ? !hit : hit; }
      if (fam === 'num') return numTest(op, num(have), rule);
      if (fam === 'date') return dateTest(op, have, rule);
      return op === 'unset' ? empty(have) : !empty(have);
    }
    default: return true;
  }
}

/** Options de la liste intelligente, avec valeurs par défaut */
export function optsOf(smart) {
  const s = smart.scope || {};
  return {
    match: s.match === 'any' ? 'any' : 'all',
    folders: s.folder_ids || (s.folder_id ? [s.folder_id] : []),
    done: s.done || 'show', // show | hide | only (les anciennes listes montrent tout)
    sort: s.sort || 'list',
    desc: !!s.desc,
    limit: Number(s.limit) || 0,
    subs: !!s.subs,
  };
}

/** Éléments qui correspondent, avec leur liste, triés et limités selon les options */
export function matches(smart, st = getState()) {
  const scope = smart.scope || {};
  const o = optsOf(smart);
  const folderIds = o.folders.length ? new Set(o.folders.flatMap((f) => subtreeIds(st.list_folders || [], f))) : null;
  const lists = st.lists.filter((l) => (!folderIds || folderIds.has(l.folder_id)) && (!scope.type_ref || typeRefOf(l) === scope.type_ref));
  const byId = new Map(lists.map((l) => [l.id, l]));
  const types = new Map(lists.map((l) => [l.id, typeOfList(l, st)]));
  const subs = new Map();
  st.list_items.forEach((i) => { if (i.parent_id) { const a = subs.get(i.parent_id) || []; a.push(i); subs.set(i.parent_id, a); } });
  const ctx = { subs };
  const rules = (smart.rules || []).filter(ruleComplete);
  const asksDone = rules.some((r) => r.field === 'status' && r.op === 'done');
  const pass = (i) => {
    if (!rules.length) return true;
    const t = (r) => test(r, i, byId.get(i.list_id), types.get(i.list_id), ctx);
    return o.match === 'any' ? rules.some(t) : rules.every(t);
  };
  const doneOk = (i) => asksDone || o.done === 'show' || (o.done === 'only' ? !!i.done : !i.done);
  let out = st.list_items.filter((i) => (o.subs || !i.parent_id) && byId.has(i.list_id) && doneOk(i) && pass(i));
  const lpos = new Map(lists.map((l, k) => [l.id, l.position ?? k]));
  const key = {
    due: (i) => i.due_date || '9999',
    name: (i) => low(i.text),
    price: (i) => num(i.price_min ?? i.price_max) ?? Infinity,
    created: (i) => i.created_at || '',
    position: (i) => [lpos.get(i.list_id) ?? 0, i.position ?? 0],
    list: (i) => [lpos.get(i.list_id) ?? 0, i.position ?? 0],
  }[o.sort] || ((i) => 0);
  const cmp = (a, b) => { const x = key(a), y = key(b); if (Array.isArray(x)) return x[0] - y[0] || x[1] - y[1]; return x < y ? -1 : x > y ? 1 : 0; };
  out.sort((a, b) => (o.desc ? -cmp(a, b) : cmp(a, b)));
  if (o.limit) out = out.slice(0, o.limit);
  return out.map((i) => ({ item: i, list: byId.get(i.list_id), type: types.get(i.list_id) }));
}

/** Toutes les listes intelligentes : prêtes à l'emploi (sauf masquées) puis les tiennes */
export function allSmart(st = getState()) {
  const rows = st.smart_lists || [];
  const out = BUILTIN_SMART.map((b) => {
    const o = rows.find((r) => r.key === b.key);
    return { ...b, id: b.key, builtin: true, rowId: o?.id, hidden: !!o?.hidden, scope: {} };
  });
  rows.filter((r) => !r.key).sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).forEach((r) => out.push({ ...r, scope: r.scope || {} }));
  return out;
}
export function useSmart() {
  useStore((s) => s.smart_lists);
  useStore((s) => s.list_items);
  useStore((s) => s.lists);
  return allSmart();
}
export const smartOk = () => !!getState().listFoldersAvailable;
export async function hideBuiltin(s, hidden) {
  if (s.rowId) return update('smart_lists', s.rowId, { hidden });
  return insert('smart_lists', { key: s.key, name: s.name, icon: s.icon, color: s.color, rules: s.rules, hidden });
}
export async function saveSmart(s, patch) {
  if (s && !s.builtin) return update('smart_lists', s.id, patch);
  return insert('smart_lists', { key: null, position: (getState().smart_lists || []).filter((r) => !r.key).length, ...patch });
}
export const deleteSmart = (s) => remove('smart_lists', s.id);
/** Phrase lisible d'une règle */
export function ruleText(r, st = getState()) {
  const f = ruleField(r.field, r.key, st);
  const op = f.ops.find(([id]) => id === r.op)?.[1] || (r.op === 'is' ? 'est' : r.op === 'not' ? 'n’est pas' : '');
  const vals = valuesOf(r);
  const join = (a) => (a.length > 2 ? a.slice(0, 2).join(', ') + ` +${a.length - 2}` : a.join(' ou '));
  let v = '';
  const fam = r.field === 'custom' ? customFamily(f.cf?.kind) : null;
  if (NO_VALUE.includes(r.op)) v = '';
  else if (r.field === 'tag') v = join(vals.map((x) => '#' + x));
  else if (r.field === 'status') v = join(vals);
  else if (r.field === 'has') v = vals.map((x) => HAS_OPTS.find(([k]) => k === x)?.[1] || x).join(r.op === 'no' ? ' ni ' : ' et ');
  else if (r.field === 'type') v = join(vals.map((x) => typeOfList({ type_ref: x, kind: x }, st).name));
  else if (r.field === 'list') v = join(vals.map((x) => st.lists.find((l) => l.id === x)?.name || '…'));
  else if (fam === 'choice') v = join(vals.map((x) => f.cf?.options.find((o) => o.id === x)?.label || x));
  else if (['within', 'last', 'older'].includes(r.op)) v = `${r.value || 7} jours`;
  else if (r.field === 'due' || fam === 'date') v = r.op === 'between' ? `${dateText(r.value)} et le ${dateText(r.value2)}` : dateText(r.value);
  else {
    const u = (x) => (r.field === 'price' || f.cf?.kind === 'price' ? `${x} €` : r.field === 'duration' || f.cf?.kind === 'duration' ? durText(x) : f.cf?.kind === 'rating' ? `${x} ★` : r.field === 'text' || r.field === 'detail' || fam === 'text' ? `« ${x} »` : x);
    v = r.op === 'between' ? `${u(r.value)} et ${u(r.value2)}` : u(r.value ?? '');
  }
  return `${f.label} ${op}${v ? ' ' + v : ''}`;
}
