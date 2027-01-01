// Ratio — icônes en verre : chaque icône EST l'objet (calendrier, maison, bloc-notes, panier, valise, portefeuille…),
// dessiné de face en calques, comme les icônes Liquid Glass d'Apple et les tutoriels « glass effect » :
//  · un calque du fond en dégradé (couleur claire → couleur soutenue), avec une ombre intérieure claire ;
//  · un calque de verre devant : il floute réellement le fond qu'il recouvre, blanchit vers le bas (verre dépoli)
//    ou se teinte (verre coloré), avec un liseré en dégradé blanc → transparent, la lumière venant du haut ;
//  · les détails par-dessus (anneaux, lignes, fermoir…).
// Couleurs : celles d'origine, celles de la rubrique, ou une couleur choisie (Réglages › Apparence), et sa partenaire.
import { useId } from 'react';
import { duoOf, contrastOf, mix, hueMid } from '../lib/colors.js';
import { usePrefs } from '../lib/prefs.js';
import { pjOf, RUB_ACCENT } from '../lib/design.js';
import { GLASS } from '../lib/glyphs.js';
import { EXTRA_SHAPES, EXTRA_COLORS } from './glassLib.jsx';

const JOURS = ['DIM.', 'LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.'];
const lightFirst = (a, b) => (contrastOf(a, '#FFFFFF') < contrastOf(b, '#FFFFFF') ? [a, b] : [b, a]);
function deepInk(c) {
  let x = c;
  for (let t = 0.15; t <= 0.75 && contrastOf(x, '#FFFFFF') < 3; t += 0.15) x = mix(c, '#1A1214', t);
  return x;
}
function gearPath(cx, cy, r1, r2, n) {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a0 = (Math.PI * i) / n - Math.PI / (n * 3), a1 = (Math.PI * i) / n + Math.PI / (n * 3);
    const r = i % 2 ? r1 : r2;
    pts.push(`${cx + r * Math.cos(a0)} ${cy + r * Math.sin(a0)}`, `${cx + r * Math.cos(a1)} ${cy + r * Math.sin(a1)}`);
  }
  return `M${pts.join(' L')}Z`;
}

