import AskHost from './components/AskHost.jsx';
import { lazy, Suspense, useEffect } from 'react';
import { useStore } from './lib/store.js';
import { completeFromUrl } from './lib/bankApi.js';
import { usePrefs } from './lib/prefs.js';
import { inkFor, readableOnDark, setSameHueInk, setInkPairs, setDuos } from './lib/colors.js';
import { isPJ, pjOf, applyPJ, tabOfRoute, objectColor, sameHueInk, RUB_ACCENT } from './lib/design.js';
import Creer from './components/Creer.jsx';
import { applyIconSet } from './lib/iconSet.js';
import Dock from './components/Dock.jsx';
import Plus from './screens/Plus.jsx';
import { LoadScreen, SavingBadge } from './components/Loading.jsx';
import { setTripAgendaColor } from './lib/events.js';
import { applyFont } from './lib/fonts.js';
import ErrorBoundary from './components/ErrorBoundary.jsx';
import { applyGrain, clearGrain, grainSectionOf, sectionGrain, sectionZones, sectionObjects, GRAIN_DEFAULT } from './lib/day.js';
import { useRoute, isRoot } from './lib/router.js';
import SwipeBack from './components/SwipeBack.jsx';
import { GrainDefs, TabBar } from './components/ui.jsx';
import Login, { NewPassword } from './screens/Login.jsx';
import { migrateOldPairs } from './lib/combos.js';
import TwoFactor from './screens/TwoFactor.jsx';
import Home from './screens/Home.jsx';
import Agenda from './screens/Agenda.jsx';
import EventEditor from './screens/EventEditor.jsx';
import EventView from './screens/EventView.jsx';
import Categories from './screens/Categories.jsx';
import Calendars from './screens/Calendars.jsx';
import Lists from './screens/Lists.jsx';
import ListDetail from './screens/ListDetail.jsx';
import ItemView from './screens/ItemView.jsx';
import { TypesScreen, TypeEditor, TagsScreen } from './screens/ListTypes.jsx';
import SmartList from './screens/SmartList.jsx';
import Menus from './screens/Menus.jsx';
import Trips from './screens/Trips.jsx';
import Trip from './screens/Trip.jsx';
import Settings from './screens/Settings.jsx';
// Écrans bancaires chargés à la demande (allège l'ouverture de l'application)
const Bank = lazy(() => import('./screens/Bank.jsx'));
const BankAccount = lazy(() => import('./screens/BankAccount.jsx'));
const Transaction = lazy(() => import('./screens/Transaction.jsx'));
const Routines = lazy(() => import('./screens/Routines.jsx'));
const RoutineView = lazy(() => import('./screens/RoutineView.jsx'));
const RoutineEditor = lazy(() => import('./screens/RoutineEditor.jsx'));
const Day = lazy(() => import('./screens/Day.jsx'));
const DaySettings = lazy(() => import('./screens/DaySettings.jsx'));
const Menage = lazy(() => import('./screens/Menage.jsx'));
const Payees = lazy(() => import('./screens/Payees.jsx'));
const Split = lazy(() => import('./screens/Split.jsx'));
const MenageRoom = lazy(() => import('./screens/Menage.jsx').then((m) => ({ default: m.MenageRoom })));
const MenageHouse = lazy(() => import('./screens/Menage.jsx').then((m) => ({ default: m.MenageHouse })));
const MenageColors = lazy(() => import('./screens/Menage.jsx').then((m) => ({ default: m.MenageColors })));
const MenageProducts = lazy(() => import('./screens/Menage.jsx').then((m) => ({ default: m.MenageProducts })));
const OutilsHome = lazy(() => import('./screens/Outils.jsx').then((m) => ({ default: m.OutilsHome })));
const OutilsSettings = lazy(() => import('./screens/Outils.jsx').then((m) => ({ default: m.OutilsSettings })));
const Gate = lazy(() => import('./screens/Outils.jsx').then((m) => ({ default: m.Gate })));
const People = lazy(() => import('./screens/People.jsx'));
const TrancherList = lazy(() => import('./screens/Trancher.jsx').then((m) => ({ default: m.TrancherList })));
const TrancherDetail = lazy(() => import('./screens/Trancher.jsx').then((m) => ({ default: m.TrancherDetail })));
const SimulationsScreen = lazy(() => import('./screens/Simulations.jsx').then((m) => ({ default: m.SimulationsScreen })));
const RulesScreen = lazy(() => import('./screens/Simulations.jsx').then((m) => ({ default: m.RulesScreen })));
const Person = lazy(() => import('./screens/Person.jsx'));
const Loading = () => <LoadScreen route={window.location.hash.replace(/^#\/?/, '').split(/[/?]/)[0]} />;

export default function App() {
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const toastMsg = useStore((s) => s.toast);
  const mfa = useStore((s) => s.mfa);
  const passwordReset = useStore((s) => s.passwordReset);
  const { parts, query } = useRoute();
  const banked = useStore((s) => s.bank_accounts?.length > 0);

  let content;
  let tabs = true;
  if (session === undefined) {
    content = <LoadScreen route={parts[0] || ''} />;
    tabs = false;
  } else if (!session) {
    content = <Login />;
    tabs = false;
  } else if (mfa && mfa.step !== 'ok') {
    content = <TwoFactor />;
    tabs = false;
  } else if (passwordReset && mfa?.step === 'ok') {
    content = <NewPassword />;
    tabs = false;
  } else if (!mfa || !ready) {
    content = <LoadScreen route={parts[0] || ''} />;
    tabs = false;
  } else {
    switch (parts[0]) {
      case 'agenda': content = <Agenda key={`${query.vue || ''}${query.jour || ''}`} query={query} />; break;
      case 'evenement':
        content = parts[1] === 'nouveau' || parts[2] === 'modifier'
          ? <EventEditor key={parts.join('/') + JSON.stringify(query)} id={parts[1]} query={query} />
          : <EventView key={parts[1] + (query.date || '')} id={parts[1]} query={query} />;
        tabs = false;
        break;
      case 'categories': content = <Categories />; tabs = false; break;
      case 'calendriers': content = <Calendars />; tabs = false; break;
      case 'listes':
        if (parts[1] === 'types') { content = <TypesScreen />; tabs = false; break; }
        if (parts[1] === 'type') { content = <TypeEditor key={parts[2]} typeRef={decodeURIComponent(parts[2] || '')} />; tabs = false; break; }
        if (parts[1] === 'etiquettes') { content = <TagsScreen />; tabs = false; break; }
        if (parts[1] === 'intelligente') { content = <SmartList key={parts[2]} id={decodeURIComponent(parts[2] || '')} />; tabs = false; break; }
        content = <Lists key={(query.type || '') + '|' + (query.dossier || '')} query={query} />; break;
      case 'liste': content = <ListDetail id={parts[1]} />; break;
      case 'element': content = <ItemView key={parts[1]} id={parts[1]} />; tabs = false; break;
      case 'reglages': content = <Settings key={parts[1] || ''} sub={parts[1] || ''} query={query} />; tabs = false; break;
      case 'menus': content = <Menus />; break;
      case 'comptes': content = <Suspense fallback={<Loading />}><Bank query={query} /></Suspense>; break;
      case 'partage': content = <Suspense fallback={<Loading />}><Split key={parts[1] || ''} id={parts[1]} query={query} /></Suspense>; break;
      case 'beneficiaires': content = <Suspense fallback={<Loading />}><Gate area="rib"><Payees key={query.vue || ''} query={query} /></Gate></Suspense>; tabs = false; break;
      case 'compte': content = <Suspense fallback={<Loading />}><BankAccount key={parts[1]} id={parts[1]} /></Suspense>; tabs = false; break;
      case 'operation': content = <Suspense fallback={<Loading />}><Transaction key={parts[1]} id={parts[1]} /></Suspense>; tabs = false; break;
      case 'routines': content = <Suspense fallback={<Loading />}><Routines key={query.onglet || ''} query={query} /></Suspense>; break;
      case 'routine':
        content = <Suspense fallback={<Loading />}>{parts[2] === 'modifier' ? <RoutineEditor key={parts[1]} id={parts[1]} /> : <RoutineView key={parts[1]} id={parts[1]} />}</Suspense>;
        tabs = false;
        break;
      case 'journee':
        content = <Suspense fallback={<Loading />}>{parts[1] === 'reglages' ? <DaySettings /> : <Day key={query.jour || ''} query={query} />}</Suspense>;
        tabs = parts[1] !== 'reglages';
        break;
      case 'menage':
        content = <Suspense fallback={<Loading />}>{parts[1] === 'piece' ? <MenageRoom key={parts[2]} id={parts[2]} /> : parts[1] === 'foyer' ? <MenageHouse /> : parts[1] === 'couleurs' ? <MenageColors /> : parts[1] === 'produits' ? <MenageProducts /> : <Menage key={query.vue || ''} query={query} />}</Suspense>;
        tabs = !parts[1];
        break;
      case 'outils':
        content = <Suspense fallback={<Loading />}><Gate>{parts[1] === 'personnes' ? <People key={query.vue || ''} query={query} /> : parts[1] === 'reglages' ? <OutilsSettings />
          : parts[1] === 'trancher' ? (parts[2] ? <TrancherDetail key={parts[2]} id={parts[2]} /> : <TrancherList />) : parts[1] === 'simulations' ? <SimulationsScreen /> : parts[1] === 'regles' ? <RulesScreen /> : <OutilsHome />}</Gate></Suspense>;
        if (parts[1] === 'reglages' || parts[1] === 'regles') tabs = false;
        break;
      case 'personne':
        content = <Suspense fallback={<Loading />}><Gate><Person key={parts[1] + (parts[2] || '')} id={parts[1]} sub={parts[2]} query={query} /></Gate></Suspense>;
        if (parts[2] === 'image') tabs = false;
        break;
      case 'plus': content = <Plus />; break;
      case 'voyages': content = <Trips />; break;
      case 'voyage': content = <Trip key={parts[1]} id={parts[1]} query={query} />; break;
      default: content = <Home key={query.modifier || ''} query={query} />;
    }
    // La barre de rubriques reste au même endroit sur tous les écrans (sous-rubriques comprises) ;
    // seuls les éditeurs plein écran et la visionneuse d'image la masquent
    const fullEditor = (parts[0] === 'evenement' && (parts[1] === 'nouveau' || parts[2] === 'modifier'))
      || (parts[0] === 'routine' && parts[2] === 'modifier') || (parts[0] === 'personne' && parts[2] === 'image');
    tabs = !fullEditor;
  }

  const inApp = !!session && mfa?.step === 'ok' && ready;
  // Retour de la banque après l'autorisation (?code=…&state=…)
  useEffect(() => { if (inApp) completeFromUrl(); }, [inApp]);
  // Couleur d'accent choisie dans les réglages (rose Ratio par défaut)
  const allPrefs = usePrefs();
  const { accent, accentInk, tripAgendaColor } = allPrefs;
  // Deux designs : l'original (par défaut) et « Plein Jour ». Chacun garde ses propres réglages.
  const pj = isPJ(allPrefs);
  const pjSet = pjOf(allPrefs);
  const font = pj ? pjSet.font : allPrefs.font;
  const tab = tabOfRoute(parts);
  const objColor = useStore((s) => (pj && pjSet.listMode !== 'aucun' ? objectColor(parts, s, allPrefs) : null));
  const tabCfg = pjSet.tabs?.[tab] || {};
  const pjBg = pj ? (objColor && pjSet.listMode === 'complet' ? objColor : tabCfg.bg || null) : null;
  const pjInk = pj && !(objColor && pjSet.listMode === 'complet') ? tabCfg.ink || null : null;
  const accentHere = tabCfg.halo || (tabCfg.bg ? null : RUB_ACCENT[tab]) || null;
  const pjHalo = pj ? ((objColor && pjSet.listMode === 'halo' ? objColor : null) || accentHere) : null;
  // Grain : intensité générale × niveau du type d'élément × niveau de la rubrique affichée (Plein Jour : léger, fixe)
  const grainK = pj ? 0.5 : (allPrefs.grain ?? GRAIN_DEFAULT);
  const grainKinds = pj ? '{}' : JSON.stringify(allPrefs.grainKinds || {});
  const grainHere = pj ? 'normal' : sectionGrain(allPrefs, grainSectionOf(parts[0]));
  const grainZonesHere = pj ? '{}' : JSON.stringify(sectionZones(allPrefs, grainSectionOf(parts[0])));
  const grainSec = grainSectionOf(parts[0]) || '';
  const grainObjsHere = pj ? '{}' : JSON.stringify(sectionObjects(allPrefs, grainSec));
  useEffect(() => { if (pj) clearGrain(); else applyGrain(grainK, JSON.parse(grainKinds), grainHere, JSON.parse(grainZonesHere), JSON.parse(grainObjsHere), grainSec); }, [grainK, grainKinds, grainHere, grainZonesHere, grainObjsHere, grainSec, pj]);
  useEffect(() => { applyFont(font); }, [font]);
  // Plein Jour : ses polices (Figtree, Bricolage extra-grasse) ne se chargent que dans ce design
  useEffect(() => {
    if (!pj || document.getElementById('pj-fonts')) return;
    const l = document.createElement('link');
    l.id = 'pj-fonts'; l.rel = 'stylesheet';
    l.href = 'https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,800&family=Figtree:wght@400;500;600;700;800&display=swap';
    document.head.appendChild(l);
  }, [pj]);
  setTripAgendaColor(tripAgendaColor);
  setSameHueInk(pj ? sameHueInk : null);
  setInkPairs(allPrefs.inkPairs);
  setDuos(allPrefs.duos);
  applyIconSet(pj, allPrefs.bankCats);
  useEffect(() => { if (ready) migrateOldPairs(allPrefs); }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const root = document.documentElement.style;
    const html = document.documentElement;
    const p = applyPJ({ on: pj, bg: pjBg, ink: pjInk, halo: pjHalo, button: pj ? (pjSet.button || accentHere) : null });
    if (pj) document.documentElement.dataset.tab = tab; else delete document.documentElement.dataset.tab;
    if (pj) html.dataset.tabbar = pjSet.tabbar; else delete html.dataset.tabbar;
    if (p) {
      root.setProperty('--pink', p.pink); root.setProperty('--on-pink', p.onPink); root.setProperty('--pink-text', p.pinkText);
      return;
    }
    const c = accent || '#FCCCDC';
    // Texte posé sur l'accent : automatique, ou blanc / noir au choix
    const ink = accentInk === 'blanc' ? '#FFFFFF' : accentInk === 'noir' ? '#1A1214' : inkFor(c);
    // Texte et liens en couleur d'accent : la même teinte, éclaircie si besoin pour rester lisible sur le fond sombre
    const text = readableOnDark(c, '#1F1B1C');
    if (accent) root.setProperty('--pink', accent); else root.removeProperty('--pink');
    root.setProperty('--on-pink', ink);
    root.setProperty('--pink-text', text);
  }, [accent, accentInk, pj, pjBg, pjInk, pjHalo, pjSet.tabbar, pjSet.button, accentHere, tab]);
  return (
    <>
      <GrainDefs />
      <div className={'app' + (inApp ? ' with-nav' : '')}>
        <SwipeBack enabled={inApp && !isRoot(parts)}><ErrorBoundary resetKey={parts.join('/')}>{content}</ErrorBoundary></SwipeBack>
        {inApp && <TabBar parts={parts} hideOnMobile={!tabs} banked={banked} />}
        {inApp && tabs && pj && <Dock parts={parts} banked={banked} />}
      </div>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
      {inApp && <SavingBadge />}
      {inApp && <Creer />}
      <AskHost />
    </>
  );
}
