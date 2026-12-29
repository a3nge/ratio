/* Ratio — Outils d'autiste : MBTI selon le modèle à 8 fonctions de John Beebe, et ennéagramme (types, ailes,
   27 sous-types selon Claudio Naranjo et Beatrice Chestnut). Textes rédigés pour Ratio à partir de ces sources :
   C. G. Jung, Types psychologiques (1921) ; J. Beebe, Energies and Patterns in Psychological Type (2016) ;
   Wikisocion ; C. Naranjo, Character and Neurosis (1994) ; B. Chestnut, The Complete Enneagram (2013) ;
   D. Riso et R. Hudson, The Wisdom of the Enneagram (1999). */

export const MBTI_TYPES = ['INTJ', 'INTP', 'ENTJ', 'ENTP', 'INFJ', 'INFP', 'ENFJ', 'ENFP', 'ISTJ', 'ISFJ', 'ESTJ', 'ESFJ', 'ISTP', 'ISFP', 'ESTP', 'ESFP'];
export const isMbti = (t) => MBTI_TYPES.includes(String(t || '').toUpperCase());

const flip = { e: 'i', i: 'e' };
const opp = { N: 'S', S: 'N', T: 'F', F: 'T' };
/** Les 8 fonctions d'un type, dans l'ordre des rôles de Beebe : ['Ni', 'Fe', 'Ti', 'Se', 'Ne', 'Fi', 'Te', 'Si'] */
export function stackOf(type) {
  const t = String(type || '').toUpperCase();
  if (!isMbti(t)) return [];
  const [ei, sn, tf, jp] = t;
  const perc = sn, judg = tf;
  const ext = jp === 'J' ? judg : perc, intr = jp === 'J' ? perc : judg;
  const dom = ei === 'E' ? ext + 'e' : intr + 'i';
  const aux = ei === 'E' ? intr + 'i' : ext + 'e';
  const tert = opp[aux[0]] + dom[1];
  const inf = opp[dom[0]] + flip[dom[1]];
  const four = [dom, aux, tert, inf];
  return [...four, ...four.map((f) => f[0] + flip[f[1]])];
}
export const FN_COLORS = { Ni: '#C9A2F0', Ne: '#E0B3F5', Si: '#E8D07A', Se: '#F5C451', Ti: '#7EC4EE', Te: '#9FD3E8', Fi: '#F5A3BD', Fe: '#F29CB8' };

/* ---------- Les 8 positions du modèle à 8 fonctions (Beebe) ----------
   name : nom de la position ; short : abréviation ; beebe : archétype correspondant chez Beebe */
