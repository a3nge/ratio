import { useSyncExternalStore } from 'react';
import { isSealedTable, sealRow, openRow, setSealedAvailable, sealing, SEALED } from './sealed.js';
import { onVaultChange, isUnlocked as vaultUnlocked } from './vault.js';
import { supabase, isDemo } from './supabase.js';
import { demoData } from './demo.js';
import { haptic } from './haptics.js';

export const BANK_TABLES = ['bank_connections', 'bank_accounts', 'bank_transactions', 'bank_rules', 'bank_budgets', 'bank_recurring', 'bank_plans', 'bank_month_plans'];
export const ROUTINE_TABLES = ['routine_products', 'routines', 'routine_logs'];
export const DAY_TABLES = ['day_people', 'day_presets', 'day_tasks'];
export const PAYEE_TABLES = ['payees', 'bank_cards'];
export const LUGGAGE_TABLES = ['luggage'];
export const LIST_TABLES = ['list_types', 'list_tags', 'list_folders', 'smart_lists']; // 039_listes_refonte.sql
export const PEOPLE_TABLES = ['people', 'people_links', 'people_vault', 'people_inquiries', 'people_rules', 'people_notes']; // 041 et 042
export const SPLIT_TABLES = ['split_groups', 'split_members', 'split_categories', 'split_expenses'];
export const REIMB_TABLES = ['reimbursements'];
export const MENAGE_TABLES = ['households', 'house_members', 'house_rooms', 'house_tasks', 'house_done', 'house_swaps', 'house_products'];
export const TABLES = ['categories', 'calendars', 'events', 'lists', 'list_items', 'meals', 'trips', 'bookings', 'expenses', 'packing', ...BANK_TABLES, ...ROUTINE_TABLES, ...DAY_TABLES, ...MENAGE_TABLES, ...PAYEE_TABLES, ...SPLIT_TABLES, ...REIMB_TABLES, ...LUGGAGE_TABLES, ...LIST_TABLES, ...PEOPLE_TABLES];
// Tables facultatives : si 015_comptes_bancaires.sql n'est pas encore lancé, l'application fonctionne sans
const OPTIONAL = new Set([...BANK_TABLES, ...ROUTINE_TABLES, ...DAY_TABLES, ...MENAGE_TABLES, ...PAYEE_TABLES, ...SPLIT_TABLES, ...REIMB_TABLES, ...LUGGAGE_TABLES, ...LIST_TABLES, ...PEOPLE_TABLES]);
const DEMO_KEY = 'ratio-demo-v23';

let state = {
  ready: false,
  session: undefined, // undefined = en cours, null = déconnecté
  mfa: null, // { step: 'ok' | 'enroll' | 'challenge' | 'error' }
  profile: null,
  toast: null,
  categories: [],
  calendars: [],
  events: [],
  lists: [],
  list_items: [],
  list_types: [], list_tags: [], list_folders: [], smart_lists: [],
  list_members: [],   // personnes invitées sur une liste (021_listes_partagees.sql)
  sharingAvailable: false,
  shares: [],         // voyages et semaines de menus partagés (024_collaboration.sql)
  collaborators: {},  // profils des personnes avec qui on partage : id → { email, display_name, pronouns, color, avatar }
  collabAvailable: false,
  meals: [],
  trips: [],
  bookings: [],
  expenses: [],
  packing: [],
  luggage: [],
  households: [], house_members: [], house_rooms: [], house_tasks: [], house_done: [], house_swaps: [], house_products: [], payees: [], bank_cards: [], split_groups: [], split_members: [], split_categories: [], split_expenses: [], reimbursements: [],
};
const listeners = new Set();

function set(patch) {
  state = { ...state, ...patch };
  listeners.forEach((l) => l());
}
// Tests en développement uniquement : modifier l'état depuis la console
if (import.meta.env.DEV && typeof window !== 'undefined') { window.__ratioSet = set; window.__ratioGet = () => state; }
function subscribe(l) {
  listeners.add(l);
  return () => listeners.delete(l);
}
/** Lecture réactive d'une partie de l'état (le sélecteur doit renvoyer une référence stable). */
/*
 * Couleur et icône personnelles des éléments partagés (voyages, dossiers, groupes de dépenses) :
 * chacun garde les siennes dans ses préférences (prefs.looks), superposées ici aux lignes partagées.
 */
