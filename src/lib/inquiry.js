/* Ratio — Trancher un type : bibliothèque d'observations précises (modèle de Beebe) et classement des hypothèses.
   Chaque observation teste une fonction dans une position ; chaque réponse met à jour la probabilité de chaque
   type (règle de Bayes), et Ratio propose l'observation qui départage le mieux les types restants. */
import { MBTI_TYPES, stackOf } from './typology.js';
import { agree } from './people.js';
import { FN_IN_POS, agreeTo } from './fnPositions.js';

/* Affinité d'une réaction avec une fonction selon sa position (0 = dominante … 7 = démon) */
const LIK = {
  hero: [0.85, 0.45, 0.3, 0.15, 0.3, 0.15, 0.12, 0.08],
  top2: [0.8, 0.75, 0.4, 0.2, 0.3, 0.2, 0.15, 0.1],
  grip: [0.1, 0.15, 0.25, 0.8, 0.15, 0.2, 0.3, 0.35],
  avoid: [0.05, 0.15, 0.3, 0.6, 0.2, 0.4, 0.45, 0.75],
};
export const TEST_LABEL = { hero: 'ce qui vient spontanément', top2: 'façon habituelle', grip: 'sous gros stress', avoid: 'ce qui coûte' };

/* Scénarios : une situation, et une réaction typique par fonction. On choisit la réaction la plus proche. */
const S = (id, test, q, q1, opts, not) => ({ id, test, q, q1, opts: opts.map(([fn, t]) => ({ fn, t })), not });
export const OBSERVATIONS = [
  S('lieu', 'top2', 'En arrivant dans un lieu inconnu (une fête, une ville), que fait {n} en premier ?', 'En arrivant dans un lieu inconnu (une fête, une ville), qu’est-ce que je fais en premier ?', [
    ['Se', 'Se plonger dans l’ambiance concrète : sons, lumières, mouvements, ce qui se passe maintenant'],
    ['Si', 'Comparer à des lieux déjà connus et repérer ce qui est familier ou inconfortable pour son corps'],
    ['Ne', 'Imaginer tout ce qu’on pourrait y faire, faire des liens inattendus avec autre chose'],
    ['Ni', 'Se faire vite une impression d’ensemble de ce que le lieu « dit » ou de la façon dont ça va tourner'],
  ], 'Une surcharge sensorielle liée à l’autisme ne dit rien du type : regarde ce qui attire l’attention quand tout va bien.'),
  S('voyage', 'top2', 'Pour préparer un voyage, {n}…', 'Pour préparer un voyage, je…', [
    ['Si', 'Reprend ce qui a marché les fois précédentes : liste précise, habitudes, valeurs sûres'],
    ['Se', 'Part avec peu de plan et improvise sur place selon les occasions'],
    ['Ne', 'Explore plein de destinations et d’options, change d’idée plusieurs fois'],
    ['Ni', 'A une idée claire de l’expérience recherchée et organise tout autour de ce but'],
  ], 'Une contrainte extérieure (budget, travail) ne compte pas.'),
  S('film', 'top2', 'Quand {n} raconte un film qui l’a marqué, {n} parle surtout…', 'Quand je raconte un film qui m’a marqué, je parle surtout…', [
    ['Ne', 'Des théories, des liens avec d’autres œuvres, de ce qui aurait pu se passer autrement'],
    ['Ni', 'Du message profond, des symboles, de ce que le film « veut dire »'],
    ['Se', 'Des scènes fortes, des images, de l’action, de l’intensité ressentie'],
    ['Si', 'Des détails précis et du souvenir personnel que le film a réveillé'],
  ], 'Une passion pour le cinéma (savoir technique) compte moins que la manière d’en parler.'),
  S('apprendre', 'top2', 'Pour apprendre quelque chose de nouveau, {n} préfère…', 'Pour apprendre quelque chose de nouveau, je préfère…', [
    ['Se', 'Essayer tout de suite, en pratiquant directement'],
    ['Si', 'Suivre une méthode éprouvée, étape par étape, et répéter'],
    ['Ne', 'Survoler, relier à plein d’autres domaines, picorer'],
    ['Ni', 'Saisir d’abord le principe caché dont tout le reste découle'],
  ], 'Une habitude scolaire imposée ne compte pas.'),
  S('decision', 'top2', 'Quand un groupe doit choisir (un restaurant, une sortie), {n}…', 'Quand un groupe doit choisir (un restaurant, une sortie), je…', [
    ['Te', 'Tranche vite selon des critères pratiques (prix, distance, horaires) et organise'],
    ['Ti', 'Veut un choix logiquement cohérent et questionne les critères proposés'],
    ['Fe', 'Veille à ce que tout le monde soit content et cherche le consensus'],
    ['Fi', 'Dit simplement ce qui lui correspond ou non, sans se forcer'],
  ], 'La peur du conflit liée à un trauma ne compte pas.'),
  S('desaccord', 'top2', 'Dans un désaccord, {n} défend son avis…', 'Dans un désaccord, je défends mon avis…', [
    ['Ti', 'En redéfinissant les termes et en vérifiant la cohérence du raisonnement'],
    ['Te', 'Avec des faits, des chiffres, des sources ou des résultats concrets'],
    ['Fi', 'En restant ferme sur ce qui lui semble juste, sans forcément argumenter'],
    ['Fe', 'En faisant attention à ne blesser personne et en cherchant un terrain d’entente'],
  ], 'Une rigueur seulement apprise (métier scientifique) compte moins.'),
  S('conseil', 'top2', 'Une amie a fait une erreur et demande conseil. {n}…', 'Une amie a fait une erreur et me demande conseil. Je…', [
    ['Te', 'Propose un plan d’action concret pour réparer'],
    ['Ti', 'Analyse pourquoi l’erreur s’est produite, comprend le mécanisme'],
    ['Fe', 'Rassure, apaise, aide à présenter les choses aux autres'],
    ['Fi', 'Aide à démêler ce qu’elle ressent et ce qui compte vraiment pour elle'],
  ], 'Un rôle professionnel (thérapeute, manager) compte moins.'),
  S('ranger', 'top2', 'Pour organiser un espace (bureau, chambre), {n}…', 'Pour organiser un espace (bureau, chambre), je…', [
    ['Te', 'Met en place un système efficace : étiquettes, objectifs, procédures'],
    ['Ti', 'Crée son propre classement logique, précis, même s’il est peu pratique pour les autres'],
    ['Fi', 'Range selon ce qui a du sens pour soi, garde ce qui est chargé affectivement'],
    ['Fe', 'Pense à ce qui sera agréable et pratique pour les gens qui passent'],
  ], 'Un trouble des fonctions exécutives (TDAH) ne compte pas.'),
  S('stress_p', 'grip', 'Sous un très gros stress, de façon inhabituelle, {n}…', 'Sous un très gros stress, de façon inhabituelle, je…', [
    ['Se', 'Bascule dans des excès sensoriels (manger, acheter, ranger frénétiquement, séries en boucle)'],
    ['Si', 'Se fixe sur son corps, sur un symptôme ou sur des détails, avec beaucoup d’inquiétude'],
    ['Ne', 'Imagine une cascade de catastrophes possibles, « et si ceci, et si cela »'],
    ['Ni', 'A de sombres pressentiments et voit partout un sens caché inquiétant'],
  ], 'Une anxiété habituelle, présente tout le temps, ne compte pas.'),
  S('stress_j', 'grip', 'Sous un très gros stress, de façon inhabituelle, {n} devient…', 'Sous un très gros stress, de façon inhabituelle, je deviens…', [
    ['Te', 'Dur·e et autoritaire, obsédé·e par l’efficacité et le contrôle'],
    ['Ti', 'Froid·e et pointilleux·se sur la logique des autres, de façon blessante'],
    ['Fe', 'Très émotif·ve en public, en quête désespérée d’approbation'],
    ['Fi', 'Submergé·e par des émotions personnelles, persuadé·e d’être incompris·e'],
  ], 'Une crise autistique (meltdown ou shutdown) ne compte pas comme indice de type.'),
  S('energie_p', 'hero', 'Quand rien ne l’oblige, ce qui donne le plus d’énergie à {n}, c’est…', 'Quand rien ne m’oblige, ce qui me donne le plus d’énergie, c’est…', [
    ['Ne', 'Explorer des idées nouvelles et des possibilités'],
    ['Ni', 'Réfléchir longuement à une vision, à ce qui va arriver'],
    ['Se', 'Vivre des expériences intenses, bouger, agir'],
    ['Si', 'Retrouver ses rituels, ses lieux, ses sensations familières'],
  ], 'Un intérêt spécifique autistique peut prendre toute la place : regarde la manière, pas le sujet.'),
  S('energie_j', 'hero', 'Ce qui rend {n} le plus fier·e, c’est…', 'Ce qui me rend le plus fier·e, c’est…', [
    ['Te', 'Avoir obtenu des résultats concrets et fait avancer les choses'],
    ['Ti', 'Avoir compris à fond comment quelque chose fonctionne'],
    ['Fe', 'Avoir aidé les gens à se sentir bien ensemble'],
    ['Fi', 'Être resté·e fidèle à soi-même et à ses valeurs'],
  ], 'Une fierté apprise pour plaire aux autres compte moins.'),
  S('epuise_p', 'avoid', 'Ce qui épuise le plus {n}, c’est…', 'Ce qui m’épuise le plus, c’est…', [
    ['Se', 'Devoir réagir vite à beaucoup de stimulations concrètes, improviser physiquement'],
    ['Si', 'Gérer les routines, les détails pratiques, le suivi de son corps'],
    ['Ne', 'Les changements de plan, les idées lancées dans tous les sens'],
    ['Ni', 'Les discussions abstraites sur le sens profond ou l’avenir lointain'],
  ], 'Une surcharge sensorielle liée à l’autisme ne compte pas à elle seule.'),
  S('epuise_j', 'avoid', 'Ce qui coûte le plus à {n}, c’est…', 'Ce qui me coûte le plus, c’est…', [
    ['Te', 'Les tâches administratives, les tableaux, les objectifs chiffrés et les délais'],
    ['Ti', 'Les débats de définitions et les distinctions logiques fines'],
    ['Fe', 'Les règles de politesse, les conventions sociales, le « small talk »'],
    ['Fi', 'Dire ce qui est ressenti, mettre des mots sur ses émotions'],
  ], 'L’alexithymie ou les codes sociaux difficiles liés à l’autisme ne comptent pas à eux seuls.'),
  S('regle', 'top2', 'Face à une règle qui lui semble absurde, {n}…', 'Face à une règle qui me semble absurde, je…', [
    ['Ti', 'Démonte sa logique pour montrer qu’elle ne tient pas'],
    ['Fi', 'Refuse de la suivre si elle heurte ses valeurs'],
    ['Fe', 'La suit si ça évite des tensions dans le groupe'],
    ['Si', 'La suit parce que c’est l’usage, ou cite comment on faisait avant'],
  ], 'La peur de l’autorité liée à un trauma ne compte pas.'),
  S('groupe', 'top2', 'Dans une conversation à plusieurs, le rôle typique de {n} est de…', 'Dans une conversation à plusieurs, mon rôle typique est de…', [
    ['Fe', 'Inclure tout le monde et entretenir une bonne ambiance'],
    ['Te', 'Recentrer la discussion et faire avancer vers une conclusion'],
    ['Ne', 'Lancer des idées et ouvrir de nouvelles pistes'],
    ['Ti', 'Corriger les imprécisions et affiner les raisonnements'],
  ], 'Un rôle imposé par la situation (animateur, chef) compte moins.'),
];
/* ---------- Questions ciblées, fabriquées à partir des descriptions par position ---------- */
const PROBE_Q = [
  ['Au naturel, quand rien ne l’oblige, ce qui ressemble le plus à {n} :', 'Au naturel, quand rien ne m’oblige, ce qui me ressemble le plus :', 'au naturel'],
  ['Quand {n} aide, conseille ou soutient quelqu’un, ce qui ressemble le plus à ce que tu vois :', 'Quand j’aide, je conseille ou je soutiens quelqu’un, ce qui me ressemble le plus :', 'en aidant les autres'],
  ['Quand {n} se détend ou s’amuse, ce qui ressemble le plus à ce que tu vois :', 'Quand je me détends ou je m’amuse, ce qui me ressemble le plus :', 'pour se détendre'],
  ['Quand {n} est à bout (grosse fatigue, gros stress), ce qui ressemble le plus à ce que tu vois :', 'Quand je suis à bout (grosse fatigue, gros stress), ce qui me ressemble le plus :', 'à bout'],
  ['Quand {n} se braque ou s’obstine dans un désaccord :', 'Quand je me braque ou je m’obstine dans un désaccord :', 'quand ça se braque'],
  ['Quand {n} devient dur·e, avec les autres ou avec soi :', 'Quand je deviens dur·e, avec les autres ou avec moi :', 'quand ça devient dur'],
  ['Là où {n} se fait souvent piéger, sans le voir :', 'Là où je me fais souvent piéger, sans le voir :', 'là où ça piège'],
  ['Dans les rares moments où {n} ne se reconnaît plus :', 'Dans les rares moments où je ne me reconnais plus :', 'dans les crises rares'],
];
const POS_SHORT = ['dominante', 'auxiliaire', 'tertiaire', 'inférieure', 'opposante', 'critique', 'blind', 'démon'];
/** Une question ciblée : « p.<position>.<fonctions>.<variante> » */
function probeOf(id) {
  const [, pos, fns, k] = id.split('.');
  const P = Number(pos), K = Number(k);
  const list = (fns || '').split(',').filter((f) => FN_IN_POS[f]);
  if (!PROBE_Q[P] || list.length < 2) return null;
  return {
    id, probe: true, pos: P, test: 'probe', q: PROBE_Q[P][0], q1: PROBE_Q[P][1], theme: PROBE_Q[P][2],
    opts: list.map((f) => { const d = FN_IN_POS[f][P]; return { fn: f, t: d.signs[K % d.signs.length] }; }),
    not: 'Une habitude liée à l’autisme, à un trauma ou à un rôle imposé ne compte pas : choisis ce qui vient de la personne.',
  };
}
const THEMES = { lieu: 'dans un lieu inconnu', voyage: 'pour préparer un voyage', film: 'en racontant un film', apprendre: 'pour apprendre', decision: 'quand un groupe choisit', desaccord: 'dans un désaccord', conseil: 'en conseillant', ranger: 'en rangeant', stress_p: 'sous gros stress', stress_j: 'sous gros stress', energie_p: 'ce qui donne de l’énergie', energie_j: 'ce qui rend fier', epuise_p: 'ce qui épuise', epuise_j: 'ce qui coûte', regle: 'face à une règle absurde', groupe: 'en groupe' };
OBSERVATIONS.forEach((o) => { o.theme = THEMES[o.id] || ''; });
const PROBES = new Map();
export const obsById = (id) => {
  if (String(id).startsWith('p.')) { if (!PROBES.has(id)) PROBES.set(id, probeOf(id)); return PROBES.get(id); }
  return OBSERVATIONS.find((o) => o.id === id);
};
const vowel = /^[aeiouyàâäéèêëîïôöùûüœhAEIOUYÀÂÉÈÊÎÔÛŒH]/;
const name = (person) => person?.name || 'cette personne';
/** Texte du scénario pour une personne (ou à la première personne pour soi), accordé selon ses pronoms */
export function obsText(o, person) {
  if (person?.is_me) return agree(o.q1, person?.data?.pronoms?.v);
  const n = name(person);
  return agree(o.q.replace(/\{que\}/g, vowel.test(n) ? `qu’${n}` : `que ${n}`).replace(/^\{n\}/, n).replace(/\{n\}/g, n), person?.data?.pronoms?.v);
}
export const optText = (opt, person) => agreeTo(opt.t, person?.data?.pronoms?.v);
export const OTHER_ANSWERS = [{ id: 'none', label: 'Aucune ne correspond' }, { id: 'unseen', label: 'Pas encore observé' }];
export const answerLabel = (o, a) => (typeof a.ans === 'number' ? `${o.opts[a.ans]?.fn ? o.opts[a.ans].fn + ' · ' : ''}${o.opts[a.ans]?.t || ''}` : OTHER_ANSWERS.find((x) => x.id === a.ans)?.label || '');
export const LEVELS = [{ id: 3, label: 'Probable' }, { id: 2, label: 'Possible' }, { id: 1, label: 'Peu probable' }];

