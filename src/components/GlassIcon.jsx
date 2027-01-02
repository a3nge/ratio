// Ratio — icônes Liquid Glass (design Plein Jour) : une icône plate de la bibliothèque (Phosphor, Material…),
// posée sans bloc de couleur, devient un objet de verre de sa propre couleur :
//  · remplissage en dégradé de sa couleur (plus clair en haut à gauche, plus soutenu en bas à droite) ;
//  · reflet du haut, découpé dans la forme de l'icône (la lumière vient du dessus, comme chez Apple) ;
//  · liseré intérieur clair et ombre portée teintée, pour le relief.
// Sur un bloc coloré, l'icône reste plate (voir DayIcon).
import { useEffect, useId, useState } from 'react';
import { BUNDLED } from '../lib/dayIcons.js';
import { contrastOf, mix, toOklch, fromOklch } from '../lib/colors.js';
import { usePrefs } from '../lib/prefs.js';
import { pjOf, RUB_ACCENT } from '../lib/design.js';
import { GLASS } from '../lib/glyphs.js';

/* Bibliothèque complète, chargée à la demande (la même que le sélecteur d'icônes) */
let LIB = null;
let loading = null;
const waiting = new Set();
function useLib(need) {
  const [, force] = useState(0);
  useEffect(() => {
    if (!need || LIB) return undefined;
    const f = () => force((x) => x + 1);
    waiting.add(f);
    if (!loading) loading = import('../lib/iconLib.js').then((m) => { LIB = m; waiting.forEach((w) => w()); waiting.clear(); }).catch(() => {});
    return () => waiting.delete(f);
  }, [need]);
}
export function glyphSvg(icon) {
  if (!icon) return null;
  if (BUNDLED[icon]) return { body: BUNDLED[icon].b, vb: 256 };
  const x = LIB?.ICONS?.[icon];
  return x ? { body: x[0], vb: x[1] } : null;
}

/* Rubriques et objets de Ratio → icône de la bibliothèque */
const GEAR = 'M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7zm9.1 4.9-1.9 1.1.2 2.2-2.1 2.1-2.2-.2-1.1 1.9h-3l-1.1-1.9-2.2.2-2.1-2.1.2-2.2-1.9-1.1v-3l1.9-1.1-.2-2.2 2.1-2.1 2.2.2L10.5 2h3l1.1 1.9 2.2-.2 2.1 2.1-.2 2.2 1.9 1.1z';
export const KIND_ICON = {
  accueil: 'ph:house-fill', agenda: 'ph:calendar-dots-fill', listes: 'ph:list-checks-fill', taches: 'ph:seal-check-fill', courses: 'ph:shopping-cart-fill',
  achats: 'ph:bag-fill', chansons: 'ph:music-notes-fill', voyages: 'ph:suitcase-rolling-fill', comptes: 'ph:credit-card-fill', rib: 'ph:bank-fill',
  journee: 'ph:sun-horizon-fill', menus: 'ph:fork-knife-fill', routines: 'ph:drop-fill', menage: 'ph:sparkle-fill', partage: 'ph:users-three-fill',
  outils: 'ph:lock-fill', reglages: { d: GEAR, vb: 24 }, plus: 'ph:squares-four-fill', rebours: 'ph:timer-fill', actions: 'ph:lightning-fill',
};
/** Couleur d'une icône de rubrique : au choix (Réglages) > couleur de la rubrique > d'origine */
/** Couleur d'icône d'une rubrique (celle des modules de l'accueil), comme GlassIcon la calcule */
export function iconColorOf(kind, prefs) { return colorOf(kind, prefs) || GLASS[kind]?.c?.[1] || '#B995F6'; }
function colorOf(kind, prefs) {
  const pj = pjOf(prefs);
  const per = pj.tabs?.[kind]?.icon || {};
  const mode = per.mode || pj.iconMode || 'origine';
  if (mode === 'perso' && per.color) return per.color;
  if (mode === 'rubrique' && RUB_ACCENT[kind]) return pj.tabs?.[kind]?.halo || pj.tabs?.[kind]?.bg || RUB_ACCENT[kind];
  return null;
}
/** Deux tons du verre : clair en haut, soutenu en bas, assez lumineux pour se voir sur le fond sombre */
/* Les teintes du verre restent celles de la couleur choisie : même teinte, même saturation.
   Seule la clarté varie (reflet clair en haut, couleur exacte en bas) ; une couleur trop sombre
   pour le fond est juste remontée jusqu'à être visible (3:1). */
