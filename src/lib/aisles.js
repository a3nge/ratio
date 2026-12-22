// Rayon deviné à partir du nom d'un article de courses (modifiable ensuite).
// Ordre de priorité : ce que tu as déjà choisi pour cet article, puis le même article ailleurs dans tes listes,
// puis un dictionnaire (pluriels, quantités et petites fautes de frappe tolérés), ramené aux rayons de la liste.

const AISLES = {
  'Fruits et légumes': ['pomme de terre', 'patate', 'pomme', 'poire', 'banane', 'orange', 'citron', 'citron vert', 'clementine', 'mandarine', 'pamplemousse', 'raisin', 'fraise', 'framboise', 'myrtille', 'mure', 'groseille', 'tomate', 'tomate cerise', 'salade', 'laitue', 'roquette', 'mache', 'mesclun', 'endive', 'carotte', 'courgette', 'aubergine', 'poivron', 'piment', 'oignon', 'oignon rouge', 'echalote', 'ail', 'potimarron', 'courge', 'butternut', 'potiron', 'citrouille', 'champignon', 'poireau', 'epinard', 'brocoli', 'chou', 'chou-fleur', 'chou de bruxelles', 'concombre', 'avocat', 'kiwi', 'mangue', 'ananas', 'papaye', 'grenade', 'figue', 'datte fraiche', 'litchi', 'persil', 'basilic', 'coriandre', 'menthe', 'ciboulette', 'aneth', 'thym frais', 'romarin frais', 'radis', 'betterave', 'haricot vert', 'petit pois', 'celeri', 'celeri-rave', 'fenouil', 'navet', 'panais', 'topinambour', 'artichaut', 'asperge', 'melon', 'pasteque', 'peche', 'nectarine', 'abricot', 'prune', 'mirabelle', 'cerise', 'gingembre', 'patate douce', 'mais doux', 'pousse', 'germe', 'cresson', 'blette', 'chou kale', 'kale', 'fruit', 'legume'],
  'Boucherie et poissonnerie': ['jambon cru', 'poulet', 'blanc de poulet', 'escalope', 'dinde', 'boeuf', 'bœuf', 'steak', 'steak hache', 'viande hachee', 'viande', 'porc', 'cote de porc', 'filet mignon', 'roti', 'agneau', 'veau', 'canard', 'magret', 'lapin', 'saucisse', 'merguez', 'chipolata', 'saumon', 'pave de saumon', 'poisson', 'cabillaud', 'colin', 'merlu', 'lieu', 'truite', 'thon frais', 'sardine fraiche', 'dorade', 'bar', 'crevette', 'gambas', 'moule', 'huitre', 'saint-jacques', 'calamar', 'poulpe', 'crabe', 'homard'],
  'Frais': ['lait', 'beurre', 'creme', 'creme fraiche', 'creme liquide', 'yaourt', 'yogourt', 'fromage blanc', 'faisselle', 'petit suisse', 'fromage', 'feta', 'mozzarella', 'parmesan', 'comte', 'emmental', 'gruyere', 'chevre', 'camembert', 'brie', 'roquefort', 'raclette', 'reblochon', 'mascarpone', 'cancoillotte', 'oeuf', 'œuf', 'jambon', 'jambon blanc', 'lardon', 'bacon', 'chorizo', 'saucisson', 'pate', 'rillettes', 'tofu', 'tempeh', 'houmous', 'tzatziki', 'guacamole', 'pate brisee', 'pate feuilletee', 'pate sablee', 'pate a pizza', 'skyr', 'ricotta', 'burrata', 'dessert', 'creme dessert', 'flan', 'gnocchi', 'raviole', 'ravioli frais', 'pates fraiches', 'surimi', 'saumon fume', 'truite fumee', 'traiteur', 'salade composee', 'jus d orange frais', 'lait vegetal', 'lait d avoine', 'lait de soja', 'lait d amande'],
  'Boulangerie': ['pain', 'baguette', 'brioche', 'croissant', 'pain au chocolat', 'chocolatine', 'viennoiserie', 'pain de mie', 'pain complet', 'pain burger', 'pain hot dog', 'tortilla', 'wrap', 'pita', 'naan', 'biscotte', 'pain grille', 'cracotte', 'galette', 'crepe'],
  'Épicerie': ['pates', 'spaghetti', 'tagliatelle', 'penne', 'fusilli', 'coquillette', 'lasagne', 'nouille', 'riz', 'riz basmati', 'risotto', 'quinoa', 'boulgour', 'semoule', 'couscous', 'polenta', 'lentille', 'pois chiche', 'haricot rouge', 'haricot blanc', 'flageolet', 'farine', 'maizena', 'fecule', 'sel', 'poivre', 'huile', 'huile d olive', 'vinaigre', 'vinaigre balsamique', 'moutarde', 'mayonnaise', 'ketchup', 'sauce', 'sauce soja', 'sauce tomate', 'pulpe de tomate', 'concentre de tomate', 'tomate pelee', 'coulis', 'pesto', 'conserve', 'thon', 'sardine', 'maquereau', 'mais', 'olive', 'cornichon', 'capre', 'epice', 'curry', 'cumin', 'paprika', 'cannelle', 'muscade', 'herbes de provence', 'origan', 'thym', 'laurier', 'curcuma', 'lait de coco', 'creme de coco', 'bouillon', 'cube', 'soupe', 'chips', 'cacahuete', 'pistache', 'crackers', 'aperitif', 'noix', 'amande', 'noisette', 'noix de cajou', 'graine', 'fruit sec', 'raisin sec', 'datte', 'pruneau', 'abricot sec', 'levure', 'bicarbonate', 'puree', 'chapelure', 'vermicelle', 'tahini', 'beurre de cacahuete'],
  'Petit-déjeuner et sucré': ['sucre', 'sucre glace', 'cassonade', 'cafe', 'capsule', 'dosette', 'the', 'tisane', 'infusion', 'chocolat', 'chocolat en poudre', 'cacao', 'pate a tartiner', 'nutella', 'cereale', 'muesli', 'granola', 'flocon d avoine', 'flocons', 'biscuit', 'cookie', 'gateau', 'madeleine', 'confiture', 'miel', 'sirop d erable', 'compote', 'bonbon', 'pate de fruit', 'barre de cereale', 'vanille', 'pepite de chocolat', 'levure chimique', 'gelatine'],
  'Boissons': ['eau', 'eau gazeuse', 'eau petillante', 'jus', 'jus de fruit', 'soda', 'coca', 'limonade', 'ice tea', 'the glace', 'biere', 'vin', 'vin rouge', 'vin blanc', 'rose', 'champagne', 'cremant', 'prosecco', 'cidre', 'sirop', 'kombucha', 'pastis', 'rhum', 'vodka', 'gin', 'whisky', 'liqueur', 'boisson'],
  'Surgelés': ['surgele', 'surgeles', 'glace', 'creme glacee', 'esquimau', 'frites', 'pizza surgelee', 'sorbet', 'legumes surgeles', 'poelee', 'nuggets', 'cordon bleu', 'poisson pane', 'glacon'],
  'Hygiène': ['savon', 'shampoing', 'shampooing', 'apres-shampoing', 'apres shampoing', 'masque cheveux', 'dentifrice', 'brosse a dents', 'fil dentaire', 'bain de bouche', 'deodorant', 'gel douche', 'coton', 'coton-tige', 'disque demaquillant', 'demaquillant', 'mouchoir', 'papier toilette', 'rasoir', 'lame', 'mousse a raser', 'creme solaire', 'creme hydratante', 'protection', 'serviette hygienique', 'tampon', 'pansement', 'paracetamol', 'doliprane', 'medicament', 'lingette', 'parfum', 'vernis', 'maquillage'],
  'Entretien': ['lessive', 'liquide vaisselle', 'produit vaisselle', 'pastille lave-vaisselle', 'tablette lave-vaisselle', 'sel lave-vaisselle', 'liquide de rincage', 'eponge', 'sac poubelle', 'essuie-tout', 'sopalin', 'nettoyant', 'javel', 'eau de javel', 'adoucissant', 'vinaigre blanc', 'savon noir', 'bicarbonate de soude', 'desinfectant', 'anticalcaire', 'deboucheur', 'lingette menagere', 'serpillere', 'balai', 'gants menagers', 'detachant', 'papier aluminium', 'aluminium', 'film alimentaire', 'papier cuisson', 'sac congelation', 'ampoule', 'pile', 'allumette', 'bougie'],
  'Bébé': ['couche', 'lait infantile', 'petit pot', 'lingette bebe', 'liniment', 'tetine', 'biberon'],
  'Animaux': ['croquette', 'patee', 'litiere', 'friandise pour chat', 'friandise pour chien', 'nourriture chat', 'nourriture chien'],
};
/** Rayon de repli quand la liste n'a pas le rayon deviné (ex. une liste qui n'a qu'un rayon « Frais ») */
const FALLBACK = {
  'Boucherie et poissonnerie': ['Frais', 'Viandes', 'Boucherie', 'Poissonnerie'],
  'Petit-déjeuner et sucré': ['Épicerie', 'Épicerie sucrée', 'Petit-déjeuner'],
  'Bébé': ['Hygiène'],
  'Animaux': ['Épicerie'],
  'Frais': ['Crèmerie', 'Produits frais'],
  'Épicerie': ['Épicerie salée'],
};

