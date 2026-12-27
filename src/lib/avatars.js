/* Ratio — avatars des personnes, dessinés avec DiceBear (styles libres : Avataaars de Pablo Stanley,
   Toon Head de Johan Melin CC BY 4.0, Lorelei de Lisa Wischofsky CC0, Micah de Micah Lanier CC BY 4.0). */
import { createAvatar } from '@dicebear/core';
import { avataaars, toonHead, lorelei, micah } from '@dicebear/collection';

export const AVATAR_STYLES = [
  { id: 'avataaars', label: 'Classique', sub: 'Le plus complet', credit: 'Avataaars, Pablo Stanley (libre d’usage)' },
  { id: 'toonHead', label: 'Toon', sub: 'Doux et arrondi', credit: 'Toon Head, Johan Melin (CC BY 4.0)' },
  { id: 'lorelei', label: 'Trait', sub: 'Élégant, en couleur', credit: 'Lorelei, Lisa Wischofsky (CC0)' },
  { id: 'micah', label: 'Pop', sub: 'Graphique', credit: 'Micah, Micah Lanier (CC BY 4.0)' },
];

/* Options de l'éditeur (style Classique) */
export const TOPS = [
  ['straight01', 'Long raide'], ['straight02', 'Long lisse'], ['straightAndStrand', 'Long, mèche'], ['longButNotTooLong', 'Mi-long'], ['bob', 'Carré'],
  ['curly', 'Bouclé long'], ['curvy', 'Ondulé'], ['bigHair', 'Volume'], ['fro', 'Afro'], ['froBand', 'Afro, bandeau'], ['dreads', 'Dreads longues'],
  ['dreads01', 'Dreads courtes'], ['dreads02', 'Dreads mi-longues'], ['frizzle', 'Frisé court'], ['frida', 'Couronne de fleurs'], ['bun', 'Chignon'],
  ['miaWallace', 'Carré frange'], ['shaggy', 'Dégradé'], ['shaggyMullet', 'Mulet'], ['shortCurly', 'Court bouclé'], ['shortFlat', 'Court plat'],
  ['shortRound', 'Court arrondi'], ['shortWaved', 'Court ondulé'], ['sides', 'Dégarni'], ['theCaesar', 'César'], ['theCaesarAndSidePart', 'César, raie'],
  ['shavedSides', 'Côtés rasés'], ['hijab', 'Hijab'], ['turban', 'Turban'], ['hat', 'Chapeau'], ['winterHat1', 'Bonnet'], ['winterHat02', 'Bonnet à pompon'],
  ['winterHat03', 'Bonnet oreilles'], ['winterHat04', 'Bonnet chat'], ['none', 'Sans cheveux'],
];
export const HATS = ['hijab', 'turban', 'hat', 'winterHat1', 'winterHat02', 'winterHat03', 'winterHat04'];
export const EYES = [['default', 'Normaux'], ['happy', 'Joyeux'], ['squint', 'Plissés'], ['side', 'De côté'], ['wink', 'Clin d’œil'], ['surprised', 'Surpris'], ['closed', 'Fermés'], ['hearts', 'Cœurs'], ['eyeRoll', 'Au ciel'], ['cry', 'Larme']];
export const BROWS = [['defaultNatural', 'Naturels'], ['flatNatural', 'Droits'], ['raisedExcitedNatural', 'Levés'], ['sadConcernedNatural', 'Inquiets'], ['angryNatural', 'Froncés'], ['upDownNatural', 'Sceptiques'], ['unibrowNatural', 'Monosourcil'], ['frownNatural', 'Sévères']];
export const MOUTHS = [['smile', 'Sourire'], ['default', 'Neutre'], ['twinkle', 'Malicieux'], ['serious', 'Sérieux'], ['tongue', 'Langue'], ['concerned', 'Inquiet'], ['disbelief', 'Sceptique'], ['sad', 'Triste'], ['grimace', 'Grimace'], ['eating', 'Gourmand']];
export const BEARDS = [['none', 'Aucune'], ['beardLight', 'Légère'], ['beardMedium', 'Moyenne'], ['beardMajestic', 'Longue'], ['moustacheFancy', 'Moustache fine'], ['moustacheMagnum', 'Grosse moustache']];
export const CLOTHES = [['collarAndSweater', 'Pull à col'], ['shirtCrewNeck', 'T-shirt'], ['shirtScoopNeck', 'Col rond large'], ['shirtVNeck', 'Col V'], ['hoodie', 'Sweat'], ['blazerAndShirt', 'Veste et chemise'], ['blazerAndSweater', 'Veste et pull'], ['overall', 'Salopette'], ['graphicShirt', 'T-shirt imprimé']];
export const GLASSES = [['none', 'Aucunes'], ['prescription01', 'Fines'], ['prescription02', 'Épaisses'], ['round', 'Rondes'], ['kurt', 'Larges'], ['wayfarers', 'Carrées'], ['sunglasses', 'Soleil'], ['eyepatch', 'Cache-œil']];
export const SKINS = ['#FFDBB4', '#EDB98A', '#D08B5B', '#AE5D29', '#614335', '#F8D25C', '#FD9841'];
export const HAIR_COLORS = ['#2C1B18', '#4A312C', '#724133', '#A55728', '#B58143', '#D6B370', '#C93305', '#ECDCBF', '#E8E1E1', '#F59797'];

