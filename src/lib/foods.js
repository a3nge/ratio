/**
 * Catalogue des éléments de repas, rangés par famille : « Pâtes › Spaghetti », « Poulet › Nuggets »…
 * Chaque élément a un nom français, et des mots anglais (q) pour trouver des photos réelles.
 * Un élément peut être choisi seul (« Pâtes ») ou précisé (« Spaghetti »).
 */
import { fold, fuzzyScore } from './fuzzy.js';

// [nom, mots anglais pour la photo, page Wikipédia (facultatif)]
const G = (name, q, kids = [], wiki) => ({ name, q, wiki, kids: kids.map(([n, kq, w]) => ({ name: n, q: kq, wiki: w, parent: name })) });

export const FOOD_GROUPS = [
  { title: 'Féculents', items: [
    G('Pâtes', 'pasta dish', [['Spaghetti', 'spaghetti pasta dish'], ['Penne', 'penne pasta dish'], ['Tagliatelles', 'tagliatelle dish'], ['Coquillettes', 'elbow macaroni dish'], ['Farfalle', 'farfalle pasta dish'], ['Fusilli', 'fusilli pasta dish'], ['Macaronis', 'macaroni dish'], ['Raviolis', 'ravioli dish'], ['Tortellinis', 'tortellini dish'], ['Gnocchis', 'gnocchi dish'], ['Lasagnes', 'lasagna'], ['Pâtes fraîches', 'fresh pasta dish']]),
    G('Riz', 'cooked rice bowl', [['Riz blanc', 'steamed white rice bowl'], ['Riz basmati', 'basmati rice cooked'], ['Riz complet', 'brown rice cooked'], ['Riz cantonais', 'fried rice'], ['Risotto', 'risotto'], ['Riz au curry', 'curry rice']]),
    G('Pommes de terre', 'cooked potatoes dish', [['Frites', 'french fries'], ['Purée', 'mashed potatoes'], ['Pommes sautées', 'sauteed potatoes'], ['Pommes vapeur', 'boiled potatoes'], ['Pommes au four', 'baked potato'], ['Potatoes', 'potato wedges'], ['Gratin dauphinois', 'gratin dauphinois'], ['Rösti', 'rösti'], ['Chips', 'potato chips'], ['Pommes dauphines', ''], ['Croquettes', ''], ['Wedges', ''], ['Pommes grenaille', '']]),
    G('Nouilles', 'noodles dish', [['Nouilles sautées', 'stir fried noodles'], ['Ramen', 'ramen'], ['Udon', 'udon noodles'], ['Vermicelles de riz', 'rice vermicelli dish']]),
    G('Semoule', 'couscous semolina', [], 'Couscous'), G('Quinoa', 'cooked quinoa'), G('Boulgour', 'bulgur dish'), G('Polenta', 'polenta'), G('Blé', 'wheat'), G('Orzo', 'orzo'), G('Patate douce', 'sweet potato', [['Frites de patate douce', ''], ['Purée de patate douce', ''], ['Patate douce rôtie', '']]), G('Galettes de riz', 'rice cakes'),
    G('Pain', 'bread', [['Baguette', 'baguette bread'], ['Pain de mie', 'sliced white bread'], ['Pain complet', 'wholemeal bread'], ['Pain burger', 'burger bun'], ['Naan', 'naan bread'], ['Tortillas', 'flour tortillas'], ['Pain pita', ''], ['Pain grillé', ''], ['Bagel', ''], ['Ciabatta', '']]),
  ] },
  { title: 'Viandes', items: [
    G('Poulet', 'chicken dish', [['Nuggets', 'chicken nuggets'], ['Blanc de poulet', 'grilled chicken breast'], ['Cuisse de poulet', 'roast chicken leg'], ['Poulet rôti', 'roast chicken'], ['Ailes de poulet', 'chicken wings'], ['Escalope panée', 'breaded chicken schnitzel'], ['Cordon bleu', 'cordon bleu'], ['Poulet curry', 'chicken curry'], ['Tenders', 'chicken tenders'], ['Poulet tikka', ''], ['Brochettes de poulet', ''], ['Poulet pané', ''], ['Pilons', '']]),
    G('Bœuf', 'beef dish', [['Steak', 'grilled steak'], ['Steak haché', 'hamburger patty'], ['Rôti de bœuf', 'roast beef'], ['Bœuf bourguignon', 'boeuf bourguignon'], ['Boulettes', 'meatballs'], ['Bavette', 'flank steak'], ['Entrecôte', 'ribeye steak'], ['Brochettes de bœuf', ''], ['Carpaccio', ''], ['Tartare', ''], ['Bœuf haché', '']]),
    G('Porc', 'pork dish', [['Côte de porc', 'pork chop'], ['Rôti de porc', 'roast pork'], ['Jambon', 'ham slices'], ['Lardons', 'bacon lardons'], ['Bacon', 'bacon'], ['Travers de porc', ''], ['Porc effiloché', ''], ['Chorizo', ''], ['Jambon cru', ''], ['Saucisson', ''], ['Filet mignon', '']]),
    G('Saucisses', 'sausages', [['Chipolatas', 'chipolata sausages'], ['Merguez', 'merguez'], ['Saucisse de Toulouse', 'toulouse sausage'], ['Knacks', 'frankfurter sausages']]),
    G('Dinde', 'turkey meat dish', [['Escalope de dinde', 'turkey escalope']]),
    G('Canard', 'duck dish', [['Magret', 'duck breast magret'], ['Confit de canard', 'duck confit']]),
    G('Agneau', 'lamb dish', [['Gigot', 'leg of lamb roast'], ['Côtelettes', 'lamb chops'], ['Kefta', '']]),
    G('Charcuterie', 'charcuterie', [['Pâté', ''], ['Rillettes', ''], ['Foie gras', '']]),
    G('Veau', 'veal dish', [['Blanquette', 'blanquette de veau'], ['Escalope de veau', 'veal escalope']]),
  ] },
  { title: 'Poissons et fruits de mer', items: [
    G('Poisson', 'fish dish', [['Saumon', 'grilled salmon fillet'], ['Cabillaud', 'cod fillet cooked'], ['Colin', 'hake fillet cooked'], ['Thon', 'tuna steak'], ['Poisson pané', 'fish fingers'], ['Truite', 'trout cooked'], ['Sardines', 'grilled sardines'], ['Maquereau', 'mackerel cooked'], ['Saumon fumé', ''], ['Dorade', ''], ['Bar', ''], ['Thon en boîte', ''], ['Poisson frit', ''], ['Surimi', '']]),
    G('Fruits de mer', 'seafood dish', [['Crevettes', 'cooked shrimp'], ['Moules', 'moules marinières'], ['Calamars', 'fried calamari'], ['Saint-Jacques', 'seared scallops'], ['Crabe', ''], ['Homard', ''], ['Huîtres', '']]),
  ] },
  { title: 'Œufs et végétarien', items: [
    G('Œufs', 'eggs dish', [['Œufs au plat', 'fried eggs'], ['Omelette', 'omelette'], ['Œufs brouillés', 'scrambled eggs'], ['Œufs durs', 'hard boiled eggs'], ['Œuf mollet', 'soft boiled egg'], ['Œuf poché', 'poached egg']]),
    G('Tofu', 'tofu dish'), G('Falafels', 'falafel'), G('Steak végétal', 'veggie burger patty'), G('Pois chiches', 'chickpeas dish'), G('Lentilles', 'lentils dish'), G('Haricots rouges', 'red kidney beans dish'), G('Haricots blancs', ''), G('Fèves', ''), G('Edamame', ''), G('Seitan', ''), G('Tempeh', ''), G('Houmous', ''), G('Guacamole', ''),
  ] },
  { title: 'Légumes', items: [
    G('Haricots verts', 'green beans cooked'), G('Brocolis', 'steamed broccoli'), G('Carottes', 'cooked carrots'), G('Petits pois', 'green peas cooked'), G('Courgettes', 'zucchini cooked'),
    G('Épinards', 'spinach cooked'), G('Ratatouille', 'ratatouille'), G('Salade verte', 'green salad'), G('Tomates', 'sliced tomatoes'), G('Champignons', 'sauteed mushrooms'),
    G('Chou-fleur', 'cauliflower cooked'), G('Poêlée de légumes', 'stir fried vegetables'), G('Légumes rôtis', 'roasted vegetables'), G('Aubergines', 'roasted eggplant'), G('Poivrons', 'roasted peppers'),
    G('Maïs', 'sweet corn'), G('Avocat', 'avocado halves'), G('Concombre', 'sliced cucumber'), G('Betteraves', 'beetroot salad'), G('Poireaux', 'leeks cooked'),
    G('Potiron', 'roasted pumpkin'), G('Endives', 'endives'), G('Asperges', 'asparagus cooked'), G('Carottes râpées', 'grated carrot salad'), G('Crudités', 'crudités platter'),
    G('Radis', ''), G('Chou', ''), G('Chou rouge', ''), G('Choux de Bruxelles', ''), G('Fenouil', ''), G('Navets', ''), G('Artichaut', ''), G('Céleri', ''), G('Pois gourmands', ''), G('Oignons', ''), G('Salade de tomates', ''), G('Taboulé', ''), G('Coleslaw', ''), G('Roquette', ''), G('Mâche', ''), G('Panais', ''), G('Butternut', ''), G('Légumes vapeur', ''), G('Piperade', ''), G('Gaspacho', ''),
  ] },
  { title: 'Fromages', items: [
    G('Fromage', 'cheese', [['Camembert', 'camembert'], ['Comté', 'comté cheese'], ['Emmental râpé', 'grated cheese'], ['Mozzarella', 'mozzarella'], ['Chèvre', 'goat cheese'], ['Raclette', 'raclette cheese'], ['Parmesan', 'parmesan'], ['Brie', 'brie cheese'], ['Roquefort', 'roquefort'], ['Feta', ''], ['Burrata', ''], ['Reblochon', ''], ['Cheddar', ''], ['Ricotta', ''], ['Halloumi', '']]),
  ] },
  { title: 'Herbes, épices et garnitures', items: [
    G('Herbes', '', [['Persil', ''], ['Basilic', ''], ['Ciboulette', ''], ['Coriandre', ''], ['Menthe', ''], ['Aneth', ''], ['Thym', ''], ['Romarin', '']]),
    G('Épices', '', [['Poivre', ''], ['Paprika', ''], ['Piment', ''], ['Curry en poudre', ''], ['Cannelle', ''], ['Fleur de sel', '']]),
    G('Graines', '', [['Sésame', ''], ['Graines de courge', ''], ['Graines de tournesol', ''], ['Graines de chia', '']]),
    G('Fruits secs', '', [['Noix', ''], ['Amandes', ''], ['Pignons', ''], ['Cacahuètes', ''], ['Noisettes', '']]),
    G('Oignons frits', ''), G('Croûtons', ''), G('Olives', ''), G('Câpres', ''), G('Ail', ''), G('Échalote', ''), G('Oignon rouge', ''), G('Zeste de citron', ''), G('Copeaux de parmesan', ''), G('Fromage râpé', ''), G('Chapelure', ''), G('Crème', ''),
  ] },
  { title: 'Sauces', items: [
    G('Sauce', 'sauce', [['Sauce tomate', 'tomato sauce'], ['Bolognaise', 'bolognese sauce'], ['Carbonara', 'carbonara'], ['Pesto', 'pesto'], ['Béchamel', 'bechamel sauce'], ['Sauce au poivre', 'pepper sauce'], ['Sauce curry', 'curry sauce'], ['Crème fraîche', 'crème fraîche'], ['Vinaigrette', 'vinaigrette'], ['Sauce soja', 'soy sauce'], ['Ketchup', 'ketchup'], ['Mayonnaise', 'mayonnaise'], ['Moutarde', 'dijon mustard'], ['Sauce blanche', 'yogurt garlic sauce'], ['Sauce barbecue', ''], ['Sauce samouraï', ''], ['Sauce algérienne', ''], ['Sauce fromagère', ''], ['Sauce champignons', ''], ['Beurre blanc', ''], ['Sauce aigre-douce', ''], ['Sauce teriyaki', ''], ['Sauce arrabbiata', ''], ['Jus de viande', ''], ['Huile d’olive', ''], ['Tzatziki', ''], ['Sauce piquante', '']]),
  ] },
  { title: 'Plats', items: [
    G('Pizza', 'pizza'), G('Burger', 'hamburger'), G('Quiche', 'quiche lorraine'), G('Tacos', 'tacos'), G('Kebab', 'kebab'), G('Sushis', 'sushi'),
    G('Croque-monsieur', 'croque monsieur'), G('Hachis parmentier', 'hachis parmentier'), G('Curry', 'curry dish'), G('Chili con carne', 'chili con carne'), G('Soupe', 'soup bowl', [['Velouté', 'cream soup'], ['Soupe de légumes', 'vegetable soup'], ['Soupe à l’oignon', 'french onion soup']]),
    G('Pot-au-feu', 'pot-au-feu'), G('Couscous', 'couscous dish'), G('Paella', 'paella'), G('Tartiflette', 'tartiflette'), G('Fondue', 'cheese fondue'),
    G('Crêpes', 'crepes'), G('Galette bretonne', 'galette complète'), G('Wrap', 'wrap sandwich'), G('Sandwich', 'sandwich'), G('Salade composée', 'mixed salad', [['Salade César', 'caesar salad'], ['Salade niçoise', 'salade niçoise']]),
    G('Poke bowl', 'poke bowl'), G('Tarte salée', 'savory tart'), G('Gratin de pâtes', 'pasta bake'), G('Lasagne', 'lasagna'), G('Cassoulet', 'cassoulet'), G('Choucroute', 'choucroute garnie'),
    G('Hot-dog', ''), G('Moussaka', ''), G('Bibimbap', ''), G('Pad thaï', ''), G('Nems', ''), G('Samoussas', ''), G('Gyozas', ''), G('Dim sum', ''), G('Tajine', ''), G('Chakchouka', ''), G('Burrito', ''), G('Quesadilla', ''), G('Nachos', ''), G('Empanadas', ''), G('Bo bun', ''), G('Risotto aux champignons', ''), G('Gratin de légumes', ''), G('Parmentier', ''), G('Welsh', ''), G('Bruschetta', ''), G('Avocado toast', ''), G('Œufs Bénédicte', ''),
  ] },
  { title: 'Desserts et fruits', items: [
    G('Fruit', 'fresh fruit', [['Pomme', 'apple'], ['Banane', 'banana'], ['Orange', 'orange fruit'], ['Fraises', 'strawberries'], ['Poire', 'pear'], ['Raisin', 'grapes'], ['Kiwi', 'kiwi fruit'], ['Clémentine', 'clementines'], ['Mangue', 'mango'], ['Melon', 'melon slices'], ['Pastèque', 'watermelon slices'], ['Salade de fruits', 'fruit salad'], ['Ananas', ''], ['Cerises', ''], ['Myrtilles', ''], ['Framboises', ''], ['Pêche', ''], ['Citron', ''], ['Noix de coco', '']]),
    G('Yaourt', 'yogurt bowl'), G('Fromage blanc', 'fromage blanc'), G('Compote', 'apple sauce compote'), G('Mousse au chocolat', 'chocolate mousse'), G('Crème dessert', 'chocolate pudding'),
    G('Gâteau', 'cake slice', [['Gâteau au chocolat', 'chocolate cake'], ['Tarte aux pommes', 'apple tart'], ['Cheesecake', 'cheesecake'], ['Brownie', 'brownie'], ['Fondant', 'chocolate fondant']]),
    G('Glace', 'ice cream'), G('Tiramisu', 'tiramisu'), G('Crème brûlée', 'crème brûlée'), G('Flan', 'flan pâtissier'), G('Cookies', 'cookies'), G('Riz au lait', 'rice pudding'),
    G('Donut', ''), G('Crumble', ''), G('Panna cotta', ''), G('Éclair', ''), G('Muffin', ''), G('Pain perdu', ''), G('Gaufre', ''), G('Macarons', ''), G('Chocolat', ''), G('Île flottante', ''), G('Smoothie bowl', ''),
  ] },
  { title: 'Petit-déjeuner', items: [
    G('Croissant', 'croissant'), G('Pain au chocolat', 'pain au chocolat'), G('Céréales', 'breakfast cereal bowl'), G('Tartines', 'bread with butter and jam'), G('Pancakes', 'pancakes'), G('Porridge', 'porridge'), G('Brioche', 'brioche'), G('Muesli', ''), G('Granola', ''), G('Beurre', ''), G('Confiture', ''), G('Miel', ''), G('Pâte à tartiner', ''),
  ] },
];

