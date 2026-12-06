import { useStore } from './lib/store.js';
import { useRoute } from './lib/router.js';
import { GrainDefs, TabBar } from './components/ui.jsx';
import Login from './screens/Login.jsx';
import TwoFactor from './screens/TwoFactor.jsx';
import Home from './screens/Home.jsx';
import Agenda from './screens/Agenda.jsx';
import EventEditor from './screens/EventEditor.jsx';
import Categories from './screens/Categories.jsx';
import Calendars from './screens/Calendars.jsx';
import Lists from './screens/Lists.jsx';
import ListDetail from './screens/ListDetail.jsx';
import Soon from './screens/Soon.jsx';

export default function App() {
  const session = useStore((s) => s.session);
  const ready = useStore((s) => s.ready);
  const toastMsg = useStore((s) => s.toast);
  const mfa = useStore((s) => s.mfa);
  const { parts, query } = useRoute();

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
      case 'evenement': content = <EventEditor key={parts[1] + JSON.stringify(query)} id={parts[1]} query={query} />; tabs = false; break;
      case 'categories': content = <Categories />; tabs = false; break;
      case 'calendriers': content = <Calendars />; tabs = false; break;
      case 'listes': content = <Lists key={query.type || ''} query={query} />; break;
      case 'liste': content = <ListDetail id={parts[1]} />; break;
      case 'menus': content = <Soon title="Menus" text="La planification des repas (midi et dîner) arrive en phase 2, avec l’envoi des ingrédients dans tes courses." />; break;
      case 'voyages': content = <Soon title="Voyages" text="Programme, réservations, budget, valise et export PDF arrivent en phase 2." />; break;
      default: content = <Home />;
    }
  }

  return (
    <>
      <GrainDefs />
      {content}
      {tabs && <TabBar parts={parts} />}
      {toastMsg && <div className="toast" role="status">{toastMsg}</div>}
    </>
  );
}
