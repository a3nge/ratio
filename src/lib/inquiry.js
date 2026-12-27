/* Ratio — Trancher un type : bibliothèque d'observations précises (modèle de Beebe) et classement des hypothèses.
   Chaque observation teste une fonction dans une position ; chaque réponse met à jour la probabilité de chaque
   type (règle de Bayes), et Ratio propose l'observation qui départage le mieux les types restants. */
import { MBTI_TYPES, stackOf } from './typology.js';

/* Probabilité de répondre « oui » selon le rôle de la fonction (0 = héros … 7 = démon) */
const LIK = {
  hero: [0.85, 0.45, 0.3, 0.15, 0.3, 0.15, 0.12, 0.08],
  top2: [0.8, 0.75, 0.4, 0.2, 0.3, 0.2, 0.15, 0.1],
  grip: [0.1, 0.15, 0.25, 0.8, 0.15, 0.2, 0.3, 0.35],
  avoid: [0.05, 0.15, 0.3, 0.6, 0.2, 0.4, 0.45, 0.75],
};
export const TEST_LABEL = { hero: 'en héros', top2: 'dans les deux premières', grip: 'en inférieure, sous stress', avoid: 'faible ou d’ombre' };

const O = (id, fn, test, q, q1, not) => ({ id, fn, test, q, q1, not });
export const OBSERVATIONS = [
  O('ni-1', 'Ni', 'hero', 'Quand {n} explique une intuition, est-ce qu’elle aboutit à une seule lecture, sans pouvoir retracer les étapes (« je le sentais »), maintenue même quand on propose d’autres pistes ?', 'Quand j’explique une intuition, est-ce que j’aboutis à une seule lecture, sans pouvoir retracer les étapes, et que je la maintiens même quand on me propose d’autres pistes ?', 'Une certitude anxieuse (prédire le pire) ne compte pas.'),
  O('ni-2', 'Ni', 'top2', 'Dans une discussion sur l’avenir (un projet, une relation), est-ce {que} décrit une trajectoire unique et précise (« ça va finir par… ») plutôt que plusieurs scénarios ?', 'Quand je parle de l’avenir, est-ce que je décris une trajectoire unique et précise plutôt que plusieurs scénarios ?', 'Si c’est une planification concrète (dates, étapes), ça ne compte pas.'),
  O('ni-3', 'Ni', 'grip', 'Sous un gros stress, est-ce {que} se met à imaginer des scénarios sombres et lointains, persuadé·e que tout va mal finir, alors que ce n’est pas son genre ?', 'Sous un gros stress, est-ce que je me mets à imaginer des scénarios sombres et lointains, alors que ce n’est pas mon genre ?', 'Une anxiété habituelle, présente tout le temps, ne compte pas.'),
  O('ni-4', 'Ni', 'avoid', 'Est-ce {que} s’agace ou décroche quand on parle de sens caché, de symboles ou de « ce que ça veut dire au fond » ?', 'Est-ce que je m’agace ou décroche quand on parle de sens caché, de symboles ou de « ce que ça veut dire au fond » ?', 'Si c’est seulement de la fatigue ce jour-là, ça ne compte pas.'),
  O('ne-1', 'Ne', 'hero', 'Quand {n} réfléchit à voix haute, est-ce que les idées partent en embranchements (« ou alors… », « ça me fait penser à… ») et que les alternatives l’enthousiasment au lieu de la gêner ?', 'Quand je réfléchis à voix haute, est-ce que mes idées partent en embranchements et que les alternatives m’enthousiasment ?', 'Une distraction subie (TDAH) ne compte pas : regarde si les liens sont choisis et joyeux.'),
  O('ne-2', 'Ne', 'top2', 'Face à un problème, est-ce {que} propose spontanément plusieurs pistes nouvelles, quitte à ne pas en choisir une tout de suite ?', 'Face à un problème, est-ce que je propose spontanément plusieurs pistes nouvelles, quitte à ne pas choisir tout de suite ?', 'Si ce sont des solutions déjà connues, ça ne compte pas.'),
  O('ne-3', 'Ne', 'grip', 'Sous un gros stress, est-ce {que} imagine soudain une cascade de catastrophes possibles (« et si ceci, et si cela… ») qu’on ne lui connaît pas d’habitude ?', 'Sous un gros stress, est-ce que j’imagine soudain une cascade de catastrophes possibles, ce qui ne me ressemble pas ?', 'Une anxiété généralisée permanente ne compte pas.'),
  O('ne-4', 'Ne', 'avoid', 'Est-ce {que} trouve épuisant qu’on change de plan au dernier moment ou qu’on lance des idées dans tous les sens ?', 'Est-ce que je trouve épuisant qu’on change de plan au dernier moment ou qu’on lance des idées dans tous les sens ?', 'Le besoin de prévisibilité lié à l’autisme ne compte pas à lui seul.'),
  O('si-1', 'Si', 'hero', 'Pour juger une situation nouvelle, est-ce {que} la compare d’abord à quelque chose de vécu (« la dernière fois que… », « chez moi on faisait… ») ?', 'Pour juger une situation nouvelle, est-ce que je la compare d’abord à quelque chose que j’ai vécu ?', 'Une simple anecdote pour faire la conversation ne compte pas.'),
  O('si-2', 'Si', 'top2', 'Est-ce {que} décrit précisément ses sensations internes (fatigue, faim, froid, inconfort) et y ajuste son programme ?', 'Est-ce que je décris précisément mes sensations internes et que j’y ajuste mon programme ?', 'Une hypersensibilité sensorielle liée à l’autisme ne compte pas à elle seule.'),
  O('si-3', 'Si', 'grip', 'Après une période intense, est-ce {que} tombe dans une fixation inhabituelle sur son corps (un symptôme, la santé) ou s’enferme dans des détails, très inquiet·e ?', 'Après une période intense, est-ce que je tombe dans une fixation inhabituelle sur mon corps ou dans des détails ?', 'Une inquiétude de santé justifiée ne compte pas.'),
  O('si-4', 'Si', 'avoid', 'Est-ce {que} oublie régulièrement les routines, les rendez-vous de santé ou ce qui a marché la dernière fois, sans que ça l’intéresse ?', 'Est-ce que j’oublie régulièrement les routines, les rendez-vous de santé ou ce qui a marché la dernière fois ?', 'Un trouble des fonctions exécutives (TDAH) ne compte pas à lui seul.'),
  O('se-1', 'Se', 'hero', 'Est-ce {que} remarque tout de suite les détails concrets qui changent (une coiffure, un bruit, un objet déplacé) et réagit vite à ce qui se passe ?', 'Est-ce que je remarque tout de suite les détails concrets qui changent et que je réagis vite à ce qui se passe ?', 'L’hypervigilance liée à un trauma ne compte pas.'),
  O('se-2', 'Se', 'top2', 'Face à un imprévu concret (une panne, un accident, un jeu), est-ce {que} agit immédiatement et avec aisance, sans besoin de plan ?', 'Face à un imprévu concret, est-ce que j’agis immédiatement et avec aisance, sans besoin de plan ?', 'Si c’est un savoir-faire de métier (secouriste, cuisinier…), ça compte moins.'),
  O('se-3', 'Se', 'grip', 'Sous un gros stress, est-ce {que} bascule dans des excès sensoriels inhabituels (manger, acheter, ranger frénétiquement, séries en boucle) ou se fixe sur des détails concrets ?', 'Sous un gros stress, est-ce que je bascule dans des excès sensoriels inhabituels ou que je me fixe sur des détails concrets ?', 'Un trouble alimentaire ou une addiction ne compte pas comme indice de type.'),
  O('se-4', 'Se', 'avoid', 'Est-ce {que} se sent vite maladroit·e ou dépassé·e dans les activités physiques improvisées ou très rapides (sport de réaction, jeu de ballon, danse libre) ?', 'Est-ce que je me sens vite maladroit·e ou dépassé·e dans les activités physiques improvisées ou très rapides ?', 'Une dyspraxie ou une surcharge sensorielle liée à l’autisme ne compte pas.'),
  O('ti-1', 'Ti', 'hero', 'Quand on conteste un de ses raisonnements, est-ce {que} commence par redéfinir les termes et vérifier la cohérence interne (« ça dépend de ce qu’on appelle… ») avant de parler du résultat ?', 'Quand on conteste un de mes raisonnements, est-ce que je commence par redéfinir les termes et vérifier la cohérence avant de parler du résultat ?', 'Une rigueur seulement apprise (école, métier scientifique) ne compte pas.'),
  O('ti-2', 'Ti', 'top2', 'Est-ce {que} refuse un argument d’autorité (« c’est comme ça », « l’expert l’a dit ») tant que le raisonnement n’est pas compris par soi-même ?', 'Est-ce que je refuse un argument d’autorité tant que je n’ai pas compris le raisonnement par moi-même ?', 'Une méfiance générale envers les gens ne compte pas.'),
  O('ti-3', 'Ti', 'grip', 'Sous un gros stress, est-ce {que} devient soudain froid·e, critique et pointilleux·se sur la logique des autres, de façon blessante et inhabituelle ?', 'Sous un gros stress, est-ce que je deviens soudain froid·e et pointilleux·se sur la logique des autres, de façon inhabituelle ?', 'Une colère ordinaire ne compte pas : regarde si c’est la logique qui est visée.'),
  O('ti-4', 'Ti', 'avoid', 'Est-ce {que} s’impatiente devant les débats de définitions ou les distinctions fines (« peu importe le mot, tu vois ce que je veux dire ») ?', 'Est-ce que je m’impatiente devant les débats de définitions ou les distinctions fines ?', 'Si c’est seulement le manque de temps, ça ne compte pas.'),
  O('te-1', 'Te', 'hero', 'Pour défendre un avis, est-ce {que} s’appuie surtout sur des faits extérieurs, des chiffres ou des résultats (« dans les faits, ça marche ») plutôt que sur la cohérence du raisonnement ?', 'Pour défendre un avis, est-ce que je m’appuie surtout sur des faits, des chiffres ou des résultats plutôt que sur la cohérence du raisonnement ?', 'Une habitude professionnelle (rapports chiffrés) compte moins.'),
  O('te-2', 'Te', 'top2', 'Est-ce {que} organise spontanément les choses pour les autres (planning, répartition des tâches, objectifs), quitte à trancher vite ?', 'Est-ce que j’organise spontanément les choses pour les autres, quitte à trancher vite ?', 'Un rôle imposé (chef d’équipe) compte moins que l’élan spontané.'),
  O('te-3', 'Te', 'grip', 'Sous un gros stress, est-ce {que} devient soudain dur·e, autoritaire et obsédé·e par l’efficacité ou le contrôle, en critiquant sèchement les autres ?', 'Sous un gros stress, est-ce que je deviens soudain dur·e, autoritaire et obsédé·e par l’efficacité ?', 'Un perfectionnisme anxieux permanent ne compte pas.'),
  O('te-4', 'Te', 'avoid', 'Est-ce {que} se sent bloqué·e face aux tâches administratives, aux tableaux, aux objectifs chiffrés ou aux délais imposés ?', 'Est-ce que je me sens bloqué·e face aux tâches administratives, aux tableaux, aux objectifs chiffrés ou aux délais ?', 'Un trouble des fonctions exécutives (TDAH, autisme) ne compte pas à lui seul.'),
  O('fi-1', 'Fi', 'hero', 'Quand on lui demande quelque chose qui heurte ses valeurs, est-ce {que} refuse calmement mais fermement (« ça ne me correspond pas »), même si tout le monde le fait ?', 'Quand on me demande quelque chose qui heurte mes valeurs, est-ce que je refuse calmement mais fermement, même si tout le monde le fait ?', 'Le sens de la justice très marqué de beaucoup d’autistes ne compte pas à lui seul.'),
  O('fi-2', 'Fi', 'top2', 'Est-ce {que} se méfie des émotions affichées ou « de convenance », et exprime les siennes surtout par écrit, en tête-à-tête ou par l’art ?', 'Est-ce que je me méfie des émotions affichées et que j’exprime les miennes surtout par écrit, en tête-à-tête ou par l’art ?', 'Une timidité ou une anxiété sociale ne compte pas à elle seule.'),
  O('fi-3', 'Fi', 'grip', 'Sous un gros stress, est-ce {que} est submergé·e par des émotions intenses qu’on ne lui connaît pas, et se sent incompris·e de façon disproportionnée ?', 'Sous un gros stress, est-ce que je suis submergé·e par des émotions intenses qui ne me ressemblent pas ?', 'Une crise autistique (meltdown) ne compte pas comme indice de type.'),
  O('fi-4', 'Fi', 'avoid', 'Est-ce {que} a du mal à dire ce qui est ressenti, et s’agace quand on demande « mais toi, qu’est-ce que tu ressens ? » ?', 'Est-ce que j’ai du mal à dire ce que je ressens, et que je m’agace quand on me demande ce que je ressens ?', 'L’alexithymie (fréquente avec l’autisme) ne compte pas.'),
  O('fe-1', 'Fe', 'hero', 'Dans un groupe, est-ce {que} sent et nomme l’ambiance (« tu as l’air contrarié ») et ajuste son ton à chacun pour que tout le monde soit à l’aise ?', 'Dans un groupe, est-ce que je sens et nomme l’ambiance, et que j’ajuste mon ton à chacun ?', 'Le masquage social appris (camouflage) ne compte pas : regarde si ça coûte de l’énergie.'),
  O('fe-2', 'Fe', 'top2', 'Quand il y a un conflit non résolu dans son entourage, est-ce {que} s’en occupe activement (médiation, messages, réconciliation) ?', 'Quand il y a un conflit non résolu autour de moi, est-ce que je m’en occupe activement ?', 'La peur du conflit liée à un trauma ne compte pas.'),
  O('fe-3', 'Fe', 'grip', 'Sous un gros stress, est-ce {que} devient soudain très émotif·ve en public, se sent rejeté·e par le groupe ou cherche désespérément l’approbation ?', 'Sous un gros stress, est-ce que je deviens soudain très émotif·ve en public ou que je cherche désespérément l’approbation ?', 'Une crise autistique (meltdown) ne compte pas comme indice de type.'),
  O('fe-4', 'Fe', 'avoid', 'Est-ce {que} trouve pénibles les règles de politesse, les conventions sociales ou le « small talk », et les vit comme hypocrites ?', 'Est-ce que je trouve pénibles les règles de politesse, les conventions sociales ou le « small talk » ?', 'Si c’est seulement lié à l’autisme (codes implicites difficiles), ça ne compte pas.'),
];
export const obsById = (id) => OBSERVATIONS.find((o) => o.id === id);
const vowel = /^[aeiouyàâäéèêëîïôöùûüœhAEIOUYÀÂÉÈÊÎÔÛŒH]/;
/** Texte de l'observation pour une personne (ou à la première personne pour soi) */
export function obsText(o, person) {
  if (person?.is_me) return o.q1;
  const n = person?.name || 'cette personne';
  return o.q.replace(/\{que\}/g, vowel.test(n) ? `qu’${n}` : `que ${n}`).replace(/\{n\}/g, n);
}

