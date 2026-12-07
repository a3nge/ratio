import { inkFor, POP, HARMO } from '../lib/colors.js';
import { href, back } from '../lib/router.js';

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
export function Grain({ blend = 'multiply', opacity = 0.5 }) {
  return (
    <svg aria-hidden="true" className="grain" style={{ mixBlendMode: blend, opacity }}>
      <rect width="100%" height="100%" filter="url(#grain)" />
    </svg>
  );
}

export function BackButton({ to = '/', onClick }) {
  return (
    <button className="icon-btn ghost back-btn" aria-label="Retour" onClick={onClick || (() => back(to))}>
      <Icon name="back" />
    </button>
  );
}

const TABS = [
  { to: '/', label: 'Accueil', icon: 'home', match: (p) => !p[0] },
  { to: '/agenda', label: 'Agenda', icon: 'calendar', match: (p) => ['agenda', 'evenement', 'categories', 'calendriers'].includes(p[0]) },
  { to: '/listes', label: 'Listes', icon: 'list', match: (p) => ['listes', 'liste', 'element'].includes(p[0]) },
  { to: '/menus', label: 'Menus', icon: 'menus', match: (p) => p[0] === 'menus' },
  { to: '/voyages', label: 'Voyages', icon: 'plane', match: (p) => ['voyages', 'voyage'].includes(p[0]) },
];

const BANK_TAB = { to: '/comptes', label: 'Comptes', icon: 'M3 7a2 2 0 0 1 2-2h12v4M3 7v11a2 2 0 0 0 2 2h14V9H5a2 2 0 0 1-2-2zM16 14h.01', match: (p) => ['comptes', 'compte', 'operation'].includes(p[0]) };

/** Onglets : « Comptes » remplace « Menus » dès qu'une banque est reliée (les Menus restent sur l'accueil et, sur ordinateur, dans la barre) */
export function TabBar({ parts, hideOnMobile, banked = false }) {
  const tabs = banked ? TABS.map((t) => (t.to === '/menus' ? BANK_TAB : t)) : TABS;
  const menus = TABS.find((t) => t.to === '/menus');
  return (
    <nav className={'tabbar' + (hideOnMobile ? ' hide-mobile' : '')} aria-label="Navigation principale">
      <a className="brand" href={href('/')} aria-label="Ratio, accueil">
        <img src={`${import.meta.env.BASE_URL}icons/icon-192.png`} alt="" width="32" height="32" style={{ borderRadius: 9 }} />
        Ratio
      </a>
      {tabs.map((t) => {
        const on = t.match(parts);
        return (
          <a key={t.to} href={href(t.to)} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
            <Icon name={t.icon} size={24} />
            {t.label}
          </a>
        );
      })}
      {banked && (
        <a className={'tab-extra' + (menus.match(parts) ? ' on' : '')} href={href('/menus')} aria-current={menus.match(parts) ? 'page' : undefined}>
          <Icon name={menus.icon} size={22} />
          Menus
        </a>
      )}
      <a className={'tab-extra' + (parts[0] === 'reglages' ? ' on' : '')} href={href('/reglages')} aria-current={parts[0] === 'reglages' ? 'page' : undefined}>
        <Icon name="gear" size={22} />
        Réglages
      </a>
    </nav>
  );
}

export function Swatches({ value, onChange, label = 'Couleur' }) {
  const row = (list) => (
    <div className="swatches">
      {list.map((s) => (
        <button key={s.c} type="button" className={'swatch' + (s.c === value ? ' on' : '')}
          style={{ background: s.c }} aria-label={s.name} aria-pressed={s.c === value} onClick={() => onChange(s.c)}>
          <Grain />
        </button>
      ))}
    </div>
  );
  return (
    <div className="field">
      <span className="field-label">{label} · couleurs pop</span>
      {row(POP)}
      <span className="field-label" style={{ marginTop: 10 }}>Nuances harmonisées</span>
      {row(HARMO)}
    </div>
  );
}

export function Chip({ color, children }) {
  return (
    <span className="chip" style={{ background: color, color: inkFor(color) }}>
      {children}
    </span>
  );
}

export function Toggle({ checked, onChange, label }) {
  return (
    // L'apparence suit directement l'état (classe « on ») : Safari sur iPhone ne redessinait pas toujours
    // l'interrupteur via :checked, il fallait quitter la page pour voir le changement.
    <label className={'toggle-row' + (checked ? ' on' : '')}>
      <span>{label}</span>
      <input type="checkbox" role="switch" aria-checked={!!checked} checked={!!checked} onChange={(e) => onChange(e.target.checked)} />
      <span className={'toggle' + (checked ? ' on' : '')} aria-hidden="true" />
    </label>
  );
}

export function Empty({ children }) {
  return <p className="empty">{children}</p>;
}