export const LOOK_TABLES = ['trips', 'list_folders', 'split_groups'];
let viewOf = null, viewState = null;
function view() {
  const looks = state.profile?.prefs?.looks;
  if (!looks) return state;
  if (viewOf === state) return viewState;
  const patch = {};
  for (const t of LOOK_TABLES) {
    const m = looks[t];
    if (!m || !state[t]?.length) continue;
    patch[t] = state[t].map((r) => (m[r.id] ? { ...r, ...m[r.id], __look: true } : r));
  }
  viewOf = state; viewState = { ...state, ...patch };
  return viewState;
}
export function useStore(selector) {
  return useSyncExternalStore(subscribe, () => selector(view()));
}
/** Est-ce un élément partagé avec d'autres (ou appartenant à quelqu'un d'autre) ? */
export function isSharedRow(table, row) {
  const me = state.session?.user?.id;
  if (!row) return false;
  if (row.user_id && me && row.user_id !== me) return true;
  if (table === 'trips') return (state.shares || []).some((x) => x.kind === 'trip' && x.trip_id === row.id);
  if (table === 'list_folders') return (row.share_emails || []).length > 0;
  if (table === 'split_groups') return (state.split_members || []).filter((m) => m.group_id === row.id && m.user_id).length > 1;
  return false;
}
/** Change couleur et icône : pour soi seul sur un élément partagé, pour tout le monde sinon */
export async function saveLook(table, row, look) {
  const clean = Object.fromEntries(Object.entries(look).filter(([k]) => k === 'color' || k === 'icon'));
  if (!Object.keys(clean).length) return;
  if (isSharedRow(table, row)) {
    const looks = { ...(state.profile?.prefs?.looks || {}) };
    looks[table] = { ...(looks[table] || {}), [row.id]: { ...(looks[table]?.[row.id] || {}), ...clean } };
    await setPrefs({ looks });
  } else await update(table, row.id, clean);
}
export const getState = () => state;

let toastTimer;
export function toast(message) {
  clearTimeout(toastTimer);
  set({ toast: message });
  toastTimer = setTimeout(() => set({ toast: null }), 3500);
}

/* ---------- Mode démo : données dans le navigateur ---------- */
function readDemo() {
  try {
    const raw = localStorage.getItem(DEMO_KEY);
    if (raw) {
      const data = JSON.parse(raw);
      // Tables ajoutées depuis : on les remplit avec les exemples
      const missing = TABLES.filter((t) => !Array.isArray(data[t]));
      if (missing.length) { const seed = demoData(); missing.forEach((t) => { data[t] = seed[t] || []; }); writeDemo(data); }
      return data;
    }
  } catch { /* stockage indisponible */ }
  const seeded = demoData();
  writeDemo(seeded);
  return seeded;
}
function writeDemo(data) {
  try { localStorage.setItem(DEMO_KEY, JSON.stringify(data)); } catch { /* ignoré */ }
}
function persistDemo() {
  const data = {};
  TABLES.forEach((t) => { data[t] = state[t]; });
  data.profile = state.profile;
  writeDemo(data);
}
export function resetDemo() {
  try { localStorage.removeItem(DEMO_KEY); } catch { /* ignoré */ }
  const data = readDemo();
  set({ ...data });
}

