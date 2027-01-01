import { isPJ } from '../lib/design.js';
import Plate from '../components/Plate.jsx';
import { MenageModule, PartageModule, VoyagesModule, OutilsModule, ValiseModule, ProduitsModule, PersonnesModule, MENAGE_ICON, SPLIT_ICON, TOOLS_ICON, SUITCASE, BOTTLE, PEOPLE } from '../components/HomeModules.jsx';
import { tileVars } from '../lib/colors.js';
import { ask } from '../lib/ask.js';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, update, getState } from '../lib/store.js';
import { isDemo } from '../lib/supabase.js';
import { href } from '../lib/router.js';
import { cap, longDay, greeting, daysUntil, hhmm, shortDay, ymd } from '../lib/dates.js';
import { makeLookup, eventsOnDay, nextCountdowns, eventStart, spanOf } from '../lib/events.js';
import GlassIcon, { HeadIcon, iconColorOf } from '../components/GlassIcon.jsx';
import { Icon, Grain, Toggle, DragHandle } from '../components/ui.jsx';
import { useBank, WALLET, useCurrentPlanAlerts } from '../lib/bankData.js';
import { isPlannedOn, stepsOn, progress, MOMENTS, momentOf } from '../lib/routines.js';
import { leftToLive, money } from '../lib/bank.js';
import { timing, ymdLocal, durLabel, toMin, nowMin, fromMin, endOf, paint, mixHex } from '../lib/day.js';
import { inkFor } from '../lib/colors.js';
import { usePrefs, setPrefs, getPrefs } from '../lib/prefs.js';
import { useDragSort } from '../lib/dragSort.js';
import { haptic } from '../lib/haptics.js';
import Sheet from '../components/Sheet.jsx';
import ColorField from '../components/ColorField.jsx';
import { DayIcon } from '../components/DayParts.jsx';