/* ---------- Certitudes ---------- */
export const LETTERS = [['E', 'Extraversion'], ['I', 'Introversion'], ['S', 'Sensation'], ['N', 'Intuition'], ['T', 'Pensée'], ['F', 'Sentiment'], ['J', 'Jugement'], ['P', 'Perception']];
export const FNS = ['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'];
export const FN_POS = [['hero', 'en dominante (dom)'], ['top2', 'en dom ou aux'], ['inf', 'en inférieure (inf)']];
function fits(type, c) {
  if (c.k === 'letter') return type.includes(c.v);
  const st = stackOf(type), i = st.indexOf(c.v);
  if (c.pos === 'hero') return i === 0;
  if (c.pos === 'top2') return i === 0 || i === 1;
  if (c.pos === 'inf') return i === 3;
  return true;
}
export const certText = (c) => (c.k === 'letter' ? `${LETTERS.find(([l]) => l === c.v)?.[1] || c.v} (${c.v})` : `${c.v} ${FN_POS.find(([p]) => p === c.pos)?.[1] || ''}`);

/* ---------- Classement ---------- */
// Une observation isolée ne doit pas trancher à elle seule : on mêle la prédiction à une répartition uniforme
const SOFT = 0.5;
/** Affinité d'une réponse (fonction fn) avec un type, pour une question ciblée sur la position pos */
function probeLik(type, pos, fn) {
  const i = stackOf(type).indexOf(fn);
  if (i === pos) return 0.8;
  if (pos < 4 && i < 4) return Math.abs(i - pos) === 1 ? 0.35 : 0.22;
  if (pos >= 4 && i >= 4) return 0.3;
  return 0.1;
}
const rawLik = (type, o, fn) => (o.probe ? probeLik(type, o.pos, fn) : LIK[o.test][stackOf(type).indexOf(fn)]);
const shownOf = (o, a) => (Array.isArray(a?.shown) && a.shown.length ? a.shown : o.opts.map((_, i) => i));
/** Probabilité de chaque réponse affichée pour un type */
function optProbs(type, o, shown) {
  const raw = shown.map((i) => rawLik(type, o, o.opts[i].fn));
  const sum = raw.reduce((s2, x) => s2 + x, 0) || 1;
  return raw.map((x) => SOFT * (x / sum) + (1 - SOFT) / raw.length);
}
/** « Aucune ne correspond » : probable pour les types dont la fonction attendue n'était pas proposée */
function noneLik(type, o, shown) {
  if (o.probe) return shown.some((i) => o.opts[i].fn === stackOf(type)[o.pos]) ? 0.15 : 0.45;
  const best = o.opts.map((x, i) => [i, LIK[o.test][stackOf(type).indexOf(x.fn)]]).sort((x, y) => y[1] - x[1])[0][0];
  return shown.includes(best) ? 0.2 : 0.45;
}
function likelihood(type, o, a) {
  const shown = shownOf(o, a);
  if (a.ans === 'none') return noneLik(type, o, shown);
  if (typeof a.ans !== 'number') return 1;
  const k = shown.indexOf(a.ans);
  return k < 0 ? 1 : optProbs(type, o, shown)[k];
}
/** Probabilité de chaque type encore possible */
export function posterior(inq) {
  const cand = inq.candidates && Object.keys(inq.candidates).length ? inq.candidates : Object.fromEntries(MBTI_TYPES.map((t) => [t, 2]));
  const certs = inq.certitudes || [];
  const types = Object.keys(cand).filter((t) => certs.every((c) => fits(t, c)));
  const w = {};
  for (const t of types) {
    let x = cand[t] || 2;
    for (const a of inq.answers || []) { const o = obsById(a.obs); if (o) x *= likelihood(t, o, a); }
    w[t] = x;
  }
  const sum = Object.values(w).reduce((s2, x) => s2 + x, 0) || 1;
  const out = Object.entries(w).map(([t, x]) => ({ t, p: x / sum })).sort((p1, p2) => p2.p - p1.p);
  const ruled = Object.keys(cand).filter((t) => !types.includes(t)).map((t) => ({ t, p: 0, ruled: true }));
  return [...out, ...ruled];
}
export const countAnswered = (inq) => (inq.answers || []).filter((a) => (typeof a.ans === 'number' || a.ans === 'none') && obsById(a.obs)).length;
export function rankLabel(r, i, list) {
  if (r.ruled || r.p < 0.04) return { label: 'Écarté', color: '#8D8D93' };
  if (i === 0 && r.p >= 0.5 && r.p >= (list[1]?.p || 0) * 2) return { label: r.p >= 0.8 ? 'Presque sûr' : 'En tête', color: '#9BD46A' };
  if (r.p >= 0.15) return { label: 'Possible', color: '#E8C26B' };
  return { label: 'Peu probable', color: '#F08A75' };
}
/** Les types sur lesquels il y a encore un doute (au plus 6) */
export function doubtSet(inq, post = posterior(inq)) {
  const alive = post.filter((r) => !r.ruled && r.p > 0.001);
  const out = [];
  let acc = 0;
  for (const r of alive) { if (out.length >= 6 || (out.length >= 2 && (acc >= 0.95 || r.p < 0.04))) break; out.push(r); acc += r.p; }
  return out;
}
const H = (ps) => -ps.reduce((s2, p) => s2 + (p > 0 ? p * Math.log2(p) : 0), 0);
const POS_OF_TEST = { hero: [0], top2: [0, 1], grip: [3], avoid: [3, 7] };
/** Toutes les questions possibles pour départager les types en doute, avec les seules réponses utiles */
function candidatesFor(inq, set) {
  const done = new Set((inq.answers || []).filter((a) => a.ans !== 'unseen').map((a) => a.obs));
  const out = [];
  // Questions ciblées : une position où les types en doute n'ont pas la même fonction
  for (let pos = 0; pos < 8; pos++) {
    const mass = new Map();
    set.forEach((r) => { const f = stackOf(r.t)[pos]; mass.set(f, (mass.get(f) || 0) + r.p); });
    if (mass.size < 2) continue;
    const fns = [...mass.entries()].sort((x, y) => y[1] - x[1]).slice(0, 4).map(([f]) => f).sort();
    for (let k = 0; k < 3; k++) {
      const id = `p.${pos}.${fns.join(',')}.${k}`;
      if (done.has(id)) continue;
      out.push({ o: obsById(id), shown: fns.map((_, i) => i), weight: pos < 4 ? 1 : 0.7 });
      break;
    }
  }
  // Scénarios : on ne garde que les réactions liées aux fonctions des types en doute, à la place testée
  for (const o of OBSERVATIONS) {
    if (done.has(o.id)) continue;
    const rel = new Set(set.flatMap((r) => POS_OF_TEST[o.test].map((i) => stackOf(r.t)[i])));
    const shown = o.opts.map((x, i) => [x, i]).filter(([x]) => rel.has(x.fn)).map(([, i]) => i);
    if (shown.length >= 2) out.push({ o, shown, weight: 1 });
  }
  return out;
}
/** Questions à proposer, de la plus utile à la moins utile, pour les seuls types en doute */
/** Types voisins (une seule lettre de différence), encore compatibles avec les certitudes */
export function neighborsOf(t, inq) {
  const certs = inq.certitudes || [];
  const flip = { E: 'I', I: 'E', N: 'S', S: 'N', T: 'F', F: 'T', J: 'P', P: 'J' };
  return [0, 1, 2, 3].map((i) => t.slice(0, i) + flip[t[i]] + t.slice(i + 1)).filter((x) => certs.every((c) => fits(x, c)));
}
/** Mode vérification : un seul type reste, on le confronte à ses voisins pour pouvoir le remettre en doute */
export function verifySet(inq, post = posterior(inq)) {
  const set = doubtSet(inq, post);
  if (set.length >= 2 || !set[0]) return null;
  const top = set[0].t;
  return [{ t: top, p: 0.6 }, ...neighborsOf(top, inq).map((t) => ({ t, p: 0.1 }))];
}
export function nextObservations(inq, limit = 4) {
  let set = doubtSet(inq);
  if (set.length < 2) {
    set = verifySet(inq);
    if (!set) return [];
    if (countAnswered(inq) >= 12) return [];
  }
  const tot = set.reduce((s2, r) => s2 + r.p, 0);
  const post = set.map((r) => ({ ...r, p: r.p / tot }));
  const doubt = new Set((inq.doubts || []).flatMap((d) => d.fns || []));
  const h0 = H(post.map((r) => r.p));
  // Varier : une position déjà beaucoup interrogée passe après les autres
  const asked = new Map();
  (inq.answers || []).forEach((a) => { const o = obsById(a.obs); if (!o) return; const k = o.probe ? o.pos : POS_OF_TEST[o.test][0]; asked.set(k, (asked.get(k) || 0) + 1); });
  return candidatesFor(inq, set).map(({ o, shown, weight }) => {
    const probs = post.map((r) => optProbs(r.t, o, shown));
    let after = 0;
    for (let i = 0; i < shown.length; i++) {
      const pi = post.reduce((s2, r, k) => s2 + r.p * probs[k][i], 0);
      if (pi <= 0) continue;
      after += pi * H(post.map((r, k) => (r.p * probs[k][i]) / pi));
    }
    let gain = (h0 - after) * weight;
    if (shown.some((i) => doubt.has(o.opts[i].fn))) gain *= 1.2;
    if (o.probe) gain *= 1.1; // plus précises que les scénarios généraux
    gain *= 0.7 ** (asked.get(o.probe ? o.pos : POS_OF_TEST[o.test][0]) || 0);
    return { o, shown, gain, types: set.map((r) => r.t), verify: set.length > 1 && set[0].p === 0.6 && set.slice(1).every((r) => r.p === 0.1) };
  }).filter((x) => x.gain > 0.002).sort((x, y) => y.gain - x.gain).slice(0, limit);
}
/** Pour chaque réponse affichée, les types en doute qu'elle soutient le plus */
export function optionTypes(o, shown, types) {
  return shown.map((i) => types.filter((t) => {
    const lik = shown.map((j) => rawLik(t, o, o.opts[j].fn));
    return rawLik(t, o, o.opts[i].fn) === Math.max(...lik);
  }));
}
/** Ce que la question départage, en clair */
export function contrastOf(o, shown, types) {
  const what = o.probe ? `${shown.map((i) => o.opts[i].fn).join(' ou ')} en ${POS_SHORT[o.pos]}` : TEST_LABEL[o.test];
  if (!types?.length) return what;
  const per = optionTypes(o, shown, types);
  const parts = per.map((ts, k) => (ts.length ? `${String.fromCharCode(65 + k)} : ${ts.join(', ')}` : null)).filter(Boolean);
  return parts.length ? `${what} · ${parts.join(' · ')}` : what;
}