const hash = (s) => { let h = 0; for (const c of String(s || '')) h = (h * 31 + c.charCodeAt(0)) | 0; return Math.abs(h); };
/** Avatar de départ, déduit du prénom et des pronoms */
export function defaultAvatar(name, pronoun) {
  const h = hash(name);
  const fem = ['straight01', 'bob', 'curly', 'bun', 'longButNotTooLong', 'miaWallace', 'curvy', 'straightAndStrand'];
  const masc = ['shortFlat', 'shortWaved', 'shortCurly', 'theCaesar', 'sides', 'shaggy', 'dreads01', 'frizzle'];
  const neutral = ['shortRound', 'shaggyMullet', 'fro', 'bob', 'shavedSides', 'curly'];
  const tops = pronoun === 'elle' ? fem : pronoun === 'il' ? masc : neutral;
  const clothesColors = ['#C9A2F0', '#7EC4EE', '#F29CB8', '#8DB051', '#F5C451', '#F08A75', '#7FD1B2', '#262E33'];
  return {
    top: tops[h % tops.length], hairColor: HAIR_COLORS[h % 7], skinColor: SKINS[(h >> 3) % 5], clothing: CLOTHES[(h >> 2) % 7][0],
    clothesColor: clothesColors[(h >> 4) % clothesColors.length], eyes: 'default', eyebrows: 'defaultNatural', mouth: 'smile',
    facialHair: 'none', facialHairColor: HAIR_COLORS[h % 7], accessories: 'none', accessoriesColor: '#262E33', hatColor: clothesColors[(h >> 5) % clothesColors.length],
  };
}
const hex = (c) => String(c || '').replace('#', '').toLowerCase();