/** Tous les éléments, à plat (familles puis précisions) */
export const FOODS = FOOD_GROUPS.flatMap((g) => g.items.flatMap((it) => [{ name: it.name, q: it.q, wiki: it.wiki, group: g.title, kids: it.kids.length }, ...it.kids.map((k) => ({ ...k, group: g.title }))]));
const BY_NAME = new Map(FOODS.map((f) => [fold(f.name), f]));
export const foodOf = (name) => BY_NAME.get(fold(name)) || null;
export const kidsOf = (name) => FOOD_GROUPS.flatMap((g) => g.items).find((it) => fold(it.name) === fold(name))?.kids || [];

/** Recherche tolérante aux fautes, familles et précisions confondues */
export function searchFoods(query, limit = 24) {
  const q = query.trim();
  if (!q) return [];
  return FOODS.map((f) => ({ f, s: Math.min(fuzzyScore(q, f.name), f.parent ? fuzzyScore(q, f.parent) + 0.5 : Infinity) }))
    .filter((x) => x.s < Infinity).sort((a, b) => a.s - b.s || a.f.name.length - b.f.name.length).slice(0, limit).map((x) => x.f);
}

/** Élément d'un repas : { n: nom, p: famille (facultatif), img: photo choisie (facultatif) } */
export const itemName = (it) => it?.n || '';
export const itemsTitle = (items) => (items || []).map(itemName).filter(Boolean).join(' · ');