function tones(c) {
  try {
    const hex = String(c || '').toUpperCase();
    if (!/^#[0-9A-F]{6}$/.test(hex)) throw 0;
    let [L, C, H] = toOklch(hex);
    let base = hex;
    for (let i = 0; i < 20 && contrastOf(base, '#0B0B0E') < 3; i++) { L += 0.025; base = fromOklch(Math.min(0.97, L), C, H); }
    const light = fromOklch(Math.min(0.97, L + 0.13), C * 0.9, H);
    return [light, base];
  } catch {
    const lum = contrastOf(c, '#000000');
    const base = lum < 4 ? mix(c, '#FFFFFF', 0.25) : c;
    return [mix(base, '#FFFFFF', 0.3), base];
  }
}

/** Une icône plate de la bibliothèque, transformée en verre de sa couleur */
export function GlassGlyph({ icon, d, vb: vbIn, color = '#F59BB8', size = 24, className = '', sheen = false }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svg = d ? null : glyphSvg(icon);
  useLib(!d && !svg && !!icon);
  const vb = d ? vbIn || 24 : svg?.vb || 256;
  if (!d && !svg) return <span className={'gi ' + className} style={{ width: size, height: size, display: 'inline-block' }} aria-hidden="true" />;
  const [c1, c2] = tones(color);
  // Couleur sombre sur fond sombre : reflet plus franc et liseré clair, pour que l'icône se détache
  const dk = (() => { try { return contrastOf(String(color), '#0B0B0E') < 4.5; } catch { return false; } })();
  const id = (n) => `${n}${uid}`;
  const paint = (fill) => (d ? `<path fill="${fill}" fill-rule="evenodd" d="${d}"/>` : svg.body.replace(/fill="currentColor"/g, `fill="${fill}"`).replace(/stroke="currentColor"/g, `stroke="${fill}"`));
  const pad = vb * 0.08;
  const box = [-pad, -pad, vb + pad * 2, vb + pad * 2];
  return (
    <svg className={'gi ' + className} width={size} height={size} viewBox={box.join(' ')} aria-hidden="true" style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={id('G')} x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor={c1} /><stop offset="1" stopColor={c2} /></linearGradient>
        <linearGradient id={id('H')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity={dk ? 0.7 : 0.42} /><stop offset=".45" stopColor="#fff" stopOpacity={dk ? 0.16 : 0.08} /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <mask id={id('M')} maskUnits="userSpaceOnUse" x={box[0]} y={box[1]} width={box[2]} height={box[3]}><g dangerouslySetInnerHTML={{ __html: paint('#fff') }} /></mask>
        {sheen && <linearGradient id={id('R')} x1="0" y1="0" x2="1" y2="1"><stop offset=".18" stopColor="#fff" stopOpacity="0" /><stop offset=".4" stopColor="#fff" stopOpacity=".75" /><stop offset=".62" stopColor="#fff" stopOpacity="0" /></linearGradient>}
        {sheen && <filter id={id('B')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation={vb * 0.05} /></filter>}
        <filter id={id('S')} x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy={vb * 0.035} stdDeviation={vb * 0.035} floodColor={dk ? '#000' : c2} floodOpacity={dk ? 0.35 : 0.45} /></filter>
      </defs>
      {dk && <g opacity=".55" strokeWidth={vb * 0.05} strokeLinejoin="round" dangerouslySetInnerHTML={{ __html: paint('none').replace(/fill="none"/g, 'fill="none" stroke="#fff"') }} />}
      <g filter={`url(#${id('S')})`} dangerouslySetInnerHTML={{ __html: paint(`url(#${id('G')})`) }} />
      <rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill={`url(#${id('H')})`} mask={`url(#${id('M')})`} />
      {/* reflet : un pan de lumière en diagonale, adouci (flou), limité à la forme de l'icône */}
      {sheen && <g mask={`url(#${id('M')})`}><rect x={box[0]} y={box[1]} width={box[2]} height={box[3]} fill={`url(#${id('R')})`} filter={`url(#${id('B')})`} opacity=".8" /></g>}
      <g mask={`url(#${id('M')})`} strokeOpacity=".5" strokeWidth={vb * 0.035} dangerouslySetInnerHTML={{ __html: paint('none').replace(/fill="none"/g, 'fill="none" stroke="#fff"') }} />
    </svg>
  );
}

/** Émoji en verre : reflet clair en haut, limité à la forme de l'émoji, et ombre portée douce */
export function EmojiGlass({ char, size = 24, color = '#ffffff' }) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const id = (n) => `${n}${uid}`;
  const t = <text x="50" y="54" textAnchor="middle" dominantBaseline="central" fontSize="78">{char}</text>;
  return (
    <svg className="gi" width={size} height={size} viewBox="0 0 100 100" aria-hidden="true" style={{ overflow: 'visible', flex: 'none' }}>
      <defs>
        <filter id={id('W')}><feColorMatrix values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 1 0" /></filter>
        <mask id={id('M')} maskUnits="userSpaceOnUse" x="-10" y="-10" width="120" height="120"><g filter={`url(#${id('W')})`}>{t}</g></mask>
        <linearGradient id={id('H')} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#fff" stopOpacity=".6" /><stop offset=".45" stopColor="#fff" stopOpacity=".1" /><stop offset="1" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <linearGradient id={id('R')} x1="0" y1="0" x2="1" y2="1"><stop offset=".2" stopColor="#fff" stopOpacity="0" /><stop offset=".42" stopColor="#fff" stopOpacity=".55" /><stop offset=".62" stopColor="#fff" stopOpacity="0" /></linearGradient>
        <filter id={id('B')} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="4" /></filter>
        <filter id={id('S')} x="-30%" y="-30%" width="160%" height="170%"><feDropShadow dx="0" dy="4" stdDeviation="4" floodColor={color} floodOpacity=".45" /></filter>
      </defs>
      <g filter={`url(#${id('S')})`}>{t}</g>
      <rect x="-10" y="-10" width="120" height="120" fill={`url(#${id('H')})`} mask={`url(#${id('M')})`} />
      <g mask={`url(#${id('M')})`}><rect x="-10" y="-10" width="120" height="120" fill={`url(#${id('R')})`} filter={`url(#${id('B')})`} /></g>
    </svg>
  );
}

/** Icône d'une rubrique (ou d'un objet de Ratio) en verre */
export default function GlassIcon({ kind, icon, color, size = 44, className = '', sheen = false }) {
  const prefs = usePrefs();
  const chosen = color || colorOf(kind, prefs) || (GLASS[kind]?.c?.[1]) || '#B995F6';
  const k = icon || KIND_ICON[kind] || 'ph:squares-four-fill';
  return typeof k === 'object'
    ? <GlassGlyph d={k.d} vb={k.vb} color={chosen} size={size} className={className} sheen={sheen} />
    : <GlassGlyph icon={k} color={chosen} size={size} className={className} sheen={sheen} />;
}

/* Icône d'en-tête des modules de l'accueil : en verre en Plein Jour, pastille d'origine sinon */
const HEAD_KIND = [['Ménage', 'menage'], ['Produits', 'menage'], ['Partage', 'partage'], ['Voyages', 'voyages'], ['Valise', 'voyages'], ['Outils', 'outils'],
  ['Personnes', 'partage'], ['Comptes', 'comptes'], ['Prochains', 'rebours'], ['Repas', 'menus'], ['Aujourd', 'agenda'], ['À faire', 'taches'], ['Soins', 'routines'], ['Mes outils', 'plus']];
export function HeadIcon({ icon, title = '', color, children }) {
  const pj = (usePrefs()?.design === 'pleinjour');
  if (!pj) return children;
  const kind = (HEAD_KIND.find(([t]) => title.startsWith(t)) || [null, 'listes'])[1];
  void icon;
  return <GlassIcon kind={kind} size={26} color={color} className="hc-glass" />;
}

/* Icônes en verre dessinées de la version précédente (« glass:valise@#couleur ») → icône de la bibliothèque */
const OLD = { reveil: 'ph:alarm-fill', cafe: 'ph:coffee-fill', repas: 'ph:fork-knife-fill', lit: 'ph:bed-fill', douche: 'ph:shower-fill', dents: 'ph:tooth-fill',
  medicament: 'ph:pill-fill', vetements: 'ph:t-shirt-fill', lessive: 'ph:washing-machine-fill', poubelle: 'ph:trash-fill', plante: 'ph:plant-fill', sport: 'ph:barbell-fill',
  course: 'ph:sneaker-move-fill', velo: 'ph:bicycle-fill', lecture: 'ph:book-open-fill', musique: 'ph:headphones-fill', film: 'ph:film-strip-fill', jeu: 'ph:game-controller-fill',
  art: 'ph:palette-fill', travail: 'ph:briefcase-fill', ordi: 'ph:laptop-fill', telephone: 'ph:phone-fill', ecole: 'ph:graduation-cap-fill', avion: 'ph:airplane-fill',
  voiture: 'ph:car-fill', train: 'ph:train-fill', coeur: 'ph:heart-fill', etoile: 'ph:star-fill', gateau: 'ph:cake-fill', animal: 'ph:paw-print-fill', lune: 'ph:moon-fill',
  lieu: 'ph:map-pin-fill', idee: 'ph:lightbulb-fill', note: 'ph:note-fill', argent: 'ph:coins-fill', flocon: 'ph:snowflake-fill' };
export function fromOldGlass(icon) {
  if (typeof icon !== 'string' || !icon.startsWith('glass:')) return null;
  const [kind, tint] = icon.slice(6).split('@');
  const k = OLD[kind] || KIND_ICON[kind];
  return { icon: typeof k === 'string' ? k : 'ph:squares-four-fill', tint: tint || null };
}