/* ---------- Options propres à chaque style (éditables) et correspondances depuis le style Classique ---------- */
const N = (prefix, n, pad = 2, keyPrefix = 'variant') => Array.from({ length: n }, (_, i) => [`${keyPrefix}${String(i + 1).padStart(pad, '0')}`, `${prefix} ${i + 1}`]);
const NONE = ['none', 'Aucun'];
const LONG = /straight|curly|curvy|longBut|bigHair|^dreads$|dreads02|frida|miaWallace/;
export const STYLE_OPTS = {
  toonHead: {
    hair: [NONE, ['sideComed', 'Raie de côté'], ['undercut', 'Undercut'], ['spiky', 'Ébouriffé'], ['bun', 'Chignon']],
    rearHair: [NONE, ['longStraight', 'Long raide'], ['longWavy', 'Long ondulé'], ['shoulderHigh', 'Aux épaules'], ['neckHigh', 'Nuque']],
    eyes: [['happy', 'Joyeux'], ['wide', 'Grands ouverts'], ['bow', 'Fermés'], ['humble', 'Doux'], ['wink', 'Clin d’œil']],
    eyebrows: [['neutral', 'Neutres'], ['happy', 'Joyeux'], ['raised', 'Levés'], ['sad', 'Tristes'], ['angry', 'Froncés']],
    mouth: [['smile', 'Sourire'], ['laugh', 'Rire'], ['agape', 'Bouche ouverte'], ['sad', 'Triste'], ['angry', 'Fâché']],
    beard: [NONE, ['chin', 'Collier'], ['chinMoustache', 'Bouc'], ['fullBeard', 'Barbe pleine'], ['longBeard', 'Barbe longue'], ['moustacheTwirl', 'Moustache']],
    clothes: [['tShirt', 'T-shirt'], ['shirt', 'Chemise'], ['turtleNeck', 'Col roulé'], ['openJacket', 'Veste ouverte'], ['dress', 'Robe']],
  },
  lorelei: {
    hair: N('Coupe', 48), head: N('Visage', 4), eyes: N('Yeux', 24), eyebrows: N('Sourcils', 13), nose: N('Nez', 6),
    mouth: [...Array.from({ length: 18 }, (_, i) => [`happy${String(i + 1).padStart(2, '0')}`, `Sourire ${i + 1}`]), ...Array.from({ length: 9 }, (_, i) => [`sad${String(i + 1).padStart(2, '0')}`, `Triste ${i + 1}`])],
    glasses: [NONE, ...N('Lunettes', 5)], beard: [NONE, ...N('Barbe', 2)], earrings: [NONE, ...N('Boucles', 3)], freckles: [NONE, ['variant01', 'Taches de rousseur']],
  },
  micah: {
    hair: [NONE, ['full', 'Long'], ['pixie', 'Pixie'], ['dougFunny', 'Court'], ['fonze', 'Banane'], ['dannyPhantom', 'Mèche'], ['mrT', 'Crête'], ['mrClean', 'Rasé'], ['turban', 'Turban']],
    eyes: [['eyes', 'Normaux'], ['round', 'Ronds'], ['smiling', 'Souriants'], ['eyesShadow', 'Maquillés'], ['smilingShadow', 'Souriants maquillés']],
    eyebrows: [['up', 'Levés'], ['down', 'Baissés'], ['eyelashesUp', 'Cils, levés'], ['eyelashesDown', 'Cils, baissés']],
    mouth: [['smile', 'Sourire'], ['laughing', 'Rire'], ['smirk', 'En coin'], ['surprised', 'Surpris'], ['nervous', 'Nerveux'], ['pucker', 'Bisou'], ['sad', 'Triste'], ['frown', 'Moue']],
    nose: [['curve', 'Courbe'], ['pointed', 'Pointu'], ['tound', 'Rond']], ears: [['attached', 'Collées'], ['detached', 'Décollées']],
    facialHair: [NONE, ['scruff', 'Barbe de 3 jours'], ['beard', 'Barbe']], glasses: [NONE, ['round', 'Rondes'], ['square', 'Carrées']],
    earrings: [NONE, ['hoop', 'Créoles'], ['stud', 'Puces']], shirt: [['crew', 'Col rond'], ['collared', 'Col chemise'], ['open', 'Ouvert']],
  },
};
/* Valeur de départ d'une option d'un style, déduite des choix du style Classique */
function mapped(style, key, a, seed) {
  const top = a.top || '', long = LONG.test(top), beard = a.facialHair && a.facialHair !== 'none', glasses = a.accessories && a.accessories !== 'none';
  const h = Math.abs([...(top + seed)].reduce((x, c) => (x * 31 + c.charCodeAt(0)) | 0, 0));
  if (style === 'toonHead') {
    if (key === 'hair') return top === 'bun' ? 'bun' : top === 'none' || top === 'shavedSides' ? 'undercut' : /shortCurly|frizzle|fro|shaggy/.test(top) ? 'spiky' : long ? 'sideComed' : 'sideComed';
    if (key === 'rearHair') return /curly|curvy|bigHair/.test(top) ? 'longWavy' : /bob|miaWallace/.test(top) ? 'shoulderHigh' : long ? 'longStraight' : 'none';
    if (key === 'beard') return beard ? (/Majestic/.test(a.facialHair) ? 'longBeard' : /moustache/.test(a.facialHair) ? 'moustacheTwirl' : 'fullBeard') : 'none';
    if (key === 'clothes') return a.clothing === 'shirtCrewNeck' || a.clothing === 'graphicShirt' ? 'tShirt' : /blazer/.test(a.clothing) ? 'openJacket' : a.clothing === 'collarAndSweater' ? 'turtleNeck' : 'shirt';
    if (key === 'eyes') return a.eyes === 'wink' ? 'wink' : a.eyes === 'closed' ? 'bow' : 'happy';
    if (key === 'mouth') return a.mouth === 'sad' ? 'sad' : a.mouth === 'twinkle' ? 'laugh' : 'smile';
    if (key === 'eyebrows') return 'happy';
  }
  if (style === 'micah') {
    if (key === 'hair') return top === 'none' ? 'mrClean' : /hijab|turban/.test(top) ? 'turban' : /bob|miaWallace/.test(top) ? 'pixie' : long ? 'full' : /fro|shortCurly|frizzle/.test(top) ? 'fonze' : 'dougFunny';
    if (key === 'facialHair') return beard ? (/Light/.test(a.facialHair) ? 'scruff' : 'beard') : 'none';
    if (key === 'glasses') return glasses ? (/round|kurt/.test(a.accessories) ? 'round' : 'square') : 'none';
    if (key === 'mouth') return a.mouth === 'sad' ? 'sad' : 'smile';
    if (key === 'earrings') return 'none';
  }
  if (style === 'lorelei') {
    if (key === 'hair') return top === 'none' ? 'variant01' : `variant${String((h % 48) + 1).padStart(2, '0')}`;
    if (key === 'glasses') return glasses ? 'variant01' : 'none';
    if (key === 'beard') return beard ? 'variant01' : 'none';
    if (key === 'mouth') return a.mouth === 'sad' ? 'sad01' : 'happy02';
    if (key === 'earrings' || key === 'freckles') return 'none';
  }
  return STYLE_OPTS[style]?.[key]?.[0]?.[0];
}
/** Valeur effective d'une option dans un style */
export const optValue = (a, style, key, seed) => (style === 'avataaars' ? a[key] : a.s?.[style]?.[key] ?? mapped(style, key, a, seed));
/** Nouvel avatar avec une option changée dans un style */
export const withOpt = (a, style, key, val) => (style === 'avataaars' ? { ...a, [key]: val } : { ...a, s: { ...(a.s || {}), [style]: { ...(a.s?.[style] || {}), [key]: val } } });