/* ---------- Chargement ---------- */
/** Lit toute une table, par pages de 1000 lignes (limite de Supabase) */
async function fetchAll(table) {
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await supabase.from(table).select('*').order('created_at').order('id').range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

/**
 * Doublons d'événements : on garde l'événement créé dans Ratio et une seule copie de chaque événement importé.
 * Une copie importée est un doublon si son identifiant renvoie à un événement à soi (« <id>@ratio »),
 * si le même uid est déjà importé, ou si un événement identique (titre, début, fin) existe déjà.
 */
export function dedupeEvents(events) {
  const norm = (s) => (s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  const sig = (e) => `${norm(e.title)}|${e.all_day ? `j${e.start_date}|${e.end_date}` : `${Date.parse(e.starts_at)}|${Date.parse(e.ends_at)}`}`;
  const own = events.filter((e) => !e.calendar_id);
  const ownIds = new Set(own.map((e) => e.id));
  const bySig = new Map(own.map((e) => [sig(e), e]));
  const seenUid = new Set();
  const kept = own.map((e) => ({ ...e }));
  kept.forEach((e) => bySig.set(sig(e), e));
  const hidden = {};
  for (const e of events.filter((x) => x.calendar_id).sort((a, b) => String(a.created_at).localeCompare(String(b.created_at)))) {
    const uid = String(e.external_uid || '').split('|')[0];
    const echo = /^([0-9a-f-]{36})@ratio$/i.exec(uid);
    const twin = bySig.get(sig(e));
    const dup = (echo && ownIds.has(echo[1])) || (uid && seenUid.has(e.calendar_id + uid)) || twin;
    if (dup) {
      hidden[e.calendar_id] = (hidden[e.calendar_id] || 0) + 1;
      // Le même événement est aussi dans ce calendrier (créé des deux côtés) : on le note sur celui qu'on garde
      if (twin && twin.calendar_id !== e.calendar_id) twin.alsoIn = [...new Set([...(twin.alsoIn || []), e.calendar_id])];
      continue;
    }
    if (uid) seenUid.add(e.calendar_id + uid);
    const copy = { ...e };
    bySig.set(sig(e), copy);
    kept.push(copy);
  }
  return { kept, hidden };
}

/** Nuancier retouché : les couleurs choisies dans l'ancienne version passent une fois aux nouvelles teintes */
const REMAP_KEY = 'ratio-nuancier-v2';
let remapDone = false;   // une seule tentative par session, même si un enregistrement échoue
async function remapNuancier() {
  if (remapDone) return;
  remapDone = true;
  try { if (localStorage.getItem(REMAP_KEY)) return; } catch { return; }
  const { NUANCIER_REMAP: R } = await import('./day.js');
  const to = (c) => (typeof c === 'string' && R[c.toUpperCase()]) || null;
  const jobs = [];
  for (const t of ['categories', 'calendars', 'lists', 'trips', 'bank_accounts', 'routines', 'day_people', 'day_presets', 'day_tasks']) {
    for (const row of state[t] || []) { const n = to(row.color); if (n) jobs.push(update(t, row.id, { color: n })); }
  }
  for (const t of ['bank_plans', 'bank_month_plans']) {
    for (const row of state[t] || []) {
      const blocks = row.data?.blocks;
      if (!Array.isArray(blocks) || !blocks.some((b) => to(b.color))) continue;
      jobs.push(update(t, row.id, { data: { ...row.data, blocks: blocks.map((b) => (to(b.color) ? { ...b, color: to(b.color) } : b)) } }));
    }
  }
  const p = { ...readLocalPrefs(), ...(state.profile?.prefs || {}) };
  const patch = {};
  if (to(p.accent)) patch.accent = to(p.accent);
  if (p.home?.colors && Object.values(p.home.colors).some(to)) {
    patch.home = { ...p.home, colors: Object.fromEntries(Object.entries(p.home.colors).map(([k, v]) => [k, to(v) || v])) };
  }
  if (Object.keys(patch).length) jobs.push(setPrefs(patch));
  try { await Promise.all(jobs); localStorage.setItem(REMAP_KEY, '1'); } catch (e) { console.error(e); }
}

/* ---------- Listes partagées ---------- */
async function fetchMembers() {
  const { data, error } = await supabase.from('list_members').select('*').order('created_at');
  return error ? null : data;
}
async function fetchShares() {
  const { data, error } = await supabase.from('shares').select('*').order('created_at');
  return error ? null : data;
}
/** Met à jour son propre profil dans l'annuaire local (aperçu immédiat) */
export function setCollaborator(id, patch) {
  set({ collaborators: { ...state.collaborators, [id]: { ...(state.collaborators[id] || { id }), ...patch } } });
}
/** Profils (nom, pronoms, couleur, photo) des personnes avec qui on partage quelque chose */
export async function loadCollaborators() {
  if (isDemo || !supabase) return;
  const { data, error } = await supabase.rpc('collaborators');
  if (error) return;
  set({ collaborators: Object.fromEntries(data.map((p) => [p.id, p])) });
}
const SHARED_TABLES = ['lists', 'list_items', 'trips', 'bookings', 'expenses', 'packing', 'meals', 'day_tasks', ...MENAGE_TABLES, ...SPLIT_TABLES];
/** Recharge ce qui peut être partagé (après un changement fait par une autre personne) */
export async function refreshShared() {
  if (isDemo || !supabase || !state.ready) return;
  await flushWrites();   // ne pas écraser à l'écran ce qui part encore vers le serveur
  const startedAt = Date.now();
  try {
    const rows = await Promise.all(SHARED_TABLES.map((t) => fetchAll(t).catch(() => null)));
    const [members, shares] = await Promise.all([fetchMembers(), state.collabAvailable ? fetchShares() : null]);
    // Une modification faite pendant le rechargement serait effacée par ces données déjà anciennes
    // (elle disparaissait puis revenait) : on jette ce résultat et on recharge un peu plus tard.
    if (lastWriteAt >= startedAt || pending > 0) { soon(); return; }
    const patch = {};
    rows.forEach((r, i) => { if (r) patch[SHARED_TABLES[i]] = r; });
    if (members) patch.list_members = members;
    if (shares) patch.shares = shares;
    set(patch);
    loadCollaborators();
  } catch (e) { console.error(e); }
}
let channel = null;
let refreshTimer = null;
const soon = () => { clearTimeout(refreshTimer); refreshTimer = setTimeout(refreshShared, 600); };
function listenShared() {
  if (channel || isDemo || !supabase) return;
  channel = supabase.channel('listes-partagees')
    .on('postgres_changes', { event: '*', schema: 'public', table: 'list_items' }, soon)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'lists' }, soon)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'list_members' }, soon);
  for (const t of ['shares', 'trips', 'bookings', 'expenses', 'packing', 'meals', 'day_tasks', ...MENAGE_TABLES, ...SPLIT_TABLES]) channel.on('postgres_changes', { event: '*', schema: 'public', table: t }, soon);
  channel.subscribe();
  // Au retour dans l'appli, on rattrape ce qui a pu changer pendant l'absence
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') soon(); });
}
/** Inviter quelqu'un sur un voyage ({ trip }) ou une semaine de menus ({ week, mode }) */
export async function shareItem(kind, { trip = null, week = null, mode = null }, email) {
  if (isDemo) throw new Error('Le partage n’est pas disponible en mode démo.');
  const { data, error } = await supabase.rpc('share_item', { p_kind: kind, p_trip: trip, p_week: week, p_mode: mode, p_email: email });
  if (error) throw new Error(error.message);
  if (data && !state.shares.some((x) => x.id === data.id)) set({ shares: [...state.shares, data] });
  loadCollaborators();
  return data;
}
/** Ménage : inviter un compte Ratio dans le foyer */
export async function houseInvite(household, email) {
  if (isDemo) throw new Error('L’invitation n’est pas disponible en mode démo.');
  const { data, error } = await supabase.rpc('house_invite', { p_household: household, p_email: email });
  if (error) throw new Error(error.message);
  if (data && !state.house_members.some((x) => x.id === data.id)) set({ house_members: [...state.house_members, data] });
  loadCollaborators();
  return data;
}
/** Relier un compte Ratio à un groupe de dépenses partagées (à la place d'un membre « nom seul », ou en plus) */
export async function splitInvite(group, email, member = null) {
  if (isDemo) throw new Error('L’invitation n’est pas disponible en mode démo.');
  const { data, error } = await supabase.rpc('split_invite', { p_group: group, p_email: email, p_member: member });
  if (error) throw new Error(error.message);
  if (data) set({ split_members: state.split_members.some((x) => x.id === data.id) ? state.split_members.map((x) => (x.id === data.id ? data : x)) : [...state.split_members, data] });
  loadCollaborators();
  return data;
}
/** Retirer une personne d'un partage, ou partir soi-même */
export async function unshareItem(id) {
  const before = state.shares;
  const gone = before.find((x) => x.id === id);
  const me = state.session?.user?.id;
  const patch = { shares: before.filter((x) => x.id !== id) };
  // En partant d'un voyage, il disparaît de chez soi avec tout son contenu
  if (gone?.kind === 'trip' && gone.user_id === me) {
    patch.trips = state.trips.filter((t) => t.id !== gone.trip_id);
    for (const t of ['bookings', 'expenses', 'packing']) patch[t] = state[t].filter((x) => x.trip_id !== gone.trip_id);
  }
  if (gone?.kind === 'menu_week' && gone.user_id === me) patch.meals = state.meals.filter((m) => m.user_id === me);
  set(patch);
  const { error } = await supabase.from('shares').delete().eq('id', id);
  if (error) { console.error(error); set({ shares: before }); toast('Impossible de retirer ce partage. Réessaie.'); return false; }
  return true;
}
/** Le propriétaire déplace ou change le type d'une semaine partagée : les invitations suivent */
export async function updateWeekShares(fromStart, patch) {
  const me = state.session?.user?.id;
  const mine = state.shares.filter((x) => x.kind === 'menu_week' && x.owner_id === me && x.week_start === fromStart);
  for (const x of mine) await update('shares', x.id, patch);
}

