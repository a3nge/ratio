// Ratio — bibliothèque d'icônes en verre : des objets du quotidien, dessinés comme les icônes des rubriques
// (calque du fond en dégradé, verre devant qui floute le fond, détails par-dessus). Grille 100 × 100.
// « back » : calques colorés ; « front » : forme du verre (un seul tracé) ; « tint » : verre coloré ; « deco » : détails.

export const EXTRA_SHAPES = {
  reveil: (k) => ({
    back: <><circle cx="22" cy="22" r="12" /><circle cx="78" cy="22" r="12" /><path d="M30 86l-8 8M70 86l8 8" fill="none" stroke="url(#G)" strokeWidth="7" strokeLinecap="round" /></>,
    front: 'M50 20a35 35 0 1 1 0 70 35 35 0 0 1 0-70z',
    deco: <path d="M50 55V38M50 55l12 8" stroke={k.ink} strokeWidth="5" fill="none" strokeLinecap="round" />,
  }),
  cafe: (k) => ({
    back: <><rect x="6" y="84" width="84" height="10" rx="5" /><path d="M70 44h6a13 13 0 0 1 0 26h-6" fill="none" stroke="url(#G)" strokeWidth="8" /></>,
    front: 'M18 32h56v36a20 20 0 0 1-20 20H38a20 20 0 0 1-20-20z',
    deco: <path d="M36 8q-6 7 0 13M50 6q-6 7 0 13" stroke={k.ink} strokeWidth="4" fill="none" strokeLinecap="round" opacity=".55" />,
  }),
  repas: () => ({
    back: <><rect x="6" y="14" width="9" height="72" rx="4.5" /><path d="M86 14q8 14 0 34v38h-8V14z" /></>,
    front: 'M50 16a34 34 0 1 1 0 68 34 34 0 0 1 0-68z',
    deco: <circle cx="50" cy="50" r="22" fill="none" stroke="#fff" strokeWidth="3" opacity=".75" />,
  }),
  lit: () => ({
    back: <><rect x="6" y="18" width="24" height="70" rx="10" /><rect x="84" y="56" width="10" height="32" rx="5" /></>,
    front: 'M24 48h62a8 8 0 0 1 8 8v22H24z',
    deco: <rect x="30" y="36" width="26" height="14" rx="7" fill="#fff" opacity=".9" />,
  }),
  douche: () => ({
    back: <><path d="M76 10v14" fill="none" stroke="url(#G)" strokeWidth="7" strokeLinecap="round" /><path d="M24 22h52a10 10 0 0 1 10 10v8H14v-8a10 10 0 0 1 10-10z" /></>,
    front: 'M30 52q5 8 0 14q-5-6 0-14zM50 52q5 8 0 14q-5-6 0-14zM70 52q5 8 0 14q-5-6 0-14zM40 72q5 8 0 14q-5-6 0-14zM60 72q5 8 0 14q-5-6 0-14z',
    tint: true,
    deco: null,
  }),
  dents: () => ({
    back: <circle cx="70" cy="28" r="22" />,
    front: 'M30 16q20-8 40 0q16 6 11 28l-7 34q-3 12-9 0l-5-16q-3-7-6 0l-5 16q-6 12-9 0l-7-34q-5-22 11-28z',
    deco: null,
  }),
  medicament: () => ({
    back: <path d="M30 52V30a20 20 0 0 1 40 0v22z" transform="rotate(-40 50 52)" />,
    front: 'M30 52h40v18a20 20 0 0 1-40 0z',
    frontTransform: 'rotate(-40 50 52)',
    deco: null,
  }),
  vetements: () => ({
    back: <circle cx="50" cy="52" r="40" />,
    front: 'M34 14L10 28l10 18 10-6v48h40V40l10 6 10-18-24-14q-6 8-16 8t-16-8z',
    deco: null,
  }),
  lessive: (k) => ({
    back: <><rect x="12" y="6" width="76" height="88" rx="16" /></>,
    front: 'M50 30a26 26 0 1 1 0 52 26 26 0 0 1 0-52z',
    deco: <><circle cx="26" cy="18" r="4" fill="#fff" /><circle cx="38" cy="18" r="4" fill="#fff" opacity=".7" /><path d="M36 60q14-10 28 0" stroke={k.ink} strokeWidth="4" fill="none" strokeLinecap="round" opacity=".5" /></>,
  }),
  poubelle: (k) => ({
    back: <><rect x="12" y="16" width="76" height="12" rx="6" /><rect x="40" y="6" width="20" height="12" rx="4" /></>,
    front: 'M20 32h60l-6 54q-1 8-9 8H35q-8 0-9-8z',
    deco: <g stroke={k.ink} strokeWidth="4" strokeLinecap="round" opacity=".5"><path d="M38 46v34M50 46v34M62 46v34" /></g>,
  }),
  plante: () => ({
    back: <><ellipse cx="34" cy="32" rx="14" ry="26" transform="rotate(-30 34 32)" /><ellipse cx="66" cy="30" rx="14" ry="26" transform="rotate(30 66 30)" /><rect x="47" y="26" width="6" height="34" rx="3" /></>,
    front: 'M24 56h52l-7 32q-1 6-7 6H38q-6 0-7-6z',
    deco: null,
  }),
  sport: () => ({
    back: <><rect x="6" y="28" width="16" height="44" rx="6" /><rect x="78" y="28" width="16" height="44" rx="6" /></>,
    front: 'M22 44h56v12H22zM26 34h12v32H26zM62 34h12v32H62z',
    deco: null,
  }),
  course: (k) => ({
    back: <rect x="6" y="72" width="88" height="14" rx="7" />,
    front: 'M10 72V44q0-8 8-8h16l10 10h14q18 0 30 14l8 12z',
    deco: <g stroke={k.ink} strokeWidth="4" strokeLinecap="round" opacity=".55"><path d="M40 52l6 4M48 48l6 4" /></g>,
  }),
  velo: () => ({
    back: <><circle cx="24" cy="66" r="18" fill="none" stroke="url(#G)" strokeWidth="7" /><circle cx="76" cy="66" r="18" fill="none" stroke="url(#G)" strokeWidth="7" /></>,
    front: 'M30 62l16-28h24l8 28z',
    deco: null,
  }),
  lecture: (k) => ({
    back: <rect x="24" y="8" width="64" height="80" rx="10" transform="rotate(7 56 48)" />,
    front: 'M22 14h44a10 10 0 0 1 10 10v60a10 10 0 0 1-10 10H22a10 10 0 0 1-10-10V24a10 10 0 0 1 10-10z',
    deco: <><g fill={k.ink} opacity=".45"><rect x="24" y="32" width="38" height="5" rx="2.5" /><rect x="24" y="46" width="32" height="5" rx="2.5" /><rect x="24" y="60" width="36" height="5" rx="2.5" /></g><path d="M56 14v22l6-5 6 5V14" fill="url(#G)" /></>,
  }),
  musique: () => ({
    back: <path d="M16 62V50a34 34 0 0 1 68 0v12" fill="none" stroke="url(#G)" strokeWidth="9" strokeLinecap="round" />,
    front: 'M14 56h14a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H14a6 6 0 0 1-6-6V62a6 6 0 0 1 6-6zM72 56h14a6 6 0 0 1 6 6v24a6 6 0 0 1-6 6H72a6 6 0 0 1-6-6V62a6 6 0 0 1 6-6z',
    tint: true,
    deco: null,
  }),
  film: (k) => ({
    back: <path d="M10 30l76-18 4 14-76 18z" />,
    front: 'M20 42h60a10 10 0 0 1 10 10v30a10 10 0 0 1-10 10H20a10 10 0 0 1-10-10V52a10 10 0 0 1 10-10z',
    deco: <path d="M44 58v20l16-10z" fill={k.ink} opacity=".7" />,
  }),
  jeu: (k) => ({
    back: <circle cx="50" cy="32" r="24" />,
    front: 'M28 36h44q18 0 20 20l2 14q2 14-10 14-8 0-14-10l-4-6H34l-4 6q-6 10-14 10Q4 84 6 70l2-14q2-20 20-20z',
    deco: <><path d="M26 54v14M19 61h14" stroke={k.ink} strokeWidth="4" strokeLinecap="round" opacity=".6" /><circle cx="70" cy="56" r="4" fill={k.ink} opacity=".6" /><circle cx="78" cy="65" r="4" fill={k.ink} opacity=".6" /></>,
  }),
  art: () => ({
    back: <rect x="64" y="4" width="10" height="56" rx="5" transform="rotate(30 69 32)" />,
    front: 'M50 14c24 0 42 16 42 34 0 10-8 14-16 12-6-1-10 2-10 8 0 8-6 14-16 14C26 82 8 66 8 46S26 14 50 14z',
    deco: <g><circle cx="30" cy="40" r="6" fill="#F59BB8" /><circle cx="48" cy="30" r="6" fill="#7AABFC" /><circle cx="68" cy="36" r="6" fill="#8DBC58" /><circle cx="28" cy="60" r="6" fill="#F2B35B" /></g>,
  }),
  travail: (k) => ({
    back: <><path d="M38 30v-8q0-6 6-6h12q6 0 6 6v8" fill="none" stroke="url(#G)" strokeWidth="7" strokeLinecap="round" /><rect x="6" y="40" width="88" height="20" rx="8" /></>,
    front: 'M22 32h56a14 14 0 0 1 14 14v34a14 14 0 0 1-14 14H22a14 14 0 0 1-14-14V46a14 14 0 0 1 14-14z',
    deco: <rect x="42" y="52" width="16" height="10" rx="3" fill={k.ink} opacity=".6" />,
  }),
  ordi: () => ({
    back: <rect x="16" y="12" width="68" height="50" rx="8" />,
    front: 'M6 68h88l-6 14q-2 6-8 6H20q-6 0-8-6z',
    deco: <rect x="24" y="20" width="52" height="34" rx="4" fill="#fff" opacity=".3" />,
  }),
  telephone: (k) => ({
    back: <rect x="34" y="8" width="46" height="82" rx="12" transform="rotate(10 57 49)" />,
    front: 'M34 10h28a12 12 0 0 1 12 12v56a12 12 0 0 1-12 12H34a12 12 0 0 1-12-12V22a12 12 0 0 1 12-12z',
    deco: <><rect x="40" y="16" width="16" height="4" rx="2" fill={k.ink} opacity=".5" /><rect x="38" y="80" width="20" height="3" rx="1.5" fill={k.ink} opacity=".5" /></>,
  }),
  ecole: (k) => ({
    back: <path d="M50 14l44 18-44 18L6 32z" />,
    front: 'M24 44h52v22q-26 12-52 0z',
    deco: <path d="M86 34v24" stroke={k.ink} strokeWidth="4" strokeLinecap="round" />,
  }),
  avion: () => ({
    back: <path d="M6 52l44-12 44 12v10l-44-6-44 6z" />,
    front: 'M44 18q6-12 12 0v54l12 10v6l-18-6-18 6v-6l12-10z',
    deco: null,
  }),
  voiture: (k) => ({
    back: <path d="M24 52l10-22q3-6 10-6h12q7 0 10 6l10 22z" />,
    front: 'M12 50h76q8 0 8 8v14q0 6-6 6H10q-6 0-6-6V58q0-8 8-8z',
    deco: <><circle cx="26" cy="80" r="9" fill={k.ink} /><circle cx="74" cy="80" r="9" fill={k.ink} /><rect x="10" y="58" width="12" height="6" rx="3" fill="#fff" /><rect x="78" y="58" width="12" height="6" rx="3" fill="#fff" /></>,
  }),
  train: (k) => ({
    back: <path d="M28 90l8-12M72 90l-8-12" fill="none" stroke="url(#G)" strokeWidth="7" strokeLinecap="round" />,
    front: 'M34 8h32a16 16 0 0 1 16 16v44a12 12 0 0 1-12 12H30a12 12 0 0 1-12-12V24A16 16 0 0 1 34 8z',
    deco: <><rect x="28" y="18" width="44" height="24" rx="6" fill="#fff" opacity=".45" /><circle cx="32" cy="62" r="5" fill={k.ink} /><circle cx="68" cy="62" r="5" fill={k.ink} /></>,
  }),
  coeur: () => ({
    back: <path d="M70 46C58 38 52 31 52 24a10 10 0 0 1 18-5 10 10 0 0 1 18 5c0 7-6 14-18 22z" />,
    front: 'M44 90C16 72 6 56 6 40a19 19 0 0 1 38-9 19 19 0 0 1 38 9c0 16-10 32-38 50z',
    tint: true,
    deco: null,
  }),
  etoile: () => ({
    back: <circle cx="66" cy="34" r="26" />,
    front: 'M44 12l10 22 24 3-18 16 5 24-21-12-21 12 5-24L10 37l24-3z',
    deco: null,
  }),
  gateau: (k) => ({
    back: <><rect x="46" y="14" width="8" height="22" rx="3" /><path d="M50 2q6 7 0 11q-6-4 0-11z" /></>,
    front: 'M22 36h56a10 10 0 0 1 10 10v38H12V46a10 10 0 0 1 10-10z',
    deco: <path d="M12 56q10 8 19 0t19 0 19 0 19 0" stroke="#fff" strokeWidth="4" fill="none" opacity=".9" />,
  }),
  animal: () => ({
    back: <><ellipse cx="24" cy="38" rx="9" ry="12" /><ellipse cx="42" cy="22" rx="9" ry="12" /><ellipse cx="62" cy="22" rx="9" ry="12" /><ellipse cx="80" cy="38" rx="9" ry="12" /></>,
    front: 'M50 44c16 0 30 18 30 32 0 10-8 14-16 12-6-2-10-3-14-3s-8 1-14 3c-8 2-16-2-16-12 0-14 14-32 30-32z',
    deco: null,
  }),
  lune: () => ({
    back: <><path d="M80 12l3 7 7 3-7 3-3 7-3-7-7-3 7-3z" /><path d="M88 46l2 4 4 2-4 2-2 4-2-4-4-2 4-2z" /></>,
    front: 'M56 10a40 40 0 1 0 30 62 32 32 0 1 1-30-62z',
    deco: null,
  }),
  lieu: (k) => ({
    back: <ellipse cx="50" cy="90" rx="28" ry="7" />,
    front: 'M50 6a31 31 0 0 1 31 31c0 24-31 52-31 52S19 61 19 37A31 31 0 0 1 50 6z',
    deco: <circle cx="50" cy="37" r="11" fill={k.ink} opacity=".6" />,
  }),
  idee: (k) => ({
    back: <><rect x="36" y="74" width="28" height="8" rx="4" /><rect x="40" y="84" width="20" height="8" rx="4" /></>,
    front: 'M50 6a30 30 0 0 1 18 54q-4 4-4 10H36q0-6-4-10A30 30 0 0 1 50 6z',
    deco: <path d="M42 50l8 8 8-8" stroke={k.ink} strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" opacity=".6" />,
  }),
  note: (k) => ({
    back: <rect x="70" y="8" width="12" height="66" rx="5" transform="rotate(25 76 41)" />,
    front: 'M18 12h46l18 18v52a8 8 0 0 1-8 8H18a8 8 0 0 1-8-8V20a8 8 0 0 1 8-8z',
    deco: <g fill={k.ink} opacity=".45"><rect x="22" y="40" width="44" height="5" rx="2.5" /><rect x="22" y="54" width="38" height="5" rx="2.5" /><rect x="22" y="68" width="30" height="5" rx="2.5" /></g>,
  }),
  flocon: () => ({
    back: <circle cx="50" cy="50" r="40" />,
    front: 'M50 8l7 24 24-7-17 18 17 18-24-7-7 24-7-24-24 7 17-18-17-18 24 7z',
    deco: null,
  }),
  argent: (k) => ({
    back: <><rect x="48" y="58" width="44" height="12" rx="6" /><rect x="48" y="72" width="44" height="12" rx="6" /><rect x="48" y="44" width="44" height="12" rx="6" /></>,
    front: 'M36 24a28 28 0 1 1 0 56 28 28 0 0 1 0-56z',
    deco: <text x="36" y="63" textAnchor="middle" fontSize="28" fontWeight="800" fill={k.ink} fontFamily="Figtree, system-ui, sans-serif">€</text>,
  }),
};