/* Chaque objet : back (calques colorés), front (forme de verre), tint (verre coloré plutôt que dépoli), deco (détails) */
const SHAPES = {
  agenda: (k) => ({
    back: <rect x="10" y="16" width="80" height="40" rx="16" />,
    front: 'M26 36h48a16 16 0 0 1 16 16v24a16 16 0 0 1-16 16H26a16 16 0 0 1-16-16V52a16 16 0 0 1 16-16z',
    deco: <>
      <rect x="29" y="6" width="9" height="21" rx="4.5" fill="#fff" /><rect x="62" y="6" width="9" height="21" rx="4.5" fill="#fff" />
      <text x="50" y="53" textAnchor="middle" fontSize="11" fontWeight="800" fill="#fff" fontFamily="Figtree, system-ui, sans-serif" letterSpacing=".5">{k.day}</text>
      <text x="50" y="84" textAnchor="middle" fontSize="30" fontWeight="800" fill="#111113" fontFamily="Figtree, system-ui, sans-serif" letterSpacing="-1">{k.date}</text>
    </>,
  }),
  accueil: () => ({
    tint: true,
    back: <path d="M58 16q4-3 8 0l20 16q3 2.5 3 6.5V64q0 7-7 7H43q-7 0-7-7V38.5q0-4 3-6.5z" />,
    front: 'M34 30q5-4 10 0l26 21q3 2.5 3 6.5V85q0 8-8 8H16q-8 0-8-8V57.5q0-4 3-6.5z',
    deco: <path d="M28 93V80a12 12 0 0 1 24 0v13z" fill="url(#W)" />,
  }),
  listes: (k) => ({
    back: <rect x="26" y="10" width="62" height="78" rx="14" transform="rotate(9 57 49)" />,
    front: 'M28 18h34a14 14 0 0 1 14 14v48a14 14 0 0 1-14 14H28a14 14 0 0 1-14-14V32a14 14 0 0 1 14-14z',
    deco: <g fill={k.ink}>
      <path d="M22 41l4 4 7-8" stroke={k.ink} strokeWidth="3.6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="38" y="38" width="28" height="6" rx="3" opacity=".55" />
      <circle cx="27" cy="58" r="4" opacity=".8" /><rect x="38" y="55" width="24" height="6" rx="3" opacity=".55" />
      <circle cx="27" cy="75" r="4" opacity=".8" /><rect x="38" y="72" width="28" height="6" rx="3" opacity=".55" />
    </g>,
  }),
  taches: (k) => ({
    back: <circle cx="62" cy="38" r="28" />,
    front: 'M30 30h24a18 18 0 0 1 18 18v24a18 18 0 0 1-18 18H30a18 18 0 0 1-18-18V48a18 18 0 0 1 18-18z',
    deco: <path d="M27 61l10 10 20-22" stroke={k.ink} strokeWidth="7" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  }),
  courses: () => ({
    tint: true,
    back: <><path d="M40 40V30a16 16 0 0 1 32 0v10" fill="none" stroke="url(#G)" strokeWidth="7" strokeLinecap="round" /><path d="M30 38h58l-5 46q-1 8-9 8H44q-8 0-9-8z" /></>,
    front: 'M10 52h62l-5 36q-1 7-8 7H23q-7 0-8-7z',
    deco: <g stroke="#fff" strokeWidth="4" strokeLinecap="round" opacity=".9"><path d="M28 64v18M41 64v18M54 64v18" /></g>,
  }),
  achats: (k) => ({
    back: <><circle cx="40" cy="20" r="9" /><circle cx="60" cy="20" r="9" /><rect x="10" y="24" width="80" height="24" rx="9" /></>,
    front: 'M26 44h48a10 10 0 0 1 10 10v30a10 10 0 0 1-10 10H26a10 10 0 0 1-10-10V54a10 10 0 0 1 10-10z',
    deco: <rect x="45" y="44" width="10" height="50" fill={k.ink} opacity=".45" />,
  }),
  chansons: () => ({
    tint: true,
    back: <><circle cx="60" cy="42" r="32" /></>,
    front: 'M24 32h28a14 14 0 0 1 14 14v34a14 14 0 0 1-14 14H24a14 14 0 0 1-14-14V46a14 14 0 0 1 14-14z',
    deco: <path d="M44 48v24a7 7 0 1 1-4-6.3V52l12-3" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" strokeLinejoin="round" />,
  }),
  voyages: (k) => ({
    back: <><path d="M40 26v-8q0-6 6-6h10q6 0 6 6v8" fill="none" stroke="url(#G)" strokeWidth="7" strokeLinecap="round" /><rect x="28" y="22" width="62" height="64" rx="14" /></>,
    front: 'M28 30h36a14 14 0 0 1 14 14v36a14 14 0 0 1-14 14H28a14 14 0 0 1-14-14V44a14 14 0 0 1 14-14z',
    deco: <g fill={k.ink} opacity=".5"><rect x="29" y="30" width="6" height="64" /><rect x="57" y="30" width="6" height="64" /></g>,
  }),
  comptes: () => ({
    tint: true,
    back: <rect x="22" y="8" width="64" height="42" rx="9" transform="rotate(-10 54 29)" />,
    front: 'M26 34h48a16 16 0 0 1 16 16v26a16 16 0 0 1-16 16H26a16 16 0 0 1-16-16V50a16 16 0 0 1 16-16z',
    deco: <><rect x="62" y="52" width="28" height="22" rx="11" fill="#fff" opacity=".9" /><circle cx="73" cy="63" r="4.5" fill="url(#G)" /></>,
  }),
  rib: (k) => ({
    back: <rect x="6" y="16" width="70" height="46" rx="10" />,
    front: 'M32 36h50a10 10 0 0 1 10 10v26a10 10 0 0 1-10 10H32a10 10 0 0 1-10-10V46a10 10 0 0 1 10-10z',
    deco: <><rect x="32" y="48" width="14" height="10" rx="3" fill={k.ink} opacity=".6" /><rect x="32" y="66" width="40" height="5" rx="2.5" fill={k.ink} opacity=".45" /></>,
  }),
  journee: () => ({
    back: <><circle cx="62" cy="38" r="26" /><g stroke="url(#G)" strokeWidth="5" strokeLinecap="round"><path d="M62 4v4M90 38h4M82 18l3-3M42 18l-3-3" /></g></>,
    front: 'M24 92h50a16 16 0 0 0 1-32 22 22 0 0 0-42-3 16 16 0 0 0-9 35z',
    deco: null,
  }),
  menus: () => ({
    back: <><circle cx="50" cy="28" r="6" /><rect x="6" y="78" width="88" height="12" rx="6" /></>,
    front: 'M14 80a36 36 0 0 1 72 0z',
    deco: <path d="M30 66a22 22 0 0 1 14-16" stroke="#fff" strokeWidth="4" fill="none" strokeLinecap="round" opacity=".9" />,
  }),
  routines: (k) => ({
    back: <><path d="M44 8h20v8h-6v10H46V16h-6z" /><rect x="36" y="24" width="28" height="14" rx="4" /></>,
    front: 'M40 34h20a16 16 0 0 1 16 16v28a16 16 0 0 1-16 16H40a16 16 0 0 1-16-16V50a16 16 0 0 1 16-16z',
    deco: <path d="M50 52q10 11 10 18a10 10 0 0 1-20 0q0-7 10-18z" fill={k.ink} opacity=".7" />,
  }),
  menage: () => ({
    tint: true,
    back: <><path d="M26 14h30q10 0 12 10l4 14H26z" /><rect x="70" y="18" width="16" height="8" rx="3" /></>,
    front: 'M30 36h34l6 16v32q0 9-9 9H33q-9 0-9-9V52z',
    deco: <g fill="#fff"><path d="M86 52l2 5 5 2-5 2-2 5-2-5-5-2 5-2z" /><path d="M47 60l2.5 6 6 2.5-6 2.5-2.5 6-2.5-6-6-2.5 6-2.5z" opacity=".9" /></g>,
  }),
  partage: (k) => ({
    back: <circle cx="62" cy="38" r="28" />,
    front: 'M40 30a30 30 0 1 1 0 60 30 30 0 0 1 0-60z',
    deco: <text x="40" y="71" textAnchor="middle" fontSize="30" fontWeight="800" fill={k.ink} fontFamily="Figtree, system-ui, sans-serif">€</text>,
  }),
  outils: (k) => ({
    back: <path d="M32 48V34a18 18 0 0 1 36 0v14" fill="none" stroke="url(#G)" strokeWidth="10" strokeLinecap="round" />,
    front: 'M32 44h36a14 14 0 0 1 14 14v22a14 14 0 0 1-14 14H32a14 14 0 0 1-14-14V58a14 14 0 0 1 14-14z',
    deco: <g fill={k.ink}><circle cx="50" cy="64" r="6" /><rect x="47" y="66" width="6" height="14" rx="3" /></g>,
  }),
  reglages: (k) => ({
    back: <path d={gearPath(50, 50, 30, 42, 8)} />,
    front: 'M50 28a22 22 0 1 1 0 44 22 22 0 0 1 0-44z',
    deco: <circle cx="50" cy="50" r="7" fill={k.ink} opacity=".7" />,
  }),
  plus: () => ({
    back: <><rect x="10" y="10" width="36" height="36" rx="11" /><rect x="54" y="54" width="36" height="36" rx="11" /></>,
    front: 'M65 10h14a11 11 0 0 1 11 11v14a11 11 0 0 1-11 11H65a11 11 0 0 1-11-11V21a11 11 0 0 1 11-11zM21 54h14a11 11 0 0 1 11 11v14a11 11 0 0 1-11 11H21a11 11 0 0 1-11-11V65a11 11 0 0 1 11-11z',
    deco: null,
  }),
  rebours: (k) => ({
    back: <><rect x="43" y="4" width="14" height="10" rx="4" /><circle cx="50" cy="56" r="38" /></>,
    front: 'M50 30a26 26 0 1 1 0 52 26 26 0 0 1 0-52z',
    deco: <path d="M50 56V42M50 56l9 6" stroke={k.ink} strokeWidth="5" fill="none" strokeLinecap="round" />,
  }),
  actions: () => ({
    tint: true,
    back: <circle cx="60" cy="40" r="30" />,
    front: 'M46 10L20 58h22l-6 34 38-52H52z',
    deco: null,
  }),
};

