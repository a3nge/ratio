import { lazy, Suspense, useEffect, useLayoutEffect, useRef } from 'react';
import { usePrefs } from '../lib/prefs.js';
import { inkFor } from '../lib/colors.js';
import { href, back } from '../lib/router.js';
import ColorField from './ColorField.jsx';
import GlassIcon, { GlassGlyph } from './GlassIcon.jsx';
import { GLYPH } from '../lib/glyphs.js';
import { openCreer } from '../lib/creer.js';
import { isPJ } from '../lib/design.js';

const PATHS = {
  home: 'M4 11l8-7 8 7v9H4z',
  calendar: 'M5.5 5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17M8 3v4M16 3v4',
  list: 'M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01',
  menus: 'M7 3v8M5 3v5a2 2 0 0 0 4 0V3M7 11v10M17 21V3c-2 1.5-3 4-3 7h3',
  plane: 'M21 3L3 10.5l7 2.5 2.5 7L21 3zM10 13l5-5',
  plus: 'M12 5v14M5 12h14',
  back: 'M15 5l-7 7 7 7',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  eye: 'M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6z',
  widget: 'M6 4h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM15 4h3a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2h-3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2zM6 13h12a2 2 0 0 1 2 2v3a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2z',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
  share: 'M12 15V3M7 8l5-5 5 5M5 14v5a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-5',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
  sync: 'M20 11a8 8 0 0 0-14.6-4.5L4 8M4 4v4h4M4 13a8 8 0 0 0 14.6 4.5L20 16M20 20v-4h-4',
  close: 'M6 6l12 12M18 6L6 18',
  check: 'M4 12.5l5 5L20 6.5',
  bag: 'M5 8h14l-1 12H6L5 8zM9 8V6.5a3 3 0 0 1 6 0V8',
  cart: 'M3 4h2l2.4 11h10.6l2-8H6.2M9 19.5h.01M17 19.5h.01',
  music: 'M9 18V5l11-2v13M6.5 15.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5zM17.5 13.5a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  timer: 'M12 6a7.5 7.5 0 1 1 0 15 7.5 7.5 0 0 1 0-15zM12 10v3.5l2.5 2M9.5 3h5',
  pin: 'M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21zM12 7a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5z',
  logout: 'M15 4h3a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2h-3M10 16l-4-4 4-4M6 12h10',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  gear: 'M12 9a3 3 0 1 1 0 6 3 3 0 0 1 0-6zM19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z',
};

export function Icon({ name, size = 22, stroke = 1.8 }) {
  // Icône en verre (catégories en Plein Jour)
  if (typeof name === 'string' && name.startsWith('em:')) return <span aria-hidden="true" style={{ fontSize: Math.round(size * 0.95), lineHeight: 1, width: size, height: size, display: 'inline-grid', placeItems: 'center' }}>{name.slice(3)}</span>;
  if (typeof name === 'string' && name.startsWith('gg:')) { const [ic, c] = name.slice(3).split('@'); return <GlassGlyph icon={ic} color={c} size={Math.round(size * 1.2)} />; }
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor"
      strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name] || name} />
    </svg>
  );
}

/** Filtre de grain, à inclure une seule fois dans la page */
export function GrainDefs() {
  return (
    <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
      <filter id="grain">
        <feTurbulence type="fractalNoise" baseFrequency="0.85" numOctaves="3" stitchTiles="stitch" />
        <feColorMatrix type="saturate" values="0" />
      </filter>
    </svg>
  );
}

/** Texture grainée à poser dans un bloc en position relative */
/** Grain d'une zone colorée : le même partout (var(--grain)) */
export function Grain() {
  return <span aria-hidden="true" className="grain" />;
}

/** Poignée de réorganisation (≡), la même partout : toujours en fin de ligne */
export const DRAG_ICON = 'M5 9h14M5 15h14';
export function DragHandle({ dnd, id, box, label, handlers }) {
  const h = handlers || {
    onPointerDown: (e) => dnd.onPointerDown(e, id, typeof box === 'function' ? box() : box),
    onPointerMove: dnd.onPointerMove, onPointerUp: dnd.onPointerUp, onPointerCancel: dnd.onPointerUp,
  };
  return (
    <span className="drag-handle" role="button" tabIndex={-1} aria-label={`Déplacer ${label}`} onClick={(e) => e.stopPropagation()} {...h}>
      <Icon name={DRAG_ICON} size={18} />
    </span>
  );
}

export function BackButton({ to = '/', onClick }) {
  return (
    <button className="icon-btn ghost back-btn" aria-label="Retour" onClick={onClick || (() => back(to))}>
      <Icon name="back" />
    </button>
  );
}