const cache = new Map();
const opt = (val, key) => (val === 'none' ? { [key + 'Probability']: 0 } : { [key]: [val], [key + 'Probability']: 100 });
/** Image (data URI) de l'avatar d'une personne, dans le style choisi */
export function avatarUri(person, style = 'avataaars') {
  const a = { ...defaultAvatar(person?.name, person?.data?.pronoms?.v), ...(person?.avatar || {}) };
  const seed = person?.name || 'x';
  const k = style + JSON.stringify(a) + seed;
  if (cache.has(k)) return cache.get(k);
  const g = (key) => optValue(a, style, key, seed);
  let svg;
  if (style === 'toonHead') {
    const hair = g('hair'), rear = g('rearHair'), beard = g('beard');
    svg = createAvatar(toonHead, { seed, skinColor: [hex(a.skinColor)], hairColor: [hex(a.hairColor)], clothesColor: [hex(a.clothesColor)],
      ...(hair === 'none' ? { hairProbability: 0 } : { hair: [hair], hairProbability: 100 }), ...(rear === 'none' ? { rearHairProbability: 0 } : { rearHair: [rear], rearHairProbability: 100 }),
      ...(beard === 'none' ? { beardProbability: 0 } : { beard: [beard], beardProbability: 100 }), eyes: [g('eyes')], eyebrows: [g('eyebrows')], mouth: [g('mouth')], clothes: [g('clothes')] });
  } else if (style === 'lorelei') {
    svg = createAvatar(lorelei, { seed, skinColor: [hex(a.skinColor)], hairColor: [hex(a.hairColor)], hair: [g('hair')], head: [g('head')], eyes: [g('eyes')], eyebrows: [g('eyebrows')], nose: [g('nose')], mouth: [g('mouth')],
      ...opt(g('glasses'), 'glasses'), ...opt(g('beard'), 'beard'), ...opt(g('earrings'), 'earrings'), ...opt(g('freckles'), 'freckles'), glassesColor: [hex(a.accessoriesColor)] });
  } else if (style === 'micah') {
    const hair = g('hair');
    svg = createAvatar(micah, { seed, baseColor: [hex(a.skinColor)], hairColor: [hex(a.hairColor)], facialHairColor: [hex(a.hairColor)], shirtColor: [hex(a.clothesColor)],
      ...(hair === 'none' ? { hairProbability: 0 } : { hair: [hair], hairProbability: 100 }), eyes: [g('eyes')], eyebrows: [g('eyebrows')], mouth: [g('mouth')], nose: [g('nose')], ears: [g('ears')], shirt: [g('shirt')],
      ...opt(g('facialHair'), 'facialHair'), ...opt(g('glasses'), 'glasses'), ...opt(g('earrings'), 'earrings'), glassesColor: [hex(a.accessoriesColor)] });
  } else {
    const o = { topProbability: a.top === 'none' ? 0 : 100, skinColor: [hex(a.skinColor)], hairColor: [hex(a.hairColor)], clothing: [a.clothing], clothesColor: [hex(a.clothesColor)],
      eyes: [a.eyes], eyebrows: [a.eyebrows], mouth: [a.mouth], hatColor: [hex(a.hatColor)],
      facialHairProbability: a.facialHair === 'none' ? 0 : 100, accessoriesProbability: a.accessories === 'none' ? 0 : 100 };
    if (a.top !== 'none') o.top = [a.top];
    if (a.facialHair !== 'none') { o.facialHair = [a.facialHair]; o.facialHairColor = [hex(a.facialHairColor || a.hairColor)]; }
    if (a.accessories !== 'none') { o.accessories = [a.accessories]; o.accessoriesColor = [hex(a.accessoriesColor)]; }
    svg = createAvatar(avataaars, o);
  }
  const uri = svg.toDataUri();
  if (cache.size > 600) cache.clear();
  cache.set(k, uri);
  return uri;
}
/** Zone du visage dans l'image (pour les silhouettes) : viewBox à appliquer sur une image 280×280 */
export const FACE_BOX = { avataaars: '60 10 160 160', toonHead: '154 23 461 461', lorelei: '196 30 588 588', micah: '72 11 216 216' };
export const IMG_SIZE = { avataaars: 280, toonHead: 768, lorelei: 980, micah: 360 };
