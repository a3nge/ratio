/* Ratio — valises : bibliothèque d'objets avec leur volume (rangés pliés ou roulés), types de bagages,
   calcul du volume à emporter et choix de la meilleure valise. Volumes en litres (1 L = 1 dm³). */
import { fuzzyScore } from './fuzzy.js';

// [id, libellé, volume en L par unité, mots-clés pour reconnaître un objet tapé à la main]
const C = (id, label, icon, items) => ({ id, label, icon, items: items.map(([iid, l, v, k = '']) => ({ id: `${id}.${iid}`, label: l, vol: v, cat: id, keys: k })) });

export const LIBRARY = [
  C('vetements', 'Vêtements', 'shirt', [
    ['tshirt', 'T-shirt', 1, 't shirt tee shirt teeshirt haut'], ['debardeur', 'Débardeur', 0.6, 'top'], ['chemise', 'Chemise', 1.5, 'chemisier blouse'], ['polo', 'Polo', 1.2],
    ['pull-fin', 'Pull fin', 2, 'pull maille'], ['pull-epais', 'Pull épais', 4, 'gros pull laine'], ['sweat', 'Sweat à capuche', 3.5, 'sweat hoodie capuche'], ['gilet', 'Gilet', 2.5, 'cardigan'],
    ['pantalon', 'Pantalon', 2.5, 'pantalons chino'], ['jean', 'Jean', 3, 'jeans'], ['short', 'Short', 1, 'shorts bermuda'], ['jupe', 'Jupe', 1.2],
    ['robe', 'Robe légère', 1.5, 'robe'], ['robe-soiree', 'Robe de soirée', 2.5], ['combinaison', 'Combinaison', 2], ['legging', 'Legging', 0.8, 'leggings'],
    ['jogging', 'Jogging', 3, 'survetement jogging'], ['pyjama', 'Pyjama', 1.5, 'nuisette'], ['culotte', 'Sous-vêtement', 0.2, 'slip culotte boxer calecon sous vetement'], ['chaussettes', 'Chaussettes (paire)', 0.2, 'chaussette'],
    ['collants', 'Collants', 0.15, 'collant'], ['soutien-gorge', 'Soutien-gorge', 0.4, 'brassiere'], ['maillot', 'Maillot de bain', 0.4, 'bikini'], ['veste-legere', 'Veste légère', 3, 'veste blouson'],
    ['impermeable', 'Veste de pluie', 2, 'k way kway impermeable coupe vent'], ['doudoune', 'Doudoune compressible', 4, 'doudoune'], ['manteau', 'Manteau d’hiver', 10, 'manteau parka'], ['blazer', 'Blazer', 4, 'veste de costume'],
    ['costume', 'Costume', 5], ['cravate', 'Cravate', 0.1, 'noeud papillon'], ['echarpe', 'Écharpe', 1, 'foulard'], ['bonnet', 'Bonnet', 0.5],
    ['gants', 'Gants', 0.4], ['casquette', 'Casquette', 1], ['chapeau', 'Chapeau', 3, 'bob'], ['ceinture', 'Ceinture', 0.4],
    ['tenue-sport', 'Tenue de sport', 2, 'sport'], ['thermique', 'Sous-couche thermique', 1, 'thermique'],
    ['manteau-leger', 'Manteau léger', 5, 'trench mi saison'], ['polaire', 'Polaire', 3, 'fleece'], ['chemise-nuit', 'Chemise de nuit', 0.8], ['peignoir', 'Peignoir', 5, 'robe de chambre'],
    ['salopette', 'Salopette', 3], ['kimono', 'Kimono', 1.5], ['tablier', 'Tablier', 0.6], ['tenue-ceremonie', 'Tenue de cérémonie', 6, 'mariage'],
    ['gants-tactiles', 'Gants fins', 0.2], ['cache-cou', 'Cache-cou', 0.3, 'tour de cou buff'], ['bretelles', 'Bretelles', 0.2], ['brassard', 'Brassard', 0.1],
  ]),
  C('chaussures', 'Chaussures', 'shoe', [
    ['baskets', 'Baskets', 6, 'basket sneakers tennis'], ['ville', 'Chaussures de ville', 5, 'mocassins derbies'], ['talons', 'Escarpins', 4, 'talons'], ['sandales', 'Sandales', 2, 'sandale nu pieds'],
    ['tongs', 'Tongs', 1, 'tong claquettes'], ['bottes', 'Bottes', 12, 'botte'], ['bottines', 'Bottines', 7, 'boots'], ['rando', 'Chaussures de randonnée', 8, 'randonnee marche'],
    ['chaussons', 'Chaussons', 2, 'pantoufles'], ['running', 'Chaussures de course', 6, 'running'],
    ['espadrilles', 'Espadrilles', 2.5], ['ballerines', 'Ballerines', 2], ['chaussures-eau', 'Chaussures d’eau', 2, 'sandales de plage'], ['bottes-pluie', 'Bottes de pluie', 12, 'bottes caoutchouc'],
    ['chaussures-ski', 'Chaussures de ski', 18], ['crampons', 'Crampons', 2], ['semelles', 'Semelles', 0.2],
  ]),
  C('toilette', 'Toilette', 'drop', [
    ['trousse', 'Trousse de toilette', 3, 'trousse'], ['brosse-dents', 'Brosse à dents', 0.05, 'brosse a dents'], ['dentifrice', 'Dentifrice', 0.1], ['brosse-elec', 'Brosse à dents électrique', 0.3],
    ['shampoing-voyage', 'Shampoing format voyage', 0.12, 'shampoing apres shampoing'], ['shampoing', 'Shampoing grand format', 0.4], ['gel-douche', 'Gel douche', 0.3, 'savon'], ['deodorant', 'Déodorant', 0.2, 'deo'],
    ['rasoir', 'Rasoir', 0.1], ['rasoir-elec', 'Rasoir électrique', 0.4, 'tondeuse'], ['creme', 'Crème hydratante', 0.1, 'creme visage'], ['solaire', 'Crème solaire', 0.3, 'ecran total'],
    ['apres-soleil', 'Après-soleil', 0.3], ['maquillage', 'Trousse de maquillage', 1, 'maquillage'], ['demaquillant', 'Démaquillant', 0.2], ['brosse-cheveux', 'Brosse à cheveux', 0.5, 'peigne'],
    ['seche-cheveux', 'Sèche-cheveux', 3, 'seche cheveux'], ['lisseur', 'Lisseur', 1.5, 'fer a lisser boucleur'], ['parfum', 'Parfum', 0.2], ['serviette-bain', 'Serviette de bain', 4, 'serviette'],
    ['serviette-micro', 'Serviette microfibre', 1], ['lentilles', 'Lentilles et produit', 0.3, 'lentilles'], ['coton', 'Cotons et coton-tiges', 0.2], ['hygiene', 'Protections hygiéniques', 0.5, 'tampons serviettes hygieniques cup'],
    ['coupe-ongles', 'Coupe-ongles', 0.03, 'pince a epiler lime'],
    ['gel-cheveux', 'Gel ou cire coiffante', 0.1, 'cire laque'], ['vernis', 'Vernis à ongles', 0.03], ['fil-dentaire', 'Fil dentaire', 0.02], ['bain-bouche', 'Bain de bouche', 0.3],
    ['elastiques', 'Élastiques et pinces', 0.05, 'chouchou barrettes'], ['savon-solide', 'Savon solide', 0.15, 'shampoing solide'], ['miroir', 'Miroir de poche', 0.05], ['boite-lentilles', 'Étui à lentilles', 0.03],
  ]),
  C('electronique', 'Électronique', 'plug', [
    ['chargeur-tel', 'Chargeur de téléphone', 0.15, 'chargeur telephone'], ['cable', 'Câble USB', 0.08, 'cable'], ['batterie', 'Batterie externe', 0.25, 'powerbank'], ['ordinateur', 'Ordinateur portable', 2.5, 'ordi pc macbook laptop'],
    ['chargeur-ordi', 'Chargeur d’ordinateur', 0.5], ['tablette', 'Tablette', 0.8, 'ipad'], ['liseuse', 'Liseuse', 0.3, 'kindle kobo'], ['ecouteurs', 'Écouteurs', 0.1, 'airpods'],
    ['casque', 'Casque audio', 2, 'casque'], ['appareil-photo', 'Appareil photo', 1.5, 'appareil photo'], ['objectif', 'Objectif photo', 0.8], ['adaptateur', 'Adaptateur de prise', 0.15, 'adaptateur prise'],
    ['multiprise', 'Multiprise', 0.6], ['console', 'Console portable', 0.8, 'switch'], ['enceinte', 'Enceinte portable', 0.8, 'enceinte'], ['montre-chargeur', 'Chargeur de montre', 0.05],
    ['gopro', 'Caméra sport', 0.4, 'gopro'], ['drone', 'Drone', 3], ['souris', 'Souris', 0.15], ['disque', 'Disque dur externe', 0.2, 'disque dur cle usb'],
    ['cle-usb', 'Clé USB', 0.01], ['trepied', 'Trépied', 2, 'pied photo'], ['micro', 'Micro', 0.5], ['clavier', 'Clavier', 1],
    ['telephone-2', 'Second téléphone', 0.15, 'telephone'], ['montre-connectee', 'Montre connectée', 0.1, 'apple watch'], ['lampe', 'Lampe de chevet pliable', 0.5], ['rallonge', 'Rallonge', 0.5],
  ]),
  C('documents', 'Documents', 'file', [
    ['passeport', 'Passeport', 0.05], ['identite', 'Carte d’identité', 0.01, 'carte identite'], ['portefeuille', 'Portefeuille', 0.25, 'porte monnaie carte bancaire'], ['billets', 'Billets et réservations', 0.05, 'billets reservations'],
    ['permis', 'Permis de conduire', 0.01], ['guide', 'Guide de voyage', 0.8, 'guide'], ['carnet', 'Carnet', 0.3], ['stylo', 'Stylo', 0.02],
    ['pochette', 'Pochette à documents', 0.4],
    ['carte-vitale', 'Carte Vitale et mutuelle', 0.01], ['carnet-vaccin', 'Carnet de vaccination', 0.05], ['enveloppe', 'Enveloppe d’espèces', 0.02, 'especes liquide'], ['agenda', 'Agenda papier', 0.4],
  ]),
  C('sante', 'Santé', 'plus', [
    ['secours', 'Trousse de secours', 1.5, 'pharmacie pansements'], ['medicaments', 'Médicaments', 0.3, 'medicament doliprane'], ['masques', 'Masques', 0.1], ['gel', 'Gel hydroalcoolique', 0.1],
    ['thermometre', 'Thermomètre', 0.05], ['bouchons', 'Bouchons d’oreilles', 0.02, 'boules quies'], ['masque-nuit', 'Masque de sommeil', 0.1], ['oreiller', 'Oreiller de voyage', 3, 'coussin de voyage'],
    ['anti-moustique', 'Anti-moustique', 0.2, 'repulsif'], ['lunettes-secours', 'Lunettes de rechange', 0.3],
    ['pansements', 'Pansements', 0.05], ['ordonnance', 'Ordonnance', 0.01], ['pilulier', 'Pilulier', 0.1], ['attelle', 'Attelle ou genouillère', 0.8, 'chevillere'],
    ['bouillotte', 'Bouillotte', 1], ['vitamines', 'Vitamines', 0.1],
  ]),
  C('accessoires', 'Accessoires', 'bag', [
    ['lunettes-soleil', 'Lunettes de soleil (étui)', 0.3, 'lunettes de soleil'], ['lunettes-vue', 'Lunettes de vue (étui)', 0.3, 'lunettes'], ['parapluie', 'Parapluie pliable', 0.8, 'parapluie'], ['sac-main', 'Sac à main', 4, 'sac a main'],
    ['tote', 'Tote bag', 0.5, 'tote sac en tissu'], ['sac-pliable', 'Sac à dos pliable', 0.6], ['gourde', 'Gourde', 0.8], ['thermos', 'Thermos', 1, 'bouteille isotherme'],
    ['bijoux', 'Pochette à bijoux', 0.2, 'bijoux'], ['montre', 'Montre', 0.1], ['cles', 'Clés', 0.05, 'cle'], ['cadenas', 'Cadenas', 0.05],
    ['sac-linge', 'Sac à linge sale', 0.3, 'linge sale'], ['cintres', 'Cintres pliables', 0.3, 'cintre'], ['banane', 'Sac banane', 1, 'banane pochette'], ['eventail', 'Éventail', 0.1],
    ['pochette-ordi', 'Housse d’ordinateur', 0.8], ['cubes', 'Cubes de rangement', 0.5, 'pochettes de compression'], ['etiquette', 'Étiquette de bagage', 0.01], ['balance', 'Pèse-bagage', 0.1],
    ['plaid', 'Plaid', 6, 'couverture'], ['coussin', 'Coussin', 4], ['drap', 'Drap ou sac à viande', 1.5, 'sac a viande'], ['portant', 'Porte-vêtements pliable', 1],
    ['sac-isotherme', 'Sac isotherme', 2, 'glaciere souple'], ['ventilateur', 'Mini ventilateur', 0.3],
  ]),
  C('plein-air', 'Plage, sport et plein air', 'sun', [
    ['serviette-plage', 'Serviette de plage', 5, 'serviette de plage'], ['pareo', 'Paréo', 0.5], ['tuba', 'Masque et tuba', 2.5, 'tuba snorkeling'], ['palmes', 'Palmes', 6],
    ['yoga', 'Tapis de yoga', 8, 'tapis'], ['raquette', 'Raquette', 3, 'tennis badminton'], ['frontale', 'Lampe frontale', 0.15, 'lampe torche'], ['couteau', 'Couteau suisse', 0.05],
    ['couchage', 'Sac de couchage', 12, 'duvet sac de couchage'], ['tente', 'Tente', 20], ['batons', 'Bâtons de marche', 2], ['filtre', 'Gourde filtrante', 0.6],
    ['ballon', 'Ballon', 5, 'balle'], ['gants-ski', 'Gants de ski', 1], ['masque-ski', 'Masque de ski', 1.5], ['combi-ski', 'Combinaison de ski', 8, 'pantalon de ski'],
    ['parasol', 'Parasol pliable', 4], ['chaise', 'Chaise pliante', 10], ['matelas', 'Matelas gonflable', 4], ['bouee', 'Bouée', 2],
    ['combinaison-neo', 'Combinaison néoprène', 8, 'neoprene'], ['casque-velo', 'Casque de vélo', 6, 'casque'], ['gilet-sauvetage', 'Gilet de sauvetage', 8], ['jumelles', 'Jumelles', 0.8],
    ['rechaud', 'Réchaud', 1.5], ['popote', 'Popote', 2, 'casserole camping'], ['corde', 'Corde', 1], ['boussole', 'Boussole', 0.05],
    ['frisbee', 'Frisbee', 1], ['raquettes-plage', 'Raquettes de plage', 2], ['halteres', 'Élastiques de sport', 0.3, 'bande elastique'], ['bonnet-bain', 'Bonnet de bain et lunettes', 0.3, 'lunettes de natation'],
  ]),
  C('bebe', 'Bébé et enfant', 'heart', [
    ['couches', 'Couches (paquet de 10)', 3, 'couches'], ['lingettes', 'Lingettes', 0.8], ['biberon', 'Biberon', 0.4], ['lait', 'Lait en poudre', 1.2],
    ['body', 'Body', 0.3], ['pyjama-bebe', 'Pyjama bébé', 0.4, 'grenouillere'], ['doudou', 'Doudou', 1], ['jouet', 'Jouet', 1, 'jouets'],
    ['porte-bebe', 'Porte-bébé', 3], ['tetine', 'Tétine', 0.05], ['bavoir', 'Bavoir', 0.1],
    ['tapis-langer', 'Tapis à langer', 1.5], ['gigoteuse', 'Gigoteuse', 2, 'turbulette'], ['petit-pot', 'Petits pots', 0.3], ['chauffe-biberon', 'Chauffe-biberon', 1],
    ['livre-enfant', 'Livre pour enfant', 0.5], ['brassards', 'Brassards de natation', 0.8], ['babyphone', 'Babyphone', 0.4], ['thermometre-bain', 'Thermomètre de bain', 0.1],
  ]),
  C('nourriture', 'Nourriture', 'cup', [
    ['snacks', 'Encas', 0.5, 'gateaux biscuits barres snacks'], ['bouteille', 'Bouteille d’eau 50 cl', 0.6, 'eau bouteille'], ['cafe', 'Café ou thé', 0.3, 'the infusion'], ['boite-repas', 'Boîte repas', 1, 'tupperware lunch box'],
    ['couverts', 'Couverts', 0.1], ['tasse', 'Tasse de voyage', 0.5, 'mug'],
    ['fruits', 'Fruits', 1], ['sandwich', 'Sandwichs', 0.6], ['epices', 'Épices', 0.1], ['tire-bouchon', 'Tire-bouchon', 0.05, 'decapsuleur'],
    ['bouteille-vin', 'Bouteille de vin', 1.2, 'vin'], ['cadeau-gourmand', 'Cadeau gourmand', 1.5, 'chocolats'],
  ]),
  C('loisirs', 'Loisirs', 'star', [
    ['cartes', 'Jeu de cartes', 0.15, 'cartes uno'], ['jeu', 'Jeu de société', 2.5, 'jeu de societe'], ['livre-poche', 'Livre de poche', 0.4, 'livre roman'], ['livre', 'Grand livre', 1],
    ['dessin', 'Carnet de dessin', 0.6, 'crayons'], ['ukulele', 'Ukulélé', 8, 'guitare'], ['tricot', 'Tricot', 1, 'laine'], ['puzzle', 'Puzzle', 1.5],
    ['magazine', 'Magazine', 0.3], ['peluche', 'Peluche', 1.5], ['aquarelle', 'Boîte d’aquarelle', 0.3, 'peinture'], ['mots-croises', 'Mots croisés', 0.2],
    ['cadeau', 'Cadeau', 2, 'present'], ['appareil-instant', 'Appareil photo instantané', 1, 'polaroid instax'],
  ]),
];

