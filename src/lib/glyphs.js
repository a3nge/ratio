// Ratio — un seul jeu de pictogrammes pour les rubriques : le même dans la barre (au trait)
// et dans les icônes en verre (accueil, barre latérale, réglages). Grille 24 × 24, trait arrondi.
export const GLYPH = {
  accueil: 'M4 11l8-7 8 7M6 10v10h12V10',
  agenda: 'M5.5 5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 3v4M16 3v4',
  listes: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  taches: 'M5 12.5l4.5 4.5L19 7.5',
  courses: 'M3 4h2l2.4 11h10.6l2-8H6.2M9 19.5h.01M17 19.5h.01',
  achats: 'M5 8h14l-1 12H6L5 8zM9 8V6.5a3 3 0 0 1 6 0V8',
  chansons: 'M9 18V5l11-2v13M6.5 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17.5 13.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  voyages: 'M3 11l18-8-8 18-2-8z',
  comptes: 'M17 7a6 6 0 1 0 0 10M4 10h9M4 14h9',
  rib: 'M4 7h16v11H4zM4 11h16M8 15h3',
  journee: 'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5',
  menus: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 3c-2 2-2 6 0 8v10',
  routines: 'M4 12a8 8 0 0 1 14-5.3M20 12a8 8 0 0 1-14 5.3M18 3v4h-4M6 21v-4h4',
  menage: 'M11 4l1.8 4.2L17 10l-4.2 1.8L11 16l-1.8-4.2L5 10l4.2-1.8zM18.5 15v4M16.5 17h4',
  partage: 'M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM3 20c0-3 3-5 6-5s6 2 6 5M16 11a2.5 2.5 0 1 0 0-5M17 15c2.5.3 4 2 4 4',
  outils: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3',
  rebours: 'M12 6a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15zM12 10v3.5l2.5 2M9.5 3h5',
  actions: 'M5 6h14M5 12h10M5 18h6',
  reglages: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
};

/* Couleurs d'origine des icônes en verre (avant-plan clair, arrière-plan soutenu) et leur recette :
   « pile » (calendrier : fond en dégradé, verre dépoli devant) ou « decale » (maison : fond décalé, verre teinté devant). */
export const GLASS = {
  accueil: { v: 'decale', c: ['#C4B5FC', '#5C33F6'], shape: 'maison', dome: true },
  agenda: { v: 'pile', c: ['#FF9900', '#FF004D'], cal: true },
  listes: { v: 'pile', c: ['#E0CBFF', '#7C4DF0'] },
  taches: { v: 'pile', c: ['#FFC2D6', '#E23E74'] },
  courses: { v: 'pile', c: ['#C2E88A', '#4F9A22'] },
  achats: { v: 'decale', c: ['#F3E3CF', '#B98A5A'] },
  chansons: { v: 'decale', c: ['#FFC2E2', '#C2357E'] },
  voyages: { v: 'pile', c: ['#A9C9FF', '#2F63F0'] },
  comptes: { v: 'decale', c: ['#FFE2A8', '#E8891C'] },
  rib: { v: 'decale', c: ['#D6EFC4', '#5E9E3A'] },
  journee: { v: 'pile', c: ['#FFE38F', '#EE8A10'] },
  menus: { v: 'pile', c: ['#FFB39F', '#E8412C'] },
  routines: { v: 'decale', c: ['#CFF2A6', '#3FA34A'] },
  menage: { v: 'decale', c: ['#A8F2EE', '#0A9FA8'], shape: 'maison' },
  partage: { v: 'decale', c: ['#FFC6DA', '#E2507F'] },
  outils: { v: 'decale', c: ['#DCDCE4', '#55556A'] },
  rebours: { v: 'pile', c: ['#F7A8B8', '#8E2A44'] },
  actions: { v: 'pile', c: ['#FFD0A8', '#E86A2C'] },
  reglages: { v: 'pile', c: ['#E4E4EA', '#55556A'] },
};
