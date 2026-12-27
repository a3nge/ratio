/* Ratio — Outils d'autiste : les personnes. Chaque information a une valeur, une source (dit, observé,
   supposé) et une date. La section Santé est chiffrée (voir vault.js). */
import { getState, insert, update, remove, useStore, readLocalPrefs } from './store.js';
import { usePrefs, setPrefs } from './prefs.js';
import { enneaLabel } from './typology.js';

export const SECTIONS = [
  { id: 'essentiel', label: 'Essentiel' },
  { id: 'corps', label: 'Corps' },
  { id: 'identite', label: 'Identité' },
  { id: 'personnalite', label: 'Personnalité' },
  { id: 'sante', label: 'Santé', secret: true },
  { id: 'social', label: 'Social' },
];

const PRONOUNS = ['elle', 'il', 'iel'];
export const RELATIONS = ['Famille', 'Ami·e', 'Couple', 'Ex', 'Collègue', 'Connaissance'];
export const BASE_FIELDS = [
  { id: 'parler', section: 'essentiel', label: 'Comment lui parler', kind: 'long', ph: 'Écrire avant d’appeler, aller droit au but…' },
  { id: 'aime', section: 'essentiel', label: 'Ce qui lui plaît', kind: 'long', ph: 'Sujets, activités, cadeaux…' },
  { id: 'eviter', section: 'essentiel', label: 'À éviter', kind: 'long', ph: 'Sujets sensibles, situations…' },
  { id: 'sensoriel', section: 'essentiel', label: 'Besoins sensoriels', kind: 'long', ph: 'Bruit, lumière, toucher…' },
  { id: 'apaise', section: 'essentiel', label: 'Ce qui l’apaise', kind: 'long' },
  { id: 'notes', section: 'essentiel', label: 'Notes', kind: 'long' },
  { id: 'taille', section: 'corps', label: 'Taille', kind: 'number', unit: 'cm' },
  { id: 'poids', section: 'corps', label: 'Poids', kind: 'number', unit: 'kg' },
  { id: 'pointure', section: 'corps', label: 'Pointure', kind: 'number' },
  { id: 'haut', section: 'corps', label: 'Taille de haut', kind: 'text', ph: 'M, 38…' },
  { id: 'bas', section: 'corps', label: 'Taille de bas', kind: 'text', ph: '40, W30…' },
  { id: 'yeux', section: 'corps', label: 'Couleur des yeux', kind: 'text' },
  { id: 'cheveux', section: 'corps', label: 'Cheveux', kind: 'text' },
  { id: 'signes', section: 'corps', label: 'Signes distinctifs', kind: 'text', ph: 'Tatouages, lunettes…' },
  { id: 'pronoms', section: 'identite', label: 'Pronoms', kind: 'choice', options: PRONOUNS },
  { id: 'naissance', section: 'identite', label: 'Date de naissance', kind: 'date' },
  { id: 'ville', section: 'identite', label: 'Lieu de vie', kind: 'text' },
  { id: 'origine', section: 'identite', label: 'Origine', kind: 'text' },
  { id: 'genre', section: 'identite', label: 'Genre', kind: 'choice', options: ['Femme', 'Homme', 'Non-binaire', 'Agenre', 'Genderfluid'] },
  { id: 'orientation', section: 'identite', label: 'Orientation sexuelle', kind: 'choice', options: ['Hétéro', 'Gay', 'Lesbienne', 'Bi', 'Pan', 'Asexuel·le', 'En questionnement'] },
  { id: 'romantique', section: 'identite', label: 'Orientation romantique', kind: 'choice', options: ['Hétéroromantique', 'Homoromantique', 'Biromantique', 'Panromantique', 'Aromantique'] },
  { id: 'metier', section: 'identite', label: 'Métier ou études', kind: 'text' },
  { id: 'langues', section: 'identite', label: 'Langues', kind: 'text' },
  { id: 'mbti', section: 'personnalite', label: 'MBTI', kind: 'mbti' },
  { id: 'ennea', section: 'personnalite', label: 'Ennéagramme', kind: 'ennea' },
  { id: 'politique', section: 'personnalite', label: 'Conscience politique', kind: 'choice', options: ['Extrême gauche', 'Gauche', 'Centre gauche', 'Centre', 'Centre droit', 'Droite', 'Extrême droite', 'Apolitique'] },
  { id: 'causes', section: 'personnalite', label: 'Causes et engagements', kind: 'long' },
  { id: 'valeurs', section: 'personnalite', label: 'Valeurs', kind: 'long' },
  { id: 'interets', section: 'personnalite', label: 'Centres d’intérêt', kind: 'long' },
  { id: 'humour', section: 'personnalite', label: 'Humour', kind: 'text' },
  { id: 'troubles', section: 'sante', label: 'Troubles et neurodivergences', kind: 'long' },
  { id: 'traitements', section: 'sante', label: 'Traitements', kind: 'long' },
  { id: 'schemas', section: 'sante', label: 'Schémas et blessures', kind: 'long' },
  { id: 'declencheurs', section: 'sante', label: 'Déclencheurs', kind: 'long' },
  { id: 'crise', section: 'sante', label: 'Ce qui l’aide en crise', kind: 'long' },
  { id: 'relation', section: 'social', label: 'Ce qu’elle ou il est pour moi', kind: 'choice', options: RELATIONS },
  { id: 'relation_note', section: 'social', label: 'Notre relation', kind: 'long' },
  { id: 'rencontre', section: 'social', label: 'Comment on s’est rencontrés', kind: 'text' },
  { id: 'derniere', section: 'social', label: 'Dernière rencontre', kind: 'date' },
  { id: 'contact', section: 'social', label: 'Comment la ou le joindre', kind: 'text' },
];
export const FIELD_KINDS = [['text', 'Texte court'], ['long', 'Texte long'], ['number', 'Nombre'], ['date', 'Date'], ['choice', 'Choix']];