/** « Petit objet » : une taille au lieu d'un objet précis */
export const SIZES = [
  { id: 'taille.xs', label: 'Minuscule', range: 'jusqu’à 5 cm', vol: 0.03, eg: 'clé USB, bague' },
  { id: 'taille.s', label: 'Très petit', range: '5 à 10 cm', vol: 0.1, eg: 'rouge à lèvres, cadenas' },
  { id: 'taille.m', label: 'Petit', range: '10 à 20 cm', vol: 0.4, eg: 'lunettes, chargeur' },
  { id: 'taille.l', label: 'Moyen', range: '20 à 30 cm', vol: 1.5, eg: 'trousse, livre' },
  { id: 'taille.xl', label: 'Grand', range: '30 à 45 cm', vol: 5, eg: 'paire de chaussures' },
  { id: 'taille.xxl', label: 'Très grand', range: 'plus de 45 cm', vol: 12, eg: 'manteau, couverture' },
];

export const ALL_ITEMS = LIBRARY.flatMap((c) => c.items);
const BY_ID = new Map([...ALL_ITEMS, ...SIZES.map((s) => ({ ...s, cat: 'taille' }))].map((x) => [x.id, x]));
export const typeOf = (id) => BY_ID.get(id) || null;
export const catOf = (id) => LIBRARY.find((c) => c.id === id) || (id === 'taille' ? { id: 'taille', label: 'Petit objet' } : null);