/** Inviter quelqu'un qui a un compte Ratio sur une liste (par son adresse e-mail) */
export async function shareList(listId, email) {
  if (isDemo) throw new Error('Le partage n’est pas disponible en mode démo.');
  const { data, error } = await supabase.rpc('share_list', { p_list: listId, p_email: email });
  if (error) throw new Error(error.message);
  if (!state.list_members.some((m) => m.list_id === listId && m.user_id === data.user_id)) {
    set({ list_members: [...state.list_members, { ...data, created_at: new Date().toISOString() }] });
  }
  return data;
}
/** Retirer une personne (ou soi-même : quitter la liste) */
export async function unshareList(listId, userId) {
  const before = state.list_members;
  const leaving = userId === state.session?.user?.id;
  set({
    list_members: before.filter((m) => !(m.list_id === listId && m.user_id === userId)),
    ...(leaving ? { lists: state.lists.filter((l) => l.id !== listId), list_items: state.list_items.filter((i) => i.list_id !== listId) } : {}),
  });
  const { error } = await supabase.from('list_members').delete().eq('list_id', listId).eq('user_id', userId);
  if (error) { console.error(error); set({ list_members: before }); toast('Impossible de retirer cette personne. Réessaie.'); return false; }
  return true;
}

export async function loadAll() {
  if (isDemo) {
    const data = readDemo();
    TABLES.forEach((t) => { if (!data[t]) data[t] = []; });
    set({ ...data, ready: true, restockDateAvailable: true, peopleAccountAvailable: true, peopleAvailable: true, peopleToolsAvailable: true, packBoxesAvailable: true, bankAvailable: true, routinesAvailable: true, dayAvailable: true, mealPrepAvailable: true, dayBacklogAvailable: true, mealExtrasAvailable: true, dayCategoriesAvailable: true, tripSplitAvailable: true, recurrenceAvailable: true, listIconsAvailable: true, dayLinksAvailable: true, menageAvailable: true, productsAvailable: true, scentAvailable: true, payeesAvailable: true, cardsAvailable: true, icalHiddenAvailable: true, splitAvailable: true, reimbAvailable: true, splitShopAvailable: true, luggageAvailable: true, packVolumeAvailable: true, dayHouseAvailable: true, listTypesAvailable: true, listFoldersAvailable: true });
    remapNuancier();
    return;
  }
  try {
    // Avancement du chargement (pour l'écran de chargement s'il dure)
    let done = 0;
    const total = TABLES.length + 8;
    set({ loadProgress: { done: 0, total, start: Date.now() } });
    const tick = (x) => { done += 1; if (done % 3 === 0 || done === TABLES.length) set({ loadProgress: { done, total, start: state.loadProgress.start } }); return x; };
    const results = await Promise.all(TABLES.map((t) => (OPTIONAL.has(t) ? fetchAll(t).catch(() => null) : fetchAll(t)).then(tick)));
    const patch = { ready: true, bankAvailable: results[TABLES.indexOf('bank_accounts')] !== null, routinesAvailable: results[TABLES.indexOf('routines')] !== null, dayAvailable: results[TABLES.indexOf('day_tasks')] !== null, menageAvailable: results[TABLES.indexOf('house_tasks')] !== null, productsAvailable: results[TABLES.indexOf('house_products')] !== null, payeesAvailable: results[TABLES.indexOf('payees')] !== null, cardsAvailable: results[TABLES.indexOf('bank_cards')] !== null, splitAvailable: results[TABLES.indexOf('split_expenses')] !== null, reimbAvailable: results[TABLES.indexOf('reimbursements')] !== null, luggageAvailable: results[TABLES.indexOf('luggage')] !== null };
    results.forEach((rows, i) => { patch[TABLES[i]] = rows || []; });
    // Tables scellées : déchiffrées tout de suite si le coffre est ouvert, sinon au déverrouillage
    patch.sealedAvailable = !(await supabase.from('payees').select('sealed').limit(1)).error && !(await supabase.from('people').select('sealed').limit(1)).error;
    setSealedAvailable(patch.sealedAvailable);
    for (const t of Object.keys(SEALED)) if (patch[t]?.length && vaultUnlocked()) patch[t] = await Promise.all(patch[t].map(openRow));
    // Calendriers partagés : un événement déjà présent (le sien renvoyé par un autre, ou importé deux fois) n'apparaît qu'une fois
    const { kept, hidden } = dedupeEvents(patch.events);
    patch.events = kept;
    patch.hiddenDuplicates = hidden;
    let { data: profile } = await supabase.from('profiles').select('*').maybeSingle();
    if (!profile) {
      const uid = state.session?.user?.id;
      const ins = await supabase.from('profiles').insert({ id: uid }).select().single();
      profile = ins.data;
    }
    patch.profile = profile;
    // Temps de préparation des plats (022_menus_semaines.sql)
    patch.mealPrepAvailable = !(await supabase.from('meals').select('prep_minutes').limit(1)).error;
    // Activités sans jour de la Journée (023_journee_a_caser.sql)
    patch.mealExtrasAvailable = !(await supabase.from('meals').select('servings,category').limit(1)).error;
    patch.dayCategoriesAvailable = patch.dayAvailable && !(await supabase.from('day_presets').select('kind,parent_id').limit(1)).error;
    patch.recurrenceAvailable = !(await supabase.from('events').select('recurrence').limit(1)).error;
    patch.splitShopAvailable = !(await supabase.from('split_expenses').select('shop').limit(1)).error;
    patch.packVolumeAvailable = !(await supabase.from('packing').select('type_id,qty,volume,luggage_id').limit(1)).error;
    // Date de rachat des produits de soin (044_soin_date_rachat.sql)
    patch.restockDateAvailable = patch.routinesAvailable && !(await supabase.from('routine_products').select('restock_on').limit(1)).error;
    // Contenants de la valise (040_valise_contenants.sql)
    patch.packBoxesAvailable = !(await supabase.from('packing').select('is_box,parent_id,color,icon').limit(1)).error;
    patch.dayHouseAvailable = !(await supabase.from('day_tasks').select('house_task_ids').limit(1)).error;
    patch.icalHiddenAvailable = !(await supabase.from('events').select('ical_hidden').limit(1)).error;
    patch.listIconsAvailable = !(await supabase.from('lists').select('icon').limit(1)).error;
    // Refonte des listes (039_listes_refonte.sql)
    patch.listTypesAvailable = results[TABLES.indexOf('list_types')] !== null && !(await supabase.from('list_items').select('fields,status,tags').limit(1)).error && !(await supabase.from('lists').select('type_ref,group_by').limit(1)).error;
    patch.peopleAvailable = results[TABLES.indexOf('people')] !== null && results[TABLES.indexOf('people_vault')] !== null;
    patch.peopleAccountAvailable = patch.peopleAvailable && !(await supabase.from('people').select('account_email').limit(1)).error;
    patch.peopleToolsAvailable = results[TABLES.indexOf('people_inquiries')] !== null && results[TABLES.indexOf('people_notes')] !== null;
    patch.listFoldersAvailable = results[TABLES.indexOf('list_folders')] !== null && !(await supabase.from('lists').select('folder_id').limit(1)).error;
    patch.tripSplitAvailable = !(await supabase.from('trips').select('travelers').limit(1)).error;
    patch.dayBacklogAvailable = patch.dayAvailable && !(await supabase.from('day_tasks').select('backlog_week').limit(1)).error;
    // Activité reliée à un repas ou un soin, Journée partagée (028_journee_liens_partage.sql)
    // Odeur des produits d'entretien (031_produits_odeur.sql)
    patch.scentAvailable = !(await supabase.from('house_products').select('scent').limit(1)).error;
    patch.dayLinksAvailable = patch.dayAvailable && !(await supabase.from('day_tasks').select('meal_id,routine_id,shared_with').limit(1)).error;
    const members = await fetchMembers();
    patch.list_members = members || [];
    patch.sharingAvailable = members !== null;
    const shares = await fetchShares();
    patch.shares = shares || [];
    patch.collabAvailable = shares !== null;
    set(patch);
    remapNuancier();
    if (members !== null) listenShared();
    if (shares !== null || members !== null) loadCollaborators();
  } catch (e) {
    console.error(e);
    set({ ready: true });
    toast('Impossible de charger tes données. Vérifie ta connexion.');
  }
}