/** Couleurs d'origine : [claire, soutenue] */
export const EXTRA_COLORS = {
  reveil: ['#FFC2A8', '#E8412C'], cafe: ['#E8C9A8', '#8A5A3A'], repas: ['#FFD3A8', '#E8772C'], lit: ['#C9D4FF', '#4F5FD8'],
  douche: ['#B8E8FF', '#2A9AD8'], dents: ['#E0F4FF', '#6AAFD8'], medicament: ['#FFC2D6', '#E23E74'], vetements: ['#C8F0E0', '#2FA37A'],
  lessive: ['#D8E6FF', '#5B7BE0'], poubelle: ['#D8E8C8', '#5E8A3A'], plante: ['#C2E88A', '#3F8A2A'], sport: ['#FFB8A8', '#D83A2C'],
  course: ['#FFD08A', '#E8772C'], velo: ['#A9E0FF', '#2A7AD8'], lecture: ['#FFE0A8', '#C8772C'], musique: ['#E0CBFF', '#7C4DF0'],
  film: ['#CFCFDB', '#3A3A4A'], jeu: ['#C8C2FF', '#5B4AE0'], art: ['#FFE6B8', '#C89A4A'], travail: ['#E8C9A8', '#7A4F2A'],
  ordi: ['#D8DEEA', '#5A6478'], telephone: ['#C9D4FF', '#3F4FC8'], ecole: ['#C9C9D8', '#2A2A3A'], avion: ['#A9C9FF', '#2F63F0'],
  voiture: ['#FFB39F', '#D8362C'], train: ['#C2F0E8', '#1F9A8A'], coeur: ['#FFB8C8', '#E8305A'], etoile: ['#FFE38F', '#EE9A10'],
  gateau: ['#FFD6E4', '#E8608A'], animal: ['#F0D2B8', '#A8643A'], lune: ['#D8D2FF', '#5B4AC8'], lieu: ['#FFB39F', '#E8412C'],
  idee: ['#FFF0A8', '#E8B010'], note: ['#FFF0B8', '#D8A82C'], argent: ['#FFE6A8', '#D89A1A'], flocon: ['#CFEFFF', '#3A8AD8'],
};

