/* Listes intelligentes : elles ne contiennent rien, elles rassemblent les éléments de toutes tes listes qui suivent des règles.
   Cocher un élément depuis une liste intelligente le coche dans sa vraie liste. */
import { getState, insert, update, remove, useStore } from './store.js';
import { typeOfList, typeRefOf, statusOf, isStatusMode } from './listTypes.js';
import { ymdOf } from './lists.js';
import { subtreeIds } from './folders.js';

export const BUILTIN_SMART = [
  { key: 'en-retard', name: 'En retard', icon: 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z', color: '#FF8C9A', rules: [{ field: 'due', op: 'late' }] },
  { key: 'aujourdhui', name: 'Aujourd’hui', icon: 'M5 5h14v15H5zM5 10h14M9 3v4M15 3v4', color: '#7EC4EE', rules: [{ field: 'due', op: 'today' }] },
  { key: 'semaine', name: 'Cette semaine', icon: 'M4 6h16M4 12h16M4 18h10', color: '#C9A2F0', rules: [{ field: 'due', op: 'within', value: 7 }] },
];

/* Règles possibles : champ, opérateur, valeur */
export const RULE_FIELDS = [
  { id: 'tag', label: 'Étiquette', ops: [['is', 'est'], ['not', 'n’est pas']] },
  { id: 'status', label: 'Statut', ops: [['done', 'est terminé'], ['open', 'n’est pas terminé'], ['is', 'est']] },
  { id: 'due', label: 'Échéance', ops: [['late', 'est dépassée'], ['today', 'est aujourd’hui'], ['within', 'dans les'], ['set', 'est renseignée']] },
  { id: 'type', label: 'Type de liste', ops: [['is', 'est']] },
  { id: 'price', label: 'Prix', ops: [['lt', 'moins de'], ['gt', 'plus de']] },
  { id: 'text', label: 'Texte', ops: [['has', 'contient']] },
];
export const ruleField = (id) => RULE_FIELDS.find((r) => r.id === id) || RULE_FIELDS[0];

const daysTo = (due, now = new Date()) => {
  const [y, m, d] = due.split('-').map(Number);
  return Math.round((new Date(y, m - 1, d) - new Date(now.getFullYear(), now.getMonth(), now.getDate())) / 86400000);
};
function test(rule, item, list, type) {
  const v = rule.value;
  switch (rule.field) {
    case 'tag': {
      const has = (item.tags || []).some((t) => t.toLowerCase() === String(v || '').toLowerCase());
      return rule.op === 'not' ? !has : has;
    }
    case 'status':
      if (rule.op === 'done') return !!item.done;
      if (rule.op === 'open') return !item.done;
      return isStatusMode(type) ? statusOf(item, type).label.toLowerCase() === String(v || '').toLowerCase() : false;
    case 'due':
      if (!item.due_date) return false;
      if (rule.op === 'set') return true;
      if (item.done) return false;
      if (rule.op === 'late') return item.due_date < ymdOf(new Date());
      if (rule.op === 'today') return item.due_date === ymdOf(new Date());
      if (rule.op === 'within') { const n = daysTo(item.due_date); return n >= 0 && n <= (Number(v) || 7); }
      return false;
    case 'type': return typeRefOf(list) === v;
    case 'price': {
      const p = item.price_min ?? item.price_max;
      if (p == null) return false;
      return rule.op === 'lt' ? Number(p) < Number(v) : Number(p) > Number(v);
    }
    case 'text': return String(item.text || '').toLowerCase().includes(String(v || '').toLowerCase());
    default: return true;
  }
}

/** Éléments qui correspondent (éléments principaux seulement), avec leur liste */
export function matches(smart, st = getState()) {
  const scope = smart.scope || {};
  const folderIds = scope.folder_id ? subtreeIds(st.list_folders || [], scope.folder_id) : null;
  const lists = st.lists.filter((l) => (!folderIds || folderIds.includes(l.folder_id)) && (!scope.type_ref || typeRefOf(l) === scope.type_ref));
  const byId = new Map(lists.map((l) => [l.id, l]));
  const types = new Map(lists.map((l) => [l.id, typeOfList(l, st)]));
  const rules = smart.rules || [];
  return st.list_items.filter((i) => !i.parent_id && byId.has(i.list_id) && rules.every((r) => test(r, i, byId.get(i.list_id), types.get(i.list_id))))
    .map((i) => ({ item: i, list: byId.get(i.list_id), type: types.get(i.list_id) }));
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
  const f = ruleField(r.field);
  const op = f.ops.find(([id]) => id === r.op)?.[1] || '';
  let v = '';
  if (r.field === 'tag') v = '#' + (r.value || '…');
  else if (r.field === 'due' && r.op === 'within') v = `${r.value || 7} jours`;
  else if (r.field === 'type') v = typeOfList({ type_ref: r.value, kind: r.value }, st).name;
  else if (r.field === 'price') v = `${r.value || 0} €`;
  else if (r.field === 'status' && r.op === 'is') v = r.value || '…';
  else if (r.field === 'text') v = `« ${r.value || ''} »`;
  return `${f.label} ${op}${v ? ' ' + v : ''}`;
}
