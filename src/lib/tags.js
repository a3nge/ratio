/* Étiquettes communes à toutes les listes. Les éléments portent le nom de l'étiquette (list_items.tags) ;
   list_tags garde sa couleur et son ordre. Renommer ou recolorer une étiquette la change partout. */
import { getState, insert, update, remove, useStore } from './store.js';

const PALETTE = ['#7EC4EE', '#FF8C9A', '#9BD46A', '#E8C26B', '#C9A2F0', '#FF9F6B', '#F59BB8', '#5FD3C6'];
export const cleanTag = (s) => String(s || '').trim().replace(/^#+/, '').replace(/\s+/g, ' ').slice(0, 30);

/** Couleur d'une étiquette (enregistrée, sinon tirée de son nom) */
export function tagColor(name, rows = getState().list_tags) {
  const r = (rows || []).find((t) => t.name.toLowerCase() === String(name).toLowerCase());
  if (r) return r.color;
  let h = 0;
  for (const c of String(name)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}

/** Toutes les étiquettes : enregistrées, puis celles qu'on trouve sur les éléments, avec le nombre d'éléments */
export function useTags() {
  const rows = useStore((s) => s.list_tags);
  const items = useStore((s) => s.list_items);
  const count = new Map();
  items.forEach((i) => (i.tags || []).forEach((t) => count.set(t.toLowerCase(), (count.get(t.toLowerCase()) || 0) + 1)));
  const out = [...(rows || [])].sort((a, b) => (a.position ?? 0) - (b.position ?? 0)).map((r) => ({ ...r, count: count.get(r.name.toLowerCase()) || 0 }));
  const known = new Set(out.map((t) => t.name.toLowerCase()));
  items.forEach((i) => (i.tags || []).forEach((t) => {
    if (!known.has(t.toLowerCase())) { known.add(t.toLowerCase()); out.push({ id: null, name: t, color: tagColor(t, rows), count: count.get(t.toLowerCase()) || 0 }); }
  }));
  return out;
}

export async function ensureTag(name) {
  const n = cleanTag(name);
  if (!n) return null;
  const st = getState();
  if (!st.listTypesAvailable) return n;
  if (!(st.list_tags || []).some((t) => t.name.toLowerCase() === n.toLowerCase())) {
    await insert('list_tags', { name: n, color: tagColor(n, []), position: (st.list_tags || []).length });
  }
  return n;
}

export async function setTagColor(tag, color) {
  if (tag.id) return update('list_tags', tag.id, { color });
  return insert('list_tags', { name: tag.name, color, position: (getState().list_tags || []).length });
}

/** Renomme une étiquette partout (éléments que tu peux modifier + sa couleur) */
export async function renameTag(tag, to) {
  const n = cleanTag(to);
  if (!n || n === tag.name) return;
  const st = getState();
  const low = tag.name.toLowerCase();
  for (const i of st.list_items) {
    if ((i.tags || []).some((t) => t.toLowerCase() === low)) {
      const next = [...new Set((i.tags || []).map((t) => (t.toLowerCase() === low ? n : t)))];
      update('list_items', i.id, { tags: next });
    }
  }
  if (tag.id) await update('list_tags', tag.id, { name: n });
  else await insert('list_tags', { name: n, color: tag.color, position: (st.list_tags || []).length });
}

/** Supprime une étiquette : elle est retirée de tous les éléments */
export async function deleteTag(tag) {
  const st = getState();
  const low = tag.name.toLowerCase();
  for (const i of st.list_items) {
    if ((i.tags || []).some((t) => t.toLowerCase() === low)) update('list_items', i.id, { tags: (i.tags || []).filter((t) => t.toLowerCase() !== low) });
  }
  if (tag.id) await remove('list_tags', tag.id);
}