/** Bibliothèque affichée dans le sélecteur : nom, catégorie, mots pour la recherche */
export const LIB = [
  ['Quotidien', [['reveil', 'Réveil', 'matin lever alarme heure'], ['cafe', 'Café', 'thé petit-déjeuner boisson tasse'], ['repas', 'Repas', 'déjeuner dîner manger assiette'], ['menus', 'Cuisine', 'plat cloche restaurant recette'],
    ['lit', 'Sommeil', 'dormir lit coucher sieste nuit'], ['lune', 'Nuit', 'soir dormir lune'], ['douche', 'Douche', 'bain toilette laver'], ['dents', 'Dents', 'brosser dentiste'],
    ['medicament', 'Médicament', 'pilule santé soin traitement'], ['routines', 'Soin', 'crème flacon beauté'], ['vetements', 'Vêtements', 'habiller tenue'], ['journee', 'Journée', 'soleil météo']]],
  ['Maison', [['accueil', 'Maison', 'foyer domicile'], ['menage', 'Ménage', 'nettoyer spray propre'], ['lessive', 'Lessive', 'linge machine laver'], ['poubelle', 'Poubelles', 'déchets sortir'],
    ['plante', 'Plantes', 'arroser jardin fleur'], ['animal', 'Animal', 'chien chat patte nourrir'], ['outils', 'Privé', 'cadenas sécurité'], ['reglages', 'Réglages', 'engrenage bricolage']]],
  ['Activités', [['sport', 'Sport', 'muscu salle haltère'], ['course', 'Course', 'courir footing basket marche'], ['velo', 'Vélo', 'balade bicyclette'], ['lecture', 'Lecture', 'livre lire'],
    ['musique', 'Musique', 'écouter casque podcast'], ['chansons', 'Chant', 'chanson karaoké note'], ['film', 'Film', 'série télé cinéma'], ['jeu', 'Jeu', 'jeux vidéo manette'], ['art', 'Art', 'peinture dessin créatif']]],
  ['Travail', [['travail', 'Travail', 'bureau mallette réunion'], ['ordi', 'Ordinateur', 'écran laptop'], ['telephone', 'Téléphone', 'appeler appel'], ['ecole', 'Études', 'école cours révision'],
    ['note', 'Note', 'écrire mémo'], ['idee', 'Idée', 'ampoule réfléchir'], ['taches', 'À faire', 'tâche cocher'], ['listes', 'Liste', 'bloc-notes']]],
  ['Sorties', [['voyages', 'Valise', 'voyage vacances bagage'], ['avion', 'Avion', 'vol aéroport'], ['voiture', 'Voiture', 'route conduire'], ['train', 'Train', 'gare métro transport'],
    ['lieu', 'Lieu', 'adresse endroit carte'], ['flocon', 'Hiver', 'neige ski patinoire froid'], ['courses', 'Courses', 'panier supermarché'], ['achats', 'Cadeau', 'achat présent'], ['gateau', 'Anniversaire', 'fête gâteau']]],
  ['Vie', [['coeur', 'Cœur', 'amour couple'], ['etoile', 'Étoile', 'favori important'], ['agenda', 'Rendez-vous', 'calendrier date'], ['rebours', 'Chrono', 'minuteur horloge'],
    ['comptes', 'Argent', 'portefeuille banque'], ['argent', 'Pièces', 'payer rembourser'], ['partage', 'Partage', 'dépense'], ['actions', 'Énergie', 'éclair rapide'], ['plus', 'Autre', 'grille divers']]],
];

