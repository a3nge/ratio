/* Ratio — Simulations : règles personnalisées.
   Une règle = des conditions sur la première personne, sur la seconde, et entre les deux,
   puis un effet (points pour chaque type de relation) et une explication.
   Stockée dans people_rules.a sous la forme { v: 2, A, B, pair, w } ; les anciennes règles { field, value } restent lues. */
import { MBTI_TYPES, ENNEA } from './typology.js';
import { v, ageOf, BASE_FIELDS, RELATIONS, LINK_KINDS } from './people.js';
import { VALUES, OPPRESSIONS, RELATION_TRAITS } from './peopleLists.js';
import { IDEOLOGIES, closestIdeologies } from './ideology.js';

const arr = (x) => (Array.isArray(x) ? x : []);
const FN = ['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'];
const FN_NAMES = { Ni: 'Intuition introvertie', Ne: 'Intuition extravertie', Si: 'Sensation introvertie', Se: 'Sensation extravertie', Ti: 'Pensée introvertie', Te: 'Pensée extravertie', Fi: 'Sentiment introverti', Fe: 'Sentiment extraverti' };
const fnOpts = () => FN.map((f) => [f, `${f} · ${FN_NAMES[f]}`]);
const opts = (list) => list.map((o) => [o, o]);
const baseOpts = (id) => opts(BASE_FIELDS.find((x) => x.id === id)?.options || []);
const num = (x) => { const n = Number(String(x ?? '').replace(',', '.')); return Number.isFinite(n) && String(x ?? '').trim() !== '' ? n : null; };
const TRIADS = { 8: 'corps', 9: 'corps', 1: 'corps', 2: 'cœur', 3: 'cœur', 4: 'cœur', 5: 'tête', 6: 'tête', 7: 'tête' };
const HORNEVIAN = { 3: 'affirmatif', 7: 'affirmatif', 8: 'affirmatif', 4: 'retrait', 5: 'retrait', 9: 'retrait', 1: 'devoir', 2: 'devoir', 6: 'devoir' };

