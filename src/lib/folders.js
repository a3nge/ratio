/* Dossiers de listes (avec sous-dossiers). Un dossier partagé partage toutes ses listes, celles d'aujourd'hui et celles
   qu'on y range ensuite, avec les personnes de share_emails. */
import { getState, insert, update, remove, shareList, unshareList, toast } from './store.js';

export const foldersOk = () => !!getState().listFoldersAvailable;
export const childFolders = (folders, parentId) => folders.filter((f) => (f.parent_id || null) === (parentId || null)).sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
export function folderPath(folders, id) {
  const out = [];
  let cur = folders.find((f) => f.id === id);
  let guard = 0;
  while (cur && guard++ < 20) { out.unshift(cur); cur = folders.find((f) => f.id === cur.parent_id); }
  return out;
}
/** Le dossier et tous ses sous-dossiers */
export function subtreeIds(folders, id) {
  const out = [id];
  for (let i = 0; i < out.length; i++) folders.filter((f) => f.parent_id === out[i]).forEach((f) => out.push(f.id));
  return out;
}
/** Personnes avec qui un dossier (ou un de ses parents) est partagé */
export function sharedEmails(folders, id) {
  const set = new Set();
  folderPath(folders, id).forEach((f) => (f.share_emails || []).forEach((e) => set.add(e.toLowerCase())));
  return [...set];
}

export async function createFolder({ name, color = null, icon = null, parent_id = null }) {
  const st = getState();
  return insert('list_folders', { name, color, icon, parent_id, share_emails: [], position: childFolders(st.list_folders || [], parent_id).length });
}

/** Range une liste dans un dossier (null = à la racine) et la partage si le dossier l'est */
export async function moveList(list, folderId) {
  await update('lists', list.id, { folder_id: folderId || null });
  const st = getState();
  const emails = folderId ? sharedEmails(st.list_folders || [], folderId) : [];
  const me = st.session?.user?.id;
  if (!emails.length || (list.user_id && me && list.user_id !== me)) return;
  const already = new Set(st.list_members.filter((m) => m.list_id === list.id).map((m) => (m.email || '').toLowerCase()));
  for (const e of emails) if (!already.has(e)) { try { await shareList(list.id, e); } catch { /* la personne n'a peut-être pas encore de compte */ } }
}

/** Déplacer un dossier (pas dans lui-même ni dans un de ses sous-dossiers) */
export async function moveFolder(folder, parentId) {
  const st = getState();
  if (parentId && subtreeIds(st.list_folders || [], folder.id).includes(parentId)) { toast('Un dossier ne peut pas aller dans un de ses sous-dossiers.'); return; }
  await update('list_folders', folder.id, { parent_id: parentId || null });
}

/** Supprimer un dossier : ses listes et sous-dossiers remontent d'un niveau */
export async function deleteFolder(folder) {
  const st = getState();
  for (const l of st.lists.filter((x) => x.folder_id === folder.id)) await update('lists', l.id, { folder_id: folder.parent_id || null });
  for (const f of (st.list_folders || []).filter((x) => x.parent_id === folder.id)) await update('list_folders', f.id, { parent_id: folder.parent_id || null });
  await remove('list_folders', folder.id);
}

/** Partager un dossier avec quelqu'un : toutes ses listes (sous-dossiers compris) */
export async function shareFolder(folder, email) {
  const e = email.trim().toLowerCase();
  const st = getState();
  const ids = subtreeIds(st.list_folders || [], folder.id);
  const me = st.session?.user?.id;
  const mine = st.lists.filter((l) => ids.includes(l.folder_id) && (!me || !l.user_id || l.user_id === me));
  let first = null;
  for (const l of mine) {
    if (st.list_members.some((m) => m.list_id === l.id && (m.email || '').toLowerCase() === e)) continue;
    try { await shareList(l.id, e); } catch (err) { first = first || err; }
  }
  if (first && mine.length) throw first;
  await update('list_folders', folder.id, { share_emails: [...new Set([...(folder.share_emails || []), e])] });
}
export async function unshareFolder(folder, email) {
  const e = email.toLowerCase();
  const st = getState();
  const ids = subtreeIds(st.list_folders || [], folder.id);
  for (const l of st.lists.filter((x) => ids.includes(x.folder_id))) {
    const m = st.list_members.find((x) => x.list_id === l.id && (x.email || '').toLowerCase() === e);
    if (m) await unshareList(l.id, m.user_id);
  }
  await update('list_folders', folder.id, { share_emails: (folder.share_emails || []).filter((x) => x.toLowerCase() !== e) });
}