/** Tous les onglets possibles (la barre du bas en affiche 2 à 5, au choix) */
export const TAB_CATALOG = [
  { id: 'accueil', glyph: GLYPH.accueil, to: '/', label: 'Accueil', icon: 'home', match: (p) => !p[0] },
  { id: 'agenda', glyph: GLYPH.agenda, to: '/agenda', label: 'Agenda', icon: 'calendar', match: (p) => ['agenda', 'evenement', 'categories', 'calendriers'].includes(p[0]) },
  { id: 'listes', glyph: GLYPH.listes, to: '/listes', label: 'Listes', icon: 'list', match: (p) => ['listes', 'liste', 'element'].includes(p[0]) },
  { id: 'menus', glyph: GLYPH.menus, to: '/menus', label: 'Menus', icon: 'menus', match: (p) => p[0] === 'menus' },
  { id: 'voyages', glyph: GLYPH.voyages, to: '/voyages', label: 'Voyages', icon: 'plane', match: (p) => ['voyages', 'voyage'].includes(p[0]) },
  { id: 'comptes', glyph: GLYPH.comptes, to: '/comptes', label: 'Comptes', icon: 'M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h14V9H5a2 2 0 0 1-2-2zM16 14h.01', match: (p) => ['comptes', 'compte', 'operation'].includes(p[0]) },
  { id: 'journee', glyph: GLYPH.journee, to: '/journee', label: 'Journée', icon: 'M12 3v18M8 7h8M8 12h8M8 17h8', match: (p) => p[0] === 'journee' },
  { id: 'partage', glyph: GLYPH.partage, to: '/partage', label: 'Partage', icon: 'M9 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 6a6 6 0 1 1 0 12M9 9.5v5M7.5 11h3', match: (p) => p[0] === 'partage' },
  { id: 'menage', glyph: GLYPH.menage, to: '/menage', label: 'Ménage', icon: 'M20 3l-7.2 7.2M9.5 9.2l5.3 5.3M9.5 9.2c-2.6-.4-5 1.2-6.5 4.3l7.5 7.5c3.1-1.5 4.7-3.9 4.3-6.5M5.8 16.2l2.4 2.4M7.9 13.9l2.2 2.2', match: (p) => p[0] === 'menage' },
  { id: 'routines', glyph: GLYPH.routines, to: '/routines', label: 'Routines', icon: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z', match: (p) => ['routines', 'routine'].includes(p[0]) },
  { id: 'outils', glyph: GLYPH.outils, to: '/outils', label: 'Outils', icon: 'M12 3a4 4 0 0 1 4 4c0 1.5-.8 2.4-1.5 3.2-.6.7-1 1.3-1 2.3h-3c0-1-.4-1.6-1-2.3C8.8 9.4 8 8.5 8 7a4 4 0 0 1 4-4zM10 16h4M10.5 19h3', match: (p) => ['outils', 'personne'].includes(p[0]) },
  { id: 'reglages', glyph: GLYPH.reglages, to: '/reglages', label: 'Réglages', icon: 'gear', match: (p) => p[0] === 'reglages' },
];
/** Onglets choisis : [{ id, icon? }] ; par défaut « Comptes » remplace « Menus » dès qu'une banque est reliée */
export function chosenTabs(prefs, banked) {
  const def = ['accueil', 'agenda', 'listes', banked ? 'comptes' : 'menus', 'voyages'].map((id) => ({ id }));
  const saved = (prefs?.tabs || []).filter((t) => TAB_CATALOG.some((c) => c.id === t.id));
  return (saved.length >= 2 ? saved : def).map((t) => ({ ...TAB_CATALOG.find((c) => c.id === t.id), icon: t.icon || TAB_CATALOG.find((c) => c.id === t.id).icon, customIcon: !!t.icon }));
}
/** Icône d'onglet : celle d'origine, ou une icône de la bibliothèque (« ph:… », « mdi:… ») */
export function TabIcon({ icon, size = 24 }) {
  if (icon && icon.includes(':')) return <LazyDayIcon icon={icon} size={size} />;
  return <Icon name={icon} size={size} />;
}
const DayIconLazy = lazy(() => import('./DayParts.jsx').then((m) => ({ default: m.DayIcon })));
function LazyDayIcon({ icon, size }) {
  return <Suspense fallback={<span style={{ width: size, height: size, display: 'inline-block' }} />}><DayIconLazy icon={icon} size={size} color="currentColor" /></Suspense>;
}

export function TabBar({ parts, hideOnMobile, banked = false }) {
  const prefs = usePrefs();
  const pj = isPJ(prefs);
  // Plein Jour : pictogrammes du nouveau jeu (sauf icône choisie à la main), icônes en verre sur ordinateur
  const tabs = chosenTabs(prefs, banked).map((t) => (pj && !t.customIcon ? { ...t, icon: t.glyph || t.icon } : t));
  // Sur ordinateur, les autres sections restent accessibles sous la barre
  const extras = TAB_CATALOG.filter((c) => !tabs.some((t) => t.id === c.id) && (c.id !== 'comptes' || banked));
  return (
    <nav className={'tabbar' + (hideOnMobile ? ' hide-mobile' : '')} aria-label="Navigation principale" style={{ '--tabs': tabs.length }}>
      <a className="brand" href={href('/')} aria-label="Ratio, accueil">
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width="32" height="32" style={{ borderRadius: 9 }} />
        Ratio
      </a>
      {tabs.map((t) => {
        const on = t.match(parts);
        return (
          <a key={t.id} href={href(t.to)} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            {pj && !t.customIcon && <GlassIcon kind={t.id} size={30} className="ti-glass" />}
            {pj ? <span className="ti-line"><TabIcon icon={t.icon} size={24} /></span> : <TabIcon icon={t.icon} size={24} />}
            {t.label}
          </a>
        );
      })}
      {extras.some((t) => t.id !== 'reglages') && <span className="tab-group" aria-hidden="true">Plus</span>}
      {[...extras.filter((t) => t.id !== 'reglages'), ...extras.filter((t) => t.id === 'reglages')].map((t) => (
        <a key={t.id} className={'tab-extra' + (t.id === 'reglages' ? ' tab-bottom' : '') + (t.match(parts) ? ' on' : '')} href={href(t.to)} aria-current={t.match(parts) ? 'page' : undefined}>
          {pj && <GlassIcon kind={t.id} size={30} className="ti-glass" />}
          {pj ? <span className="ti-line"><TabIcon icon={t.glyph || t.icon} size={22} /></span> : <TabIcon icon={t.icon} size={22} />}
          {t.label}
        </a>
      ))}
      {pj && (
        <button type="button" className="tab-create" onClick={openCreer}>
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>Créer
        </button>
      )}
    </nav>
  );
}

/** Choix d'une couleur : Ratio, Nuancier ou Personnalisée (voir ColorField) */
export function Swatches(props) {
  return <ColorField {...props} />;
}

export function Chip({ color, children }) {
  return (
    <span className="chip" style={{ background: color, color: inkFor(color) }}>
      {children}
    </span>
  );
}

/** Champ de date facultative : une croix permet de la retirer (l'iPhone n'offre pas toujours « Effacer ») */
export function DateInput({ value, onChange, label, clearLabel, min, max, className = '', style, id }) {
  return (
    <span className={'date-input' + (value ? ' has' : '')} style={style}>
      <input id={id} className={'input ' + className} type="date" value={value || ''} min={min} max={max} aria-label={label} onChange={(e) => onChange(e.target.value || null)} />
      {value && <button type="button" className="date-clear" aria-label={clearLabel || `Retirer la date${label ? ` : ${label}` : ''}`} onClick={() => onChange(null)}><Icon name="close" size={15} stroke={2.4} /></button>}
    </span>
  );
}

export function Toggle({ checked, onChange, label, hideLabel = false, disabled = false }) {
  return (
    // L'apparence suit directement l'état (classe « on ») : Safari sur iPhone ne redessinait pas toujours
    // l'interrupteur via :checked, il fallait quitter la page pour voir le changement.
    <label className={'toggle-row' + (checked ? ' on' : '') + (hideLabel ? ' bare' : '')} style={disabled ? { opacity: 0.45 } : undefined}>
      <span className={hideLabel ? 'sr-only' : undefined}>{label}</span>
      {/* Vrai interrupteur iOS (attribut switch), invisible mais sous le doigt sur toute la ligne : iOS le fait vibrer de lui-même */}
      <input type="checkbox" switch="" role="switch" aria-checked={!!checked} checked={!!checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span className={'toggle' + (checked ? ' on' : '')} aria-hidden="true" />
    </label>
  );
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}

/**
 * Champ de texte d'une ligne qui grandit avec son contenu : le texte reste toujours visible en entier pendant la saisie.
 * S'utilise comme un <input> (value, onChange, placeholder, onKeyDown, ref…). Entrée valide comme dans un champ normal
 * (envoie le formulaire, ne passe jamais à la ligne) ; Maj + Entrée passe à la ligne si multiline.
 */
export function AutoText({ ref, className = 'input', multiline = false, onKeyDown, value, style, ...rest }) {
  const inner = useRef(null);
  const setRef = (el) => { inner.current = el; if (typeof ref === 'function') ref(el); else if (ref) ref.current = el; };
  const fit = () => {
    const el = inner.current; if (!el) return;
    el.style.height = 'auto';
    el.style.height = el.scrollHeight + 2 + 'px';
  };
  useLayoutEffect(fit, [value]);
  useEffect(() => {
    const el = inner.current; if (!el || typeof ResizeObserver === 'undefined') return undefined;
    let w = el.clientWidth;
    const ro = new ResizeObserver(() => { if (el.clientWidth !== w) { w = el.clientWidth; fit(); } });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return (
    <textarea ref={setRef} rows={1} className={className + ' autotext'} value={value ?? ''} style={style} {...rest}
      onKeyDown={(e) => {
        onKeyDown?.(e);
        if (e.key !== 'Enter' || e.defaultPrevented || e.nativeEvent.isComposing) return;
        if (multiline && e.shiftKey) return;
        e.preventDefault();
        const form = e.currentTarget.form;
        if (form) form.requestSubmit();
      }} />
  );
}
