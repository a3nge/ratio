// Rayon deviné à partir du nom d'un article de courses (modifiable ensuite).
const AISLES = {
  'Fruits et légumes': ['pomme de terre', 'pommes de terre', 'patate', 'pomme', 'poire', 'banane', 'orange', 'citron', 'clementine', 'mandarine', 'raisin', 'fraise', 'framboise', 'myrtille', 'tomate', 'salade', 'laitue', 'roquette', 'mache', 'carotte', 'courgette', 'aubergine', 'poivron', 'oignon', 'echalote', 'ail', 'potimarron', 'courge', 'butternut', 'champignon', 'poireau', 'epinard', 'brocoli', 'chou', 'concombre', 'avocat', 'kiwi', 'mangue', 'ananas', 'persil', 'basilic', 'coriandre', 'menthe', 'ciboulette', 'radis', 'betterave', 'haricot vert', 'petits pois', 'celeri', 'fenouil', 'navet', 'artichaut', 'asperge', 'melon', 'pasteque', 'peche', 'abricot', 'prune', 'cerise', 'gingembre', 'patate douce'],
  'Frais': ['lait', 'beurre', 'creme', 'yaourt', 'yogourt', 'fromage blanc', 'fromage', 'feta', 'mozzarella', 'parmesan', 'comte', 'emmental', 'gruyere', 'chevre', 'oeuf', 'œuf', 'jambon', 'lardon', 'saucisse', 'poulet', 'dinde', 'boeuf', 'bœuf', 'steak', 'viande', 'porc', 'saumon', 'poisson', 'cabillaud', 'crevette', 'tofu', 'houmous', 'pate brisee', 'pate feuilletee', 'pate a pizza', 'skyr', 'ricotta', 'burrata', 'chorizo'],
  'Boulangerie': ['pain', 'baguette', 'brioche', 'croissant', 'viennoiserie', 'pain de mie', 'tortilla', 'wrap'],
  'Épicerie': ['pates', 'spaghetti', 'riz', 'quinoa', 'lentille', 'pois chiche', 'farine', 'sucre', 'sel', 'poivre', 'huile', 'vinaigre', 'moutarde', 'mayonnaise', 'ketchup', 'sauce', 'conserve', 'thon', 'cafe', 'the', 'tisane', 'chocolat', 'cereale', 'muesli', 'biscuit', 'confiture', 'miel', 'epice', 'curry', 'cumin', 'paprika', 'lait de coco', 'bouillon', 'compote', 'chips', 'gateau', 'semoule', 'flocons', 'levure', 'noix', 'amande', 'noisette', 'olive', 'cornichon', 'coulis', 'pesto'],
  'Boissons': ['eau', 'jus', 'soda', 'biere', 'vin', 'sirop', 'limonade', 'champagne', 'cidre', 'kombucha'],
  'Surgelés': ['surgele', 'glace', 'frites', 'pizza surgelee', 'sorbet'],
  'Hygiène': ['savon', 'shampoing', 'shampooing', 'apres-shampoing', 'dentifrice', 'brosse a dents', 'deodorant', 'gel douche', 'coton', 'mouchoir', 'papier toilette', 'rasoir', 'creme solaire', 'protection'],
  'Entretien': ['lessive', 'liquide vaisselle', 'pastille lave-vaisselle', 'eponge', 'sac poubelle', 'sacs poubelle', 'essuie-tout', 'nettoyant', 'javel', 'adoucissant', 'vinaigre blanc'],
};

const norm = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
const ENTRIES = Object.entries(AISLES)
  .flatMap(([aisle, words]) => words.map((w) => [norm(w), aisle]))
  .sort((a, b) => b[0].length - a[0].length); // les expressions longues d'abord (« lait de coco » avant « lait »)

export function guessAisle(text) {
  const t = ' ' + norm(text).replace(/[^a-z0-9œ' -]/g, ' ') + ' ';
  for (const [w, aisle] of ENTRIES) {
    // mot entier, avec pluriel simple
    const re = new RegExp(`[ '-]${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(s|x)?[ '-]`);
    if (re.test(t)) return aisle;
  }
  return null;
}
