/* Ratio — Outils d'autiste : synthèse de la conscience politique d'une personne (phrase courte) et courant de
   pensée le plus proche de ses valeurs cochées (et, plus légèrement, de ses luttes). */
import { VALUES } from './peopleLists.js';
import { agree } from './people.js';

/* Forme adjectivale de chaque valeur (accordée ensuite selon les pronoms) */
const ADJ = {
  materialisme: 'matérialiste', idealisme: 'idéaliste', rationalisme: 'rationaliste', empirisme: 'empiriste', determinisme: 'déterministe',
  existentialisme: 'existentialiste', nihilisme: 'nihiliste', relativisme: 'relativiste', universalisme: 'universaliste',
  humanisme: 'humaniste', utilitarisme: 'utilitariste', deontologie: 'attaché·e à la morale du devoir', care: 'tourné·e vers l’éthique du care', stoicisme: 'stoïcien·ne',
  individualisme: 'individualiste', collectivisme: 'collectiviste', progressisme: 'progressiste', conservatisme: 'conservateur·rice', reformisme: 'réformiste',
  radicalisme: 'radical·e', revolution: 'révolutionnaire', liberalisme: 'libéral·e', libertarianisme: 'libertarien·ne', social_democratie: 'social-démocrate',
  socialisme: 'socialiste', communisme: 'communiste', anarchisme: 'anarchiste', ecologisme: 'écologiste', decroissance: 'décroissant·e',
  antiautoritarisme: 'anti-autoritaire', autoritarisme: 'autoritaire', punitivisme: 'punitiviste', abolitionnisme_penal: 'abolitionniste pénal·e',
  justice_reparatrice: 'favorable à la justice réparatrice', republicanisme: 'républicain·e', nationalisme: 'nationaliste', souverainisme: 'souverainiste',
  internationalisme: 'internationaliste', cosmopolitisme: 'cosmopolite', confusionnisme: 'confusionniste', complotisme: 'complotiste', scepticisme: 'sceptique',
  spiritualite: 'spirituel·le', religion: 'croyant·e pratiquant·e', agnosticisme: 'agnostique', atheisme: 'athée',
};
const GROUP_LEAD = {
  'Façons de penser': 'd’esprit', 'Morale': 'sur le plan moral,', 'Société': 'socialement', 'Économie et État': 'économiquement',
  'Pouvoir et justice': 'sur le pouvoir et la justice,', 'Monde': 'face au monde,', 'Rapport au vrai': 'dans son rapport au vrai,', 'Croyances': 'côté croyances,',
};
const list = (xs) => (xs.length <= 1 ? xs.join('') : `${xs.slice(0, -1).join(', ')} et ${xs.at(-1)}`);

/* Courants de pensée : valeurs typiques, valeurs incompatibles, luttes typiques ; position sur deux axes
   (économie : -1 gauche … +1 droite ; autorité : -1 libertaire … +1 autoritaire) */