const norm = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[’'`-]/g, ' ').replace(/\s+/g, ' ').trim();
/** Recherche dans la bibliothèque (libellé puis mots-clés) */
export function searchItems(q, limit = 30) {
  const t = norm(q);
  if (!t) return [];
  const words = t.split(' ');
  const score = (x) => {
    const l = norm(x.label), k = norm(x.keys);
    if (l === t) return 0;
    if (l.startsWith(t)) return 1;
    if (words.every((w) => l.includes(w))) return 2;
    if (words.every((w) => (l + ' ' + k).includes(w))) return 3;
    const f = fuzzyScore(t, l + ' ' + k);
    return f < Infinity ? 4 + f / 10 : 9;
  };
  return ALL_ITEMS.map((x) => [score(x), x]).filter(([s]) => s < 9).sort((a, b) => a[0] - b[0] || a[1].label.localeCompare(b[1].label, 'fr')).slice(0, limit).map(([, x]) => x);
}
/** Objet tapé à la main (ou venu d'un modèle) : le type le plus proche, s'il y en a un */
export function guessType(text) {
  const t = norm(text);
  if (!t) return null;
  const exact = ALL_ITEMS.find((x) => norm(x.label) === t);
  if (exact) return exact;
  const hit = searchItems(text, 1)[0];
  if (hit) return hit;
  // Un mot-clé contenu dans le texte (« 3 t-shirts blancs » → T-shirt)
  let best = null;
  for (const x of ALL_ITEMS) for (const k of [x.label, ...x.keys.split(/ (?=\S)/)]) {
    const n = norm(k);
    if (n.length >= 3 && (' ' + t + ' ').includes(' ' + n) && (!best || n.length > best[1])) best = [x, n.length];
  }
  return best?.[0] || null;
}

export const EST_VOL = 0.5; // objet sans type : volume estimé
/** Volume d'une ligne de la valise : [litres, estimé ?] */
export function itemVolume(i) {
  const qty = Math.max(1, Number(i.qty) || 1);
  if (i.volume != null && i.volume !== '') return [Number(i.volume) * qty, false];
  const g = typeOf(i.type_id) || guessType(i.text);
  return g ? [g.vol * qty, false] : [EST_VOL * qty, true];
}
export function totals(items) {
  let vol = 0, est = 0;
  for (const i of items) { const [v, e] = itemVolume(i); vol += v; if (e) est += 1; }
  return { vol, est, count: items.reduce((n, i) => n + Math.max(1, Number(i.qty) || 1), 0) };
}

/** Types de bagages et dimensions courantes (cm) */
export const BAG_TYPES = [
  { id: 'cabine', label: 'Valise cabine', dims: [55, 40, 20], icon: 'mdi:bag-suitcase' },
  { id: 'moyenne', label: 'Valise moyenne', dims: [65, 45, 26], icon: 'mdi:bag-suitcase' },
  { id: 'grande', label: 'Grande valise', dims: [76, 52, 31], icon: 'mdi:bag-suitcase-outline' },
  { id: 'sac-dos', label: 'Sac à dos', dims: [50, 32, 20], icon: 'mdi:bag-personal' },
  { id: 'petit-sac', label: 'Petit sac à dos', dims: [40, 28, 14], icon: 'mdi:bag-personal-outline' },
  { id: 'sac-voyage', label: 'Sac de voyage', dims: [55, 30, 30], icon: 'mdi:bag-carry-on' },
  { id: 'sac-main', label: 'Sac à main', dims: [35, 28, 12], icon: 'mdi:purse' },
  { id: 'autre', label: 'Autre', dims: [30, 20, 10], icon: 'mdi:package-variant' },
];
export const bagType = (id) => BAG_TYPES.find((t) => t.id === id) || BAG_TYPES.at(-1);
export const FILL = 0.85; // on ne remplit jamais tout le volume d'un bagage
export const bagVolume = (b) => ((Number(b.length_cm) || 0) * (Number(b.width_cm) || 0) * (Number(b.height_cm) || 0)) / 1000;
export const bagUseful = (b) => bagVolume(b) * FILL;
export const litres = (v) => (v < 1 ? `${Math.round(v * 100) / 100}`.replace('.', ',') : v < 10 ? `${Math.round(v * 10) / 10}`.replace('.', ',') : `${Math.round(v)}`) + ' L';

/** Meilleur choix : le plus petit bagage qui suffit ; sinon la plus petite combinaison qui suffit */
export function recommend(need, bags) {
  const usable = bags.filter((b) => bagVolume(b) > 0);
  if (!usable.length || need <= 0) return null;
  const single = usable.filter((b) => bagUseful(b) >= need).sort((a, b) => bagVolume(a) - bagVolume(b))[0];
  if (single) return { bags: [single], cap: bagUseful(single), fill: need / bagUseful(single), enough: true };
  let best = null;
  const n = Math.min(usable.length, 12);
  for (let m = 1; m < 1 << n; m++) {
    const set = usable.slice(0, n).filter((_, k) => m & (1 << k));
    const cap = set.reduce((s, b) => s + bagUseful(b), 0);
    if (cap < need) continue;
    const vol = set.reduce((s, b) => s + bagVolume(b), 0);
    if (!best || set.length < best.bags.length || (set.length === best.bags.length && vol < best.vol)) best = { bags: set, cap, vol, fill: need / cap, enough: true };
  }
  if (best) return best;
  const cap = usable.reduce((s, b) => s + bagUseful(b), 0);
  return { bags: usable, cap, fill: need / cap, enough: false, missing: need - cap };
}