/** Vérifie la double authentification (Google Authenticator) avant de charger les données. */
async function gate(session) {
  if (!session) {
    const empty = { ready: false, profile: null, mfa: null, passwordReset: null };
    TABLES.forEach((t) => { empty[t] = []; });
    set(empty);
    return;
  }
  try {
    const { data: aal, error } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
    if (error) throw error;
    if (aal.currentLevel === 'aal2') {
      set({ mfa: { step: 'ok' } });
      if (!state.ready) await loadAll();
      return;
    }
    const { data: f } = await supabase.auth.mfa.listFactors();
    const verified = (f?.totp || []).find((x) => x.status === 'verified');
    set({ mfa: verified ? { step: 'challenge', factorId: verified.id } : { step: 'enroll' } });
  } catch (e) {
    console.error(e);
    set({ mfa: { step: 'error', message: e.message } });
  }
}

export async function initAuth() {
  if (isDemo) {
    set({ session: { demo: true }, mfa: { step: 'ok' } });
    await loadAll();
    return;
  }
  await takeRecoveryLink();
  const { data } = await supabase.auth.getSession();
  set({ session: data.session });
  await gate(data.session);
  supabase.auth.onAuthStateChange((event, session) => {
    set({ session });
    // Appels Supabase hors du rappel, pour éviter un blocage connu de supabase-js
    if (['SIGNED_IN', 'SIGNED_OUT', 'MFA_CHALLENGE_VERIFIED', 'USER_UPDATED'].includes(event)) {
      setTimeout(() => gate(session), 0);
    }
  });
}