/* Anciennes icônes (Phosphor, Material…) → icône en verre la plus proche, pour le design Plein Jour */
const MAP = [['alarm', 'reveil'], ['sun', 'journee'], ['moon', 'lune'], ['bed', 'lit'], ['coffee', 'cafe'], ['tea', 'cafe'], ['mug', 'cafe'], ['fork-knife', 'repas'], ['silverware', 'repas'],
  ['cooking', 'menus'], ['bowl', 'repas'], ['hamburger', 'repas'], ['pizza', 'repas'], ['food', 'repas'], ['cake', 'gateau'], ['shower', 'douche'], ['bathtub', 'douche'], ['tooth', 'dents'],
  ['pill', 'medicament'], ['first-aid', 'medicament'], ['medical', 'medicament'], ['heart', 'coeur'], ['barbell', 'sport'], ['dumbbell', 'sport'], ['run', 'course'], ['sneaker', 'course'], ['walk', 'course'],
  ['bicycle', 'velo'], ['bike', 'velo'], ['book', 'lecture'], ['headphones', 'musique'], ['music', 'chansons'], ['television', 'film'], ['film', 'film'], ['movie', 'film'], ['game', 'jeu'],
  ['palette', 'art'], ['paint', 'art'], ['briefcase', 'travail'], ['laptop', 'ordi'], ['desktop', 'ordi'], ['monitor', 'ordi'], ['phone', 'telephone'], ['graduation', 'ecole'], ['school', 'ecole'],
  ['airplane', 'avion'], ['car', 'voiture'], ['train', 'train'], ['bus', 'train'], ['gift', 'achats'], ['shopping-cart', 'courses'], ['cart', 'courses'], ['basket', 'courses'], ['bag', 'achats'],
  ['house', 'accueil'], ['home', 'accueil'], ['broom', 'menage'], ['spray', 'menage'], ['washing', 'lessive'], ['t-shirt', 'vetements'], ['shirt', 'vetements'], ['trash', 'poubelle'], ['delete', 'poubelle'],
  ['plant', 'plante'], ['flower', 'plante'], ['tree', 'plante'], ['leaf', 'plante'], ['paw', 'animal'], ['dog', 'animal'], ['cat', 'animal'], ['star', 'etoile'], ['map-pin', 'lieu'], ['map-marker', 'lieu'],
  ['lightbulb', 'idee'], ['note', 'note'], ['pencil', 'note'], ['money', 'argent'], ['coin', 'argent'], ['cash', 'argent'], ['wallet', 'comptes'], ['calendar', 'agenda'], ['clock', 'rebours'],
  ['timer', 'rebours'], ['lock', 'outils'], ['gear', 'reglages'], ['cog', 'reglages'], ['lightning', 'actions'], ['check', 'taches'], ['list', 'listes'], ['suitcase', 'voyages'], ['luggage', 'voyages'],
  ['snow', 'flocon'], ['drop', 'routines'], ['lotion', 'routines'], ['sparkle', 'menage'], ['users', 'partage'], ['person', 'partage'], ['mountains', 'voyages'], ['swimming', 'sport'], ['soccer', 'sport']];
export function glassFor(icon) {
  if (!icon || typeof icon !== 'string') return null;
  if (icon.startsWith('glass:')) return icon.slice(6);
  const m = icon.match(/^(?:ph|mdi):(.+)$/);
  if (!m) return null;
  const name = m[1];
  const hit = MAP.find(([k]) => name.includes(k));
  return hit ? hit[1] : null;
}