export const IDEOLOGIES = [
  { id: 'anarchisme', label: 'Anarchisme (communisme libertaire)', desc: 'Abolir l’État et le capitalisme au profit de l’autogestion et de la libre association.',
    has: ['anarchisme', 'antiautoritarisme', 'collectivisme', 'abolitionnisme_penal', 'internationalisme', 'revolution', 'radicalisme', 'materialisme', 'justice_reparatrice'], not: ['autoritarisme', 'nationalisme', 'punitivisme', 'libertarianisme', 'religion'], causes: ['classisme', 'patriarcat', 'racisme', 'colonialisme', 'sanisme', 'adultisme'], x: -0.9, y: -0.95 },
  { id: 'marxisme', label: 'Marxisme', desc: 'Lecture matérialiste de l’histoire par la lutte des classes ; dépassement du capitalisme vers une société sans classes.',
    has: ['communisme', 'materialisme', 'collectivisme', 'revolution', 'internationalisme', 'determinisme', 'rationalisme', 'radicalisme'], not: ['liberalisme', 'libertarianisme', 'idealisme', 'nationalisme', 'religion'], causes: ['classisme', 'colonialisme'], x: -0.95, y: 0.2 },
  { id: 'socialisme', label: 'Socialisme démocratique', desc: 'Propriété sociale des grands moyens de production, par la voie démocratique.',
    has: ['socialisme', 'collectivisme', 'progressisme', 'universalisme', 'humanisme', 'radicalisme', 'internationalisme'], not: ['libertarianisme', 'liberalisme', 'autoritarisme', 'nationalisme'], causes: ['classisme', 'patriarcat', 'racisme'], x: -0.7, y: -0.2 },
  { id: 'ecosocialisme', label: 'Écosocialisme et écologie sociale', desc: 'Relie la crise écologique au capitalisme et aux dominations ; décroissance, communs, démocratie directe.',
    has: ['ecologisme', 'decroissance', 'collectivisme', 'socialisme', 'radicalisme', 'care', 'antiautoritarisme', 'justice_reparatrice', 'materialisme'], not: ['libertarianisme', 'nationalisme', 'autoritarisme', 'punitivisme'], causes: ['ecocide', 'classisme', 'specisme', 'colonialisme'], x: -0.75, y: -0.6 },
  { id: 'socialdemocratie', label: 'Social-démocratie', desc: 'Économie de marché régulée, redistribution, services publics et réformes progressives.',
    has: ['social_democratie', 'reformisme', 'progressisme', 'humanisme', 'universalisme', 'republicanisme', 'rationalisme'], not: ['revolution', 'libertarianisme', 'communisme', 'autoritarisme'], causes: ['classisme', 'patriarcat'], x: -0.35, y: -0.1 },
  { id: 'ecologie_reformiste', label: 'Écologie réformiste', desc: 'Transition écologique par la loi, l’innovation et l’action publique.',
    has: ['ecologisme', 'progressisme', 'reformisme', 'humanisme', 'social_democratie', 'rationalisme'], not: ['decroissance', 'revolution', 'nationalisme'], causes: ['ecocide'], x: -0.3, y: -0.2 },
  { id: 'feminisme_intersectionnel', label: 'Gauche intersectionnelle', desc: 'Lutte conjointe contre les dominations de classe, de genre, de race, de validité…',
    has: ['progressisme', 'radicalisme', 'care', 'collectivisme', 'antiautoritarisme', 'abolitionnisme_penal', 'justice_reparatrice', 'relativisme'], not: ['punitivisme', 'conservatisme', 'nationalisme', 'autoritarisme'], causes: ['patriarcat', 'racisme', 'validisme', 'sanisme', 'grossophobie', 'colonialisme', 'classisme'], x: -0.65, y: -0.55 },
  { id: 'republicanisme', label: 'Républicanisme laïque', desc: 'Intérêt général, citoyenneté, laïcité et universalisme, souvent attaché à la souveraineté nationale.',
    has: ['republicanisme', 'universalisme', 'rationalisme', 'souverainisme', 'atheisme', 'deontologie', 'progressisme'], not: ['relativisme', 'religion', 'confusionnisme', 'complotisme'], causes: [], x: -0.15, y: 0.25 },
  { id: 'social_liberalisme', label: 'Libéralisme progressiste', desc: 'Libertés individuelles, économie de marché et progrès social ; ouverture internationale.',
    has: ['liberalisme', 'progressisme', 'individualisme', 'reformisme', 'universalisme', 'cosmopolitisme', 'rationalisme', 'empirisme'], not: ['communisme', 'nationalisme', 'autoritarisme', 'decroissance', 'revolution'], causes: [], x: 0.3, y: -0.3 },
  { id: 'centrisme', label: 'Centrisme', desc: 'Compromis, modération, réformes graduelles ; méfiance envers les positions tranchées.',
    has: ['reformisme', 'liberalisme', 'republicanisme', 'scepticisme', 'empirisme', 'humanisme'], not: ['revolution', 'radicalisme', 'communisme', 'nationalisme', 'anarchisme'], causes: [], x: 0.1, y: 0 },
  { id: 'libertarianisme', label: 'Libertarianisme', desc: 'Liberté individuelle maximale, État minimal, marché libre.',
    has: ['libertarianisme', 'individualisme', 'antiautoritarisme', 'liberalisme', 'empirisme'], not: ['collectivisme', 'socialisme', 'communisme', 'social_democratie', 'autoritarisme'], causes: [], x: 0.9, y: -0.8 },
  { id: 'droite_liberale', label: 'Droite libérale-conservatrice', desc: 'Économie de marché, ordre, valeurs traditionnelles modérées, réformes prudentes.',
    has: ['conservatisme', 'liberalisme', 'republicanisme', 'individualisme', 'punitivisme', 'reformisme'], not: ['revolution', 'communisme', 'socialisme', 'abolitionnisme_penal', 'anarchisme'], causes: [], x: 0.6, y: 0.35 },
  { id: 'traditionalisme', label: 'Conservatisme traditionaliste', desc: 'Tradition, religion, famille et autorité comme piliers de l’ordre social.',
    has: ['conservatisme', 'religion', 'autoritarisme', 'punitivisme', 'deontologie', 'nationalisme', 'idealisme'], not: ['progressisme', 'revolution', 'atheisme', 'cosmopolitisme', 'abolitionnisme_penal'], causes: [], x: 0.55, y: 0.75 },
  { id: 'nationalisme', label: 'Nationalisme', desc: 'Primauté de la nation et de son identité ; frontières, souveraineté et ordre.',
    has: ['nationalisme', 'souverainisme', 'autoritarisme', 'punitivisme', 'conservatisme'], not: ['internationalisme', 'cosmopolitisme', 'universalisme', 'antiautoritarisme', 'abolitionnisme_penal'], causes: [], x: 0.4, y: 0.9 },
  { id: 'populisme_confus', label: 'Populisme confusionniste', desc: 'Rejet des élites et des institutions, mélange de thèmes de gauche et de droite, défiance envers les sources établies.',
    has: ['confusionnisme', 'complotisme', 'souverainisme', 'antiautoritarisme', 'nationalisme'], not: ['rationalisme', 'scepticisme', 'empirisme', 'internationalisme'], causes: [], x: 0, y: 0.5 },
];