export const ROLES = [
  { n: 1, id: 'dom', name: 'Dominante', short: 'dom', beebe: 'Héros', pos: 'fonction dominante', shadow: false,
    text: 'La fonction la plus développée, celle que la personne utilise sans y penser et à laquelle {pr} s’identifie. C’est par elle qu’{pr} aborde d’abord toute situation, avec assurance. Revers : {pr} peut l’utiliser en excès, ou mépriser les manières de faire qui ne passent pas par elle.',
    signs: ['Ce qu’{pr} fait spontanément quand rien ne {la} contraint', 'Ce dont {pr} tire fierté ou reconnaissance', '{Pr} s’y épuise rarement'] },
  { n: 2, id: 'aux', name: 'Auxiliaire', short: 'aux', beebe: 'Parent', pos: 'fonction auxiliaire', shadow: false,
    text: 'La fonction mise au service des autres : c’est avec elle que la personne aide, conseille, protège, prend des responsabilités. Elle équilibre la dominante (si la dominante perçoit, l’auxiliaire juge, et inversement). Revers : elle peut devenir paternaliste ou étouffante.',
    signs: ['Ce qu’{pr} fait pour soutenir quelqu’un', 'Le registre de ses conseils', '{Pr} s’en sert avec sérieux et sens du devoir'] },
  { n: 3, id: 'ter', name: 'Tertiaire', short: 'ter', beebe: 'Enfant éternel', pos: 'fonction tertiaire', shadow: false,
    text: 'Une fonction ludique, inventive, attachante mais peu fiable sous pression. La personne s’y amuse et s’y sent légère, mais la défend avec susceptibilité quand on la critique. C’est souvent par elle qu’{pr} se relâche et se ressource.',
    signs: ['Ce qu’{pr} fait pour s’amuser, avec maladresse charmante', 'Une vexation inattendue quand on se moque de ce domaine', 'Des élans irréguliers'] },
  { n: 4, id: 'inf', name: 'Inférieure', short: 'inf', beebe: 'Anima / Animus', pos: 'fonction inférieure', shadow: false,
    text: 'La fonction la plus faible des quatre conscientes, point de vulnérabilité et d’aspiration. Sous stress fort, la personne bascule dedans de façon caricaturale (le « grip ») : {pr} n’est plus {ton}-même. C’est aussi ce qui l’attire chez les autres, et une porte vers sa maturité.',
    signs: ['Ce qui {la} met en échec sous la fatigue', 'Une réaction disproportionnée, inhabituelle chez {ton}', 'Une fascination pour les gens qui ont cette fonction en dominante'] },
  { n: 5, id: 'opp', name: 'Opposante', short: 'opp', beebe: 'Opposant', pos: 'ombre de la dominante', shadow: true,
    text: 'La fonction dominante avec l’attitude inverse. La personne s’en sert pour résister, argumenter, se défendre : de façon têtue, parfois sournoise. {Pr} se heurte souvent aux gens qui ont cette fonction en dominante, sur le terrain même où {pr} se sent fort·e.',
    signs: ['Des disputes répétées avec un même genre de personnes', 'Une obstination soudaine, défensive', '{Pr} fait la même chose que sa dominante, mais « contre »'] },
  { n: 6, id: 'crit', name: 'Critique', short: 'crit', beebe: 'Senex / Sorcière', pos: 'ombre de l’auxiliaire', shadow: true,
    text: 'Une fonction froide, dévalorisante, qui juge et rabaisse, tournée vers les autres ou vers soi. Elle limite et pose des interdits. Avec la maturité, elle peut devenir une forme de sagesse ou de discernement.',
    signs: ['Des critiques sèches, parfois blessantes, dans ce domaine', 'Une autocritique sévère', 'Un rejet catégorique de certaines façons de faire'] },
  { n: 7, id: 'blind', name: 'Blind', short: 'blind', beebe: 'Trickster', pos: 'ombre de la tertiaire', shadow: true,
    text: 'L’angle mort : la personne y trompe et s’y trompe. {Pr} crée des malentendus, des pièges, des doubles contraintes, ou s’y fait piéger, sans le voir. Paradoxes, mauvaise foi, ruses. Bien vécue, elle devient humour et capacité à déjouer les impasses.',
    signs: ['Des malentendus qui se répètent dans ce domaine', '{Pr} se sent manipulé·e, ou manipule sans le voir', 'Des retournements surprenants'] },
  { n: 8, id: 'demon', name: 'Démon', short: 'démon', beebe: 'Démon', pos: 'ombre de l’inférieure', shadow: true,
    text: 'La fonction la plus inconsciente et la plus redoutée. Sous un stress extrême, elle peut surgir de façon destructrice, honteuse, incontrôlable : la personne « ne se reconnaît plus ». Selon Beebe, c’est aussi elle qui peut transformer en profondeur.',
    signs: ['Des épisodes rares et violents qui {la} laissent honteux·se', 'Un domaine qu’{pr} évite complètement', 'Un malaise net face aux gens qui l’ont en dominante'] },
];
/** « fonction dominante (dom) », « fonction critique »… */
export const roleFull = (i) => `fonction ${ROLES[i].name.toLowerCase()}${i < 4 ? ` (${ROLES[i].short})` : ''}`;

