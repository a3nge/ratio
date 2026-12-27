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

const cache = new Map();
/** Image (data URI) de l'avatar d'une personne, dans le style choisi */
export function avatarUri(person, style = 'avataaars') {
  const a = { ...defaultAvatar(person?.name, person?.data?.pronoms?.v), ...(person?.avatar || {}) };
  const k = style + JSON.stringify(a) + (person?.name || '');
  if (cache.has(k)) return cache.get(k);
  let svg;
  if (style === 'toonHead') {
    svg = createAvatar(toonHead, { seed: person?.name || 'x', skinColor: [hex(a.skinColor)], hairColor: [hex(a.hairColor)], clothesColor: [hex(a.clothesColor)],
      beardProbability: a.facialHair && a.facialHair !== 'none' ? 100 : 0, eyes: ['happy'], mouth: ['smile'], eyebrows: ['happy'],
      rearHairProbability: /straight|curly|curvy|long|bigHair|dreads$|bob|miaWallace|frida/.test(a.top) ? 100 : 0 });
  } else if (style === 'lorelei') {
    svg = createAvatar(lorelei, { seed: person?.name || 'x', skinColor: [hex(a.skinColor)], hairColor: [hex(a.hairColor)], mouth: ['happy02'],
      glassesProbability: a.accessories && a.accessories !== 'none' ? 100 : 0, beardProbability: a.facialHair && a.facialHair !== 'none' ? 100 : 0 });
  } else if (style === 'micah') {
    svg = createAvatar(micah, { seed: person?.name || 'x', baseColor: [hex(a.skinColor)], hairColor: [hex(a.hairColor)], shirtColor: [hex(a.clothesColor)], mouth: ['smile'],
      glassesProbability: a.accessories && a.accessories !== 'none' ? 100 : 0, facialHairProbability: a.facialHair && a.facialHair !== 'none' ? 100 : 0, earringsProbability: 0 });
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
  if (cache.size > 400) cache.clear();
  cache.set(k, uri);
  return uri;
}
/** Zone du visage dans l'image (pour les silhouettes) : viewBox à appliquer sur une image 280×280 */
export const FACE_BOX = { avataaars: '60 10 160 160', toonHead: '154 23 461 461', lorelei: '196 30 588 588', micah: '72 11 216 216' };
export const IMG_SIZE = { avataaars: 280, toonHead: 768, lorelei: 980, micah: 360 };
