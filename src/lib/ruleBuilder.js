/* Ratio — Simulations : règles personnalisées.
   Une règle = des conditions sur la première personne, sur la seconde, et entre les deux,
   puis un effet (points pour chaque type de relation) et une explication.
   Stockée dans people_rules.a sous la forme { v: 2, A, B, pair, w } ; les anciennes règles { field, value } restent lues. */
import { MBTI_TYPES, ENNEA, STACKS, wingsOf } from './typology.js';
import { v, val, ageOf, BASE_FIELDS, LINK_KINDS, fieldsOf, prefsNow, optionsOf } from './people.js';
import { VALUES, OPPRESSIONS, DISORDERS, SCHEMAS, VALUE_OPPOSITES } from './peopleLists.js';
import { IDEOLOGIES, closestIdeologies, axesOf } from './ideology.js';
import { buildGraph, groupsOf } from './graph.js';

const arr = (x) => (Array.isArray(x) ? x : []);
const FN = ['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'];
const FN_NAMES = { Ni: 'Intuition introvertie', Ne: 'Intuition extravertie', Si: 'Sensation introvertie', Se: 'Sensation extravertie', Ti: 'Pensée introvertie', Te: 'Pensée extravertie', Fi: 'Sentiment introverti', Fe: 'Sentiment extraverti' };
const fnOpts = () => FN.map((f) => [f, `${f} · ${FN_NAMES[f]}`]);
const opts = (list) => list.map((o) => [o, o]);
const num = (x) => { const n = Number(String(x ?? '').replace(',', '.')); return Number.isFinite(n) && String(x ?? '').trim() !== '' ? n : null; };
const TRIADS = { 8: 'corps', 9: 'corps', 1: 'corps', 2: 'cœur', 3: 'cœur', 4: 'cœur', 5: 'tête', 6: 'tête', 7: 'tête' };
const HORNEVIAN = { 3: 'affirmatif', 7: 'affirmatif', 8: 'affirmatif', 4: 'retrait', 5: 'retrait', 9: 'retrait', 1: 'devoir', 2: 'devoir', 6: 'devoir' };

const sv = (P, id) => P.sec?.[id]?.v ?? null;
const en = (P) => v(P.p, 'ennea') || {};
const instincts = (P) => { const e = en(P); const st = e.stack || ''; const parts = st.split('/').filter(Boolean); if (parts.length === 3) return parts; return e.sub ? [e.sub] : []; };
const MONTH_NAMES = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const HARMONIC = { 2: 'positif', 7: 'positif', 9: 'positif', 1: 'competence', 3: 'competence', 5: 'competence', 4: 'reactif', 6: 'reactif', 8: 'reactif' };
const TRIADS_OBJ = { 1: 'objet', 4: 'objet', 7: 'objet' };
const INST = [['sp', 'Conservation (sp)'], ['so', 'Social (so)'], ['sx', 'Intime (sx)']];
const LINKS_CACHE = { key: null, val: null };
const SECTION_GROUP = { essentiel: 'L’essentiel', corps: 'Corps', identite: 'Identité', social: 'Avec moi' };
const KIND_MAP = { text: 'text', long: 'text', number: 'number', choice: 'choice', multi: 'multi', date: 'date' };
const subsOf = () => OPPRESSIONS.flatMap((S) => (S.subs || []).map((U) => [`${S.id}.${U.id}`, U.label, S.label]));
const waysOf = () => OPPRESSIONS.flatMap((S) => [...(S.subs || []).flatMap((U) => (U.ways || []).map((W) => [`${S.id}.${U.id}.${W.id}`, W.label, `${S.label} › ${U.label}`])), ...(S.ways || []).map((W) => [`${S.id}.~.${W.id}`, W.label, S.label])]);