/* ---------- Les 8 fonctions ---------- */
export const FUNCTIONS = {
  Ni: { name: 'Intuition introvertie',
    what: 'Une perception tournée vers les images et les significations intérieures. Les impressions se condensent en une seule lecture de ce qui est en train de se passer ou de ce qui va arriver, souvent d’un coup, sans pouvoir retracer le chemin.',
    signs: ['Converge vers une seule interprétation et la défend avec assurance (« je le voyais venir »)', 'Silences longs puis réponse très synthétique', 'Parle en symboles, en métaphores, en trajectoires', 'Peu à l’aise pour envisager plusieurs scénarios à la fois'],
    fakes: ['La rumination anxieuse (anticiper le pire n’est pas du Ni)', 'Les intérêts restreints de l’autisme (une fixation n’est pas une vision)', 'La rêverie dissociative'] },
  Ne: { name: 'Intuition extravertie',
    what: 'Une perception qui voit les possibles dans le monde extérieur : chaque objet, idée ou personne ouvre des pistes, des liens, des « et si… ». Elle diverge, ramifie, cherche le potentiel inexploité.',
    signs: ['Embranchements à voix haute (« ou alors… », « ça me fait penser à… »)', 'Les alternatives l’enthousiasment au lieu de la gêner', 'Commence beaucoup de projets, se lasse une fois le potentiel compris', 'Joue avec les idées, retourne les arguments pour voir'],
    fakes: ['Le TDAH (la dispersion d’attention n’est pas forcément du Ne)', 'L’hypomanie', 'La sociabilité bavarde'] },
  Si: { name: 'Sensation introvertie',
    what: 'Une perception qui compare le présent à un vécu intérieur précis : souvenirs, sensations corporelles, impressions déjà ressenties. Le réel est filtré par ce qu’il évoque personnellement.',
    signs: ['Compare au précédent (« la dernière fois que… », « chez moi on faisait… »)', 'Décrit finement ses sensations internes (fatigue, faim, inconfort)', 'Attachement aux habitudes, aux rituels, aux objets chargés de souvenirs', 'Mémoire détaillée et personnelle des événements'],
    fakes: ['Le besoin de routine de l’autisme (sécurité, pas forcément Si)', 'La nostalgie passagère', 'La prudence liée à l’anxiété'] },
  Se: { name: 'Sensation extravertie',
    what: 'Une perception immergée dans le présent concret : ce qui se voit, s’entend, se touche ici et maintenant. Réactions rapides, sens de l’opportunité, goût de l’intensité sensorielle et de l’action.',
    signs: ['Remarque les détails concrets qui changent (une coiffure, un bruit, un mouvement)', 'Agit vite, improvise, s’adapte au terrain', 'Cherche l’intensité : sport, vitesse, sensations fortes, esthétique', 'S’ennuie dans l’abstrait sans application concrète'],
    fakes: ['L’impulsivité du TDAH', 'La recherche sensorielle de l’autisme (un besoin, pas une orientation)', 'La simple sportivité'] },
  Ti: { name: 'Pensée introvertie',
    what: 'Un jugement qui cherche la cohérence logique interne : définir, classer, comprendre comment les choses tiennent ensemble selon ses propres principes, indépendamment de ce qui est admis.',
    signs: ['Redéfinit les termes avant de débattre (« qu’est-ce que tu entends par… ? »)', 'Rejette l’argument d’autorité, veut comprendre par lui-même', 'Repère les incohérences, les exceptions, les failles de raisonnement', 'Précision du vocabulaire, goût des distinctions fines'],
    fakes: ['Le style de pensée littéral et systématique de l’autisme', 'La rigueur apprise (école, métier scientifique)', 'La froideur défensive'] },
  Te: { name: 'Pensée extravertie',
    what: 'Un jugement qui organise le monde extérieur selon des critères objectifs et mesurables : efficacité, résultats, faits, méthodes éprouvées. Ce qui compte, c’est que ça marche.',
    signs: ['S’appuie sur des faits, des chiffres, des sources (« ça a été mesuré »)', 'Planifie, délègue, structure, fixe des objectifs', 'Tranche vite, quitte à corriger ensuite', 'Peu d’intérêt pour la beauté d’un raisonnement s’il ne débouche sur rien'],
    fakes: ['Le perfectionnisme anxieux', 'L’autoritarisme', 'Les habitudes d’organisation apprises au travail'] },
  Fi: { name: 'Sentiment introverti',
    what: 'Un jugement fondé sur des valeurs personnelles profondes : ce qui est juste, authentique, en accord avec soi. Il évalue de l’intérieur, souvent sans l’exprimer, et ne transige pas sur l’essentiel.',
    signs: ['« Ça ne me correspond pas » plutôt que « ça ne se fait pas »', 'Résistance tranquille mais inflexible quand une valeur est touchée', 'Émotions intenses mais peu montrées, ou montrées par écrit, en art', 'Méfiance envers les émotions affichées ou « sur commande »'],
    fakes: ['L’alexithymie (difficulté à nommer ses émotions)', 'Le repli dépressif', 'Le sens de la justice très marqué de beaucoup d’autistes'] },
  Fe: { name: 'Sentiment extraverti',
    what: 'Un jugement tourné vers les valeurs partagées et l’état émotionnel du groupe : harmonie, codes, ce que ressentent les autres. Il ajuste son expression pour créer du lien et réguler l’ambiance.',
    signs: ['Lit et nomme ce que ressentent les autres (« tu as l’air contrarié »)', 'Adapte son ton et ses mots à la personne en face', 'Exprime ses émotions ouvertement, attend la réciprocité', 'Mal à l’aise quand une tension n’est pas résolue'],
    fakes: ['Le masquage social appris (camouflage autistique)', 'La politesse par éducation', 'La peur du conflit liée à un trauma'] },
};
/** Description d'une fonction dans un rôle */
export const fnInRole = (fn, roleIndex) => ({ fn, ...FUNCTIONS[fn], role: ROLES[roleIndex] });

