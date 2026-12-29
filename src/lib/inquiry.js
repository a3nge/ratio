/* Ratio — Trancher un type : bibliothèque d'observations précises (modèle de Beebe) et classement des hypothèses.
   Chaque observation teste une fonction dans une position ; chaque réponse met à jour la probabilité de chaque
   type (règle de Bayes), et Ratio propose l'observation qui départage le mieux les types restants. */
import { MBTI_TYPES, stackOf } from './typology.js';
import { agree } from './people.js';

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
export const obsById = (id) => OBSERVATIONS.find((o) => o.id === id);
const vowel = /^[aeiouyàâäéèêëîïôöùûüœhAEIOUYÀÂÉÈÊÎÔÛŒH]/;
const name = (person) => person?.name || 'cette personne';
/** Texte du scénario pour une personne (ou à la première personne pour soi), accordé selon ses pronoms */
export function obsText(o, person) {
  if (person?.is_me) return agree(o.q1, person?.data?.pronoms?.v);
  const n = name(person);
  return agree(o.q.replace(/\{que\}/g, vowel.test(n) ? `qu’${n}` : `que ${n}`).replace(/^\{n\}/, n).replace(/\{n\}/g, n), person?.data?.pronoms?.v);
}
export const optText = (opt, person) => agree(opt.t, person?.data?.pronoms?.v);
export const OTHER_ANSWERS = [{ id: 'none', label: 'Aucune ne correspond' }, { id: 'unseen', label: 'Pas encore observé' }];
export const answerLabel = (o, a) => (typeof a.ans === 'number' ? `${String.fromCharCode(65 + a.ans)} · ${o.opts[a.ans]?.t || ''}` : OTHER_ANSWERS.find((x) => x.id === a.ans)?.label || '');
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
function optProbs(type, o) {
  const st = stackOf(type);
  const raw = o.opts.map((x) => LIK[o.test][st.indexOf(x.fn)]);
  const sum = raw.reduce((s2, x) => s2 + x, 0) || 1;
  return raw.map((x) => SOFT * (x / sum) + (1 - SOFT) / raw.length);
}
function likelihood(type, o, ans) {
  if (typeof ans !== 'number') return 1;
  return optProbs(type, o)[ans] || 1;
}
/** Probabilité de chaque type encore possible */
export function posterior(inq) {
  const cand = inq.candidates && Object.keys(inq.candidates).length ? inq.candidates : Object.fromEntries(MBTI_TYPES.map((t) => [t, 2]));
  const certs = inq.certitudes || [];
  const types = Object.keys(cand).filter((t) => certs.every((c) => fits(t, c)));
  const w = {};
  for (const t of types) {
    let x = cand[t] || 2;
    for (const a of inq.answers || []) { const o = obsById(a.obs); if (o) x *= likelihood(t, o, a.ans); }
    w[t] = x;
  }
  const sum = Object.values(w).reduce((s2, x) => s2 + x, 0) || 1;
  const out = Object.entries(w).map(([t, x]) => ({ t, p: x / sum })).sort((p1, p2) => p2.p - p1.p);
  const ruled = Object.keys(cand).filter((t) => !types.includes(t)).map((t) => ({ t, p: 0, ruled: true }));
  return [...out, ...ruled];
}
export const countAnswered = (inq) => (inq.answers || []).filter((a) => typeof a.ans === 'number' && obsById(a.obs)).length;
export function rankLabel(r, i, list) {
  if (r.ruled || r.p < 0.04) return { label: 'Écarté', color: '#8D8D93' };
  if (i === 0 && r.p >= 0.5 && r.p >= (list[1]?.p || 0) * 2) return { label: r.p >= 0.8 ? 'Presque sûr' : 'En tête', color: '#9BD46A' };
  if (r.p >= 0.15) return { label: 'Possible', color: '#E8C26B' };
  return { label: 'Peu probable', color: '#F08A75' };
}
const H = (ps) => -ps.reduce((s2, p) => s2 + (p > 0 ? p * Math.log2(p) : 0), 0);
/** Scénarios à proposer, du plus utile au moins utile */
export function nextObservations(inq, limit = 4) {
  const post = posterior(inq).filter((r) => !r.ruled && r.p > 0.001);
  if (post.length < 2) return [];
  const done = new Set((inq.answers || []).filter((a) => a.ans !== 'unseen').map((a) => a.obs));
  const doubt = new Set((inq.doubts || []).flatMap((d) => d.fns || []));
  const h0 = H(post.map((r) => r.p));
  return OBSERVATIONS.filter((o) => !done.has(o.id)).map((o) => {
    const probs = post.map((r) => optProbs(r.t, o));
    let after = 0;
    for (let i = 0; i < o.opts.length; i++) {
      const pi = post.reduce((s2, r, k) => s2 + r.p * probs[k][i], 0);
      if (pi <= 0) continue;
      after += pi * H(post.map((r, k) => (r.p * probs[k][i]) / pi));
    }
    let gain = h0 - after;
    if (o.opts.some((x) => doubt.has(x.fn))) gain *= 1.15;
    return { o, gain };
  }).filter((x) => x.gain > 0.002).sort((x, y) => y.gain - x.gain).slice(0, limit);
}
/** Ce qui départage les deux premiers types dans ce scénario */
export function contrastOf(o, inq) {
  const post = posterior(inq).filter((r) => !r.ruled);
  const [a, b] = post;
  if (!a || !b) return TEST_LABEL[o.test];
  const best = (t) => o.opts.map((x, i) => [i, LIK[o.test][stackOf(t).indexOf(x.fn)]]).sort((x, y) => y[1] - x[1])[0][0];
  const ia = best(a.t), ib = best(b.t);
  return ia === ib ? TEST_LABEL[o.test] : `${a.t} plutôt ${String.fromCharCode(65 + ia)}, ${b.t} plutôt ${String.fromCharCode(65 + ib)}`;
}