export const ANSWERS = [
  { id: 'yes', label: 'Oui, c’est ça' },
  { id: 'no', label: 'Plutôt l’inverse' },
  { id: 'depends', label: 'Ça dépend' },
  { id: 'unseen', label: 'Pas encore vu' },
];
export const LEVELS = [{ id: 3, label: 'Probable' }, { id: 2, label: 'Possible' }, { id: 1, label: 'Peu probable' }];

/* ---------- Certitudes ---------- */
export const LETTERS = [['E', 'Extraversion'], ['I', 'Introversion'], ['S', 'Sensation'], ['N', 'Intuition'], ['T', 'Pensée'], ['F', 'Sentiment'], ['J', 'Jugement'], ['P', 'Perception']];
export const FNS = ['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'];
export const FN_POS = [['hero', 'en héros'], ['top2', 'dans les deux premières'], ['inf', 'en inférieure']];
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
// Une observation isolée ne doit pas trancher à elle seule : on rapproche les probabilités de 50 %
const SOFT = 0.5;
function likelihood(type, o, ans) {
  const p = 0.5 + (LIK[o.test][stackOf(type).indexOf(o.fn)] - 0.5) * SOFT;
  if (ans === 'yes') return p;
  if (ans === 'no') return 1 - p;
  if (ans === 'depends') return 0.5 + (p - 0.5) * 0.3;
  return 1;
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
  const sum = Object.values(w).reduce((s, x) => s + x, 0) || 1;
  const out = Object.entries(w).map(([t, x]) => ({ t, p: x / sum })).sort((a, b) => b.p - a.p);
  const ruled = Object.keys(cand).filter((t) => !types.includes(t)).map((t) => ({ t, p: 0, ruled: true }));
  return [...out, ...ruled];
}
export function rankLabel(r, i, list) {
  if (r.ruled || r.p < 0.04) return { label: 'Écarté', color: '#8D8D93' };
  if (i === 0 && r.p >= 0.5 && r.p >= (list[1]?.p || 0) * 2) return { label: r.p >= 0.8 ? 'Presque sûr' : 'En tête', color: '#9BD46A' };
  if (r.p >= 0.15) return { label: 'Possible', color: '#E8C26B' };
  return { label: 'Peu probable', color: '#F08A75' };
}
const H = (ps) => -ps.reduce((s, p) => s + (p > 0 ? p * Math.log2(p) : 0), 0);
/** Observations à faire, de la plus utile à la moins utile */
export function nextObservations(inq, limit = 4) {
  const post = posterior(inq).filter((r) => !r.ruled && r.p > 0.001);
  if (post.length < 2) return [];
  const done = new Set((inq.answers || []).filter((a) => a.ans !== 'unseen').map((a) => a.obs));
  const doubt = new Set((inq.doubts || []).flatMap((d) => d.fns || []));
  const h0 = H(post.map((r) => r.p));
  const scored = OBSERVATIONS.filter((o) => !done.has(o.id)).map((o) => {
    const py = post.reduce((s, r) => s + r.p * likelihood(r.t, o, 'yes'), 0);
    const postY = post.map((r) => (r.p * likelihood(r.t, o, 'yes')) / (py || 1));
    const postN = post.map((r) => (r.p * likelihood(r.t, o, 'no')) / (1 - py || 1));
    let gain = h0 - (py * H(postY) + (1 - py) * H(postN));
    if (doubt.has(o.fn)) gain *= 1.15;
    // Les types qui la départagent
    const top = post.slice(0, 3).map((r) => r.t);
    return { o, gain, about: top };
  }).filter((x) => x.gain > 0.002).sort((a, b) => b.gain - a.gain);
  return scored.slice(0, limit);
}
/** Ce qui départage les deux premiers types : la fonction et ses positions */
export function contrastOf(o, inq) {
  const post = posterior(inq).filter((r) => !r.ruled);
  const [a, b] = post;
  if (!a || !b) return '';
  const role = (t) => ['héros', 'parent', 'enfant', 'inférieure', 'opposant', 'senex', 'trickster', 'démon'][stackOf(t).indexOf(o.fn)];
  return `${o.fn} : ${role(a.t)} chez ${a.t}, ${role(b.t)} chez ${b.t}`;
}