/** Champs effectifs : ceux de base (renommés, masqués) + ceux ajoutés, d'après les réglages */
export function fieldsOf(prefs) {
  const cfg = prefs?.peopleFields || {};
  const base = BASE_FIELDS.map((f) => ({ ...f, ...(cfg[f.id] || {}), base: true }));
  const custom = (cfg._custom || []).map((f) => ({ ...f, custom: true }));
  return [...base, ...custom];
}
export const useFields = () => fieldsOf(usePrefs());
export const sectionFields = (fields, sec, all = false) => fields.filter((f) => f.section === sec && (all || !f.hidden));
const prefsNow = () => { const p = getState().profile?.prefs; return p && Object.keys(p).length ? p : readLocalPrefs() || {}; };
export function setFieldCfg(id, patch) {
  const prefs = prefsNow();
  const cfg = { ...(prefs.peopleFields || {}) };
  if (BASE_FIELDS.some((f) => f.id === id)) cfg[id] = { ...(cfg[id] || {}), ...patch };
  else cfg._custom = (cfg._custom || []).map((f) => (f.id === id ? { ...f, ...patch } : f));
  setPrefs({ peopleFields: cfg });
}
export function addCustomField(f) {
  const prefs = prefsNow();
  const cfg = { ...(prefs.peopleFields || {}) };
  cfg._custom = [...(cfg._custom || []), { id: 'c' + Math.random().toString(36).slice(2, 9), ...f }];
  setPrefs({ peopleFields: cfg });
}
export function removeCustomField(id) {
  const prefs = prefsNow();
  const cfg = { ...(prefs.peopleFields || {}) };
  cfg._custom = (cfg._custom || []).filter((f) => f.id !== id);
  setPrefs({ peopleFields: cfg });
}