/*
 * Lien « mot de passe oublié » reçu par e-mail : Supabase revient sur Ratio avec les jetons dans l'adresse
 * (#access_token=…&type=recovery, ou ?code=…). On ouvre la session, on nettoie l'adresse pour le routeur,
 * puis Ratio affiche « Choisis ton nouveau mot de passe » (après la double authentification si elle est active).
 */
async function takeRecoveryLink() {
  if (typeof location === 'undefined') return;
  const hash = new URLSearchParams(location.hash.replace(/^#\/?/, ''));
  const search = new URLSearchParams(location.search);
  // Adresse nettoyée (jetons retirés), puis le routeur est prévenu
  const clean = () => {
    history.replaceState(history.state, '', location.pathname + '#/');
    window.dispatchEvent(new PopStateEvent('popstate', { state: history.state }));
  };
  const errDesc = hash.get('error_description') || search.get('error_description');
  if (errDesc) {
    clean();
    set({ authNotice: /expired|invalid/i.test(errDesc) ? 'Ce lien a expiré ou a déjà servi. Demande un nouveau lien « Mot de passe oublié ».' : 'Le lien n’a pas pu être ouvert : ' + errDesc });
    return;
  }
  try {
    if (hash.get('access_token') && hash.get('refresh_token')) {
      const recovery = hash.get('type') === 'recovery';
      const { error } = await supabase.auth.setSession({ access_token: hash.get('access_token'), refresh_token: hash.get('refresh_token') });
      clean();
      if (error) set({ authNotice: 'Ce lien a expiré ou a déjà servi. Demande un nouveau lien « Mot de passe oublié ».' });
      else if (recovery) set({ passwordReset: 'recovery' });
    } else if (search.get('code')) {
      const { error } = await supabase.auth.exchangeCodeForSession(search.get('code'));
      const recovery = search.get('reinit') === '1';
      clean();
      if (error) set({ authNotice: 'Ce lien a expiré ou a déjà servi. Demande un nouveau lien « Mot de passe oublié ».' });
      else if (recovery) set({ passwordReset: 'recovery' });
    }
  } catch (e) {
    console.error(e);
    clean();
    set({ authNotice: 'Le lien n’a pas pu être ouvert. Demande un nouveau lien « Mot de passe oublié ».' });
  }
}

/** Envoie le lien « mot de passe oublié » ; renvoie un message d'erreur ou null */
export async function sendPasswordReset(email) {
  const redirectTo = location.origin + location.pathname.replace(/[^/]*$/, '') + '?reinit=1';
  const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo });
  if (!error) return null;
  if (/rate limit|seconds/i.test(error.message)) return 'Trop de demandes d’un coup : réessaie dans quelques minutes.';
  if (/fetch|network/i.test(error.message)) return 'Pas de connexion à internet : réessaie dans un instant.';
  return 'L’e-mail n’a pas pu partir : ' + error.message;
}