/* ---------- Ennéagramme ---------- */
export const INSTINCTS = { sp: 'Conservation (sp)', so: 'Social (so)', sx: 'Sexuel, un à un (sx)' };
export const INSTINCT_TEXT = {
  sp: 'Tourné vers la sécurité matérielle, le corps, le confort, les ressources.',
  so: 'Tourné vers la place dans le groupe, l’appartenance, la reconnaissance.',
  sx: 'Tourné vers l’intensité des liens à deux, l’attraction, la fusion.',
};
export const STACKS = ['sp/so/sx', 'sp/sx/so', 'so/sp/sx', 'so/sx/sp', 'sx/sp/so', 'sx/so/sp'];

export const ENNEA = {
  1: { name: 'Le Perfectionniste', center: 'Instinct', passion: 'Colère (refoulée)', fixation: 'Ressentiment',
    core: 'Cherche à être bon, juste, irréprochable ; une critique intérieure constante compare ce qui est à ce qui devrait être.',
    fear: 'Être mauvais, corrompu, dans l’erreur.',
    sub: {
      sp: { name: 'Inquiétude', text: 'Le plus perfectionniste : se soucie de tout faire bien pour être en sécurité, contrôle les détails, anxieux, chaleureux. La colère est la plus refoulée.' },
      so: { name: 'Inadaptabilité', text: 'Se veut un modèle : rigide sur les règles et la bonne manière de faire, ton de professeur, froideur intellectuelle. Montre l’exemple plutôt que de se fâcher.' },
      sx: { name: 'Zèle', countertype: true, text: 'La colère s’exprime, impulsive. Veut réformer les autres, surtout ses proches ; sent qu’il a le droit d’exiger parce qu’il a raison.' },
    } },
  2: { name: 'L’Altruiste', center: 'Cœur', passion: 'Orgueil', fixation: 'Flatterie',
    core: 'Cherche à être aimé en étant indispensable ; repère les besoins des autres et y répond, en niant souvent les siens.',
    fear: 'Ne pas être aimé ni désiré.',
    sub: {
      sp: { name: 'Privilège', countertype: true, text: 'Plus enfantin, plus réservé, veut être choyé et prioritaire comme un enfant. Séduit par le charme, se méfie de l’engagement, peur du rejet.' },
      so: { name: 'Ambition', text: 'Le leader séducteur : aide pour gagner de l’influence, se veut puissant et reconnu, donne pour recevoir. Le plus « adulte » et stratège des Deux.' },
      sx: { name: 'Séduction / Agression', text: 'Séduit une personne en particulier, avec intensité ; donne tout pour être l’élu, peut devenir exigeant ou agressif si on lui résiste.' },
    } },
  3: { name: 'Le Battant', center: 'Cœur', passion: 'Vanité', fixation: 'Tromperie',
    core: 'Cherche à réussir et à être admiré ; s’adapte à l’image qui marche, quitte à perdre le contact avec ce qu’il ressent.',
    fear: 'Être sans valeur, un échec.',
    sub: {
      sp: { name: 'Sécurité', countertype: true, text: 'Ne veut pas paraître vaniteux, travaille dur et en silence pour être « vraiment » bon. Autonome, efficace, la valeur passe par le travail.' },
      so: { name: 'Prestige', text: 'Le plus visible : statut, réussite affichée, sait se vendre et occuper la scène. Veut gagner et être reconnu par le groupe.' },
      sx: { name: 'Charisme', text: 'Réussit pour et par ses proches : se rend attirant, met son énergie au service de quelqu’un. Plus doux, moins compétitif en apparence.' },
    } },
  4: { name: 'L’Individualiste', center: 'Cœur', passion: 'Envie', fixation: 'Mélancolie',
    core: 'Cherche son identité et l’authenticité ; ressent vivement ce qui manque, se compare, se sent différent.',
    fear: 'N’avoir ni identité ni importance.',
    sub: {
      sp: { name: 'Ténacité', countertype: true, text: 'Souffre en silence, endure sans se plaindre, se montre fort et autonome. L’envie devient effort pour obtenir ce qui manque.' },
      so: { name: 'Honte', text: 'Le plus mélancolique : se compare et se sent en défaut, exprime sa souffrance pour être compris, sensible au regard du groupe.' },
      sx: { name: 'Compétition', text: 'L’envie se tourne vers l’extérieur : rivalité, exigence, intensité. Se met en colère plutôt que de se plaindre, veut être à la hauteur de ceux qu’il envie.' },
    } },
  5: { name: 'L’Observateur', center: 'Tête', passion: 'Avarice (rétention)', fixation: 'Rétention',
    core: 'Cherche à comprendre et à préserver ses ressources ; se retire pour observer, limite ce qu’on peut lui demander.',
    fear: 'Être envahi, incompétent, vidé.',
    sub: {
      sp: { name: 'Château', text: 'Le plus retiré : besoin d’un refuge et de limites nettes, minimise ses besoins pour ne dépendre de personne. Contrôle l’accès à son espace et à son temps.' },
      so: { name: 'Totems', text: 'Se lie aux autres par le savoir : experts, communautés d’initiés, idéaux. Cherche le sens et la connaissance ultime plus que l’émotion.' },
      sx: { name: 'Confiance', countertype: true, text: 'Plus romantique et émotif, cherche une relation idéale de confiance absolue où tout partager. Exigeant envers ce lien rare.' },
    } },
  6: { name: 'Le Loyal', center: 'Tête', passion: 'Peur', fixation: 'Doute',
    core: 'Cherche la sécurité et des appuis fiables ; anticipe les dangers, doute, teste la loyauté des autres et la sienne.',
    fear: 'Être sans soutien ni repères.',
    sub: {
      sp: { name: 'Chaleur', text: 'Le plus ouvertement peureux : cherche la protection par la chaleur et les alliances, évite le conflit, hésite. Amical pour être en sécurité.' },
      so: { name: 'Devoir', text: 'Se rassure par les règles, la logique, l’autorité claire : fiable, précis, consciencieux. La peur est contenue par le cadre.' },
      sx: { name: 'Force / Beauté', countertype: true, text: 'Contre-phobique : affronte la peur en attaquant, en prenant des risques, en se montrant fort ou attirant. Rebelle, intimidant.' },
    } },
  7: { name: 'L’Épicurien', center: 'Tête', passion: 'Gourmandise', fixation: 'Planification',
    core: 'Cherche le plaisir, la liberté et les possibles ; fuit la souffrance et l’ennui en multipliant les projets.',
    fear: 'Être privé, coincé dans la douleur.',
    sub: {
      sp: { name: 'Gardiens du château', text: 'Pragmatique : crée un réseau, une « famille » de proches et d’opportunités pour ne manquer de rien. Bon négociateur, opportuniste.' },
      so: { name: 'Sacrifice', countertype: true, text: 'Renonce à ses propres plaisirs pour servir le groupe ou un idéal, veut paraître désintéressé. La gourmandise devient « pureté ».' },
      sx: { name: 'Fascination', text: 'Rêveur et idéaliste : enthousiasme pour l’imaginaire, la nouveauté, le lien passionné. Voit le monde plus beau qu’il n’est.' },
    } },
  8: { name: 'Le Chef', center: 'Instinct', passion: 'Luxure (excès)', fixation: 'Vengeance',
    core: 'Cherche à être fort et à contrôler son destin ; protège, affronte, refuse la vulnérabilité.',
    fear: 'Être contrôlé, blessé, à la merci des autres.',
    sub: {
      sp: { name: 'Satisfaction', text: 'Veut obtenir ce dont il a besoin, tout de suite : pragmatique, territorial, peu bavard. Le plus direct dans la satisfaction de ses besoins.' },
      so: { name: 'Solidarité', countertype: true, text: 'Protecteur, loyal, met sa force au service des faibles et du groupe. Plus chaleureux, l’agressivité est tournée vers les injustices.' },
      sx: { name: 'Possession', text: 'Le plus intense et rebelle : veut posséder l’attention et l’influence, provoque, charismatique, captivant. Contrôle ses proches.' },
    } },
  9: { name: 'Le Médiateur', center: 'Instinct', passion: 'Paresse (oubli de soi)', fixation: 'Indolence',
    core: 'Cherche la paix et l’harmonie ; se fond dans les autres et ses habitudes au point d’oublier ses propres priorités.',
    fear: 'Le conflit, la séparation.',
    sub: {
      sp: { name: 'Appétit', text: 'Se fond dans le confort : routines, nourriture, activités rassurantes. Pratique, de bonne humeur, têtu. L’oubli de soi passe par les plaisirs simples.' },
      so: { name: 'Participation', countertype: true, text: 'Très actif, se dépense pour le groupe, joue les médiateurs et travaille beaucoup, au prix de ses propres besoins. Paraît tout sauf paresseux.' },
      sx: { name: 'Fusion', text: 'Se fond dans une personne : adopte ses goûts, ses idées, son rythme, au point de ne plus savoir ce qu’il veut lui-même.' },
    } },
};
export const wingsOf = (t) => [t === 1 ? 9 : t - 1, t === 9 ? 1 : t + 1];
export const WING_TEXT = (t, w) => `${t}w${w} : ${ENNEA[t].name} teinté du ${ENNEA[w].name.replace(/^L[’e] ?/, '').toLowerCase()} (${w}).`;
export function enneaLabel(v) {
  if (!v?.type) return '';
  return `${v.type}${v.wing ? 'w' + v.wing : ''}${v.sub ? ' ' + v.sub : ''}`;
}
