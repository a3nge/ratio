/* Ratio — Outils d'autiste : synthèse de la conscience politique d'une personne (phrase courte) et courant de
   pensée le plus proche de ses valeurs cochées (et, plus légèrement, de ses luttes). */
import { VALUES } from './peopleLists.js';
import { agree } from './people.js';

/* Courants de pensée : valeurs typiques, valeurs incompatibles, luttes typiques ; position sur deux axes
   (économie : -1 gauche … +1 droite ; autorité : -1 libertaire … +1 autoritaire) */
const IDEO = (id, label, desc, has, not, causes, x, y) => ({ id, label, desc, has, not, causes, x, y });
export const IDEOLOGIES = [
  /* Gauche libertaire */
  IDEO('anarchisme', 'Communisme libertaire', 'Abolir l’État et le capitalisme au profit de l’autogestion et de la libre association.', ['anarchisme', 'antiautoritarisme', 'collectivisme', 'abolitionnisme_penal', 'internationalisme', 'revolution', 'radicalisme', 'justice_reparatrice'], ['autoritarisme', 'nationalisme', 'punitivisme', 'libertarianisme', 'liberalisme'], ['classisme', 'patriarcat', 'racisme', 'colonialisme'], -0.9, -0.95),
  IDEO('anarchosyndicalisme', 'Anarcho-syndicalisme', 'Le syndicat comme outil de lutte et d’organisation d’une société sans patrons ni État.', ['anarchisme', 'collectivisme', 'antiautoritarisme', 'revolution', 'materialisme', 'internationalisme'], ['autoritarisme', 'liberalisme', 'libertarianisme', 'nationalisme'], ['classisme'], -0.85, -0.85),
  IDEO('ecologie_sociale', 'Écologie sociale (municipalisme libertaire)', 'Démocratie directe des communes et refus de toute domination, de l’humain comme de la nature.', ['anarchisme', 'ecologisme', 'antiautoritarisme', 'collectivisme', 'radicalisme', 'decroissance', 'care'], ['autoritarisme', 'libertarianisme', 'nationalisme', 'punitivisme'], ['ecocide', 'classisme', 'specisme'], -0.7, -0.9),
  IDEO('autonomie', 'Autonomie et post-marxisme', 'Luttes autonomes hors des partis et des syndicats ; critique du travail et de l’État.', ['antiautoritarisme', 'radicalisme', 'revolution', 'materialisme', 'collectivisme', 'abolitionnisme_penal'], ['reformisme', 'autoritarisme', 'republicanisme', 'nationalisme'], ['classisme', 'sanisme', 'racisme'], -0.8, -0.75),
  /* Gauche marxiste */
  IDEO('marxisme', 'Marxisme', 'Lecture matérialiste de l’histoire par la lutte des classes ; dépassement du capitalisme vers une société sans classes.', ['communisme', 'materialisme', 'collectivisme', 'revolution', 'internationalisme', 'determinisme', 'rationalisme'], ['liberalisme', 'libertarianisme', 'idealisme', 'nationalisme', 'religion'], ['classisme', 'colonialisme'], -0.95, 0.1),
  IDEO('marxisme_leninisme', 'Marxisme-léninisme', 'Parti d’avant-garde et État socialiste centralisé pour mener la révolution.', ['communisme', 'materialisme', 'collectivisme', 'revolution', 'autoritarisme', 'determinisme'], ['liberalisme', 'libertarianisme', 'anarchisme', 'antiautoritarisme', 'religion'], ['classisme', 'colonialisme'], -0.95, 0.7),
  IDEO('trotskisme', 'Trotskisme', 'Révolution permanente et internationale, contre le capitalisme comme contre la bureaucratie.', ['communisme', 'materialisme', 'internationalisme', 'revolution', 'collectivisme', 'antiautoritarisme'], ['nationalisme', 'souverainisme', 'liberalisme', 'reformisme'], ['classisme', 'colonialisme', 'racisme'], -0.9, -0.1),
  IDEO('feminisme_materialiste', 'Féminisme matérialiste', 'Les femmes comme classe exploitée par le patriarcat : travail domestique, reproduction, corps.', ['materialisme', 'collectivisme', 'radicalisme', 'universalisme'], ['conservatisme', 'idealisme', 'religion'], ['patriarcat', 'classisme'], -0.75, -0.3),
  /* Gauche démocratique et écologiste */
  IDEO('socialisme', 'Socialisme démocratique', 'Propriété sociale des grands moyens de production, par la voie démocratique.', ['socialisme', 'collectivisme', 'progressisme', 'universalisme', 'humanisme', 'radicalisme'], ['libertarianisme', 'liberalisme', 'autoritarisme', 'nationalisme'], ['classisme', 'patriarcat', 'racisme'], -0.7, -0.2),
  IDEO('ecosocialisme', 'Écosocialisme', 'La crise écologique comme produit du capitalisme ; planification écologique et biens communs.', ['ecologisme', 'socialisme', 'collectivisme', 'materialisme', 'radicalisme', 'decroissance'], ['libertarianisme', 'liberalisme', 'nationalisme'], ['ecocide', 'classisme'], -0.8, -0.3),
  IDEO('decroissance', 'Décroissance', 'Sortir de la croissance : produire et consommer moins, autrement, pour vivre mieux.', ['decroissance', 'ecologisme', 'collectivisme', 'care', 'antiautoritarisme'], ['libertarianisme', 'liberalisme', 'nationalisme'], ['ecocide', 'specisme'], -0.6, -0.5),
  IDEO('intersectionnel', 'Gauche intersectionnelle', 'Lutte conjointe contre les dominations de classe, de genre, de race, de validité…', ['progressisme', 'radicalisme', 'care', 'collectivisme', 'antiautoritarisme', 'abolitionnisme_penal', 'justice_reparatrice'], ['punitivisme', 'conservatisme', 'nationalisme', 'autoritarisme'], ['patriarcat', 'racisme', 'validisme', 'sanisme', 'grossophobie', 'colonialisme', 'classisme'], -0.65, -0.55),
  IDEO('decolonial', 'Pensée décoloniale', 'Le racisme et les inégalités mondiales comme héritages de la colonisation ; autonomie des peuples racisés.', ['relativisme', 'radicalisme', 'internationalisme', 'progressisme'], ['nationalisme', 'universalisme', 'conservatisme'], ['racisme', 'colonialisme'], -0.6, -0.3),
  IDEO('antispecisme', 'Antispécisme politique', 'L’égalité de considération entre espèces comme projet de société.', ['universalisme', 'care', 'utilitarisme', 'ecologisme', 'radicalisme'], ['conservatisme', 'religion'], ['specisme', 'ecocide'], -0.4, -0.4),
  IDEO('populisme_gauche', 'Populisme de gauche', 'Le peuple contre les élites : souveraineté populaire, rupture avec les traités, redistribution.', ['souverainisme', 'collectivisme', 'radicalisme', 'socialisme', 'antiautoritarisme'], ['liberalisme', 'libertarianisme', 'cosmopolitisme'], ['classisme'], -0.6, 0.1),
  IDEO('socialdemocratie', 'Social-démocratie', 'Économie de marché régulée, redistribution, services publics et réformes progressives.', ['social_democratie', 'reformisme', 'progressisme', 'humanisme', 'universalisme', 'rationalisme'], ['revolution', 'libertarianisme', 'communisme', 'autoritarisme'], ['classisme', 'patriarcat'], -0.35, -0.1),
  IDEO('ecologie_reformiste', 'Écologie réformiste', 'Transition écologique par la loi, l’innovation et l’action publique.', ['ecologisme', 'progressisme', 'reformisme', 'humanisme', 'social_democratie', 'rationalisme'], ['decroissance', 'revolution', 'nationalisme'], ['ecocide'], -0.3, -0.2),
  IDEO('gauche_republicaine', 'Gauche républicaine', 'Égalité sociale, laïcité stricte, universalisme et souveraineté de la nation républicaine.', ['republicanisme', 'universalisme', 'socialisme', 'souverainisme', 'rationalisme', 'atheisme'], ['relativisme', 'religion', 'libertarianisme', 'nationalisme'], ['classisme'], -0.45, 0.25),
  /* Centre */
  IDEO('social_liberalisme', 'Libéralisme progressiste', 'Libertés individuelles, économie de marché et progrès social ; ouverture internationale.', ['liberalisme', 'progressisme', 'individualisme', 'reformisme', 'universalisme', 'cosmopolitisme', 'rationalisme'], ['communisme', 'nationalisme', 'autoritarisme', 'decroissance', 'revolution'], [], 0.3, -0.3),
  IDEO('centrisme', 'Centrisme', 'Compromis, modération, réformes graduelles ; méfiance envers les positions tranchées.', ['reformisme', 'liberalisme', 'republicanisme', 'scepticisme', 'empirisme', 'humanisme'], ['revolution', 'radicalisme', 'communisme', 'nationalisme', 'anarchisme'], [], 0.1, 0),
  IDEO('democratie_chretienne', 'Démocratie chrétienne', 'Humanisme chrétien, solidarité, famille et économie sociale de marché.', ['religion', 'humanisme', 'care', 'conservatisme', 'reformisme', 'deontologie'], ['atheisme', 'revolution', 'nihilisme', 'libertarianisme'], [], 0.2, 0.3),
  IDEO('technocratie', 'Rationalisme technocratique', 'Gouverner par l’expertise, les données et l’efficacité, au-delà des clivages.', ['rationalisme', 'empirisme', 'utilitarisme', 'liberalisme', 'scepticisme'], ['complotisme', 'confusionnisme', 'religion', 'revolution'], [], 0.25, 0.2),
  IDEO('altruisme_efficace', 'Altruisme efficace', 'Faire le plus de bien possible en s’appuyant sur les preuves et le raisonnement.', ['utilitarisme', 'rationalisme', 'universalisme', 'empirisme', 'cosmopolitisme'], ['nationalisme', 'complotisme', 'relativisme'], ['specisme'], 0, -0.1),
  /* Droite */
  IDEO('liberalisme_classique', 'Libéralisme classique', 'État de droit limité, propriété, marché libre et libertés individuelles.', ['liberalisme', 'individualisme', 'empirisme', 'republicanisme', 'antiautoritarisme'], ['collectivisme', 'communisme', 'socialisme', 'autoritarisme'], [], 0.65, -0.4),
  IDEO('libertarianisme', 'Libertarianisme', 'Liberté individuelle maximale, État minimal, marché libre.', ['libertarianisme', 'individualisme', 'antiautoritarisme', 'liberalisme'], ['collectivisme', 'socialisme', 'communisme', 'social_democratie', 'autoritarisme'], [], 0.9, -0.8),
  IDEO('anarchocapitalisme', 'Anarcho-capitalisme', 'Suppression de l’État : tout, y compris la justice et la sécurité, confié au marché.', ['libertarianisme', 'anarchisme', 'individualisme', 'antiautoritarisme'], ['collectivisme', 'socialisme', 'communisme', 'autoritarisme', 'republicanisme'], [], 1, -1),
  IDEO('droite_liberale', 'Droite libérale-conservatrice', 'Économie de marché, ordre, valeurs traditionnelles modérées, réformes prudentes.', ['conservatisme', 'liberalisme', 'republicanisme', 'individualisme', 'punitivisme', 'reformisme'], ['revolution', 'communisme', 'socialisme', 'abolitionnisme_penal', 'anarchisme'], [], 0.6, 0.35),
  IDEO('gaullisme', 'Gaullisme et souverainisme de droite', 'Indépendance nationale, État fort, rassemblement au-delà des partis.', ['souverainisme', 'republicanisme', 'conservatisme', 'autoritarisme', 'nationalisme'], ['internationalisme', 'cosmopolitisme', 'anarchisme', 'libertarianisme'], [], 0.35, 0.55),
  IDEO('traditionalisme', 'Conservatisme traditionaliste', 'Tradition, religion, famille et autorité comme piliers de l’ordre social.', ['conservatisme', 'religion', 'autoritarisme', 'punitivisme', 'deontologie', 'idealisme'], ['progressisme', 'revolution', 'atheisme', 'cosmopolitisme', 'abolitionnisme_penal'], [], 0.55, 0.75),
  IDEO('nationalisme', 'Nationalisme', 'Primauté de la nation et de son identité ; frontières, souveraineté et ordre.', ['nationalisme', 'souverainisme', 'autoritarisme', 'punitivisme', 'conservatisme'], ['internationalisme', 'cosmopolitisme', 'universalisme', 'antiautoritarisme', 'abolitionnisme_penal'], [], 0.4, 0.9),
  IDEO('identitaire', 'Nationalisme identitaire', 'Défense d’une identité culturelle ou ethnique jugée menacée ; rejet de l’immigration.', ['nationalisme', 'conservatisme', 'autoritarisme', 'relativisme', 'idealisme'], ['universalisme', 'internationalisme', 'cosmopolitisme', 'progressisme'], [], 0.5, 0.95),
  /* Transversaux */
  IDEO('populisme_confus', 'Populisme confusionniste', 'Rejet des élites et des institutions, mélange de thèmes de gauche et de droite, défiance envers les sources établies.', ['confusionnisme', 'complotisme', 'souverainisme', 'antiautoritarisme', 'nationalisme'], ['rationalisme', 'scepticisme', 'empirisme', 'internationalisme'], [], 0, 0.5),
  IDEO('desengagement', 'Scepticisme apolitique', 'Méfiance envers toutes les idéologies ; peu d’adhésion à un projet collectif.', ['scepticisme', 'nihilisme', 'individualisme', 'relativisme'], ['radicalisme', 'revolution', 'collectivisme'], [], 0.2, -0.1),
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

/* ---------- Synthèse en phrases naturelles ---------- */
const LENS = { materialisme: 'lit le monde à travers ses conditions matérielles', idealisme: 'pense que les idées façonnent le monde', rationalisme: 'se fie à la raison et à la démarche scientifique',
  empirisme: 'ne tient pour vrai que ce que les faits confirment', determinisme: 'explique les comportements par leurs causes plutôt que par le libre arbitre', existentialisme: 'pense que chacun se définit par ses choix',
  nihilisme: 'doute qu’il existe un sens ou des valeurs objectives', relativisme: 'juge que les valeurs dépendent des cultures', universalisme: 'croit en des droits valables pour tous',
  humanisme: 'place la dignité humaine au centre de tout', utilitarisme: 'juge les actes à leurs conséquences pour le plus grand nombre', deontologie: 'tient à des principes qu’on ne transgresse pas',
  care: 'accorde une grande place au soin des autres', stoicisme: 'cherche la sérénité face à ce qui ne dépend pas de soi' };
const GOAL = { progressisme: 'plus juste et plus libre', conservatisme: 'fidèle à ses traditions', individualisme: 'qui laisse chacun libre de ses choix', collectivisme: 'solidaire et tournée vers le bien commun',
  liberalisme: 'de libre marché, garante des libertés individuelles', libertarianisme: 'avec le moins d’État possible', social_democratie: 'où le marché est encadré et les services publics forts',
  socialisme: 'où les grands moyens de production sont mis en commun', communisme: 'sans classes sociales', anarchisme: 'sans État ni hiérarchie', ecologisme: 'qui respecte les limites du vivant', decroissance: 'qui produit et consomme moins' };
const MODE = { reformisme: 'par des réformes progressives', radicalisme: 'en s’attaquant aux causes profondes', revolution: 'par une rupture avec le système actuel' };
const POWER = { antiautoritarisme: 'se méfie de l’autorité imposée', autoritarisme: 'valorise l’ordre et un pouvoir fort', punitivisme: 'pense que les fautes doivent être fermement sanctionnées',
  abolitionnisme_penal: 'voudrait remplacer la prison par la prévention et la réparation', justice_reparatrice: 'préfère réparer les torts plutôt que punir', republicanisme: 'tient à l’intérêt général et à la laïcité',
  nationalisme: 'est attaché·e avant tout à sa nation', souverainisme: 'veut que les grandes décisions restent nationales', internationalisme: 'pense la solidarité au-delà des frontières', cosmopolitisme: 'se sent citoyen·ne du monde' };
const TRUTH = { confusionnisme: 'mêle volontiers des idées venues de camps opposés', complotisme: 'voit souvent des complots derrière les événements', scepticisme: 'ne tranche qu’avec des preuves solides' };
const BELIEF = { spiritualite: 'Attentif·ve à sa vie spirituelle', religion: 'Croyant·e pratiquant·e', agnosticisme: 'Agnostique', atheisme: 'Athée' };
const FEM = new Set(['ecologie_sociale', 'decroissance', 'intersectionnel', 'decolonial', 'socialdemocratie', 'gauche_republicaine', 'democratie_chretienne', 'droite_liberale', 'autonomie', 'ecologie_reformiste']);
/** « du marxisme », « de la décroissance », « de l’écosocialisme » */
export const deOf = (I) => { const l = I.label.charAt(0).toLowerCase() + I.label.slice(1); return /^[aeéèêiîoôuh]/i.test(l) ? `de l’${l}` : FEM.has(I.id) ? `de la ${l}` : `du ${l}`; };
const join = (xs) => (xs.length <= 1 ? xs[0] || '' : xs.some((x) => x.includes(' et ')) ? `${xs.slice(0, -1).join(', ')}, et ${xs.at(-1)}` : `${xs.slice(0, -1).join(', ')} et ${xs.at(-1)}`);
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
/** Quelques phrases fluides qui résument les valeurs cochées, accordées selon les pronoms */
export function politicalSummary(values = [], pronoun, name = '', causes = []) {
  if (!values.length) return '';
  const pick = (dict) => values.filter((x) => dict[x]).map((x) => dict[x]);
  const pr = pronoun === 'elle' ? 'elle' : pronoun === 'il' ? 'il' : pronoun === 'iel' ? 'iel' : null;
  const subj = (first) => (first && name ? name : pr || 'cette personne');
  const out = [];
  let first = true;
  const lens = pick(LENS);
  if (lens.length) { out.push(`${cap(subj(first))} ${join(lens.slice(0, 3))}.`); first = false; if (lens.length > 3) out.push(`${cap(subj(false))} ${join(lens.slice(3))}.`); }
  const goals = pick(GOAL), mode = pick(MODE);
  if (goals.length) { out.push(`${cap(subj(first))} souhaite une société ${join(goals.slice(0, 3))}${mode.length ? `, à construire ${join(mode)}` : ''}.`); first = false; if (goals.length > 3) out.push(`Plus largement, une société ${join(goals.slice(3))}.`); }
  else if (mode.length) { out.push(`${cap(subj(first))} veut changer les choses ${join(mode)}.`); first = false; }
  const power = pick(POWER);
  if (power.length) { out.push(`${cap(subj(first))} ${join(power.slice(0, 3))}.`); first = false; if (power.length > 3) out.push(`${cap(subj(false))} ${join(power.slice(3))}.`); }
  const truth = pick(TRUTH), belief = pick(BELIEF);
  if (belief.length || truth.length) {
    if (belief.length && truth.length) out.push(`${join(belief)}, ${subj(first)} ${join(truth)}.`);
    else if (belief.length) out.push(`${cap(subj(first))} se dit ${join(belief).toLowerCase()}.`);
    else out.push(`${cap(subj(first))} ${join(truth)}.`);
  }
  return agree(out.join(' '), pr || 'iel');
}