/** Courants les plus proches : [{ ideology, score (0 à 1) }] */
export function closestIdeologies(values = [], causes = []) {
  const v = new Set(values);
  const sys = new Set((causes || []).map((k) => k.split('.')[0]));
  if (v.size < 2) return [];
  return IDEOLOGIES.map((I) => {
    const hit = I.has.filter((x) => v.has(x)).length;
    const clash = I.not.filter((x) => v.has(x)).length;
    const causeHit = I.causes.filter((x) => sys.has(x)).length;
    const raw = 0.45 * (hit / I.has.length) + 0.35 * (hit / v.size) + 0.2 * (I.causes.length ? causeHit / I.causes.length : 0) - 0.18 * clash;
    return { ideology: I, score: Math.max(0, Math.min(1, raw)) };
  }).filter((x) => x.score > 0.08).sort((a, b) => b.score - a.score);
}
export const ideologyById = (id) => IDEOLOGIES.find((I) => I.id === id);
/** Position moyenne sur les deux axes, pondérée par la proximité des courants */
export function axesOf(values, causes) {
  const top = closestIdeologies(values, causes).slice(0, 3);
  const sum = top.reduce((s, x) => s + x.score, 0);
  if (!sum) return null;
  return { x: top.reduce((s, t) => s + t.ideology.x * t.score, 0) / sum, y: top.reduce((s, t) => s + t.ideology.y * t.score, 0) / sum };
}

/** Phrase courte qui résume les valeurs cochées, accordée selon les pronoms */
export function politicalSummary(values = [], pronoun) {
  if (!values.length) return '';
  const groups = [...new Set(VALUES.map((x) => x.group))];
  const parts = [];
  for (const g of groups) {
    const adjs = VALUES.filter((x) => x.group === g && values.includes(x.id)).map((x) => ADJ[x.id] || x.label.toLowerCase());
    if (!adjs.length) continue;
    parts.push(`${GROUP_LEAD[g]} ${list(adjs)}`);
  }
  const t = parts.join(' ; ') + '.';
  return agree(t.charAt(0).toUpperCase() + t.slice(1), pronoun);
}