/** Si aucune proposition ne correspond : les types à rouvrir et le doute à noter */
export function widenOnNone(inq, o, shown) {
  const shownFns = shown.map((i) => o.opts[i].fn);
  const cand = inq.candidates || {};
  const has = Object.keys(cand).length > 0;
  const certs = inq.certitudes || [];
  const ok = (t) => certs.every((c) => fits(t, c));
  const pos = o.probe ? [o.pos] : POS_OF_TEST[o.test];
  const open = MBTI_TYPES.filter((t) => ok(t) && !pos.some((i) => shownFns.includes(stackOf(t)[i])));
  const fresh = has ? open.filter((t) => !cand[t]) : [];
  const fns = [...new Set(open.map((t) => stackOf(t)[pos[0]]))];
  const where = pos.length > 1 ? 'en dominante ou auxiliaire' : `en ${POS_SHORT[pos[0]]}`;
  return {
    types: open, fresh, fns,
    text: fns.length > 3
      ? `Aucune réaction proposée ne correspondait (${o.theme}) : la fonction ${where} n’est peut-être ${shownFns.map((f) => `ni ${f}`).join(', ')}.`
      : `Aucune réaction proposée ne correspondait (${o.theme}) : piste ${fns.join(' ou ')} ${where} (${open.slice(0, 6).join(', ')}${open.length > 6 ? '…' : ''}).`,
  };
}