/** Couleur d'une icône : explicite > au choix (Réglages) > couleur de la rubrique > d'origine */
function colorOf(kind, prefs) {
  const pj = pjOf(prefs);
  const per = pj.tabs?.[kind]?.icon || {};
  const mode = per.mode || pj.iconMode || 'origine';
  if (mode === 'perso' && per.color) return per.color;
  if (mode === 'rubrique' && RUB_ACCENT[kind]) return pj.tabs?.[kind]?.halo || pj.tabs?.[kind]?.bg || RUB_ACCENT[kind];
  return null;
}

export default function GlassIcon({ kind, color, size = 44, date, className = '' }) {
  const prefs = usePrefs();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const base = GLASS[kind] || (EXTRA_COLORS[kind] ? { c: EXTRA_COLORS[kind] } : GLASS.listes);
  const chosen = color || colorOf(kind, prefs);
  const [c1, c2] = chosen ? lightFirst(chosen, duoOf(chosen)) : base.c;
  const ink = deepInk(c2);
  const mid = hueMid(c1, c2);
  const day = date || new Date();
  const shape = (SHAPES[kind] || EXTRA_SHAPES[kind] || SHAPES.listes)({ ink, day: JOURS[day.getDay()], date: day.getDate() });
  const ft = shape.frontTransform;
  const id = (n) => `${n}${uid}`;
  const tintFront = mix(c1, c2, 0.45);
  return (
    <svg className={'gi ' + className} width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ '--s': `${size}px` }}>
      <defs>
        <linearGradient id={id('G')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c1} />{mid && <stop offset=".5" stopColor={mid} />}<stop offset="1" stopColor={c2} /></linearGradient>
        <linearGradient id={id('F')} x1="0" y1="0" x2="0" y2="1">
          {shape.tint
            ? <><stop offset="0" stopColor={mix(tintFront, '#FFFFFF', 0.35)} stopOpacity=".62" /><stop offset="1" stopColor={tintFront} stopOpacity=".72" /></>
            : <><stop offset="0" stopColor="#fff" stopOpacity=".22" /><stop offset=".55" stopColor="#fff" stopOpacity=".55" /><stop offset="1" stopColor="#fff" stopOpacity=".95" /></>}
        </linearGradient>
        <linearGradient id={id('E')} x1="0" y1="0" x2=".5" y2="1"><stop offset="0" stopColor="#fff" stopOpacity="1" /><stop offset=".6" stopColor="#fff" stopOpacity=".15" /><stop offset="1" stopColor="#fff" stopOpacity=".35" /></linearGradient>
        <linearGradient id={id('W')} x1="0" y1="0" x2="0" y2="1"><stop offset=".3" stopColor="#fff" /><stop offset="1" stopColor="#fff" stopOpacity=".55" /></linearGradient>
        <linearGradient id={id('H')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".55" /><stop offset=".35" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <clipPath id={id('C')}><path d={shape.front} transform={ft} /></clipPath>
        <filter id={id('B')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={id('S')} x="-30%" y="-30%" width="160%" height="160%"><feDropShadow dx="0" dy="4" stdDeviation="4" floodColor="#000" floodOpacity=".28" /></filter>
      </defs>
      <IdScope map={{ G: id('G'), W: id('W') }}>
        {/* Fond : calques colorés, lumière du haut */}
        <g fill={`url(#${id('G')})`}>{shape.back}</g>
        <g fill={`url(#${id('H')})`} style={{ mixBlendMode: 'screen' }}>{shape.back}</g>
        {/* Verre : le fond flouté à travers, la matière, le liseré */}
        <g filter={`url(#${id('S')})`}>
          <g clipPath={`url(#${id('C')})`}><g filter={`url(#${id('B')})`} fill={`url(#${id('G')})`}>{shape.back}</g></g>
          <path d={shape.front} fill={`url(#${id('F')})`} transform={ft} />
        </g>
        <path d={shape.front} fill="none" stroke={`url(#${id('E')})`} strokeWidth="1.8" transform={ft} />
        {shape.deco}
      </IdScope>
    </svg>
  );
}