/** Champs spéciaux (ceux qui ne se lisent pas tels quels sur la fiche). key : champ de la fiche dont on peut tester la source. */
const SPECIAL = [
  // MBTI
  { id: 'mbti', group: 'MBTI', label: 'Type MBTI', kind: 'choice', typed: true, key: 'mbti', options: () => opts(MBTI_TYPES), get: (P) => P.t || null },
  { id: 'mbti_status', group: 'MBTI', label: 'Ce que je sais de son type', kind: 'choice', key: 'mbti', options: () => [['sure', 'Tranché'], ['hyp', 'Hypothèses'], ['none', 'Inconnu']], get: (P) => { const m = val(P.p, 'mbti'); return m?.v ? 'sure' : m?.hyp?.length ? 'hyp' : 'none'; } },
  { id: 'mbti_hyp', group: 'MBTI', label: 'Types envisagés (hypothèses)', kind: 'multi', options: () => opts(MBTI_TYPES), get: (P) => arr(val(P.p, 'mbti')?.hyp) },
  { id: 'mbti_ei', group: 'MBTI', label: 'Énergie (E ou I)', kind: 'choice', typed: true, options: () => [['E', 'Extravertie (E)'], ['I', 'Introvertie (I)']], get: (P) => P.t?.[0] || null },
  { id: 'mbti_ns', group: 'MBTI', label: 'Perception (N ou S)', kind: 'choice', typed: true, options: () => [['N', 'Intuition (N)'], ['S', 'Sensation (S)']], get: (P) => P.t?.[1] || null },
  { id: 'mbti_tf', group: 'MBTI', label: 'Décision (T ou F)', kind: 'choice', typed: true, options: () => [['T', 'Pensée (T)'], ['F', 'Sentiment (F)']], get: (P) => P.t?.[2] || null },
  { id: 'mbti_jp', group: 'MBTI', label: 'Mode de vie (J ou P)', kind: 'choice', typed: true, options: () => [['J', 'Jugement (J)'], ['P', 'Perception (P)']], get: (P) => P.t?.[3] || null },
  { id: 'temperament', group: 'MBTI', label: 'Tempérament (Keirsey)', kind: 'choice', typed: true, options: () => [['NT', 'Rationnel (NT)'], ['NF', 'Idéaliste (NF)'], ['SJ', 'Gardien (SJ)'], ['SP', 'Artisan (SP)']], get: (P) => (!P.t ? null : P.t[1] === 'N' ? 'N' + P.t[2] : 'S' + P.t[3]) },
  { id: 'dom_attitude', group: 'MBTI', label: 'Dominante perceptive ou de jugement', kind: 'choice', typed: true, options: () => [['P', 'Perceptive (N ou S)'], ['J', 'De jugement (T ou F)']], get: (P) => (P.st?.[0] ? ('NS'.includes(P.st[0][0]) ? 'P' : 'J') : null) },
  // Fonctions par position
  { id: 'heros', group: 'Fonctions cognitives', label: 'Fonction dominante (dom)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[0] || null },
  { id: 'parent', group: 'Fonctions cognitives', label: 'Fonction auxiliaire (aux)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[1] || null },
  { id: 'enfant', group: 'Fonctions cognitives', label: 'Fonction tertiaire (ter)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[2] || null },
  { id: 'inferieure', group: 'Fonctions cognitives', label: 'Fonction inférieure (inf)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[3] || null },
  { id: 'opposante', group: 'Fonctions cognitives', label: 'Fonction opposante', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[4] || null },
  { id: 'critique', group: 'Fonctions cognitives', label: 'Fonction critique', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[5] || null },
  { id: 'blind', group: 'Fonctions cognitives', label: 'Fonction blind', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[6] || null },
  { id: 'demon', group: 'Fonctions cognitives', label: 'Fonction démon', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[7] || null },
  { id: 'conscientes', group: 'Fonctions cognitives', label: 'Fonctions conscientes (dom, aux, ter, inf)', kind: 'multi', typed: true, options: fnOpts, get: (P) => (P.st?.length ? P.st.slice(0, 4) : null) },
  { id: 'top2', group: 'Fonctions cognitives', label: 'Fonctions du « tandem » (dom et aux)', kind: 'multi', typed: true, options: fnOpts, get: (P) => (P.st?.length ? P.st.slice(0, 2) : null) },
  { id: 'ombre', group: 'Fonctions cognitives', label: 'Fonctions d’ombre (opposante, critique, blind, démon)', kind: 'multi', typed: true, options: fnOpts, get: (P) => (P.st?.length ? P.st.slice(4) : null) },
  // Ennéagramme
  { id: 'ennea', group: 'Ennéagramme', label: 'Type d’ennéagramme', kind: 'choice', key: 'ennea', options: () => Object.keys(ENNEA).map((k) => [k, `${k} · ${ENNEA[k].name}`]), get: (P) => (en(P).type ? String(en(P).type) : null) },
  { id: 'ennea_wing', group: 'Ennéagramme', label: 'Aile', kind: 'choice', key: 'ennea', options: () => Object.keys(ENNEA).flatMap((k) => wingsOf(Number(k)).map((w) => [`${k}w${w}`, `${k}w${w}`])), get: (P) => (en(P).type && en(P).wing ? `${en(P).type}w${en(P).wing}` : null) },
  { id: 'ennea_sub', group: 'Ennéagramme', label: 'Sous-type (type et instinct)', kind: 'choice', key: 'ennea', options: () => Object.keys(ENNEA).flatMap((k) => ['sp', 'so', 'sx'].map((i) => [`${k}${i}`, `${k} ${i} · « ${ENNEA[k].sub?.[i]?.name || ''} »`])), get: (P) => { const e = en(P); const i = e.sub || (e.stack || '').slice(0, 2); return e.type && i ? `${e.type}${i}` : null; } },
  { id: 'ennea_counter', group: 'Ennéagramme', label: 'Contre-type', kind: 'bool', get: (P) => { const e = en(P); const i = e.sub || (e.stack || '').slice(0, 2); return !!(e.type && i && ENNEA[e.type]?.sub?.[i]?.countertype); } },
  { id: 'instinct', group: 'Ennéagramme', label: 'Instinct dominant', kind: 'choice', key: 'ennea', options: () => INST, get: (P) => instincts(P)[0] || null },
  { id: 'instinct2', group: 'Ennéagramme', label: 'Instinct secondaire', kind: 'choice', options: () => INST, get: (P) => instincts(P)[1] || null },
  { id: 'instinct3', group: 'Ennéagramme', label: 'Instinct aveugle (le dernier)', kind: 'choice', options: () => INST, get: (P) => instincts(P)[2] || null },
  { id: 'stack', group: 'Ennéagramme', label: 'Ordre des instincts', kind: 'choice', options: () => opts(STACKS), get: (P) => en(P).stack || null },
  { id: 'triade', group: 'Ennéagramme', label: 'Triade (centre)', kind: 'choice', options: () => [['corps', 'Corps, instinctif (8, 9, 1)'], ['cœur', 'Cœur, émotionnel (2, 3, 4)'], ['tête', 'Tête, mental (5, 6, 7)']], get: (P) => TRIADS[en(P).type] || null },
  { id: 'hornevian', group: 'Ennéagramme', label: 'Groupe social de Horney', kind: 'choice', options: () => [['affirmatif', 'Affirmatif (3, 7, 8)'], ['retrait', 'En retrait (4, 5, 9)'], ['devoir', 'Du devoir (1, 2, 6)']], get: (P) => HORNEVIAN[en(P).type] || null },
  { id: 'harmonic', group: 'Ennéagramme', label: 'Groupe harmonique (face aux difficultés)', kind: 'choice', options: () => [['positif', 'Attitude positive (2, 7, 9)'], ['competence', 'Compétence (1, 3, 5)'], ['reactif', 'Réactif, émotionnel (4, 6, 8)']], get: (P) => HARMONIC[en(P).type] || null },
  // Valeurs et luttes
  { id: 'politique', group: 'Valeurs et luttes', label: 'Valeurs cochées', kind: 'multi', key: 'politique', options: () => VALUES.map((x) => [x.id, x.label, x.group]), get: (P) => arr(v(P.p, 'politique')) },
  { id: 'causes', group: 'Valeurs et luttes', label: 'Systèmes combattus', kind: 'multi', key: 'causes', options: () => OPPRESSIONS.map((x) => [x.id, x.label]), get: (P) => arr(v(P.p, 'causes')).filter((k) => !k.includes('.')) },
  { id: 'causes_sub', group: 'Valeurs et luttes', label: 'Formes d’oppression combattues', kind: 'multi', key: 'causes', options: subsOf, get: (P) => arr(v(P.p, 'causes')).filter((k) => k.split('.').length === 2) },
  { id: 'causes_way', group: 'Valeurs et luttes', label: 'Manières de lutter', kind: 'multi', key: 'causes', options: waysOf, get: (P) => arr(v(P.p, 'causes')).filter((k) => k.split('.').length === 3) },
  { id: 'courant', group: 'Valeurs et luttes', label: 'Courant de pensée le plus proche', kind: 'choice', options: () => IDEOLOGIES.map((x) => [x.id, x.label]), get: (P) => closestIdeologies(arr(v(P.p, 'politique')), arr(v(P.p, 'causes')))[0]?.ideology.id || null },
  { id: 'axe_eco', group: 'Valeurs et luttes', label: 'Position gauche (−10) ou droite (+10)', kind: 'number', unit: '', get: (P) => { const a = axesOf(arr(v(P.p, 'politique')), arr(v(P.p, 'causes'))); return a ? Math.round(a.x * 10) : null; } },
  { id: 'axe_auto', group: 'Valeurs et luttes', label: 'Position libertaire (−10) ou autoritaire (+10)', kind: 'number', unit: '', get: (P) => { const a = axesOf(arr(v(P.p, 'politique')), arr(v(P.p, 'causes'))); return a ? Math.round(a.y * 10) : null; } },
  // Santé (chiffrée, lue seulement sur ton téléphone)
  { id: 'troubles', group: 'Santé (chiffrée)', label: 'Troubles et neurodivergences', kind: 'multi', secret: true, options: () => DISORDERS.map((x) => [x.id, x.label, x.group]), get: (P) => arr(sv(P, 'troubles')) },
  { id: 'schema_central', group: 'Santé (chiffrée)', label: 'Schéma central', kind: 'choice', secret: true, options: () => SCHEMAS.map((x) => [x.id, x.label, x.group]), get: (P) => sv(P, 'schemas')?.central || null },
  { id: 'schemas_all', group: 'Santé (chiffrée)', label: 'Schémas (central et secondaires)', kind: 'multi', secret: true, options: () => SCHEMAS.map((x) => [x.id, x.label, x.group]), get: (P) => { const x = sv(P, 'schemas'); return x ? [x.central, ...arr(x.secondary)].filter(Boolean) : []; } },
  // Identité
  { id: 'age', group: 'Identité', label: 'Âge', kind: 'number', unit: 'ans', key: 'naissance', get: (P) => ageOf(v(P.p, 'naissance')) },
  { id: 'mois', group: 'Identité', label: 'Mois de naissance', kind: 'choice', key: 'naissance', options: () => MONTH_NAMES.map((m, i) => [String(i + 1), m]), get: (P) => { const d = v(P.p, 'naissance'); return d ? String(Number(d.slice(5, 7))) : null; } },
  { id: 'name', group: 'Identité', label: 'Prénom', kind: 'text', get: (P) => P.p.name || null },
  // Avec moi et entourage
  { id: 'is_me', group: 'Avec moi', label: 'C’est moi', kind: 'bool', get: (P) => !!P.p.is_me },
  { id: 'nb_links', group: 'Entourage', label: 'Nombre de liens notés', kind: 'number', unit: 'liens', get: (P, ctx) => arr(ctx?.links).filter((l) => l.a === P.p.id || l.b === P.p.id).length },
  { id: 'link_kinds', group: 'Entourage', label: 'Types de liens qu’elle ou il a', kind: 'multi', options: () => LINK_KINDS.map((k) => [k.id, k.label]), get: (P, ctx) => [...new Set(arr(ctx?.links).filter((l) => l.a === P.p.id || l.b === P.p.id).map((l) => l.kind))] },
  { id: 'in_group', group: 'Entourage', label: 'Fait partie d’un groupe de la carte', kind: 'bool', get: (P, ctx) => !!groupOf(ctx, P.p.id) },
];

/** Champs tirés de la fiche (y compris tes champs ajoutés), sans les doublons des champs spéciaux */
function ficheFields(list) {
  const skip = new Set(['mbti', 'ennea', 'politique', 'causes', 'troubles', 'schemas', 'naissance']);
  return list.filter((f) => !skip.has(f.id) && KIND_MAP[f.kind]).map((f) => {
    const kind = KIND_MAP[f.kind];
    const label = f.label.replace('{pr}', 'la personne');
    const opt = f.kind === 'multi' ? () => optionsOf(f).map((x) => [x.id, x.label, x.group]) : f.kind === 'choice' ? () => opts(f.options || []) : undefined;
    if (kind === 'date') return { id: f.id, group: SECTION_GROUP[f.section] || 'Mes champs', label: `${label} (dans combien de jours)`, kind: 'number', unit: 'jours', key: f.id, get: (P) => { const d = v(P.p, f.id); if (!d) return null; return Math.round((new Date(d + 'T12:00') - new Date()) / 86400000); } };
    return { id: f.id, group: f.custom ? 'Mes champs' : SECTION_GROUP[f.section] || 'Autres', label, kind, unit: f.unit, key: f.id, options: opt,
      get: (P) => { const x = v(P.p, f.id); return kind === 'number' ? num(x) : kind === 'multi' ? arr(x) : (x ?? null) || null; } };
  });
}
/** Toutes les informations sur lesquelles une règle peut porter */
const FIELDS_CACHE = { cfg: undefined, list: null, byId: null };
export function allRuleFields() {
  let cfg = null;
  try { cfg = prefsNow()?.peopleFields || null; } catch { /* pas de préférences */ }
  if (FIELDS_CACHE.list && FIELDS_CACHE.cfg === cfg) return FIELDS_CACHE.list;
  const ids = new Set(SPECIAL.map((f) => f.id));
  const list = [...SPECIAL, ...ficheFields(cfg ? fieldsOf({ peopleFields: cfg }) : BASE_FIELDS).filter((f) => !ids.has(f.id))];
  Object.assign(FIELDS_CACHE, { cfg, list, byId: new Map(list.map((f) => [f.id, f])) });
  return list;
}
export const RULE_FIELDS = SPECIAL;
export const ruleField = (id) => { allRuleFields(); return FIELDS_CACHE.byId.get(id); };
export const optionLabel = (f, id) => (f?.options?.() || []).find((o) => String(o[0]) === String(id))?.[1] || id;

/** Opérations possibles selon le genre d'information */
export const OPS = {
  choice: [['is', 'est'], ['isnot', 'n’est pas'], ['in', 'est l’un de'], ['notin', 'n’est aucun de'], ['known', 'est renseigné'], ['unknown', 'n’est pas renseigné']],
  multi: [['has', 'comprend'], ['hasnot', 'ne comprend pas'], ['hasany', 'au moins un parmi'], ['hasall', 'tous parmi'], ['hasnone', 'aucun parmi'], ['countgte', 'au moins N choix'], ['countlte', 'au plus N choix'], ['known', 'au moins un choix'], ['unknown', 'aucun choix']],
  number: [['gte', 'au moins'], ['lte', 'au plus'], ['between', 'entre'], ['eq', 'égal à'], ['known', 'est renseigné'], ['unknown', 'n’est pas renseigné']],
  text: [['contains', 'contient le mot'], ['containsany', 'contient l’un des mots'], ['notcontains', 'ne contient pas le mot'], ['equals', 'est exactement'], ['known', 'est renseigné'], ['unknown', 'n’est pas renseigné']],
  bool: [['true', 'oui'], ['false', 'non']],
};
const SRC_OP = ['src', 'la source est'];
export const SRC_OPTS = [['dit', 'Dit'], ['obs', 'Observé'], ['sup', 'Supposé']];
const SRC_LABEL = Object.fromEntries(SRC_OPTS);
export const opsOf = (f) => (f ? [...OPS[f.kind], ...(f.key ? [SRC_OP] : [])] : []);
export const needsValue = (op) => !['known', 'unknown', 'true', 'false'].includes(op);
export const multiValue = (op) => ['in', 'notin', 'hasany', 'hasall', 'hasnone'].includes(op);
export const countOp = (op) => ['countgte', 'countlte'].includes(op);
export const defaultOp = (kind) => OPS[kind][0][0];

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const empty = (x) => x == null || x === '' || (Array.isArray(x) && !x.length);
const wordsOf = (s) => String(s || '').split(/[,;]+|\s+ou\s+/).map((w) => norm(w).trim()).filter(Boolean);
/** Une condition est-elle complète ? */
export function condComplete(c) {
  const f = ruleField(c?.field);
  if (!f) return false;
  if (!needsValue(c.op)) return true;
  if (c.op === 'src') return !!c.value;
  if (multiValue(c.op)) return arr(c.value).length > 0;
  if (c.op === 'between') return num(arr(c.value)[0]) != null && num(arr(c.value)[1]) != null;
  if (countOp(c.op)) return num(c.value) != null;
  return !empty(c.value) && (f.kind !== 'number' || num(c.value) != null);
}
/** Une personne remplit-elle la condition ? */
export function condOk(P, c, ctx) {
  const f = ruleField(c.field);
  if (!f) return false;
  if (c.op === 'src') return (f.key ? val(P.p, f.key)?.src : null) === c.value;
  const x = f.get(P, ctx);
  switch (c.op) {
    case 'known': return !empty(x) && x !== 'none';
    case 'unknown': return empty(x) || x === 'none';
    case 'true': return x === true;
    case 'false': return x === false;
    case 'is': return !empty(x) && String(x) === String(c.value);
    case 'isnot': return !empty(x) && String(x) !== String(c.value);
    case 'in': return !empty(x) && arr(c.value).map(String).includes(String(x));
    case 'notin': return !empty(x) && !arr(c.value).map(String).includes(String(x));
    case 'has': return arr(x).includes(c.value);
    case 'hasnot': return !arr(x).includes(c.value);
    case 'hasany': return arr(c.value).some((y) => arr(x).includes(y));
    case 'hasall': return arr(c.value).every((y) => arr(x).includes(y));
    case 'hasnone': return !arr(c.value).some((y) => arr(x).includes(y));
    case 'countgte': return arr(x).length >= num(c.value);
    case 'countlte': return arr(x).length <= num(c.value);
    case 'gte': return x != null && x >= num(c.value);
    case 'lte': return x != null && x <= num(c.value);
    case 'eq': return x != null && x === num(c.value);
    case 'between': { const [lo, hi] = arr(c.value).map(num); return x != null && x >= Math.min(lo, hi) && x <= Math.max(lo, hi); }
    case 'contains': return !empty(x) && norm(x).includes(norm(c.value).trim());
    case 'containsany': return !empty(x) && wordsOf(c.value).some((w) => norm(x).includes(w));
    case 'notcontains': return !norm(x).includes(norm(c.value).trim());
    case 'equals': return !empty(x) && norm(x).trim() === norm(c.value).trim();
    default: return false;
  }
}
const groupOk = (P, g, ctx) => {
  const list = arr(g?.conds).filter(condComplete);
  if (!list.length) return true;
  return g.match === 'any' ? list.some((c) => condOk(P, c, ctx)) : list.every((c) => condOk(P, c, ctx));
};
/** Groupe de la carte d'une personne (mêmes groupes que la carte relationnelle) */
function groupOf(ctx, id) {
  if (!ctx?.people || !ctx?.links) return null;
  if (LINKS_CACHE.key !== ctx.links || LINKS_CACHE.people !== ctx.people) {
    const g = buildGraph(ctx.people, ctx.links);
    const map = new Map();
    groupsOf(g.nodes, g.edges, g.meId).forEach((gr) => gr.members.forEach((m) => map.set(m, gr.key)));
    Object.assign(LINKS_CACHE, { key: ctx.links, people: ctx.people, val: map });
  }
  return LINKS_CACHE.val.get(id) || null;
}

/* ---------- Conditions entre les deux personnes ---------- */
const POS_NAMES = ['dominante (dom)', 'auxiliaire (aux)', 'tertiaire (ter)', 'inférieure (inf)', 'opposante', 'critique', 'blind', 'démon'];
export const POS_OPTS = POS_NAMES.map((n, i) => [i, n]);
/** Positions ou groupes de positions */
export const POS_SETS = [...POS_OPTS, ['top2', 'dom ou aux'], ['conscientes', 'consciente (dom à inf)'], ['ombre', 'd’ombre (opposante à démon)'], ['any', 'n’importe quelle position']];
const SET_IDX = { top2: [0, 1], conscientes: [0, 1, 2, 3], ombre: [4, 5, 6, 7], any: [0, 1, 2, 3, 4, 5, 6, 7] };
const posSet = (x) => (Number.isInteger(x) ? [x] : SET_IDX[x] || []);
const posName = (x) => (Number.isInteger(x) ? POS_NAMES[x] : (POS_SETS.find((o) => o[0] === x)?.[1] || '…'));
export const INST_POS = [[0, 'dominant'], [1, 'secondaire'], [2, 'aveugle (dernier)']];
export const DIRS = [['either', 'Dans un sens ou dans l’autre'], ['ordered', 'De la personne 1 vers la personne 2'], ['mutual', 'Dans les deux sens à la fois']];
export const FIELD_RELS = [['eq', 'est le même que'], ['neq', 'est différent de'], ['overlap', 'a au moins un choix en commun avec'], ['in', 'fait partie de'], ['gt', 'est plus grand que'], ['lt', 'est plus petit que']];
/** La fonction (ou une fonction) en position pa chez X est en position pb chez Y */
function crossOne(X, Y, c) {
  const fns = c.fn ? [c.fn] : FN;
  return fns.some((f) => posSet(c.pa).includes(X.st.indexOf(f)) && posSet(c.pb).includes(Y.st.indexOf(f)));
}
const dirOk = (c, one) => (c.dir === 'ordered' ? one(false) : c.dir === 'mutual' ? one(false) && one(true) : one(false) || one(true));
const GROWTH = { 1: 7, 2: 4, 3: 6, 4: 1, 5: 8, 6: 9, 7: 5, 8: 2, 9: 3 };
const STRESS = { 1: 4, 2: 8, 3: 9, 4: 2, 5: 7, 6: 3, 7: 1, 8: 5, 9: 6 };
const fieldsWhere = (fn) => () => allRuleFields().filter(fn).map((f) => f.id);
export const PAIR_TYPES = [
  { id: 'same', label: 'Les deux ont le même…', fields: fieldsWhere((f) => f.kind !== 'bool') },
  { id: 'diff', label: 'Les deux ont un… différent', fields: fieldsWhere((f) => ['choice', 'text', 'number'].includes(f.kind)) },
  { id: 'common', label: 'Ils ont des choix en commun', fields: fieldsWhere((f) => f.kind === 'multi') },
  { id: 'gap', label: 'Écart entre les deux', fields: fieldsWhere((f) => f.kind === 'number') },
  { id: 'cross', label: 'Une fonction à telle position chez la personne 1 est à telle position chez la personne 2', typed: true },
  { id: 'icross', label: 'Un instinct de la personne 1 est à telle place chez la personne 2' },
  { id: 'fields', label: 'Une information de la personne 1 comparée à une autre de la personne 2' },
  { id: 'opposed', label: 'Ils ont des valeurs opposées' },
  { id: 'ennea', label: 'Leurs types d’ennéagramme sont liés' },
  { id: 'link', label: 'Le lien que tu as noté entre eux' },
  { id: 'friends', label: 'Des proches en commun' },
  { id: 'group', label: 'Les groupes de la carte' },
];
export const pairType = (id) => PAIR_TYPES.find((t) => t.id === id);
export const pairFields = (t) => (typeof t?.fields === 'function' ? t.fields() : null);
export function pairComplete(c) {
  switch (c.type) {
    case 'link': return !!c.value;
    case 'friends': case 'opposed': return num(c.n) != null;
    case 'cross': return c.pa != null && c.pb != null && posSet(c.pa).length > 0 && posSet(c.pb).length > 0;
    case 'icross': return Number.isInteger(c.pa) && Number.isInteger(c.pb);
    case 'fields': return !!ruleField(c.fa) && !!ruleField(c.fb) && !!c.rel;
    case 'ennea': case 'group': return !!c.value;
    default:
      if (!ruleField(c.field)) return false;
      if (['common', 'gap'].includes(c.type)) return num(c.n) != null;
      return true;
  }
}
function pairRaw(A, B, c, ctx) {
  const f = ruleField(c.field);
  const n = num(c.n) ?? 1;
  switch (c.type) {
    case 'same': {
      const a = f.get(A, ctx), b = f.get(B, ctx);
      if (empty(a) || empty(b)) return false;
      if (f.kind === 'multi') return arr(a).some((x) => arr(b).includes(x));
      if (f.kind === 'text') return norm(a).trim() === norm(b).trim();
      return String(a) === String(b);
    }
    case 'diff': {
      const a = f.get(A, ctx), b = f.get(B, ctx);
      if (empty(a) || empty(b)) return false;
      return f.kind === 'text' ? norm(a).trim() !== norm(b).trim() : String(a) !== String(b);
    }
    case 'common': { const a = arr(f.get(A, ctx)), b = arr(f.get(B, ctx)); return a.filter((x) => b.includes(x)).length >= n; }
    case 'gap': {
      const a = f.get(A, ctx), b = f.get(B, ctx);
      if (a == null || b == null) return false;
      const d = Math.abs(a - b);
      return c.op === 'lte' ? d <= n : d >= n;
    }
    case 'cross': {
      if (!A.st?.length || !B.st?.length) return false;
      return dirOk(c, (rev) => (rev ? crossOne(B, A, c) : crossOne(A, B, c)));
    }
    case 'icross': {
      const one = (X, Y) => { const a = instincts(X), b = instincts(Y); return !!a[c.pa] && a[c.pa] === b[c.pb] && (!c.inst || a[c.pa] === c.inst); };
      return dirOk(c, (rev) => (rev ? one(B, A) : one(A, B)));
    }
    case 'fields': {
      const fa = ruleField(c.fa), fb = ruleField(c.fb);
      const one = (X, Y) => {
        const a = fa.get(X, ctx), b = fb.get(Y, ctx);
        if (empty(a) || empty(b)) return false;
        const la = Array.isArray(a) ? a.map(String) : [String(a)], lb = Array.isArray(b) ? b.map(String) : [String(b)];
        switch (c.rel) {
          case 'eq': return Array.isArray(a) || Array.isArray(b) ? la.length === lb.length && la.every((x) => lb.includes(x)) : norm(a).trim() === norm(b).trim();
          case 'neq': return !(Array.isArray(a) || Array.isArray(b) ? la.length === lb.length && la.every((x) => lb.includes(x)) : norm(a).trim() === norm(b).trim());
          case 'overlap': return la.some((x) => lb.includes(x));
          case 'in': return la.every((x) => lb.includes(x));
          case 'gt': return num(a) != null && num(b) != null && num(a) > num(b);
          case 'lt': return num(a) != null && num(b) != null && num(a) < num(b);
          default: return false;
        }
      };
      return dirOk(c, (rev) => (rev ? one(B, A) : one(A, B)));
    }
    case 'opposed': {
      const a = arr(v(A.p, 'politique')), b = arr(v(B.p, 'politique'));
      return VALUE_OPPOSITES.filter(([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x))).length >= n;
    }
    case 'ennea': {
      const a = Number(en(A).type), b = Number(en(B).type);
      if (!a || !b) return false;
      if (c.value === 'growth') return dirOk(c, (rev) => (rev ? GROWTH[b] === a : GROWTH[a] === b));
      if (c.value === 'stress') return dirOk(c, (rev) => (rev ? STRESS[b] === a : STRESS[a] === b));
      if (c.value === 'arrow') return GROWTH[a] === b || GROWTH[b] === a || STRESS[a] === b || STRESS[b] === a;
      if (c.value === 'wing') return wingsOf(a).includes(b);
      return false;
    }
    case 'link': {
      const l = ctx.link;
      const ok = c.value === 'none' ? !l : c.value === 'any' ? !!l : l?.kind === c.value;
      return ok && (!l || !c.min || (l.intensity || 2) >= Number(c.min));
    }
    case 'friends': return (ctx.common || 0) >= n;
    case 'group': {
      const ga = groupOf(ctx, A.p.id), gb = groupOf(ctx, B.p.id);
      if (c.value === 'same') return !!ga && ga === gb;
      if (c.value === 'diff') return !!ga && !!gb && ga !== gb;
      if (c.value === 'outside') return !ga || !gb;
      return false;
    }
    default: return false;
  }
}
const pairOk = (A, B, c, ctx) => (c.neg ? !pairRaw(A, B, c, ctx) : pairRaw(A, B, c, ctx));

/* ---------- Lecture d'une règle enregistrée (v2 ou ancienne) ---------- */
export const LEVELS = [[0, 'Ne compte pas'], [5, 'Un peu'], [10, 'Moyennement'], [15, 'Beaucoup'], [20, 'Énormément']];
const OLD_FIELD = { heros: 'heros', parent: 'parent', inferieure: 'inferieure', demon: 'demon', mbti: 'mbti', ennea: 'ennea', instinct: 'instinct', relation: 'relation', genre: 'genre', politique: 'politique', causes: 'causes', aime: 'aime' };
function oldCond(c) {
  if (!c || c.field === 'any' || !c.field) return [];
  const field = OLD_FIELD[c.field] || c.field;
  const f = ruleField(field);
  if (!f) return [];
  return [{ field, op: f.kind === 'multi' ? 'has' : f.kind === 'text' ? 'contains' : 'is', value: c.value }];
}
/** Règle enregistrée → spécification complète */
export function specOf(r) {
  if (r?.a?.v === 2) {
    const s = r.a;
    return { A: s.A || { match: 'all', conds: [] }, B: s.B || { match: 'all', conds: [] }, sameAsA: !!s.sameAsA, ordered: !!s.ordered, pair: arr(s.pair), pairMatch: s.pairMatch || 'all', w: s.w || { amitie: 10, couple: 10, travail: 10 }, strong: !!s.strong };
  }
  const pts = (r?.sign === '-' ? -1 : 1) * [0, 5, 10, 15][r?.strength || 2];
  const modes = arr(r?.modes);
  const w = Object.fromEntries(['amitie', 'couple', 'travail'].map((m) => [m, !modes.length || modes.includes(m) ? pts : 0]));
  return { A: { match: 'all', conds: oldCond(r?.a) }, B: { match: 'all', conds: oldCond(r?.b) }, sameAsA: false, ordered: false, pair: [], pairMatch: 'all', w, strong: false };
}
/** Spécification → colonnes de people_rules */
export function rowOf(spec, name, why) {
  const vals = Object.values(spec.w);
  const net = vals.reduce((s, x) => s + x, 0);
  return {
    name, why: why || null,
    a: { v: 2, A: spec.A, B: spec.sameAsA ? spec.A : spec.B, sameAsA: spec.sameAsA, ordered: !!spec.ordered, pair: spec.pair, pairMatch: spec.pairMatch || 'all', w: spec.w, strong: spec.strong },
    b: {}, sign: net < 0 ? '-' : '+', strength: Math.max(1, Math.min(3, Math.round(Math.max(...vals.map(Math.abs)) / 5) || 1)),
    modes: ['amitie', 'couple', 'travail'].filter((m) => spec.w[m] !== 0),
  };
}
export const specTyped = (spec) => [...arr(spec.A.conds), ...arr(spec.B.conds), ...arr(spec.pair)].some((c) => ruleField(c.field)?.typed || ruleField(c.fa)?.typed || ruleField(c.fb)?.typed || c.type === 'cross');

/** La règle s'applique-t-elle à ce duo (dans un sens ou dans l'autre) ? */
export function specMatches(spec, A, B, ctx) {
  const Bg = spec.sameAsA ? spec.A : spec.B;
  const pairs = arr(spec.pair).filter(pairComplete);
  // La personne 1 remplit les conditions de l'étape 1, la personne 2 celles de l'étape 2 ; les comparaisons
  // orientées (« de la personne 1 vers la personne 2 ») suivent ce même sens. Chacun des deux peut être la personne 1.
  const orient = (X, Y) => {
    if (!groupOk(X, spec.A, ctx) || !groupOk(Y, Bg, ctx)) return false;
    if (!pairs.length) return true;
    return spec.pairMatch === 'any' ? pairs.some((c) => pairOk(X, Y, c, ctx)) : pairs.every((c) => pairOk(X, Y, c, ctx));
  };
  return orient(A, B) || orient(B, A);
}
/** Une règle doit avoir au moins une condition complète */
export const specEmpty = (spec) => ![...arr(spec.A.conds), ...(spec.sameAsA ? [] : arr(spec.B.conds))].some(condComplete) && !arr(spec.pair).some(pairComplete);

/* ---------- Description en français ---------- */
function valText(f, c) {
  if (!needsValue(c.op)) return '';
  if (multiValue(c.op)) {
    const l = arr(c.value).map((x) => optionLabel(f, x));
    return l.length > 1 ? `${l.slice(0, -1).join(', ')} ou ${l.at(-1)}`.replace(/ ou ([^,]+)$/, c.op === 'hasall' ? ' et $1' : ' ou $1') : l[0] || '…';
  }
  if (c.op === 'src') return SRC_LABEL[c.value] || '…';
  if (c.op === 'between') return `${arr(c.value)[0] ?? '…'} et ${arr(c.value)[1] ?? '…'} ${f.unit || ''}`.trim();
  if (countOp(c.op)) return '';
  if (f.kind === 'number') return `${c.value} ${f.unit || ''}`.trim();
  if (c.op === 'containsany') return wordsOf(c.value).map((w) => `« ${w} »`).join(' ou ');
  if (f.kind === 'text') return `« ${c.value} »`;
  return optionLabel(f, c.value);
}
export function condText(c) {
  const f = ruleField(c.field);
  if (!f) return '…';
  if (f.kind === 'bool') return c.op === 'false' ? `ce n’est pas ${f.label.replace('C’est ', '')}` : f.label.toLowerCase();
  let op = (opsOf(f).find((o) => o[0] === c.op) || OPS[f.kind][0])[1];
  if (countOp(c.op)) op = op.replace('N', c.value || 'N');
  const lab = f.label.charAt(0).toLowerCase() + f.label.slice(1);
  const vt = needsValue(c.op) ? valText(f, c) : '';
  if (f.kind === 'multi') return `${lab} : ${op}${vt ? ' ' + vt : ''}`;
  return `${lab} ${op}${vt ? ' ' + vt : ''}`;
}
export function pairText(c) {
  const f = ruleField(c.field);
  const lab = f ? f.label.charAt(0).toLowerCase() + f.label.slice(1) : '…';
  const pl = (n, w) => `${n || 1} ${w}${Number(n) > 1 ? 's' : ''}`;
  switch (c.type) {
    case 'same': return f?.kind === 'multi' ? `ils ont au moins un choix en commun dans « ${lab} »` : `ils ont le même ${lab}`.replace('le même fonction', 'la même fonction').replace('le même position', 'la même position');
    case 'diff': return `leur ${lab} est différent`;
    case 'common': return `ils ont au moins ${pl(c.n, 'choix')} en commun dans « ${lab} »`.replace('choixs', 'choix');
    case 'gap': return `ils ont ${c.op === 'lte' ? 'au plus' : 'au moins'} ${c.n || 0} ${f?.unit || ''} d’écart de ${lab}`.replace(/\s+/g, ' ');
    case 'link': return (c.value === 'none' ? 'tu n’as noté aucun lien entre eux' : c.value === 'any' ? 'tu as noté un lien entre eux' : `tu as noté un lien « ${LINK_KINDS.find((k) => k.id === c.value)?.label || c.value} » entre eux`) + (c.value !== 'none' && c.min > 1 ? ` (intensité ${c.min === 3 ? 'forte' : 'moyenne ou forte'})` : '');
    case 'friends': return `ils ont au moins ${pl(c.n, 'proche')} en commun`;
    case 'cross': {
      const what = c.fn ? `${c.fn}` : 'une fonction';
      const core = `${what} en position ${posName(c.pa)} chez ${c.dir === 'either' || !c.dir ? 'l’un' : 'la personne 1'} est en position ${posName(c.pb)} chez ${c.dir === 'either' || !c.dir ? 'l’autre' : 'la personne 2'}`;
      return c.dir === 'mutual' ? `${core}, et inversement` : core;
    }
    case 'icross': {
      const n = (i) => INST_POS.find((o) => o[0] === i)?.[1] || '…';
      const core = `l’instinct ${n(c.pa)}${c.inst ? ` (${c.inst})` : ''} de ${c.dir === 'either' || !c.dir ? 'l’un' : 'la personne 1'} est l’instinct ${n(c.pb)} de ${c.dir === 'either' || !c.dir ? 'l’autre' : 'la personne 2'}`;
      return c.dir === 'mutual' ? `${core}, et inversement` : core;
    }
    case 'fields': {
      const la = ruleField(c.fa)?.label?.toLowerCase() || '…', lb = ruleField(c.fb)?.label?.toLowerCase() || '…';
      const rel = FIELD_RELS.find((o) => o[0] === c.rel)?.[1] || '…';
      const core = `« ${la} » de ${c.dir === 'either' || !c.dir ? 'l’un' : 'la personne 1'} ${rel} « ${lb} » de ${c.dir === 'either' || !c.dir ? 'l’autre' : 'la personne 2'}`;
      return c.dir === 'mutual' ? `${core}, et inversement` : core;
    }
    case 'opposed': return `ils ont au moins ${pl(c.n, 'valeur')} ${Number(c.n) > 1 ? 'opposées' : 'opposée'}`;
    case 'ennea': if (c.dir === 'ordered' && ['growth', 'stress'].includes(c.value)) return `le type de la personne 2 est le point de ${c.value === 'growth' ? 'croissance' : 'stress'} de la personne 1 (ennéagramme)`;
      if (c.dir === 'mutual' && ['growth', 'stress'].includes(c.value)) return `chacun est le point de ${c.value === 'growth' ? 'croissance' : 'stress'} de l’autre (ennéagramme)`;
      return { growth: 'l’un est le point de croissance de l’autre (ennéagramme)', stress: 'l’un est le point de stress de l’autre (ennéagramme)', arrow: 'leurs types d’ennéagramme sont reliés par une flèche', wing: 'leurs types d’ennéagramme sont voisins' }[c.value] || '…';
    case 'group': return { same: 'ils sont dans le même groupe de la carte', diff: 'ils sont dans deux groupes différents', outside: 'au moins l’un est hors des groupes' }[c.value] || '…';
    default: return '…';
  }
}
export const pairFullText = (c) => (c.neg ? `il est faux que ${pairText(c)}`.replace(/que (ils|au)\b/, 'qu’$1') : pairText(c));
const groupText = (g) => {
  const l = arr(g.conds).filter(condComplete).map(condText);
  if (!l.length) return 'n’importe qui';
  return l.length === 1 ? l[0] : l.slice(0, -1).join(', ') + (g.match === 'any' ? ' ou ' : ' et ') + l.at(-1);
};
/** « Si l'une a …, et l'autre a …, et entre eux … » */
export function specText(spec) {
  const parts = [];
  const a = groupText(spec.A), b = groupText(spec.sameAsA ? spec.A : spec.B);
  if (spec.sameAsA) parts.push(a === 'n’importe qui' ? 'pour tous les duos' : `si les deux : ${a}`);
  else if (a === 'n’importe qui' && b === 'n’importe qui') parts.push('pour tous les duos');
  else if (b === 'n’importe qui') parts.push(`si la personne 1 : ${a}`);
  else if (a === 'n’importe qui') parts.push(`si la personne 2 : ${b}`);
  else parts.push(`si la personne 1 : ${a}`, `et la personne 2 : ${b}`);
  const p = arr(spec.pair).filter(pairComplete).map(pairFullText);
  if (p.length) parts.push(`quand ${p.join(spec.pairMatch === 'any' ? ', ou quand ' : ', et quand ')}`);
  return parts.join(', ');
}
export function effectText(w) {
  const m = { amitie: 'en amitié', couple: 'en couple', travail: 'au travail' };
  const word = (x) => (x > 0 ? '+' : '−') + Math.abs(x);
  const vals = Object.values(w);
  if (vals.every((x) => x === vals[0])) return vals[0] === 0 ? 'ne compte pas' : `${word(vals[0])} points`;
  return Object.entries(w).filter(([, x]) => x).map(([k, x]) => `${word(x)} ${m[k]}`).join(', ') || 'ne compte pas';
}

/* ---------- Modèles pour démarrer ---------- */
export const TEMPLATES = [
  { name: 'Valeurs en commun', why: '{A} et {B} partagent plusieurs valeurs.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'common', field: 'politique', n: 2 }], w: { amitie: 10, couple: 10, travail: 5 } } },
  { name: 'Même centre d’ennéagramme', why: '{A} et {B} réagissent depuis le même centre.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'same', field: 'triade' }], w: { amitie: 5, couple: 5, travail: 5 } } },
  { name: 'Deux introvertis', why: '{A} et {B} ont besoin de calme pour recharger.', spec: { A: { match: 'all', conds: [{ field: 'mbti_ei', op: 'is', value: 'I' }] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [], w: { amitie: 5, couple: 5, travail: 0 } } },
  { name: 'Grand écart d’âge', why: 'Plus de 15 ans d’écart entre {A} et {B}.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'gap', field: 'age', op: 'gte', n: 15 }], w: { amitie: -5, couple: -10, travail: 0 } } },
  { name: 'Ami·e de quelqu’un qui me tient à cœur', why: '{A} et {B} se connaissent par des proches.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'friends', n: 2 }], w: { amitie: 10, couple: 5, travail: 5 } } },
  { name: 'Dominante sur le démon', why: 'La dominante de l’un touche le démon de l’autre : ce qui est naturel pour l’un met l’autre très mal à l’aise.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'cross', pa: 0, pb: 7 }], w: { amitie: -10, couple: -15, travail: -10 } } },
  { name: 'Point de croissance', why: '{A} et {B} sont reliés par une flèche de croissance de l’ennéagramme.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'ennea', value: 'growth' }], w: { amitie: 5, couple: 10, travail: 5 } } },
  { name: 'Valeurs qui s’opposent', why: '{A} et {B} défendent des valeurs opposées.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'opposed', n: 1 }], w: { amitie: -5, couple: -10, travail: -5 } } },
  { name: 'Même groupe d’amis', why: '{A} et {B} font partie du même groupe.', spec: { A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: true, pair: [{ type: 'group', value: 'same' }], w: { amitie: 10, couple: 5, travail: 5 } } },
  { name: 'Fi et Te au travail', why: '{A} juge par ses valeurs, {B} par l’efficacité.', spec: { A: { match: 'all', conds: [{ field: 'conscientes', op: 'has', value: 'Fi' }] }, B: { match: 'all', conds: [{ field: 'heros', op: 'is', value: 'Te' }] }, sameAsA: false, pair: [], w: { amitie: 0, couple: 0, travail: -10 } } },
];

/** Nom court proposé quand on n'en donne pas */
export function autoName(spec) {
  const bits = [...arr(spec.A.conds).filter(condComplete).map(condText), ...(spec.sameAsA ? [] : arr(spec.B.conds).filter(condComplete).map(condText)), ...arr(spec.pair).filter(pairComplete).map(pairFullText)];
  if (!bits.length) return '';
  let t = bits[0].charAt(0).toUpperCase() + bits[0].slice(1);
  if (bits.length > 1) t += ` (+${bits.length - 1})`;
  if (t.length > 52) t = t.slice(0, 50).replace(/\s+\S*$/, '') + '…';
  return t;
}