/* ---------- Valeurs ---------- */
export const SOURCES = [
  { id: 'dit', label: 'Dit', long: 'Me l’a dit', color: '#7EC4EE' },
  { id: 'obs', label: 'Observé', long: 'Je l’ai observé', color: '#9BD46A' },
  { id: 'sup', label: 'Supposé', long: 'Je le suppose', color: '#E8C26B' },
];
export const sourceOf = (id) => SOURCES.find((s) => s.id === id) || null;
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const MONTHS = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export function shortDate(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${y !== new Date().getFullYear() ? ' ' + y : ''}`;
}
export const isEmpty = (v) => v == null || v === '' || (Array.isArray(v) && !v.length) || (typeof v === 'object' && !Array.isArray(v) && !Object.keys(v).length);
export function ageOf(ymd) {
  if (!ymd) return null;
  const [y, m, d] = ymd.split('-').map(Number);
  const n = new Date();
  let a = n.getFullYear() - y;
  if (n.getMonth() + 1 < m || (n.getMonth() + 1 === m && n.getDate() < d)) a -= 1;
  return a >= 0 && a < 130 ? a : null;
}
export function daysToBirthday(ymd) {
  if (!ymd) return null;
  const [, m, d] = ymd.split('-').map(Number);
  const n = new Date(); const t0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
  let next = new Date(n.getFullYear(), m - 1, d);
  if (next < t0) next = new Date(n.getFullYear() + 1, m - 1, d);
  return Math.round((next - t0) / 86400000);
}
export function sinceText(ymd) {
  if (!ymd) return '';
  const [y, m, d] = ymd.split('-').map(Number);
  const days = Math.round((new Date(new Date().toDateString()) - new Date(y, m - 1, d)) / 86400000);
  if (days <= 0) return 'aujourd’hui';
  if (days === 1) return 'hier';
  if (days < 14) return `il y a ${days} j`;
  if (days < 60) return `il y a ${Math.round(days / 7)} sem.`;
  if (days < 730) return `il y a ${Math.round(days / 30)} mois`;
  return `il y a ${Math.round(days / 365)} ans`;
}
/** Texte affiché d'une valeur */
export function valueText(f, val) {
  if (!val || isEmpty(val.v)) return '';
  const v = val.v;
  if (f.kind === 'mbti') return v + (val.status === 'hyp' ? ' ?' : '');
  if (f.kind === 'ennea') return enneaLabel(v);
  if (f.kind === 'date') {
    if (f.id === 'naissance') { const a = ageOf(v); return `${shortDate(v)}${a != null ? ` · ${a} ans` : ''}`; }
    if (f.id === 'derniere') return `${shortDate(v)} · ${sinceText(v)}`;
    return shortDate(v);
  }
  if (f.kind === 'number') return `${String(v).replace('.', ',')}${f.unit ? ' ' + f.unit : ''}`;
  return String(v);
}
export const val = (p, id) => p?.data?.[id] || null;
export const v = (p, id) => p?.data?.[id]?.v ?? null;

/* ---------- Carte d'une personne dans la bibliothèque ---------- */
export const CARD_OPTIONS = [
  { id: 'pronoms', label: 'Pronoms', get: (p) => v(p, 'pronoms') },
  { id: 'relation', label: 'Lien avec moi', get: (p) => v(p, 'relation') },
  { id: 'mbti', label: 'MBTI', chip: true, get: (p) => (v(p, 'mbti') ? v(p, 'mbti') + (val(p, 'mbti')?.status === 'hyp' ? ' ?' : '') : val(p, 'mbti')?.hyp?.length ? val(p, 'mbti').hyp.join(' / ') + ' ?' : null) },
  { id: 'ennea', label: 'Ennéagramme', chip: true, get: (p) => enneaLabel(v(p, 'ennea')) || null },
  { id: 'anniversaire', label: 'Prochain anniversaire', get: (p) => { const n = daysToBirthday(v(p, 'naissance')); return n == null ? null : n === 0 ? 'Anniversaire aujourd’hui' : `Anniv. dans ${n} j`; } },
  { id: 'age', label: 'Âge', get: (p) => { const a = ageOf(v(p, 'naissance')); return a == null ? null : `${a} ans`; } },
  { id: 'ville', label: 'Ville', get: (p) => v(p, 'ville') },
  { id: 'derniere', label: 'Dernière rencontre', get: (p) => (v(p, 'derniere') ? `Vu·e ${sinceText(v(p, 'derniere'))}` : null) },
  { id: 'taille', label: 'Taille', get: (p) => (v(p, 'taille') ? `${v(p, 'taille')} cm` : null) },
  { id: 'metier', label: 'Métier', get: (p) => v(p, 'metier') },
];
export const DEFAULT_CARD = ['pronoms', 'relation', 'mbti', 'ennea', 'anniversaire'];
export const MAX_CARD = 5;
export const cardOf = (prefs) => (prefs?.peopleCard?.length ? prefs.peopleCard : DEFAULT_CARD).filter((id) => CARD_OPTIONS.some((o) => o.id === id));

/* ---------- Écriture ---------- */
export function setValue(p, id, patch) {
  const cur = p.data?.[id] || {};
  const next = { ...cur, ...patch };
  if (!next.at) next.at = today();
  const data = { ...(p.data || {}) };
  if (isEmpty(next.v) && !(next.hyp?.length)) delete data[id]; else data[id] = next;
  const r = update('people', p.id, { data, updated_at: new Date().toISOString() });
  if (id === 'naissance') syncBirthday({ ...p, data });
  return r;
}
export function createPerson(row) {
  const st = getState();
  return insert('people', { avatar: {}, data: {}, use_photo: false, is_me: false, position: (st.people || []).length, ...row });
}
export const deletePerson = (p) => { syncBirthday(p, true); return remove('people', p.id); };
export const usePeople = () => useStore((s) => s.people);
export const personPronoun = (p) => v(p, 'pronoms') || null;

/* ---------- Liens entre personnes ---------- */
export const LINK_KINDS = [
  { id: 'famille', label: 'Famille', color: '#F29CB8' },
  { id: 'ami', label: 'Amitié', color: '#9BD46A' },
  { id: 'couple', label: 'Couple', color: '#F5C451' },
  { id: 'ex', label: 'Ex', color: '#C9A2F0' },
  { id: 'travail', label: 'Travail', color: '#7EC4EE' },
  { id: 'connaissance', label: 'Connaissance', color: '#A8A29E' },
  { id: 'tension', label: 'Tension', color: '#FF6B6B' },
];
export const linkKind = (id) => LINK_KINDS.find((k) => k.id === id) || LINK_KINDS[1];
export const linksOf = (links, id) => links.filter((l) => l.a === id || l.b === id);
export const otherOf = (l, id) => (l.a === id ? l.b : l.a);
export const addLink = (a, b, kind = 'ami', intensity = 2) => insert('people_links', { a, b, kind, intensity });

/* ---------- Anniversaires dans l'Agenda ---------- */
const birthdaysOn = () => prefsNow().peopleBirthdays !== false;
export function syncBirthday(p, removeOnly = false) {
  const st = getState();
  const uid = 'person:' + p.id;
  const ev = (st.events || []).find((e) => e.external_uid === uid);
  const d = p.data?.naissance?.v;
  if (removeOnly || !birthdaysOn() || !d || !st.recurrenceAvailable) { if (ev) remove('events', ev.id); return; }
  const row = { title: p.is_me ? 'Mon anniversaire' : `Anniversaire de ${p.name}`, all_day: true, start_date: d, end_date: d, starts_at: null, ends_at: null, recurrence: { freq: 'yearly', interval: 1 } };
  if (ev) { if (ev.title !== row.title || ev.start_date !== d) update('events', ev.id, row); return; }
  insert('events', { category_id: null, ...row, external_uid: uid });
}
export const syncAllBirthdays = () => (getState().people || []).forEach((p) => syncBirthday(p));