const norm = (s) => (s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const UNITS = '(kg|g|gr|grammes?|mg|l|litres?|cl|ml|x|pots?|paquets?|boites?|bouteilles?|sachets?|tranches?|barquettes?|briques?|packs?|lots?|filets?|bottes?|tetes?|gousses?|douzaines?|pieces?|unites?|rouleaux?|tubes?|flacons?|cuilleres?|c\\.? ?a\\.? ?s|c\\.? ?a\\.? ?c)';
/** « 2 kg de pommes bio » → « pommes bio » */
export function cleanItem(text) {
  let t = ' ' + norm(text).replace(/[’']/g, "'").replace(/[^a-z0-9œ' -]/g, ' ') + ' ';
  t = t.replace(new RegExp(`^\\s*(un|une|des|du|de la|quelques|\\d+([.,]\\d+)?)\\s*${UNITS}?\\s*(de |d'|du |des )?`, 'g'), ' ');
  t = t.replace(/\b(bio|frais|fraiche|fraiches|gros|grosse|petit|petite|nature|entier|entiere|demi|leger|allege)\b/g, (m) => m); // gardés : utiles pour « crème fraîche »
  return t.replace(/\s+/g, ' ').trim();
}
const singular = (w) => (w.length > 3 ? w.replace(/(aux)$/, 'al').replace(/(s|x)$/, '') : w);
const words = (s) => s.split(/[ '-]+/).filter(Boolean).map(singular);
const ENTRIES = Object.entries(AISLES)
  .flatMap(([aisle, list]) => list.map((w) => ({ w: words(norm(w)), aisle })))
  .sort((a, b) => b.w.join(' ').length - a.w.join(' ').length); // les expressions longues d'abord (« lait de coco » avant « lait »)

/** Petite faute de frappe : au plus une lettre de différence (mots de 5 lettres ou plus) */
function close(a, b) {
  if (a === b) return true;
  if (a.length < 5 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0, j = 0, diff = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++diff > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return diff + (a.length - i) + (b.length - j) <= 1;
}
function containsSeq(hay, needle, fuzzy) {
  for (let i = 0; i + needle.length <= hay.length; i++) {
    let ok = true;
    for (let k = 0; k < needle.length; k++) if (!(fuzzy ? close(hay[i + k], needle[k]) : hay[i + k] === needle[k])) { ok = false; break; }
    if (ok) return true;
  }
  return false;
}
function fromDictionary(text) {
  const w = words(cleanItem(text));
  if (!w.length) return null;
  for (const e of ENTRIES) if (containsSeq(w, e.w, false)) return e.aisle;
  for (const e of ENTRIES) if (containsSeq(w, e.w, true)) return e.aisle;
  return null;
}
/** Ramène un rayon aux rayons existants de la liste (même nom sans accents, ou rayon de repli) */
function fitTo(aisle, sections) {
  if (!aisle || !sections?.length) return aisle;
  const same = (a, b) => norm(a) === norm(b);
  const hit = sections.find((s) => same(s, aisle));
  if (hit) return hit;
  for (const alt of FALLBACK[aisle] || []) { const h = sections.find((s) => same(s, alt)); if (h) return h; }
  return aisle;
}

/**
 * Rayon pour un article.
 * memory : { article nettoyé → rayon } appris de tes choix ; history : articles déjà rangés (text, section) ;
 * sections : rayons de la liste, pour s'y accorder.
 */
export function guessAisle(text, { memory = {}, history = [], sections = [] } = {}) {
  const key = cleanItem(text);
  if (!key) return null;
  if (memory[key]) return memory[key];
  const sing = words(key).join(' ');
  for (const [k, v] of Object.entries(memory)) if (words(k).join(' ') === sing) return v;
  for (const h of history) if (h.section && words(cleanItem(h.text)).join(' ') === sing) return h.section;
  return fitTo(fromDictionary(text), sections);
}
/** Clé sous laquelle retenir le rayon choisi pour un article */
export const aisleKey = (text) => cleanItem(text);
/** Contexte de devinette pour une liste : rayons de la liste, articles déjà rangés, choix retenus */
export function aisleContext(state, prefs, listId) {
  const courses = new Set(state.lists.filter((l) => l.kind === 'courses').map((l) => l.id));
  const items = state.list_items.filter((i) => courses.has(i.list_id) && i.section);
  const sections = [...new Set(state.list_items.filter((i) => i.list_id === listId && i.section).map((i) => i.section))];
  // Les articles de cette liste d'abord, puis les plus récents des autres
  const history = [...items.filter((i) => i.list_id === listId), ...items.filter((i) => i.list_id !== listId).reverse()];
  return { memory: prefs.aisleMemory || {}, history, sections };
}