/** Accueil : « Connecter ma banque » tant qu'aucune n'est reliée, puis un résumé des comptes */
function BankCard() {
  const { accounts, available, regular, plans, txs } = useBank();
  const alerts = useCurrentPlanAlerts(txs.filter((t) => accounts.some((a) => a.id === t.account_id && !a.hidden)), txs);
  const visible = accounts.filter((a) => !a.hidden);
  const ltl = useMemo(() => leftToLive(visible, regular.items, new Date(), plans), [visible, regular, plans]);
  if (!available) return null;
  if (!accounts.length) {
    return (
      <a className="home-card bank-home" href={href('/comptes')}>
        <div className="hc-head"><HeadIcon title="Comptes"><span className="hc-ico" aria-hidden="true"><Icon name={WALLET} size={16} /></span></HeadIcon><h2>Comptes</h2><span className="hc-link" aria-hidden="true"><Icon name="right" size={14} /></span></div>
        <b className="bh-big bh-cta">Connecter ma banque</b>
        <span className="bh-sub">Comptes, dépenses et reste à vivre, en lecture seule.</span>
      </a>
    );
  }
  const total = visible.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  const until = new Date(ltl.until + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
  return (
    <a className="home-card bank-home" href={href('/comptes')}>
      <div className="hc-head"><HeadIcon title="Comptes"><span className="hc-ico" aria-hidden="true"><Icon name={WALLET} size={16} /></span></HeadIcon><h2>Comptes</h2><span className="hc-link" aria-hidden="true"><Icon name="right" size={14} /></span></div>
      <span className="bh-sub muted" style={{ marginTop: 6 }}>Reste à vivre</span>
      <b className="bh-big" style={{ marginTop: 0 }}>{money(ltl.left, 'EUR', true)}</b>
      <span className="bh-sub">jusqu’au {until}</span>
      <span className="bh-sub muted">Sur tes comptes : {money(total, 'EUR', true)}</span>
      {alerts?.over.length > 0 && <span className="small minus bh-alert">⚠ {alerts.over.map((o) => `${o.title} : +${money(o.over, 'EUR', true)}`).join(' · ')}</span>}
    </a>
  );
}

const TOOLS = [
  { id: 'agenda', to: '/agenda', label: 'Agenda', icon: 'calendar', bg: 'linear-gradient(140deg,#FCCCDC,#E4DDD3)', ink: '#1A1214' },
  { id: 'todo', to: '/listes?type=todo', label: 'À faire', icon: 'check', bg: 'linear-gradient(140deg,#A24A5B,#702F3B)', ink: '#FCCCDC', blend: 'overlay' },
  { id: 'achats', to: '/listes?type=achats', label: 'Achats', icon: 'bag', bg: 'linear-gradient(140deg,#F3EEE8,#E4DDD3)', ink: '#1A1214' },
  { id: 'courses', to: '/listes?type=courses', label: 'Courses', icon: 'cart', bg: 'linear-gradient(140deg,#B5CE8A,#8DB051)', ink: '#1A1214' },
  { id: 'chansons', to: '/listes?type=chansons', label: 'Chansons', icon: 'music', bg: 'linear-gradient(140deg,#FCCCDC,#C76B86)', ink: '#1A1214' },
  { id: 'voyages', to: '/voyages', label: 'Voyages', icon: 'plane', bg: 'linear-gradient(140deg,#FCCCDC,#702F3B)', ink: '#1A1214', blend: 'overlay' },
  { id: 'menus', to: '/menus', label: 'Menus', icon: 'menus', bg: 'linear-gradient(140deg,#8DB051,#E4DDD3)', ink: '#1A1214' },
  { id: 'routines', to: '/routines', label: 'Routines', icon: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z', bg: 'linear-gradient(140deg,#E4DDD3,#C76B86)', ink: '#1A1214' },
  { id: 'journee', to: '/journee', label: 'Journée', icon: 'M12 3v18M8 7h8M8 12h8M8 17h8', bg: 'linear-gradient(140deg,#F5C451,#F08A75)', ink: '#1A1214' },
  { id: 'beneficiaires', to: '/beneficiaires', label: 'RIB', icon: 'M4 7h16v11H4zM4 11h16M8 15h3', bg: 'linear-gradient(140deg,#E4DDD3,#A3C784)', ink: '#1A1214', extra: true },
  { id: 'partage', to: '/partage', label: 'Partage', icon: 'M9 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 6a6 6 0 1 1 0 12M9 9.5v5M7.5 11h3', bg: 'linear-gradient(140deg,#FCCCDC,#F5CF8B)', ink: '#1A1214' },
  { id: 'menage', to: '/menage', label: 'Ménage', icon: 'M20 3l-7.2 7.2M9.5 9.2l5.3 5.3M9.5 9.2c-2.6-.4-5 1.2-6.5 4.3l7.5 7.5c3.1-1.5 4.7-3.9 4.3-6.5M5.8 16.2l2.4 2.4M7.9 13.9l2.2 2.2', bg: 'linear-gradient(140deg,#8BC2EC,#D2B6F1)', ink: '#1A1214' },
  { id: 'rebours', to: '/evenement/nouveau?rebours=1', label: 'Rebours', icon: 'timer', bg: 'linear-gradient(140deg,#702F3B,#4A1F28)', ink: '#FCCCDC', blend: 'overlay' },
  // Modules à ajouter si on le souhaite
  { id: 'listes', to: '/listes', label: 'Listes', icon: 'M8 6h12M8 12h12M8 18h12M4 6h.01M4 12h.01M4 18h.01', bg: 'linear-gradient(140deg,#C9BBA8,#9C8B76)', ink: '#1A1214', extra: true },
  { id: 'comptes', to: '/comptes', label: 'Comptes', icon: 'M3 7h18v12H3zM3 11h18M7 15h3', bg: 'linear-gradient(140deg,#C3D7A0,#5E7D35)', ink: '#1A1214', extra: true },
  { id: 'reglages-journee', to: '/journee/reglages', label: 'Actions', icon: 'M5 6h14M5 12h10M5 18h6', bg: 'linear-gradient(140deg,#F6B57A,#F08A75)', ink: '#1A1214', extra: true },
  { id: 'reglages', to: '/reglages', label: 'Réglages', icon: 'gear', bg: 'linear-gradient(140deg,#6B7A8C,#4A4A4F)', ink: '#FFFFFF', extra: true },
];

/** Modules de l'accueil selon les préférences : ordre, masqués, couleurs */
function homeTools(prefs) {
  const home = prefs.home || {};
  const hidden = new Set(home.hidden || TOOLS.filter((t) => t.extra).map((t) => t.id));
  const order = home.order || [];
  const rank = (t) => { const i = order.indexOf(t.id); return i < 0 ? 100 + TOOLS.indexOf(t) : i; };
  const styled = (t) => {
    const c = home.colors?.[t.id];
    if (c) return { ...t, bg: `linear-gradient(140deg, ${mixHex(c, '#FFFFFF', 0.3)}, ${c})`, ink: inkFor(c), blend: 'multiply', custom: c, c };
    const hexes = t.bg.match(/#[0-9A-Fa-f]{6}/g) || [];
    return { ...t, c: hexes[hexes.length - 1] || '#E4DDD3' };
  };
  const all = [...TOOLS].sort((a, b) => rank(a) - rank(b)).map(styled);
  return { shown: all.filter((t) => !hidden.has(t.id)), hidden: all.filter((t) => hidden.has(t.id)), home };
}

/** Forme d'une tuile : celle choisie pour elle, sinon celle de toutes les tuiles */
// Plein Jour : des icônes sans bloc, toujours (pas de tuiles en rectangle)
const shapeOf = (t, home) => (isPJ(getPrefs()) ? 'carre' : home.shapes?.[t.id] || home.shape || 'carre');

/* Rubrique de l'accueil → icône en verre correspondante */
const GLASS_KIND = { todo: 'taches', beneficiaires: 'rib', 'reglages-journee': 'actions' };
function Tile({ t, size = 54 }) {
  const prefsT = usePrefs();
  const pj = isPJ(prefsT);
  if (pj) {
    // Couleur propre à l'icône de l'accueil (indépendante de la couleur d'origine des icônes et des tuiles de l'Original)
    const c = prefsT.home?.iconColors?.[t.id];
    return (
      <span className="tile tile-glass" style={{ width: size + 4, height: size + 4 }}>
        <GlassIcon kind={GLASS_KIND[t.id] || t.id} color={c || undefined} size={size - 2} />
      </span>
    );
  }
  return (
    <span className="tile" style={{ background: t.bg, color: t.ink, width: size, height: size, borderRadius: size * 0.31, '--tile': t.c, '--tile-ink': t.c ? inkFor(t.c) : t.ink }}>
      <Grain blend={t.blend || 'multiply'} />
      <span style={{ position: 'relative', display: 'flex' }}><Icon name={t.icon} size={size * 0.44} /></span>
    </span>
  );
}

/** Personnaliser l'accueil : ordre, couleur, modules affichés */
function ToolsSheet({ prefs, onClose }) {
  const { shown, hidden, home } = homeTools(prefs);
  const [colorOf, setColorOf] = useState(null);
  const listRef = useRef(null);
  const save = (patch) => setPrefs({ home: { ...home, order: shown.map((t) => t.id), hidden: hidden.map((t) => t.id), colors: home.colors || {}, ...patch } });
  const dnd = useDragSort((ids) => save({ order: ids }));
  const editing = colorOf ? [...shown, ...hidden].find((t) => t.id === colorOf) : null;
  return (
    <Sheet title="Personnaliser l’accueil" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <span style={{ width: 60 }} />
          <b>Mes outils</b>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Glisse ≡ pour l’ordre, touche une tuile pour sa couleur et sa forme, − pour la retirer de l’accueil.</p>
        <div className="card-rows" ref={listRef}>
          {shown.map((t) => (
            <div key={t.id} data-id={t.id} className="drag-row item-row tool-row">
              <button className="tool-row-tile" onClick={() => setColorOf(t.id)} aria-label={`Couleur de ${t.label}`}><Tile t={t} size={40} /></button>
              <span className="grow">{t.label}</span>
              <button className="icon-btn sm ghost" aria-label={`Retirer ${t.label} de l’accueil`} onClick={() => { haptic(); save({ hidden: [...hidden.map((x) => x.id), t.id], order: shown.filter((x) => x.id !== t.id).map((x) => x.id) }); }}>
                <Icon name="M5 12h14" size={18} stroke={2.4} />
              </button>
              <DragHandle dnd={dnd} id={t.id} box={() => listRef.current} label={`${t.label}`} />
            </div>
          ))}
        </div>
        {hidden.length > 0 && (
          <section className="stack" style={{ gap: 8 }}>
            <h3 className="caps" style={{ margin: 0 }}>Modules à ajouter</h3>
            <div className="card-rows">
              {hidden.map((t) => (
                <div key={t.id} className="item-row tool-row">
                  <span className="tool-row-tile" style={{ opacity: 0.6 }}><Tile t={t} size={40} /></span>
                  <span className="grow">{t.label}</span>
                  <button className="icon-btn sm" aria-label={`Ajouter ${t.label} à l’accueil`} onClick={() => { haptic(); save({ hidden: hidden.filter((x) => x.id !== t.id).map((x) => x.id), order: [...shown.map((x) => x.id), t.id] }); }}>
                    <Icon name="plus" size={18} stroke={2.4} />
                  </button>
                </div>
              ))}
            </div>
          </section>
        )}
        <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={async () => { if (await ask('Remettre l’accueil d’origine (ordre, couleurs et modules) ?')) setPrefs({ home: {} }); }}>Rétablir l’accueil d’origine</button>
      </div>
      {editing && <TileSheet t={editing} home={home} onClose={() => setColorOf(null)} />}
    </Sheet>
  );
}


/** Une tuile : couleur et forme */
function TileSheet({ t, home, onClose }) {
  const save = (patch) => setPrefs({ home: { ...home, ...patch } });
  const fresh = homeTools({ home }).shown.concat(homeTools({ home }).hidden).find((x) => x.id === t.id) || t;
  if (isPJ(getPrefs())) {
    const ic = home.iconColors?.[t.id];
    return (
      <Sheet title={`Icône ${t.label}`} onClose={onClose}>
        <div className="stack" style={{ gap: 14 }}>
          <div className="between">
            <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} disabled={!ic} onClick={() => { const c = { ...(home.iconColors || {}) }; delete c[t.id]; save({ iconColors: c }); }}>Couleur d’origine</button>
            <b>{t.label}</b>
            <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          </div>
          <div className="row" style={{ justifyContent: 'center', padding: '6px 0' }}><Tile t={fresh} size={76} /></div>
          <ColorField label="Couleur de l’icône" value={ic || '#F59BB8'} onChange={(c) => save({ iconColors: { ...(home.iconColors || {}), [t.id]: c } })} noDuo />
        </div>
      </Sheet>
    );
  }
  return (
    <Sheet title={`Tuile ${t.label}`} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={() => { const c = { ...(home.colors || {}) }; delete c[t.id]; save({ colors: c }); }}>Couleur d’origine</button>
          <b>{t.label}</b>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="row" style={{ justifyContent: 'center' }}><Tile t={fresh} size={72} /></div>
        <div className="field">
          <span className="field-label">Forme</span>
          <div className="segmented light" role="radiogroup" aria-label="Forme de la tuile">
            {[['carre', 'Carrée'], ['large', 'Rectangle']].map(([id, l]) => (
              <button key={id} type="button" role="radio" aria-checked={shapeOf(fresh, home) === id} onClick={() => save({ shapes: { ...(home.shapes || {}), [t.id]: id } })}>{l}</button>
            ))}
          </div>
        </div>
        <ColorField label="Couleur de la tuile" value={fresh.custom || '#FCCCDC'} onChange={(c) => save({ colors: { ...(home.colors || {}), [t.id]: c } })} />
      </div>
    </Sheet>
  );
}

/* ---------- Compte à rebours : durée exacte, couleur de la catégorie ---------- */
function useTick(ms = 30000) {
  const [, set] = useState(0);
  useEffect(() => { const t = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(t); }, [ms]);
}
/** Jours, heures et minutes jusqu'à une date (négatif : déjà commencé) */
function untilParts(target, now = new Date()) {
  const ms = target - now;
  const m = Math.max(0, Math.floor(ms / 60000));
  return { past: ms <= 0, d: Math.floor(m / 1440), h: Math.floor((m % 1440) / 60), min: m % 60 };
}
const partsText = (p) => (p.d ? `${p.d} j ${p.h} h` : p.h ? `${p.h} h ${p.min} min` : `${p.min} min`);
/** Plein Jour : comptes à rebours encore à venir ; s'il n'y en a plus, les prochains événements de l'agenda */
function pjCountdowns(events, now = new Date()) {
  const future = (e) => eventStart(e) > now;
  const flagged = events.filter((e) => e.countdown && future(e)).sort((a, b) => eventStart(a) - eventStart(b));
  if (flagged.length) return flagged;
  return events.filter((e) => future(e) && !e.recurrence?.freq).sort((a, b) => eventStart(a) - eventStart(b)).slice(0, 4).map((e) => ({ ...e, _auto: true }));
}
function CountdownModule({ countdowns: flaggedList, lookup }) {
  useTick(30000);
  const now = new Date();
  const pjNow = isPJ(getPrefs());
  const events = useStore((s) => s.events);
  const countdowns = pjNow ? pjCountdowns(events || [], now) : flaggedList;
  const next = countdowns[0];
  if (!next && pjNow) {
    return (
      <a className="cdv cdv-empty" href={href('/evenement/nouveau?rebours=1')}>
        <span className="cdv-l"><span className="cdv-cap">Compte à rebours</span><b className="cdv-title">Rien à venir</b><span className="cdv-when">Touche pour ajouter un événement à suivre</span></span>
        <span className="cdv-r"><b className="cdv-num">+</b></span>
      </a>
    );
  }
  if (!next) {
    return (
      <a className="hero cd-hero" href={href('/evenement/nouveau?rebours=1')}>
        <Grain />
        <span className="caps" style={{ color: 'var(--ink)' }}>Compte à rebours</span>
        <p style={{ margin: '18px 0 0', fontSize: 16, fontWeight: 600 }}>Aucun compte à rebours. Touche ici pour créer un événement à suivre.</p>
      </a>
    );
  }
  const color = lookup.color(next) || '#FCCCDC';
  const ink = inkFor(color);
  const start = eventStart(next);
  const p = untilParts(start, now);
  const cat = next.category_id ? lookup.categoryName(next.category_id) : (next.trip_id ? 'Voyage' : null);
  const when = next.all_day ? cap(longDay(start)) : `${cap(longDay(start))} à ${hhmm(start)}`;
  const box = (n, l) => <span className="cd-box"><b>{n}</b><small>{l}</small></span>;
  const pjMode = isPJ(getPrefs());
  return (
    <>
      {pjMode ? (
        <a className="cdv" href={href('/evenement/' + next.id)} style={{ ...tileVars(color), color: ink }}
          aria-label={p.past ? `${next.title} : c’est maintenant` : `${next.title} dans ${p.d} jours, ${p.h} heures et ${p.min} minutes`}>
          <span className="cdv-l">
            <span className="cdv-cap">{next._auto ? 'Prochain événement' : 'Compte à rebours'}{cat ? ` · ${cat}` : ''}</span>
            <b className="cdv-title">{next.title}</b>
            <span className="cdv-when">{when}</span>
          </span>
          {p.past ? <span className="cdv-r"><b className="cdv-num" style={{ fontSize: 20 }}>Maintenant</b></span> : (
            <span className="cdv-r">
              {p.d > 0 ? <><b className="cdv-num">{p.d}</b><small>{p.d > 1 ? 'jours' : 'jour'}</small><span className="cdv-hm">{p.h} h {p.min} min</span></>
                : <><b className="cdv-num">{p.h}</b><small>h {p.min} min</small></>}
            </span>
          )}
        </a>
      ) : (
      <a className="hero cd-hero" href={href('/evenement/' + next.id)} style={{ background: `linear-gradient(140deg, ${color}, ${mixHex(color, '#E4DDD3', 0.35)})`, color: ink, '--ink': ink }}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        <span className="caps cd-cap" style={{ color: ink }}>Compte à rebours{cat ? ` · ${cat}` : ''}</span>
        <b className="cd-title">{next.title}</b>
        {p.past ? <span className="cd-now">C’est maintenant</span> : (
          <span className="cd-boxes" aria-label={`Dans ${p.d} jours, ${p.h} heures et ${p.min} minutes`}>
            {box(p.d, p.d > 1 ? 'jours' : 'jour')}{box(p.h, p.h > 1 ? 'heures' : 'heure')}{box(p.min, 'min')}
          </span>
        )}
        <span className="cd-when">{when}</span>
      </a>
      )}
      {countdowns.length > 1 && (
        <section className="home-card cd-more">
          {countdowns.slice(1, 4).map((e) => {
            const c = lookup.color(e) || '#FCCCDC';
            return (
              <a key={e.id} className="hc-row" href={href('/evenement/' + e.id)}>
                <span className="dot" style={{ background: c, width: 10, height: 10 }} aria-hidden="true" />
                <span className="grow title ellipsis">{e.title}</span>
                <span className="cd-small">{partsText(untilParts(eventStart(e), now))}</span>
              </a>
            );
          })}
        </section>
      )}
    </>
  );
}

/* ---------- Widgets de l'accueil ---------- */
const BUILTIN = [
  { id: 'rebours', type: 'rebours', label: 'Compte à rebours', icon: 'timer' },
  { id: 'maintenant', type: 'maintenant', label: 'Journée en cours', icon: 'M12 3v18M8 7h8M8 12h8M8 17h8' },
  { id: 'auj-agenda', type: 'auj-agenda', label: 'Aujourd’hui · Agenda', icon: 'calendar' },
  { id: 'auj-listes', type: 'auj-listes', label: 'Aujourd’hui · À faire', icon: 'check' },
  { id: 'auj-menus', type: 'auj-menus', label: 'Aujourd’hui · Repas', icon: 'menus' },
  { id: 'auj-soins', type: 'auj-soins', label: 'Aujourd’hui · Soins', icon: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z' },
  { id: 'budget', type: 'budget', label: 'Comptes', icon: WALLET },
  { id: 'outils', type: 'outils', label: 'Mes outils', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
];
const ADDABLE = [
  { type: 'menage', group: 'rubrique', label: 'Ménage', icon: MENAGE_ICON, desc: 'Les tâches en retard et du jour' },
  { type: 'partage', group: 'rubrique', label: 'Partage', icon: SPLIT_ICON, desc: 'Où tu en es dans chaque groupe' },
  { type: 'voyages', group: 'rubrique', label: 'Voyages', icon: 'plane', desc: 'Le prochain voyage et ce qu’il reste à préparer' },
  { type: 'outils-autiste', group: 'rubrique', label: 'Outils d’autiste', icon: TOOLS_ICON, desc: 'Accès rapide, sans rien de privé affiché' },
  { type: 'liste', group: 'sous', label: 'Liste épinglée', icon: 'check', desc: 'Les éléments à faire d’une liste, à cocher depuis l’accueil' },
  { type: 'valise', group: 'sous', label: 'Valise', icon: SUITCASE, desc: 'Les affaires à préparer pour le prochain voyage' },
  { type: 'produits', group: 'sous', label: 'Produits d’entretien', icon: BOTTLE, desc: 'Les produits du foyer, en un geste' },
  { type: 'personnes', group: 'sous', label: 'Personnes', icon: PEOPLE, desc: 'Les fiches, protégées par ton code' },
  { type: 'note', group: 'autre', label: 'Note', icon: 'M5 4h14v12l-4 4H5zM15 16v4M15 16h4', desc: 'Un petit mot, un rappel, une citation' },
  { type: 'prochains', group: 'autre', label: 'Prochains jours', icon: 'M4 6h16M4 12h10M4 18h6', desc: 'Les événements des 7 prochains jours' },
];
const metaOf = (w) => BUILTIN.find((b) => b.id === w.id) || ADDABLE.find((a) => a.type === w.type) || { label: w.type, icon: 'plus' };
/** Widgets dans l'ordre choisi ; ceux d'origine qui manquent sont ajoutés (affichés) */
export function homeWidgets(prefs) {
  // L'ancien bloc « Aujourd'hui » devient quatre modules séparés, à sa place et dans le même état
  const AUJ = ['auj-agenda', 'auj-listes', 'auj-menus', 'auj-soins'];
  const saved = (prefs.home?.widgets || []).flatMap((w) => (w.id === 'aujourdhui' ? AUJ.map((id) => ({ id, type: id, on: w.on }))
    : w.type === 'repas' ? (prefs.home.widgets.some((x) => x.id === 'aujourdhui' || x.id === 'auj-menus') ? [] : [{ id: 'auj-menus', type: 'auj-menus', on: w.on }]) : [w]));
  const seen = new Set();
  const out = saved.filter((w) => !seen.has(w.id) && seen.add(w.id)).filter((w) => w.type && (BUILTIN.some((b) => b.id === w.id) || ADDABLE.some((a) => a.type === w.type)));
  for (const b of BUILTIN) if (!out.some((w) => w.id === b.id)) out.push({ id: b.id, type: b.type, on: true });
  return out.filter((w) => w.type !== 'essentiel');
}
const saveWidgets = (prefs, widgets) => setPrefs({ home: { ...(prefs.home || {}), widgets } });

function PinnedList({ w }) {
  const list = useStore((s) => s.lists.find((l) => l.id === w.listId));
  const items = useStore((s) => s.list_items);
  if (!list) return <section className="home-card"><p className="empty">La liste épinglée n’existe plus. Modifie l’accueil pour en choisir une autre.</p></section>;
  const left = items.filter((i) => i.list_id === list.id && !i.parent_id && !i.done).sort((a, b) => a.position - b.position);
  return (
    <section className="home-card widget-list" style={{ '--c': list.color }}>
      <div className="hc-head">
        <HeadIcon title="Liste" color={list.color}><span className="hc-ico" aria-hidden="true" style={{ background: list.color, color: inkFor(list.color) }}><Icon name="check" size={16} /></span></HeadIcon>
        <h2>{list.name}</h2>
        <a className="link hc-link" href={href('/liste/' + list.id)}>Ouvrir<Icon name="right" size={14} /></a>
      </div>
      <div className="hc-rows">
        {left.slice(0, w.count || 5).map((i) => (
          <label key={i.id} className="hc-row">
            <input type="checkbox" checked={false} onChange={() => update('list_items', i.id, { done: true })} style={{ width: 22, height: 22, margin: 0, accentColor: list.color, '--c': list.color }} />
            <span className="grow title">{i.text}</span>
          </label>
        ))}
      </div>
      {left.length > (w.count || 5) && <a className="muted small hc-more" href={href('/liste/' + list.id)}>et {left.length - (w.count || 5)} de plus…</a>}
      {!left.length && <p className="muted small hc-empty">Tout est fait ici.</p>}
    </section>
  );
}

function NoteWidget({ w }) {
  const c = w.color || '#FAD490';
  return (
    <section className="note-widget" style={{ background: `linear-gradient(150deg, ${mixHex(c, '#FFFFFF', 0.25)}, ${c})`, color: inkFor(c) }}>
      <Grain blend="multiply" />
      <p style={{ position: 'relative', margin: 0, whiteSpace: 'pre-wrap' }}>{w.text || 'Note vide : modifie l’accueil pour l’écrire.'}</p>
    </section>
  );
}

function NextDays({ lookup, events }) {
  const now = new Date();
  const days = Array.from({ length: 7 }, (_, i) => { const d = new Date(now); d.setDate(d.getDate() + i + 1); return d; });
  const rows = days.map((d) => ({ d, list: (() => { const x = eventsOnDay(events, d, lookup); return [...x.longs, ...x.timed]; })() })).filter((r) => r.list.length);
  return (
    <section className="home-card">
      <CardHead icon="M4 6h16M4 12h10M4 18h6" title="Prochains jours" to="/agenda" link="Agenda" />
      <div className="hc-rows">
        {rows.slice(0, 5).map(({ d, list }) => (
          <a key={ymd(d)} className="hc-row" href={href(list.length === 1 ? '/evenement/' + list[0].id + (list[0].occurrence ? '?date=' + list[0].occurrence : '') : '/agenda?jour=' + ymd(d))}>
            <span className="time">{shortDay(d)}</span>
            <span className="dot" style={{ background: lookup.color(list[0]) }} />
            <span className="grow ellipsis">{list.map((e) => e.title).join(' · ')}</span>
          </a>
        ))}
      </div>
      {!rows.length && <p className="muted small hc-empty">Rien de prévu dans les 7 prochains jours.</p>}
    </section>
  );
}

function MealsWidget({ meals }) {
  const prefs = usePrefs();
  const pj = isPJ(prefs);
  if (pj) {
    const tint = iconColorOf('menus', prefs);
    // Plein Jour : les deux assiettes du jour, midi et dîner
    return (
      <section className="home-card">
        <CardHead icon="menus" title="Repas" to="/menus" link="Menus" />
        <div className="hc-plates">
          {['midi', 'diner'].map((slot) => {
            const m = meals.find((x) => x.slot === slot);
            return (
              <a key={slot} className="hc-plate" href={href('/menus')}>
                <Plate items={m ? (m.items?.length ? m.items : [{ n: m.title }]) : []} size={64} tint={tint} />
                <span className="caps">{slot === 'midi' ? 'Midi' : 'Dîner'}</span>
                <b>{m?.title || <span className="muted">Rien de prévu</span>}</b>
              </a>
            );
          })}
        </div>
      </section>
    );
  }
  return (
    <section className="home-card">
      <CardHead icon="menus" title="Repas" to="/menus" link="Menus" />
      <div className="hc-rows">
        {['midi', 'diner'].map((slot) => {
          const m = meals.find((x) => x.slot === slot);
          return (
            <a key={slot} className="hc-row hc-stack" href={href('/menus')}>
              <span className="time">{slot === 'midi' ? 'Midi' : 'Dîner'}</span>
              <span className="title">{m?.title || <span className="muted">Rien de prévu</span>}</span>
            </a>
          );
        })}
      </div>
    </section>
  );
}

/* ---------- Modifier l'accueil, directement sur l'écran ---------- */
// Taille par défaut d'un widget : moitié de largeur pour les petits, pleine largeur pour les autres
const HALF_DEFAULT = new Set(['auj-menus', 'auj-soins', 'note']);
const sizeOf = (w) => w.size || (HALF_DEFAULT.has(w.type) ? 'half' : 'full');

/** Réglages d'un widget : liste épinglée, note */
function WidgetSheet({ prefs, w, onClose }) {
  const lists = useStore((s) => s.lists);
  const widgets = homeWidgets(prefs);
  const put = (patch) => saveWidgets(prefs, widgets.map((x) => (x.id === w.id ? { ...x, ...patch } : x)));
  return (
    <Sheet title={metaOf(w).label} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between"><span style={{ width: 60 }} /><b>{metaOf(w).label}</b><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button></div>
        {w.type === 'liste' && (
          <>
            <div className="field">
              <span className="field-label">Liste</span>
              <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
                {lists.map((l) => <button key={l.id} type="button" aria-pressed={w.listId === l.id} onClick={() => put({ listId: l.id })}><span className="dot" style={{ background: l.color, width: 10, height: 10, marginRight: 6 }} />{l.name}</button>)}
              </div>
            </div>
            <div className="field">
              <span className="field-label">Éléments affichés</span>
              <div className="segmented light">{[3, 5, 8].map((n) => <button key={n} type="button" role="radio" aria-checked={(w.count || 5) === n} onClick={() => put({ count: n })}>{n}</button>)}</div>
            </div>
          </>
        )}
        {w.type === 'note' && (
          <>
            <label className="field"><span className="field-label">Texte</span>
              <textarea className="input" rows={4} defaultValue={w.text} onBlur={(e) => put({ text: e.target.value })} placeholder="Bois de l’eau. Appelle mamie dimanche…" style={{ height: 'auto', padding: 12 }} /></label>
            <ColorField label="Couleur" value={w.color || '#FAD490'} onChange={(c) => put({ color: c })} />
          </>
        )}
      </div>
    </Sheet>
  );
}

/** Ajouter un widget : de nouveaux, ou ceux d'origine masqués */
function AddWidgetSheet({ prefs, onClose, onConfigure }) {
  const lists = useStore((s) => s.lists);
  const widgets = homeWidgets(prefs);
  const hidden = widgets.filter((w) => w.on === false);
  function add(type) {
    haptic('success');
    const w = { id: 'w-' + Math.random().toString(36).slice(2, 9), type, on: true, ...(type === 'liste' ? { listId: lists[0]?.id || null, count: 5 } : {}), ...(type === 'note' ? { text: '', color: '#FAD490' } : {}) };
    saveWidgets(prefs, [...widgets, w]);
    onClose();
    if (type === 'liste' || type === 'note') onConfigure(w.id);
  }
  const show = (w) => { haptic('success'); saveWidgets(prefs, widgets.map((x) => (x.id === w.id ? { ...x, on: true } : x))); onClose(); };
  return (
    <Sheet title="Ajouter un module" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between"><span style={{ width: 60 }} /><b>Ajouter un module</b><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button></div>
        {[['rubrique', 'Rubriques'], ['sous', 'Sous-rubriques'], ['autre', 'Autres']].map(([g, title]) => {
          const opts = ADDABLE.filter((a) => a.group === g && !(a.once !== false && g !== 'autre' && a.type !== 'liste' && widgets.some((w) => w.type === a.type && w.on)));
          if (!opts.length) return null;
          return (
            <div key={g} className="stack" style={{ gap: 8 }}>
              <span className="caps muted">{title}</span>
              <div className="widget-pick">
                {opts.map((a) => (
                  <button key={a.type} type="button" className="widget-pick-card" onClick={() => add(a.type)}>
                    <span className="widget-ico"><Icon name={a.icon} size={20} /></span>
                    <b>{a.label}</b>
                    <span className="muted small">{a.desc}</span>
                  </button>
                ))}
              </div>
            </div>
          );
        })}
        <div className="widget-pick">
          {hidden.map((w) => (
            <button key={w.id} type="button" className="widget-pick-card" onClick={() => show(w)}>
              <span className="widget-ico"><Icon name={metaOf(w).icon} size={20} /></span>
              <b>{metaOf(w).label}</b>
              <span className="muted small">Masqué · le remettre</span>
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}

/** En-tête commun des widgets : icône, titre, lien */
function CardHead({ icon, title, to, link }) {
  return (
    <div className="hc-head">
      <HeadIcon icon={icon} title={title}><span className="hc-ico" aria-hidden="true"><Icon name={icon} size={16} /></span></HeadIcon>
      <h2>{title}</h2>
      {to && <a className="link hc-link" href={href(to)} aria-label={link}><span className="hc-link-t">{link}</span><Icon name="right" size={14} /></a>}
    </div>
  );
}

function useMasonry(ref) {
  useEffect(() => {
    const grid = ref.current;
    if (!grid || !window.ResizeObserver) return undefined;
    const mq = window.matchMedia('(min-width: 900px)');
    const layout = () => {
      const on = mq.matches;
      for (const el of grid.children) {
        if (!on) { el.style.gridRowEnd = ''; continue; }
        const inner = el.firstElementChild || el;
        const h = inner.getBoundingClientRect().height;
        el.style.gridRowEnd = `span ${Math.max(1, Math.ceil((h + 24) / 4))}`;
      }
    };
    const ro = new ResizeObserver(layout);
    const watch = () => { ro.disconnect(); for (const el of grid.children) ro.observe(el.firstElementChild || el); layout(); };
    const mo = new MutationObserver(watch);
    mo.observe(grid, { childList: true });
    mq.addEventListener?.('change', layout);
    watch();
    return () => { ro.disconnect(); mo.disconnect(); mq.removeEventListener?.('change', layout); };
  }, [ref]);
}

export default function Home({ query = {} }) {
  // Sur ordinateur : les modules se rangent comme des briques, sans trou sous les plus courts
  const gridRef = useRef(null);
  useMasonry(gridRef);
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const lists = useStore((s) => s.lists);
  const items = useStore((s) => s.list_items);
  const meals = useStore((s) => s.meals);
  const dayTasks = useStore((s) => s.day_tasks);
  const prefs = usePrefs();
  const tools = homeTools(prefs);
  const [toolsOpen, setToolsOpen] = useState(false);
  const now = new Date();
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);

  const countdowns = useMemo(() => nextCountdowns(events), [events]);
  const next = countdowns[0];
  const today = useMemo(() => eventsOnDay(events, now, lookup), [events, lookup]); // eslint-disable-line
  const todayList = [...today.longs, ...today.timed].slice(0, 4);
  const todoIds = new Set(lists.filter((l) => l.kind === 'todo').map((l) => l.id));
  const todos = items.filter((i) => todoIds.has(i.list_id) && !i.done && !i.parent_id)
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.position - b.position).slice(0, 5);
  const routines = useStore((s) => s.routines);
  const routineLogs = useStore((s) => s.routine_logs);
  // Routines prévues aujourd'hui et pas encore terminées
  const todayRoutines = routines.filter((r) => isPlannedOn(r) && stepsOn(r).length)
    .map((r) => ({ r, p: progress(r, routineLogs.find((l) => l.routine_id === r.id && l.date === ymd(now))) }))
    .filter((x) => !x.p.complete)
    .sort((a, b) => MOMENTS.findIndex((m) => m.id === a.r.moment) - MOMENTS.findIndex((m) => m.id === b.r.moment));
  // Ses propres repas d'abord ; sinon ceux d'une semaine partagée avec soi
  const meId = getState().session?.user?.id;
  const todayMeals = ['midi', 'diner'].map((slot) => { const day = meals.filter((m) => m.date === ymd(now) && m.slot === slot); return day.find((m) => !meId || m.user_id === meId) || day[0]; }).filter(Boolean);



  const widgets = homeWidgets(prefs);
  const home = prefs.home || {};
  const [editing, setEditing] = useState(query.modifier === '1');
  const [tileOf, setTileOf] = useState(null);
  const [adding, setAdding] = useState(false);
  const [conf, setConf] = useState(null);
  const dnd = useDragSort((ids) => saveWidgets(prefs, ids.map((id) => widgets.find((w) => w.id === id))));
  const put = (w, patch) => { haptic(); saveWidgets(prefs, widgets.map((x) => (x.id === w.id ? { ...x, ...patch } : x))); };
  const render = {
    rebours: () => <CountdownModule countdowns={countdowns} lookup={lookup} />,
    menage: () => <MenageModule />,
    partage: () => <PartageModule />,
    voyages: () => <VoyagesModule />,
    'outils-autiste': () => <OutilsModule />,
    valise: () => <ValiseModule />,
    produits: () => <ProduitsModule />,
    personnes: () => <PersonnesModule />,
    maintenant: () => (
      <>
      {(() => {
        // Journée : tâche en cours (avec son avancement), sinon la prochaine
        const nowD = new Date();
        const today = dayTasks.filter((t) => t.date === ymdLocal(nowD) && t.start != null && !t.done);
        const live = today.find((t) => timing(t, t.date, nowD).state === 'current');
        const nextT = live ? null : today.filter((t) => timing(t, t.date, nowD).state === 'future').sort((a, b) => toMin(a.start) - toMin(b.start))[0];
        const t = live || nextT;
        if (!t) return null;
        const tm = timing(t, t.date, nowD);
        return (
          <a className="now-card home-now" href={href('/journee')} style={{ '--c': t.color }}>
            <span className="now-row">
              <span className="now-ico" style={{ background: paint(t.color, t.texture) }} aria-hidden="true"><DayIcon icon={t.icon} color={inkFor(t.color)} size={22} fallback={t.title} /></span>
              <span className="grow" style={{ minWidth: 0 }}>
                <span className="caps" style={{ color: t.color }}>{live ? `Maintenant · il reste ${durLabel(Math.round(tm.left))}` : `Ensuite · dans ${durLabel(Math.max(1, Math.round(toMin(t.start) - nowMin(nowD))))}`}</span>
                <b className="ellipsis" style={{ display: 'block', fontSize: 17 }}>{t.title}</b>
                {live ? <span className="task-progress" style={{ '--c': t.color }}><i style={{ width: `${tm.progress * 100}%` }} /></span> : <span className="muted small">{t.start} – {fromMin(endOf(t))}</span>}
              </span>
              <Icon name="right" size={18} />
            </span>
          </a>
        );
      })()}

      </>
    ),
    'auj-agenda': () => (
      <section className="home-card">
        <CardHead icon="calendar" title="Aujourd’hui" to="/agenda" link="Agenda" />
        <div className="hc-rows">
          {todayList.map((e) => {
            const [a, b] = spanOf(e);
            return (
              <a key={e.id} className="hc-row" href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))}>
                <span className="time">{e.all_day || a !== b ? 'Journée' : hhmm(new Date(e.starts_at))}</span>
                <span className="dot" style={{ background: lookup.color(e) }} />
                <span className="grow" style={{ minWidth: 0 }}><span className="title ellipsis" style={{ display: 'block' }}>{e.title}</span><span className="meta">{lookup.source(e)}</span></span>
              </a>
            );
          })}
        </div>
        {!todayList.length && <p className="muted small hc-empty">Rien dans l’agenda aujourd’hui.</p>}
      </section>
    ),
    'auj-listes': () => (todos.length ? (
      <section className="home-card">
        <CardHead icon="check" title="À faire" to="/listes" link="Listes" />
        <div className="hc-rows">
          {todos.map((i) => (
            <label key={i.id} className="hc-row">
              <input type="checkbox" checked={i.done} onChange={() => update('list_items', i.id, { done: !i.done })} style={{ width: 22, height: 22, margin: 0, accentColor: '#FCCCDC' }} />
              <span className="grow" style={{ minWidth: 0 }}><span className="title" style={{ display: 'block' }}>{i.text}</span><span className="meta">{lists.find((l) => l.id === i.list_id)?.name}{i.due_date ? ' · pour le ' + new Date(i.due_date + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) : ''}</span></span>
            </label>
          ))}
        </div>
      </section>
    ) : null),
    'auj-menus': () => <MealsWidget meals={todayMeals} />,
    'auj-soins': () => (todayRoutines.length ? (
      <section className="home-card">
        <CardHead icon="M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z" title="Soins" to="/routines" link="Routines" />
        <div className="hc-rows">
          {todayRoutines.map(({ r, p }) => (
            <a key={r.id} className="hc-row hc-stack" href={href('/routine/' + r.id)}>
              <span className="time">{momentOf(r.moment).label} · {p.done}/{p.total}</span>
              <span className="title row" style={{ gap: 8 }}><span className="dot" style={{ background: r.color }} />{r.name}</span>
            </a>
          ))}
        </div>
      </section>
    ) : null),
    budget: () => <BankCard />,
    outils: () => (
      <section className="home-card home-tools">
        <CardHead icon="M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" title="Mes outils" />
        <div className="tools">
          {tools.shown.map((t) => {
            const wide = shapeOf(t, home) === 'large';
            const body = wide ? (
              <>
                <Grain blend={t.blend || 'multiply'} />
                <span className="tool-wide-ico">{isPJ(prefs) ? <GlassIcon kind={GLASS_KIND[t.id] || t.id} color={t.custom || undefined} size={32} /> : <Icon name={t.icon} size={22} />}</span>
                <span className="tool-wide-label">{t.label}</span>
              </>
            ) : <><Tile t={t} />{t.label}</>;
            const wideStyle = wide ? { background: t.bg, color: t.ink, ...tileVars(t.c), '--tile-ink': inkFor(t.c) } : undefined;
            if (editing) {
              return (
                <div key={t.id} className={'tool tool-edit' + (wide ? ' tool-wide' : '')} style={wideStyle}>
                  <button type="button" className="tool-hit" onClick={() => setTileOf(t)} aria-label={`Couleur et forme de ${t.label}`} />
                  {body}
                  <button type="button" className="tool-badge minus" aria-label={`Retirer ${t.label} de l’accueil`}
                    onClick={() => { haptic(); setPrefs({ home: { ...home, order: tools.shown.filter((x) => x.id !== t.id).map((x) => x.id), hidden: [...tools.hidden.map((x) => x.id), t.id] } }); }}>
                    <Icon name="M5 12h14" size={14} stroke={3} />
                  </button>
                </div>
              );
            }
            return <a key={t.id} className={'tool' + (wide ? ' tool-wide' : '')} href={href(t.to)} style={wideStyle}>{body}</a>;
          })}
          {editing && tools.hidden.map((t) => (
            <div key={t.id} className="tool tool-edit tool-off">
              <Tile t={t} />{t.label}
              <button type="button" className="tool-badge plus" aria-label={`Ajouter ${t.label} à l’accueil`}
                onClick={() => { haptic('success'); setPrefs({ home: { ...home, order: [...tools.shown.map((x) => x.id), t.id], hidden: tools.hidden.filter((x) => x.id !== t.id).map((x) => x.id) } }); }}>
                <Icon name="plus" size={14} stroke={3} />
              </button>
            </div>
          ))}
        </div>
        {editing && <button className="link hc-more" onClick={() => setToolsOpen(true)}>Changer l’ordre des tuiles</button>}
      </section>
    ),
    liste: (w) => <PinnedList w={w} />,
    note: (w) => <NoteWidget w={w} />,
    prochains: () => <NextDays lookup={lookup} events={events} />,
  };

  const confW = widgets.find((w) => w.id === conf);
  return (
    <main className={'screen home' + (editing ? ' home-editing' : '')}>
      {editing ? (
        <>
          <header className="hw-top">
            <div><p className="eyebrow">Accueil</p><h1>Modifier</h1></div>
            <button className="btn primary" onClick={() => { haptic('success'); setEditing(false); }}>Terminé</button>
          </header>
          <div className="card hw-opts">
            <Toggle label="Salutation et date en haut" checked={home.greeting !== false} onChange={(v) => setPrefs({ home: { ...home, greeting: v } })} />
            {!isPJ(prefs) && <div className="field">
              <span className="field-label">Forme des tuiles</span>
              <div className="segmented light" role="radiogroup" aria-label="Forme des tuiles">
                {[['carre', 'Carrées'], ['large', 'Rectangles']].map(([id, l]) => (
                  <button key={id} type="button" role="radio" aria-checked={(home.shape || 'carre') === id} onClick={() => setPrefs({ home: { ...home, shape: id, shapes: {} } })}>{l}</button>
                ))}
              </div>
            </div>}
          </div>
          <p className="muted small hw-help">Glisse <b>≡</b> pour déplacer un module, <b>½</b> pour sa largeur, l’œil pour le masquer. Touche une {isPJ(prefs) ? 'icône' : 'tuile'} pour sa couleur, <b>−</b> pour la retirer, <b>+</b> pour l’ajouter.</p>
        </>
      ) : (
        <header className="home-head">
          <div className="home-head-top">
            <p className="eyebrow">{home.greeting !== false ? cap(longDay(now)) : ''}</p>
            <div className="row" style={{ gap: 8 }}>
              <button className={'icon-btn hw-edit-btn' + (isPJ(prefs) ? '' : ' sm')} onClick={() => { haptic(); setEditing(true); }} aria-label="Modifier l’accueil : modules et rubriques" title="Modifier l’accueil"><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={18} /></button>
              <a className={isPJ(prefs) ? 'icon-btn settings-btn' : 'icon-btn sm'} href={href('/reglages')} aria-label="Réglages" title="Réglages"><Icon name="gear" size={isPJ(prefs) ? 20 : 18} /></a>
            </div>
          </div>
          {home.greeting !== false && <h1 className="home-greet">{greeting(now)}</h1>}
        </header>
      )}

      {isDemo && !editing && <p className="banner">Mode démo : les données restent dans ce navigateur. Configure Supabase pour les synchroniser.</p>}

      <div className={'home-widgets' + (editing ? ' is-editing' : '')} ref={gridRef}>
        {(editing ? widgets : widgets.filter((w) => w.on !== false)).map((w) => {
          const el = render[w.type]?.(w);
          if (!editing) return el ? <div key={w.id} className={'home-widget w-' + w.type + ' size-' + sizeOf(w)}>{el}</div> : null;
          const m = metaOf(w);
          const off = w.on === false;
          const custom = !BUILTIN.some((b) => b.id === w.id);
          return (
            <div key={w.id} data-id={w.id} className={'home-widget drag-row hw-item w-' + w.type + ' size-' + sizeOf(w) + (off ? ' off' : '')}>
              <div className="hw-bar">
                <DragHandle dnd={dnd} id={w.id} box={() => gridRef.current} label={m.label} />
                <span className="hw-name"><Icon name={m.icon} size={15} />{m.label}{off && <span className="muted"> · masqué</span>}</span>
                {!off && <button type="button" className="hw-btn" onClick={() => put(w, { size: sizeOf(w) === 'half' ? 'full' : 'half' })} aria-label={sizeOf(w) === 'half' ? `${m.label} en pleine largeur` : `${m.label} en demi-largeur`}>{sizeOf(w) === 'half' ? '½' : '1'}</button>}
                {!off && (w.type === 'liste' || w.type === 'note') && <button type="button" className="hw-btn" onClick={() => setConf(w.id)} aria-label={`Régler ${m.label}`}><Icon name="M4 20h4L19 9l-4-4L4 16z" size={14} /></button>}
                <button type="button" className={'hw-btn' + (off ? ' on' : '')} onClick={() => put(w, { on: off })} aria-label={off ? `Afficher ${m.label}` : `Masquer ${m.label}`}>
                  <Icon name={off ? 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z' : 'M3 3l18 18M10.6 6.1A10 10 0 0 1 12 6c6 0 10 6 10 6a17 17 0 0 1-3.2 3.6M6.6 6.6C3.8 8.4 2 12 2 12s4 6 10 6a9.7 9.7 0 0 0 4.4-1'} size={15} />
                </button>
                {custom && <button type="button" className="hw-btn" onClick={async () => await ask(`Supprimer le widget « ${m.label} » ?`) && saveWidgets(prefs, widgets.filter((x) => x.id !== w.id))} aria-label={`Supprimer ${m.label}`}><Icon name="trash" size={14} /></button>}
              </div>
              {!off && <div className={'hw-preview' + (w.type === 'outils' ? ' live' : '')}>{el || <p className="muted small hc-empty">Rien à afficher pour l’instant : il apparaîtra quand il y aura du contenu.</p>}</div>}
            </div>
          );
        })}
        {editing && <button type="button" className="hw-add" onClick={() => setAdding(true)}><Icon name="plus" size={18} />Ajouter un module</button>}
      </div>
      {editing && <button className="link" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={async () => { if (await ask('Remettre l’accueil d’origine (widgets, tuiles, couleurs) ?')) setPrefs({ home: {} }); }}>Rétablir l’accueil d’origine</button>}
      {toolsOpen && <ToolsSheet prefs={prefs} onClose={() => setToolsOpen(false)} />}
      {tileOf && <TileSheet t={tileOf} home={home} onClose={() => setTileOf(null)} />}
      {adding && <AddWidgetSheet prefs={prefs} onClose={() => setAdding(false)} onConfigure={(id) => setConf(id)} />}
      {confW && <WidgetSheet prefs={prefs} w={confW} onClose={() => setConf(null)} />}
    </main>
  );
}
