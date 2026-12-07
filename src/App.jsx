import { useEffect } from 'react';
import { useStore } from './lib/store.js';
import { completeFromUrl } from './lib/bankApi.js';
import { useRoute, isRoot } from './lib/router.js';
import SwipeBack from './components/SwipeBack.jsx';
import { GrainDefs, TabBar } from './components/ui.jsx';
import Login from './screens/Login.jsx';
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
import Menus from './screens/Menus.jsx';
import Trips from './screens/Trips.jsx';
import Trip from './screens/Trip.jsx';
import Settings from './screens/Settings.jsx';
import Bank from './screens/Bank.jsx';
import BankAccount from './screens/BankAccount.jsx';
import Transaction from './screens/Transaction.jsx';

export default function App() {
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const toastMsg = useStore((s) => s.toast);
  const mfa = useStore((s) => s.mfa);
  const { parts, query } = useRoute();
  const banked = useStore((s) => s.bank_accounts?.length > 0);

  let content;
  let tabs = true;
  if (session === undefined) {
    content = <div className="screen" aria-busy="true"><p className="eyebrow">Chargement…</p></div>;
    tabs = false;
  } else if (!session) {
    content = <Login />;
    tabs = false;
  } else if (mfa && mfa.step !== 'ok') {
    content = <TwoFactor />;
    tabs = false;
  } else if (!mfa || !ready) {
    content = <div className="screen" aria-busy="true"><p className="eyebrow">Chargement…</p></div>;
    tabs = false;
  } else {
    switch (parts[0]) {
      case 'agenda': content = <Agenda key={`${query.vue || ''}${query.jour || ''}`} query={query} />; break;
      case 'evenement':
        content = parts[1] === 'nouveau' || parts[2] === 'modifier'
          ? <EventEditor key={parts.join('/') + JSON.stringify(query)} id={parts[1]} query={query} />
          : <EventView key={parts[1]} id={parts[1]} />;
        tabs = false;
        break;
      case 'categories': content = <Categories />; tabs = false; break;
      case 'calendriers': content = <Calendars />; tabs = false; break;
      case 'listes': content = <Lists key={query.type || ''} query={query} />; break;
      case 'liste': content = <ListDetail id={parts[1]} />; break;
      case 'element': content = <ItemView key={parts[1]} id={parts[1]} />; tabs = false; break;
      case 'reglages': content = <Settings />; tabs = false; break;
      case 'menus': content = <Menus />; break;
      case 'comptes': content = <Bank query={query} />; break;
      case 'compte': content = <BankAccount key={parts[1]} id={parts[1]} />; tabs = false; break;
      case 'operation': content = <Transaction key={parts[1]} id={parts[1]} />; tabs = false; break;
      case 'voyages': content = <Trips />; break;
      case 'voyage': content = <Trip key={parts[1]} id={parts[1]} query={query} />; break;
      default: content = <Home />;
    }
  }

  const inApp = !!session && mfa?.step === 'ok' && ready;
  // Retour de la banque après l'autorisation (?code=…&state=…)
  useEffect(() => { if (inApp) completeFromUrl(); }, [inApp]);
  return (
    <>
      <GrainDefs />
      <div className={'app' + (inApp ? ' with-nav' : '')}>
        <SwipeBack enabled={inApp && !isRoot(parts)}>{content}</SwipeBack>
        {inApp && <TabBar parts={parts} hideOnMobile={!tabs} banked={banked} />}
      </div>
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  );
}