/* ---------- Synthèse des résultats ---------- */
const pct = (p) => `${Math.round(p * 100)} %`;
const de = (t) => (/^[EI]/.test(t) ? `d’${t}` : `de ${t}`);
const listFr = (l) => (l.length <= 1 ? l.join('') : `${l.slice(0, -1).join(', ')} et ${l.at(-1)}`);
/** Une synthèse lisible : ce qui ressort, ce qui nuance, ce qui reste à départager */
export function explainResult(inq) {
  const post = posterior(inq);
  const alive = post.filter((r) => !r.ruled && r.p > 0.001);
  const [A, B] = alive;
  if (!A) return null;
  const answers = (inq.answers || []).map((a) => ({ a, o: obsById(a.obs) })).filter((x) => x.o && typeof x.a.ans === 'number');
  const nones = (inq.answers || []).filter((a) => a.ans === 'none' && obsById(a.obs));
  const stA = stackOf(A.t);
  const ev = answers.map(({ a, o }) => {
    const fn = o.opts[a.ans]?.fn;
    const pos = o.probe ? [o.pos] : POS_OF_TEST[o.test];
    const iA = stA.indexOf(fn);
    const shown = shownOf(o, a);
    const favors = alive.slice(0, 4).filter((r) => {
      const l = shown.map((j) => rawLik(r.t, o, o.opts[j].fn));
      return rawLik(r.t, o, fn) >= Math.max(...l) && Math.max(...l) > Math.min(...l) && rawLik(r.t, o, fn) >= 0.3;
    }).map((r) => r.t);
    return { fn, pos, iA, fitsA: pos.includes(iA), theme: o.theme, favors };
  });
  // Ce qui ressort : regroupé par position dans la pile du type en tête
  const byPos = new Map();
  ev.filter((e) => e.fitsA).forEach((e) => { if (!byPos.has(e.iA)) byPos.set(e.iA, []); byPos.get(e.iA).push(e); });
  const entries = [...byPos.entries()].sort((x, y) => x[0] - y[0]);
  const lab = (i, l) => { const themes = [...new Set(l.map((e) => e.theme).filter(Boolean))]; return `${stA[i]} en ${POS_SHORT[i]}${themes.length ? ` (${listFr(themes.slice(0, 3))})` : ''}`; };
  const strong = entries.filter(([, l]) => l.length >= 2).map(([i, l]) => `${lab(i, l)} : ${l.length} observations concordantes.`);
  const singles = entries.filter(([, l]) => l.length === 1).map(([i, l]) => lab(i, l));
  const strengths = [...strong, ...(singles.length ? [`${strong.length ? 'Aussi' : 'On retrouve sa pile'} : ${listFr(singles)}.`] : [])];
  const covered = entries.filter(([i]) => i < 4).length;
  if (covered === 4) strengths.push(`Les quatre fonctions conscientes ${de(A.t)} ont été retrouvées, chacune à sa place.`);
  // Ce qui nuance : les réponses qui pointent ailleurs
  const against = ev.filter((e) => !e.fitsA);
  const byFn = new Map();
  against.forEach((e) => { if (!byFn.has(e.fn)) byFn.set(e.fn, []); byFn.get(e.fn).push(e); });
  const nuance = [...byFn.entries()].map(([fn, l]) => {
    const where = l[0].pos.length > 1 ? 'en dominante ou auxiliaire' : `en ${POS_SHORT[l[0].pos[0]]}`;
    const others = [...new Set(l.flatMap((e) => e.favors).filter((t) => t !== A.t))];
    const inA = l[0].iA >= 0 ? `sa fonction ${POS_SHORT[l[0].iA]}` : 'absente';
    return `${l.length} réponse${l.length > 1 ? 's montrent' : ' montre'} ${fn} ${where}, alors que chez ${A.t} c’est ${inA}${others.length ? ` : cela garde ${listFr(others.slice(0, 3))} en lice` : ''}.`;
  });
  if (nones.length) nuance.push(nones.length > 1 ? `${nones.length} fois, aucune réaction proposée ne correspondait : d’autres types ont été rouverts à chaque fois.` : 'Une fois, aucune réaction proposée ne correspondait : d’autres types ont alors été rouverts.');
  // Ce qui départage encore les deux premiers
  let gap = null;
  if (B && B.p >= 0.1) {
    const stB = stackOf(B.t);
    const diff = [0, 1, 2, 3].filter((i) => stA[i] !== stB[i]).map((i) => `la ${POS_SHORT[i]} (${stA[i]} contre ${stB[i]})`);
    gap = `${A.t} et ${B.t} restent proches (${pct(A.p)} contre ${pct(B.p)}). Ils diffèrent par ${listFr(diff)} : les prochaines questions portent là-dessus.`;
  }
  const n = answers.length + nones.length;
  if (A.p < 0.35) {
    // Rien ne se dégage : on résume ce que disent les réponses, sans les rattacher à un type en particulier
    const seen = ev.map((e) => `${e.fn} ${e.pos.length > 1 ? 'en dom ou aux' : `en ${POS_SHORT[e.pos[0]]}`}${e.theme ? ` (${e.theme})` : ''}`);
    return {
      headline: `Aucun type ne se détache encore : ${listFr(alive.slice(0, 3).map((r) => r.t))} restent ouverts.`, pile: null,
      strengths: seen.length ? [`Tes réponses montrent : ${listFr(seen)}.`] : [],
      nuance: [...(seen.length > 1 ? ['Ces réponses ne vont pas toutes vers un même type : soit la personne utilise ces fonctions selon le contexte, soit certaines situations reflètent un rôle appris plutôt que sa nature.'] : []), ...(nones.length ? [`${nones.length} fois, aucune réaction proposée ne correspondait : d’autres types ont été rouverts.`] : [])],
      gap: null, certs: null, reliability: 'Continue avec les questions proposées : elles visent les types encore en doute.', n,
    };
  }
  const sure = A.p >= 0.8 && n >= 5;
  const headline = sure ? `${A.t} est le type le plus cohérent avec ce que tu as observé (${pct(A.p)}).`
    : A.p >= 0.5 ? `${A.t} se dessine (${pct(A.p)}), sans être encore tranché.`
      : `Aucun type ne se détache encore : ${listFr(alive.slice(0, 3).map((r) => r.t))} restent ouverts.`;
  const nRuled = post.filter((r) => r.ruled).length;
  const certs = (inq.certitudes || []).length && nRuled ? `Tes certitudes (${(inq.certitudes || []).map(certText).join(', ')}) écartent d’office ${nRuled} type${nRuled > 1 ? 's' : ''}.` : null;
  const pile = `Pile ${de(A.t)} : ${stA.slice(0, 4).map((f, i) => `${f} ${['dom', 'aux', 'ter', 'inf'][i]}`).join(' · ')}.`;
  const reliability = n < 3 ? 'Encore trop peu d’observations pour conclure.'
    : n < 6 ? 'Quelques observations seulement : à confirmer.'
      : against.length > answers.length / 3 ? 'Les observations se contredisent en partie : observe dans d’autres situations avant de trancher.'
        : 'Les observations sont plutôt cohérentes entre elles.';
  return { headline, pile, strengths, nuance, gap, certs, reliability, n };
}

/** La réponse choisie va-t-elle vers d'autres types que celui en tête ? Si oui, lesquels rouvrir. */
export function openOnAnswer(inq, o, shown, ans, types) {
  const k = shown.indexOf(ans);
  if (k < 0 || !types?.length) return null;
  const top = doubtSet(inq)[0]?.t;
  const favored = optionTypes(o, shown, types)[k] || [];
  if (!top || favored.includes(top) || !favored.length) return null;
  const cand = inq.candidates || {};
  const fresh = Object.keys(cand).length ? favored.filter((t) => !cand[t]) : [];
  const fn = o.opts[ans].fn;
  const where = o.probe ? `en ${POS_SHORT[o.pos]}` : POS_OF_TEST[o.test].length > 1 ? 'en dominante ou auxiliaire' : `en ${POS_SHORT[POS_OF_TEST[o.test][0]]}`;
  return { fresh, favored, text: `${o.theme.charAt(0).toUpperCase() + o.theme.slice(1)} : la réponse montre ${fn} ${where}, ce qui va vers ${listFr(favored)} plutôt que ${top}.`, fns: [fn] };
}