/** Enregistre le nouveau mot de passe ; renvoie un message d'erreur ou null */
export async function setNewPassword(password) {
  const { error } = await supabase.auth.updateUser({ password });
  if (!error) { set({ passwordReset: null, authNotice: null }); toast('Mot de passe enregistré.'); return null; }
  const m = error.message || '';
  if (/different from the old|same/i.test(m)) return 'Choisis un mot de passe différent de l’ancien.';
  if (/aal2|AAL2/.test(m)) return 'Valide d’abord ton code de double authentification, puis recommence.';
  if (/weak|short|at least/i.test(m)) return 'Mot de passe trop faible : 8 caractères au moins, mélange lettres et chiffres.';
  if (/reauthenticat/i.test(m)) return 'Par sécurité, reconnecte-toi puis recommence.';
  return 'Le mot de passe n’a pas pu être changé : ' + m;
}
export const closePasswordReset = () => set({ passwordReset: null });
export const openPasswordChange = () => set({ passwordReset: 'change' });

/** À appeler après la validation d'un code Google Authenticator */
export function recheckMfa() {
  return supabase.auth.getSession().then(({ data }) => gate(data.session));
}

export async function signOut() {
  if (supabase) await supabase.auth.signOut();
}

/* ---------- Écritures (optimistes) ---------- */
function uuid() {
  if (crypto.randomUUID) return crypto.randomUUID();
  return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
    const r = (Math.random() * 16) | 0;
    return (c === 'x' ? r : (r & 0x3) | 0x8).toString(16);
  });
}

/*
 * Enregistrement : l'écran change tout de suite, puis les écritures partent vers le serveur, une à une et dans l'ordre
 * (une liste avant ses éléments, un voyage avant son événement…). On n'attend pas le serveur pour continuer.
 */
let writeQueue = Promise.resolve();
let pending = 0;
const setPending = (n) => { pending = n; set({ pendingWrites: n }); };
/** Attend que tout ce qui est en cours d'enregistrement soit arrivé au serveur */
export const flushWrites = () => writeQueue;
let lastWriteAt = 0;
function remote(fn) {
  lastWriteAt = Date.now();
  if (isDemo) { persistDemo(); return Promise.resolve(true); }
  setPending(pending + 1);
  const run = writeQueue.then(async () => {
    try {
      const { error } = await fn();
      if (error) throw error;
      return true;
    } catch (error) {
      console.error(error);
      toast('L’enregistrement a échoué. Les données ont été rechargées.');
      haptic('warning');
      loadAll();
      return false;
    } finally { setPending(pending - 1); }
  });
  writeQueue = run.catch(() => false);
  return run;
}

export async function insert(table, row) {
  const full = { id: uuid(), created_at: new Date().toISOString(), ...row };
  set({ [table]: [...state[table], full] });
  const clean = { ...full };
  delete clean.created_at;
  if (isSealedTable(table) && sealing(table)) { remoteSealed(table, () => sealRow(table, full), (payload) => supabase.from(table).insert(payload)); return full; }
  remote(() => supabase.from(table).insert(clean));
  return full;
}

/** Écriture d'une ligne scellée : chiffrée juste avant l'envoi ; rien ne part si le coffre est verrouillé */
function remoteSealed(table, build, send) {
  return remote(async () => {
    const payload = await build();
    if (!payload) { toast('Déverrouille avec ton code pour enregistrer.'); return { error: null }; }
    return send(payload);
  });
}

export async function insertMany(table, rows) {
  const full = rows.map((r) => ({ id: uuid(), created_at: new Date().toISOString(), ...r }));
  set({ [table]: [...state[table], ...full] });
  if (isSealedTable(table) && sealing(table)) {
    remoteSealed(table, async () => { const rows = await Promise.all(full.map((r) => sealRow(table, r))); return rows.some((r) => !r) ? null : rows; }, (payload) => supabase.from(table).insert(payload));
    return full;
  }
  remote(() => supabase.from(table).insert(full.map(({ created_at, ...r }) => r)));
  return full;
}

export async function update(table, id, patch) {
  set({ [table]: state[table].map((r) => (r.id === id ? { ...r, ...patch } : r)) });
  if (isSealedTable(table) && sealing(table)) {
    const row = state[table].find((r) => r.id === id);
    if (row) { remoteSealed(table, async () => { const p = await sealRow(table, row); if (p) delete p.id; return p; }, (payload) => supabase.from(table).update(payload).eq('id', id)); return true; }
  }
  remote(() => supabase.from(table).update(patch).eq('id', id));
  return true;
}