/** Les informations sur lesquelles une règle peut porter. get(P) lit la personne préparée par pairScore ({ p, t, st }). */
export const RULE_FIELDS = [
  // Personnalité
  { id: 'mbti', group: 'Personnalité', label: 'Type MBTI', kind: 'choice', typed: true, options: () => opts(MBTI_TYPES), get: (P) => P.t || null },
  { id: 'mbti_ei', group: 'Personnalité', label: 'Énergie (E ou I)', kind: 'choice', typed: true, options: () => [['E', 'Extravertie (E)'], ['I', 'Introvertie (I)']], get: (P) => P.t?.[0] || null },
  { id: 'mbti_ns', group: 'Personnalité', label: 'Perception (N ou S)', kind: 'choice', typed: true, options: () => [['N', 'Intuition (N)'], ['S', 'Sensation (S)']], get: (P) => P.t?.[1] || null },
  { id: 'mbti_tf', group: 'Personnalité', label: 'Décision (T ou F)', kind: 'choice', typed: true, options: () => [['T', 'Pensée (T)'], ['F', 'Sentiment (F)']], get: (P) => P.t?.[2] || null },
  { id: 'mbti_jp', group: 'Personnalité', label: 'Mode de vie (J ou P)', kind: 'choice', typed: true, options: () => [['J', 'Jugement (J)'], ['P', 'Perception (P)']], get: (P) => P.t?.[3] || null },
  { id: 'heros', group: 'Fonctions cognitives', label: 'Fonction dominante (dom)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[0] || null },
  { id: 'parent', group: 'Fonctions cognitives', label: 'Fonction auxiliaire (aux)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[1] || null },
  { id: 'enfant', group: 'Fonctions cognitives', label: 'Fonction tertiaire (ter)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[2] || null },
  { id: 'inferieure', group: 'Fonctions cognitives', label: 'Fonction inférieure (inf)', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[3] || null },
  { id: 'opposante', group: 'Fonctions cognitives', label: 'Fonction opposante', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[4] || null },
  { id: 'critique', group: 'Fonctions cognitives', label: 'Fonction critique', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[5] || null },
  { id: 'blind', group: 'Fonctions cognitives', label: 'Fonction blind', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[6] || null },
  { id: 'demon', group: 'Fonctions cognitives', label: 'Fonction démon', kind: 'choice', typed: true, options: fnOpts, get: (P) => P.st?.[7] || null },
  { id: 'conscientes', group: 'Fonctions cognitives', label: 'Fonctions conscientes (dom, aux, ter, inf)', kind: 'multi', typed: true, options: fnOpts, get: (P) => (P.st?.length ? P.st.slice(0, 4) : null) },
  { id: 'ombre', group: 'Fonctions cognitives', label: 'Fonctions d’ombre (opposante, critique, blind, démon)', kind: 'multi', typed: true, options: fnOpts, get: (P) => (P.st?.length ? P.st.slice(4) : null) },
  { id: 'ennea', group: 'Ennéagramme', label: 'Type d’ennéagramme', kind: 'choice', options: () => Object.keys(ENNEA).map((k) => [k, `${k} · ${ENNEA[k].name}`]), get: (P) => (v(P.p, 'ennea')?.type ? String(v(P.p, 'ennea').type) : null) },
  { id: 'instinct', group: 'Ennéagramme', label: 'Instinct dominant', kind: 'choice', options: () => [['sp', 'Conservation (sp)'], ['so', 'Social (so)'], ['sx', 'Sexuel, intime (sx)']], get: (P) => (v(P.p, 'ennea')?.stack || v(P.p, 'ennea')?.sub || '').slice(0, 2) || null },
  { id: 'triade', group: 'Ennéagramme', label: 'Triade (centre)', kind: 'choice', options: () => [['corps', 'Corps (8, 9, 1)'], ['cœur', 'Cœur (2, 3, 4)'], ['tête', 'Tête (5, 6, 7)']], get: (P) => TRIADS[v(P.p, 'ennea')?.type] || null },
  { id: 'hornevian', group: 'Ennéagramme', label: 'Groupe social de Horney', kind: 'choice', options: () => [['affirmatif', 'Affirmatif (3, 7, 8)'], ['retrait', 'En retrait (4, 5, 9)'], ['devoir', 'Du devoir (1, 2, 6)']], get: (P) => HORNEVIAN[v(P.p, 'ennea')?.type] || null },
  // Valeurs
  { id: 'politique', group: 'Valeurs et luttes', label: 'Valeurs cochées', kind: 'multi', options: () => VALUES.map((x) => [x.id, x.label, x.group]), get: (P) => arr(v(P.p, 'politique')) },
  { id: 'causes', group: 'Valeurs et luttes', label: 'Systèmes combattus', kind: 'multi', options: () => OPPRESSIONS.map((x) => [x.id, x.label]), get: (P) => arr(v(P.p, 'causes')).filter((k) => !k.includes('.')) },
  { id: 'courant', group: 'Valeurs et luttes', label: 'Courant de pensée le plus proche', kind: 'choice', options: () => IDEOLOGIES.map((x) => [x.id, x.label]), get: (P) => closestIdeologies(arr(v(P.p, 'politique')), arr(v(P.p, 'causes')))[0]?.ideology.id || null },
  // Identité
  { id: 'genre', group: 'Identité', label: 'Genre', kind: 'choice', options: () => baseOpts('genre'), get: (P) => v(P.p, 'genre') || null },
  { id: 'orientation', group: 'Identité', label: 'Orientation sexuelle', kind: 'choice', options: () => baseOpts('orientation'), get: (P) => v(P.p, 'orientation') || null },
  { id: 'romantique', group: 'Identité', label: 'Orientation romantique', kind: 'choice', options: () => baseOpts('romantique'), get: (P) => v(P.p, 'romantique') || null },
  { id: 'pronoms', group: 'Identité', label: 'Pronoms', kind: 'choice', options: () => baseOpts('pronoms'), get: (P) => v(P.p, 'pronoms') || null },
  { id: 'age', group: 'Identité', label: 'Âge', kind: 'number', unit: 'ans', get: (P) => ageOf(v(P.p, 'naissance')) },
  { id: 'taille', group: 'Identité', label: 'Taille', kind: 'number', unit: 'cm', get: (P) => num(v(P.p, 'taille')) },
  { id: 'ville', group: 'Identité', label: 'Lieu de vie', kind: 'text', get: (P) => v(P.p, 'ville') || null },
  { id: 'metier', group: 'Identité', label: 'Métier ou études', kind: 'text', get: (P) => v(P.p, 'metier') || null },
  { id: 'langues', group: 'Identité', label: 'Langues', kind: 'text', get: (P) => v(P.p, 'langues') || null },
  // Avec moi
  { id: 'is_me', group: 'Avec moi', label: 'C’est moi', kind: 'bool', get: (P) => !!P.p.is_me },
  { id: 'relation', group: 'Avec moi', label: 'Ce que la personne est pour moi', kind: 'choice', options: () => opts(RELATIONS), get: (P) => v(P.p, 'relation') || null },
  { id: 'relation_note', group: 'Avec moi', label: 'Notre relation (descriptifs)', kind: 'multi', options: () => RELATION_TRAITS.map((x) => [x.id, x.label, x.group]), get: (P) => arr(v(P.p, 'relation_note')) },
  // Au quotidien
  { id: 'aime', group: 'Au quotidien', label: 'Ce qui lui plaît', kind: 'text', get: (P) => v(P.p, 'aime') || null },
  { id: 'eviter', group: 'Au quotidien', label: 'À éviter', kind: 'text', get: (P) => v(P.p, 'eviter') || null },
  { id: 'sensoriel', group: 'Au quotidien', label: 'Besoins sensoriels', kind: 'text', get: (P) => v(P.p, 'sensoriel') || null },
];
export const ruleField = (id) => RULE_FIELDS.find((f) => f.id === id);
export const optionLabel = (f, id) => (f?.options?.() || []).find((o) => o[0] === id)?.[1] || id;

/** Opérations possibles selon le genre d'information */
export const OPS = {
  choice: [['is', 'est'], ['isnot', 'n’est pas'], ['in', 'est l’un de'], ['known', 'est renseigné'], ['unknown', 'n’est pas renseigné']],
  multi: [['has', 'comprend'], ['hasnot', 'ne comprend pas'], ['hasany', 'au moins un parmi'], ['hasall', 'tous parmi'], ['known', 'au moins un choix'], ['unknown', 'aucun choix']],
  number: [['gte', 'est d’au moins'], ['lte', 'est d’au plus'], ['known', 'est renseigné'], ['unknown', 'n’est pas renseigné']],
  text: [['contains', 'contient le mot'], ['notcontains', 'ne contient pas le mot'], ['known', 'est renseigné'], ['unknown', 'n’est pas renseigné']],
  bool: [['true', 'oui'], ['false', 'non']],
};
export const needsValue = (op) => !['known', 'unknown', 'true', 'false'].includes(op);
export const multiValue = (op) => ['in', 'hasany', 'hasall'].includes(op);
export const defaultOp = (kind) => OPS[kind][0][0];

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const empty = (x) => x == null || x === '' || (Array.isArray(x) && !x.length);
/** Une condition est-elle complète ? */
export function condComplete(c) {
  const f = ruleField(c?.field);
  if (!f) return false;
  if (!needsValue(c.op)) return true;
  if (multiValue(c.op)) return arr(c.value).length > 0;
  return !empty(c.value) && (f.kind !== 'number' || num(c.value) != null);
}
/** Une personne remplit-elle la condition ? */
export function condOk(P, c) {
  const f = ruleField(c.field);
  if (!f) return false;
  const x = f.get(P);
  switch (c.op) {
    case 'known': return !empty(x);
    case 'unknown': return empty(x);
    case 'true': return x === true;
    case 'false': return x === false;
    case 'is': return !empty(x) && String(x) === String(c.value);
    case 'isnot': return !empty(x) && String(x) !== String(c.value);
    case 'in': return !empty(x) && arr(c.value).map(String).includes(String(x));
    case 'has': return arr(x).includes(c.value);
    case 'hasnot': return !arr(x).includes(c.value);
    case 'hasany': return arr(c.value).some((y) => arr(x).includes(y));
    case 'hasall': return arr(c.value).every((y) => arr(x).includes(y));
    case 'gte': return x != null && x >= num(c.value);
    case 'lte': return x != null && x <= num(c.value);
    case 'contains': return !empty(x) && norm(x).includes(norm(c.value).trim());
    case 'notcontains': return !norm(x).includes(norm(c.value).trim());
    default: return false;
  }
}
const groupOk = (P, g) => {
  const list = arr(g?.conds).filter(condComplete);
  if (!list.length) return true;
  return g.match === 'any' ? list.some((c) => condOk(P, c)) : list.every((c) => condOk(P, c));
};

/* ---------- Conditions entre les deux personnes ---------- */
export const PAIR_TYPES = [
  { id: 'same', label: 'Les deux ont le même…', fields: RULE_FIELDS.filter((f) => f.kind !== 'bool').map((f) => f.id) },
  { id: 'diff', label: 'Les deux ont un… différent', fields: RULE_FIELDS.filter((f) => ['choice', 'text'].includes(f.kind)).map((f) => f.id) },
  { id: 'common', label: 'Ils ont des choix en commun', fields: RULE_FIELDS.filter((f) => f.kind === 'multi').map((f) => f.id) },
  { id: 'gap', label: 'Écart entre les deux', fields: RULE_FIELDS.filter((f) => f.kind === 'number').map((f) => f.id) },
  { id: 'link', label: 'Le lien que tu as noté entre eux' },
  { id: 'friends', label: 'Des proches en commun' },
];
export const pairType = (id) => PAIR_TYPES.find((t) => t.id === id);
export function pairComplete(c) {
  if (c.type === 'link') return !!c.value;
  if (c.type === 'friends') return num(c.n) != null;
  if (!ruleField(c.field)) return false;
  if (['common', 'gap'].includes(c.type)) return num(c.n) != null;
  return true;
}
function pairOk(A, B, c, ctx) {
  const f = ruleField(c.field);
  const n = num(c.n) ?? 1;
  switch (c.type) {
    case 'same': {
      const a = f.get(A), b = f.get(B);
      if (empty(a) || empty(b)) return false;
      if (f.kind === 'multi') return arr(a).some((x) => arr(b).includes(x));
      if (f.kind === 'text') return norm(a).trim() === norm(b).trim();
      return String(a) === String(b);
    }
    case 'diff': {
      const a = f.get(A), b = f.get(B);
      if (empty(a) || empty(b)) return false;
      return f.kind === 'text' ? norm(a).trim() !== norm(b).trim() : String(a) !== String(b);
    }
    case 'common': { const a = arr(f.get(A)), b = arr(f.get(B)); return a.filter((x) => b.includes(x)).length >= n; }
    case 'gap': {
      const a = f.get(A), b = f.get(B);
      if (a == null || b == null) return false;
      const d = Math.abs(a - b);
      return c.op === 'lte' ? d <= n : d >= n;
    }
    case 'link': return c.value === 'none' ? !ctx.link : c.value === 'any' ? !!ctx.link : ctx.link?.kind === c.value;
    case 'friends': return (ctx.common || 0) >= n;
    default: return false;
  }
}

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
    return { A: s.A || { match: 'all', conds: [] }, B: s.B || { match: 'all', conds: [] }, sameAsA: !!s.sameAsA, pair: arr(s.pair), w: s.w || { amitie: 10, couple: 10, travail: 10 }, strong: !!s.strong };
  }
  const pts = (r?.sign === '-' ? -1 : 1) * [0, 5, 10, 15][r?.strength || 2];
  const modes = arr(r?.modes);
  const w = Object.fromEntries(['amitie', 'couple', 'travail'].map((m) => [m, !modes.length || modes.includes(m) ? pts : 0]));
  return { A: { match: 'all', conds: oldCond(r?.a) }, B: { match: 'all', conds: oldCond(r?.b) }, sameAsA: false, pair: [], w, strong: false };
}
/** Spécification → colonnes de people_rules */
export function rowOf(spec, name, why) {
  const vals = Object.values(spec.w);
  const net = vals.reduce((s, x) => s + x, 0);
  return {
    name, why: why || null,
    a: { v: 2, A: spec.A, B: spec.sameAsA ? spec.A : spec.B, sameAsA: spec.sameAsA, pair: spec.pair, w: spec.w, strong: spec.strong },
    b: {}, sign: net < 0 ? '-' : '+', strength: Math.max(1, Math.min(3, Math.round(Math.max(...vals.map(Math.abs)) / 5) || 1)),
    modes: ['amitie', 'couple', 'travail'].filter((m) => spec.w[m] !== 0),
  };
}
export const specTyped = (spec) => [...arr(spec.A.conds), ...arr(spec.B.conds), ...arr(spec.pair)].some((c) => ruleField(c.field)?.typed);

/** La règle s'applique-t-elle à ce duo (dans un sens ou dans l'autre) ? */
export function specMatches(spec, A, B, ctx) {
  const Bg = spec.sameAsA ? spec.A : spec.B;
  const pairs = arr(spec.pair).filter(pairComplete);
  const pairsOk = pairs.every((c) => pairOk(A, B, c, ctx));
  if (!pairsOk) return false;
  return (groupOk(A, spec.A) && groupOk(B, Bg)) || (groupOk(B, spec.A) && groupOk(A, Bg));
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
  if (f.kind === 'number') return `${c.value} ${f.unit || ''}`.trim();
  if (f.kind === 'text') return `« ${c.value} »`;
  return optionLabel(f, c.value);
}
export function condText(c) {
  const f = ruleField(c.field);
  if (!f) return '…';
  if (f.kind === 'bool') return c.op === 'false' ? `ce n’est pas ${f.label.replace('C’est ', '')}` : f.label.toLowerCase();
  const op = (OPS[f.kind].find((o) => o[0] === c.op) || OPS[f.kind][0])[1];
  const lab = f.label.charAt(0).toLowerCase() + f.label.slice(1);
  if (f.kind === 'multi') return `${lab} : ${op}${needsValue(c.op) ? ' ' + valText(f, c) : ''}`;
  return `${lab} ${op}${needsValue(c.op) ? ' ' + valText(f, c) : ''}`;
}
export function pairText(c) {
  const f = ruleField(c.field);
  const lab = f ? f.label.charAt(0).toLowerCase() + f.label.slice(1) : '…';
  switch (c.type) {
    case 'same': return f?.kind === 'multi' ? `au moins un choix en commun dans « ${lab} »` : `même ${lab}`;
    case 'diff': return `${lab} différent`;
    case 'common': return `au moins ${c.n || 1} choix en commun dans « ${lab} »`;
    case 'gap': return `${c.op === 'lte' ? 'au plus' : 'au moins'} ${c.n || 0} ${f?.unit || ''} d’écart de ${lab}`.replace(/\s+/g, ' ');
    case 'link': return c.value === 'none' ? 'aucun lien noté entre eux' : c.value === 'any' ? 'un lien noté entre eux' : `un lien « ${LINK_KINDS.find((k) => k.id === c.value)?.label || c.value} » entre eux`;
    case 'friends': return `au moins ${c.n || 1} proche${Number(c.n) > 1 ? 's' : ''} en commun`;
    default: return '…';
  }
}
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
  else parts.push(`si l’une des personnes : ${a}`, `et l’autre : ${b}`);
  const p = arr(spec.pair).filter(pairComplete).map(pairText);
  if (p.length) parts.push(`avec ${p.join(' et ')}`);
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
  { name: 'Fi et Te au travail', why: '{A} juge par ses valeurs, {B} par l’efficacité.', spec: { A: { match: 'all', conds: [{ field: 'conscientes', op: 'has', value: 'Fi' }] }, B: { match: 'all', conds: [{ field: 'heros', op: 'is', value: 'Te' }] }, sameAsA: false, pair: [], w: { amitie: 0, couple: 0, travail: -10 } } },
];

/** Nom court proposé quand on n'en donne pas */
export function autoName(spec) {
  const bits = [...arr(spec.A.conds).filter(condComplete).map(condText), ...(spec.sameAsA ? [] : arr(spec.B.conds).filter(condComplete).map(condText)), ...arr(spec.pair).filter(pairComplete).map(pairText)];
  if (!bits.length) return '';
  let t = bits[0].charAt(0).toUpperCase() + bits[0].slice(1);
  if (bits.length > 1) t += ` (+${bits.length - 1})`;
  if (t.length > 52) t = t.slice(0, 50).replace(/\s+\S*$/, '') + '…';
  return t;
}