/* Remplace url(#G) / url(#W) dans les calques par les identifiants uniques de l'icône */
function IdScope({ map, children }) {
  const walk = (node) => {
    if (Array.isArray(node)) return node.map(walk);
    if (!node || typeof node !== 'object' || !node.props) return node;
    const p = {};
    for (const [k, v] of Object.entries(node.props)) {
      if (k === 'children') continue;
      p[k] = typeof v === 'string' ? v.replace(/url\(#(G|W)\)/g, (_, n) => `url(#${map[n]})`) : v;
    }
    const kids = node.props.children;
    return { ...node, props: { ...node.props, ...p, children: kids === undefined ? kids : walk(kids) } };
  };
  return <>{walk(children)}</>;
}

/* Icône d'en-tête des modules de l'accueil : en verre en Plein Jour, pastille d'origine sinon */
const HEAD_KIND = [['Ménage', 'menage'], ['Produits', 'menage'], ['Partage', 'partage'], ['Voyages', 'voyages'], ['Valise', 'voyages'], ['Outils', 'outils'],
  ['Personnes', 'partage'], ['Comptes', 'comptes'], ['Prochains', 'rebours'], ['Repas', 'menus'], ['Aujourd', 'agenda'], ['À faire', 'taches'], ['Soins', 'routines'], ['Mes outils', 'plus']];
export function HeadIcon({ icon, title = '', color, children }) {
  const pj = (usePrefs()?.design === 'pleinjour');
  if (!pj) return children;
  const kind = (HEAD_KIND.find(([t]) => title.startsWith(t)) || [null, 'listes'])[1];
  void icon;
  return <GlassIcon kind={kind} size={34} color={color} className="hc-glass" />;
}