export async function remove(table, id) {
  const patch = { [table]: state[table].filter((r) => r.id !== id) };
  // Suppressions en cascade côté interface
  if (table === 'lists') patch.list_items = state.list_items.filter((i) => i.list_id !== id);
  if (table === 'list_items') patch.list_items = patch.list_items.filter((i) => i.parent_id !== id); // sous-tâches
  if (table === 'calendars') patch.events = state.events.filter((e) => e.calendar_id !== id);
  if (table === 'people') { patch.people_links = state.people_links.filter((l) => l.a !== id && l.b !== id); patch.people_inquiries = state.people_inquiries.filter((x) => x.person_id !== id); }
  if (table === 'trips') {
    patch.bookings = state.bookings.filter((x) => x.trip_id !== id);
    patch.expenses = state.expenses.filter((x) => x.trip_id !== id);
    patch.packing = state.packing.filter((x) => x.trip_id !== id);
    patch.events = state.events.map((e) => (e.trip_id === id ? { ...e, trip_id: null } : e));
  }
  if (table === 'categories') patch.events = state.events.map((e) => (e.category_id === id ? { ...e, category_id: null } : e));
  set(patch);
  remote(() => supabase.from(table).delete().eq('id', id));
  return true;
}

export async function removeWhere(table, predicate) {
  const gone = state[table].filter(predicate);
  if (!gone.length) return true;
  set({ [table]: state[table].filter((r) => !predicate(r)) });
  remote(() => supabase.from(table).delete().in('id', gone.map((r) => r.id)));
  return true;
}

/**
 * Préférences (accueil, couleurs enregistrées) : dans le profil, avec une copie locale.
 * Si la colonne n'existe pas encore (020 non lancé), elles restent sur cet appareil.
 */
const PREFS_KEY = 'ratio-prefs';
export function readLocalPrefs() { try { return JSON.parse(localStorage.getItem(PREFS_KEY)) || {}; } catch { return {}; } }
let prefsWarned = false;
export async function setPrefs(patch) {
  const next = { ...readLocalPrefs(), ...(state.profile?.prefs || {}), ...patch };
  try { localStorage.setItem(PREFS_KEY, JSON.stringify(next)); } catch { /* stockage indisponible */ }
  set({ profile: { ...(state.profile || {}), prefs: next } });
  if (isDemo || !state.profile?.id) { if (isDemo) persistDemo(); return true; }
  // Enregistré ensuite, dans la file des écritures (sans recharger tout en cas d'échec : le réglage reste sur l'appareil)
  const id = state.profile.id;
  setPending(pending + 1);
  const run = writeQueue.then(async () => {
    const { error } = await supabase.from('profiles').update({ prefs: next }).eq('id', id);
    setPending(pending - 1);
    if (error) {
      console.error(error);
      if (!prefsWarned) { prefsWarned = true; toast('Réglage gardé sur cet appareil. Lance 020_preferences_menus_calendriers.sql pour le synchroniser.'); }
    }
  });
  writeQueue = run.catch(() => false);
  return true;
}

/** Modifie le profil (réglages) */
export async function updateProfile(patch) {
  const profile = { ...state.profile, ...patch };
  set({ profile });
  remote(() => supabase.from('profiles').update(patch).eq('id', profile.id));
  return true;
}

/** Appelle une fonction Supabase (ex. synchronisation iCal). */
/** Recharge les tables bancaires (après une synchronisation côté serveur) */
export async function reloadBank() {
  if (isDemo) return;
  const results = await Promise.all(BANK_TABLES.map((t) => fetchAll(t).catch(() => null)));
  const patch = {};
  results.forEach((rows, i) => { if (rows) patch[BANK_TABLES[i]] = rows; });
  set(patch);
}

export async function callFunction(name, body) {
  if (isDemo) return { error: { message: 'Indisponible en mode démo' } };
  return supabase.functions.invoke(name, { body });
}

/* ---------- Coffre : déchiffrer au déverrouillage, puis sceller ce qui est encore lisible sur le serveur ---------- */
let sealingOld = false;
// Inscription différée : vault.js et store.js s'importent l'un l'autre
setTimeout(() => onVaultChange(async () => {
  if (!vaultUnlocked() || !state.ready) return;
  const patch = {};
  for (const t of Object.keys(SEALED)) {
    if (!state[t]?.some((r) => r.sealed && r.__sealed !== false)) continue;
    patch[t] = await Promise.all(state[t].map((r) => (r.sealed && r.__sealed !== false ? openRow(r) : r)));
  }
  if (Object.keys(patch).length) set(patch);
  if (isDemo || sealingOld || !state.sealedAvailable) return;
  sealingOld = true;
  for (const t of Object.keys(SEALED)) {
    for (const r of state[t] || []) {
      if (r.sealed) continue;
      remoteSealed(t, async () => { const p = await sealRow(t, r); if (p) delete p.id; return p; }, (payload) => supabase.from(t).update(payload).eq('id', r.id));
    }
  }
}), 0);
