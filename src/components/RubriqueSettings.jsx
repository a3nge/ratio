/* Ratio — Réglages d'une rubrique, tous au même endroit :
   place dans la barre de rubriques, module sur l'accueil, grain (rubrique et zones), notifications, réglages propres. */
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { useStore } from '../lib/store.js';
import { href } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { Icon, Toggle, TAB_CATALOG, chosenTabs, TabIcon } from './ui.jsx';
import { GrainQuick } from './GrainSettings.jsx';
import { NotifLink } from './NotificationSettings.jsx';
import { homeWidgets } from '../screens/Home.jsx';
import { isPJ } from '../lib/design.js';

/** Chaque rubrique : son module d'accueil, sa zone de grain, ses notifications et ses pages de réglages */
export const RUBRIQUES = [
  { id: 'agenda', label: 'Agenda', module: 'auj-agenda', notif: 'agenda', links: [['/categories', 'Catégories et sous-catégories'], ['/calendriers', 'Calendriers abonnés et lien de ton agenda']] },
  { id: 'listes', label: 'Listes', module: 'auj-listes', links: [['/listes/types', 'Types de listes et leurs champs']] },
  { id: 'journee', label: 'Journée', module: 'maintenant', notif: 'journee', links: [['/journee/reglages', 'Actions par défaut, catégories, personnes']] },
  { id: 'routines', label: 'Routines', module: 'auj-soins', notif: 'soins', links: [] },
  { id: 'menus', label: 'Menus', module: 'auj-menus', links: [] },
  { id: 'menage', label: 'Ménage', module: 'menage', notif: 'menage', links: [['/menage/foyer', 'Foyer, membres, échanges'], ['/menage/produits', 'Produits d’entretien'], ['/menage/couleurs', 'Couleurs des pièces et des tâches']] },
  { id: 'partage', label: 'Partage', module: 'partage', notif: 'partage', links: [] },
  { id: 'voyages', label: 'Voyages', module: 'voyages', notif: 'voyages', links: [] },
  { id: 'comptes', label: 'Comptes', module: 'budget', notif: 'prevues', links: [['/outils/reglages', 'Code et Face ID des RIB et cartes']] },
  { id: 'outils', label: 'Outils d’autiste', module: 'outils-autiste', links: [['/outils/reglages', 'Code et Face ID, sauvegarde']] },
];

export default function RubriqueSettings({ id }) {
  const prefs = usePrefs();
  const banked = useStore((s) => s.bank_accounts?.length > 0);
  const r = RUBRIQUES.find((x) => x.id === id);
  if (!r) return <p className="empty">Rubrique introuvable.</p>;
  const tabs = chosenTabs(prefs, banked);
  const inBar = tabs.some((t) => t.id === id);
  const cat = TAB_CATALOG.find((t) => t.id === id);
  const setBar = (on) => {
    haptic();
    const next = on ? [...tabs, { ...cat, customIcon: false }] : tabs.filter((t) => t.id !== id);
    setPrefs({ tabs: next.map((t) => ({ id: t.id, ...(t.customIcon ? { icon: t.icon } : {}) })) });
  };
  const widgets = homeWidgets(prefs);
  const w = widgets.find((x) => x.type === r.module);
  const onHome = !!w && w.on !== false;
  const setHome = (on) => {
    haptic();
    const next = w ? widgets.map((x) => (x.id === w.id ? { ...x, on } : x)) : [...widgets, { id: 'w-' + Math.random().toString(36).slice(2, 9), type: r.module, on }];
    setPrefs({ home: { ...(prefs.home || {}), widgets: next } });
  };
  return (
    <section className="stack" style={{ gap: 18 }}>
      <div className="stack" style={{ gap: 8 }}>
        <span className="caps">Où la trouver</span>
        <div className="card-rows">
          <div className="form-row">
            <span className="row" style={{ gap: 10 }}>{cat && <TabIcon icon={cat.icon} size={20} />}<span>Dans la barre de rubriques</span></span>
            <Toggle label="Dans la barre de rubriques" hideLabel checked={inBar} disabled={inBar ? tabs.length <= 2 : tabs.length >= 5} onChange={setBar} />
          </div>
          <div className="form-row">
            <span className="row" style={{ gap: 10 }}><Icon name="home" size={20} /><span>Module sur l’accueil</span></span>
            <Toggle label="Module sur l’accueil" hideLabel checked={onHome} onChange={setHome} />
          </div>
        </div>
        {!inBar && tabs.length >= 5 && <span className="muted small">La barre a déjà 5 rubriques : retires-en une pour ajouter celle-ci.</span>}
        {inBar && tabs.length <= 2 && <span className="muted small">La barre garde au moins 2 rubriques.</span>}
      </div>
      {r.links.length > 0 && (
        <div className="stack" style={{ gap: 8 }}>
          <span className="caps">Réglages de la rubrique</span>
          <div className="card-rows">
            {r.links.map(([to, label]) => (
              <a key={to} className="item-row" href={href(to)}><span className="grow">{label}</span><Icon name="right" size={16} /></a>
            ))}
          </div>
        </div>
      )}
      <div className="stack" style={{ gap: 8 }}>
        <span className="caps">Apparence et rappels</span>
        {!isPJ(prefs) && <GrainQuick section={id} title={`Grain dans ${r.label}`} />}
        {r.notif && <NotifLink section={r.notif} label={`Notifications : ${r.label}`} />}
      </div>
    </section>
  );
}

/** Bouton « Réglages » à mettre dans l'en-tête d'une rubrique */
export function RubriqueGear({ id, className = 'icon-btn' }) {
  const pj = isPJ(usePrefs());
  return <a className={pj ? 'icon-btn settings-btn' : className} href={href('/reglages/r-' + id)} aria-label="Réglages de la rubrique" title="Réglages de la rubrique"><Icon name="gear" size={pj ? 20 : 18} /></a>;
}

/** Roue des réglages ajoutée seulement en Plein Jour (l'Original n'en avait pas à cet endroit) */
export function RubriqueGearPJ({ id }) {
  return isPJ(usePrefs()) ? <RubriqueGear id={id} /> : null;
}
