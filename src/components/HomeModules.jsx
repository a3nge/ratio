import GlassIcon, { HeadIcon } from './GlassIcon.jsx';
/* Ratio — Modules d'accueil des rubriques et sous-rubriques qui n'en avaient pas :
   Ménage, Partage, Voyages, Outils d'autiste ; Produits d'entretien, Valise, Personnes. */
import { useMemo } from 'react';
import { useStore } from '../lib/store.js';
import { usePrefs } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { Icon } from './ui.jsx';
import { DayIcon } from './DayParts.jsx';
import { inkFor } from '../lib/colors.js';
import { stateOf, WHOLE_HOUSE } from '../lib/menage.js';
import { splitSummary } from '../lib/split.js';
import { ymd, parseYmd } from '../lib/dates.js';

const LOCK = 'M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z';
export const MENAGE_ICON = 'M20 3l-7.2 7.2M9.5 9.2l5.3 5.3M9.5 9.2c-2.6-.4-5 1.2-6.5 4.3l7.5 7.5c3.1-1.5 4.7-3.9 4.3-6.5M5.8 16.2l2.4 2.4M7.9 13.9l2.2 2.2';
export const SPLIT_ICON = 'M9 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 6a6 6 0 1 1 0 12M9 9.5v5M7.5 11h3';
export const TOOLS_ICON = 'M12 3a4 4 0 0 1 4 4c0 1.5-.8 2.4-1.5 3.2-.6.7-1 1.3-1 2.3h-3c0-1-.4-1.6-1-2.3C8.8 9.4 8 8.5 8 7a4 4 0 0 1 4-4zM10 16h4M10.5 19h3';
export const SUITCASE = 'M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2M5 7h14a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1zM9 7v13M15 7v13';
export const BOTTLE = 'M10 2h4v3l2 3v12a2 2 0 0 1-2 2h-4a2 2 0 0 1-2-2V8l2-3zM8 12h8';
export const PEOPLE = 'M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM3 20c0-3.3 2.7-6 6-6s6 2.7 6 6M16 4.5a3.5 3.5 0 0 1 0 6.5M18 14c2 .8 3 3 3 6';

function Head({ icon, title, to, link = 'Ouvrir' }) {
  return (
    <div className="hc-head">
      <HeadIcon icon={icon} title={title}><span className="hc-ico" aria-hidden="true"><Icon name={icon} size={16} /></span></HeadIcon>
      <h2>{title}</h2>
      {to && <a className="link hc-link" href={href(to)}>{link}<Icon name="right" size={14} /></a>}
    </div>
  );
}

/** Le foyer choisi dans le Ménage */
function useHouse() {
  const prefs = usePrefs();
  const households = useStore((s) => s.households) || [];
  const house = households.find((h) => h.id === prefs.menageHouse) || households[0] || null;
  return house;
}

/** Ménage : ce qui est en retard ou à faire aujourd'hui */
export function MenageModule() {
  const house = useHouse();
  const tasks = useStore((s) => s.house_tasks) || [];
  const rooms = useStore((s) => s.house_rooms) || [];
  const mine = house ? tasks.filter((t) => t.household_id === house.id) : [];
  const now = mine.map((t) => ({ t, st: stateOf(t) })).filter((x) => x.st === 'retard' || x.st === 'jour')
    .sort((a, b) => (a.st === 'retard' ? 0 : 1) - (b.st === 'retard' ? 0 : 1) || String(a.t.due).localeCompare(String(b.t.due)));
  return (
    <section className="home-card">
      <Head icon={MENAGE_ICON} title="Ménage" to="/menage" />
      {!house ? <p className="muted small hc-empty">Crée ton foyer dans le Ménage pour voir les tâches du jour ici.</p> : (
        <>
          <div className="hc-rows">
            {now.slice(0, 4).map(({ t, st }) => {
              const room = rooms.find((r) => r.id === t.room_id) || WHOLE_HOUSE;
              return (
                <a key={t.id} className="hc-row" href={href('/menage')}>
                  <span className="hm-ico" style={{ background: t.color, color: inkFor(t.color) }} aria-hidden="true"><DayIcon icon={t.icon} color={inkFor(t.color)} size={15} fallback={t.title} /></span>
                  <span className="grow" style={{ minWidth: 0 }}><span className="title ellipsis" style={{ display: 'block' }}>{t.title}</span><span className="meta">{room.name}</span></span>
                  <span className={'hm-tag' + (st === 'retard' ? ' late' : '')}>{st === 'retard' ? 'En retard' : 'Aujourd’hui'}</span>
                </a>
              );
            })}
          </div>
          {!now.length && <p className="muted small hc-empty">Rien à faire aujourd’hui dans la maison.</p>}
          {now.length > 4 && <a className="muted small hc-more" href={href('/menage')}>et {now.length - 4} de plus…</a>}
        </>
      )}
    </section>
  );
}

/** Partage : où tu en es dans chaque groupe */
export function PartageModule() {
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const groups = useStore((s) => s.split_groups) || [];
  const members = useStore((s) => s.split_members) || [];
  const cats = useStore((s) => s.split_categories) || [];
  const exps = useStore((s) => s.split_expenses) || [];
  const rows = useMemo(() => groups.map((g) => {
    const ms = members.filter((m) => m.group_id === g.id);
    const mine = ms.find((m) => m.user_id === me) || ms[0];
    if (!mine) return null;
    const sum = splitSummary(ms, cats.filter((c) => c.group_id === g.id), exps.filter((e) => e.group_id === g.id));
    const net = (sum.by?.[mine.id]?.net || 0) / 100;
    return { g, net };
  }).filter(Boolean), [groups, members, cats, exps, me]);
  const eur = (n) => Math.abs(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR' });
  return (
    <section className="home-card">
      <Head icon={SPLIT_ICON} title="Partage" to="/partage" />
      <div className="hc-rows">
        {rows.slice(0, 4).map(({ g, net }) => (
          <a key={g.id} className="hc-row" href={href('/partage/' + g.id)}>
            <span className="dot" style={{ background: g.color || '#A6C888' }} aria-hidden="true" />
            <span className="grow title ellipsis">{g.name}</span>
            <span className={'hm-amount' + (net < -0.004 ? ' minus' : net > 0.004 ? ' plus' : '')}>{Math.abs(net) < 0.005 ? 'À jour' : net > 0 ? `On te doit ${eur(net)}` : `Tu dois ${eur(net)}`}</span>
          </a>
        ))}
      </div>
      {!rows.length && <p className="muted small hc-empty">Aucun groupe de dépenses partagées.</p>}
    </section>
  );
}

/** Le prochain voyage (ou celui en cours) */
function useNextTrip() {
  const trips = useStore((s) => s.trips) || [];
  const today = ymd(new Date());
  return [...trips].filter((t) => t.end_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date))[0] || null;
}

/** Voyages : le prochain voyage, ce qu'il reste à préparer */
export function VoyagesModule() {
  const trip = useNextTrip();
  const bookings = useStore((s) => s.bookings) || [];
  const packing = useStore((s) => s.packing) || [];
  if (!trip) {
    return (
      <section className="home-card">
        <Head icon="plane" title="Voyages" to="/voyages" />
        <p className="muted small hc-empty">Aucun voyage prévu.</p>
      </section>
    );
  }
  const today = ymd(new Date());
  const days = Math.round((parseYmd(trip.start_date) - parseYmd(today)) / 86400000);
  const todo = bookings.filter((b) => b.trip_id === trip.id && b.status !== 'confirme').length;
  const things = packing.filter((p) => p.trip_id === trip.id && !p.is_box);
  const ready = things.filter((p) => p.done).length;
  const c = trip.color || '#FCCCDC';
  return (
    <a className="home-card hm-trip" href={href('/voyage/' + trip.id)} style={{ '--c': c }}>
      <Head icon="plane" title="Voyages" />
      <b className="hm-trip-name">{trip.name}</b>
      <span className="meta">{days > 1 ? `Dans ${days} jours` : days === 1 ? 'Demain' : trip.start_date <= today ? 'En cours' : 'Aujourd’hui'}{trip.destination ? ` · ${trip.destination}` : ''}</span>
      <span className="hm-trip-chips">
        <span className={'hm-tag' + (todo ? ' late' : '')}>{todo ? `${todo} à réserver` : 'Réservations prêtes'}</span>
        {things.length > 0 && <span className="hm-tag">Valise {ready}/{things.length}</span>}
      </span>
    </a>
  );
}

/** Valise (sous-rubrique) : les affaires qu'il reste à préparer pour le prochain voyage */
export function ValiseModule() {
  const trip = useNextTrip();
  const packing = useStore((s) => s.packing) || [];
  const things = trip ? packing.filter((p) => p.trip_id === trip.id && !p.is_box) : [];
  const left = things.filter((p) => !p.done);
  return (
    <section className="home-card">
      <Head icon={SUITCASE} title={trip ? `Valise · ${trip.name}` : 'Valise'} to={trip ? `/voyage/${trip.id}?onglet=valise` : '/voyages'} />
      {!trip ? <p className="muted small hc-empty">Aucun voyage prévu.</p> : (
        <>
          <span className="task-progress" style={{ '--c': trip.color || '#FCCCDC', margin: '2px 0 8px' }}><i style={{ width: `${things.length ? ((things.length - left.length) / things.length) * 100 : 0}%` }} /></span>
          <div className="hm-chips">{left.slice(0, 8).map((p) => <span key={p.id} className="hm-chip">{p.text}</span>)}</div>
          {!left.length && <p className="muted small hc-empty">{things.length ? 'Tout est prêt.' : 'La valise est vide.'}</p>}
        </>
      )}
    </section>
  );
}

/** Produits d'entretien (sous-rubrique du Ménage) */
export function ProduitsModule() {
  const house = useHouse();
  const products = (useStore((s) => s.house_products) || []).filter((p) => !house || p.household_id === house.id);
  return (
    <section className="home-card">
      <Head icon={BOTTLE} title="Produits d’entretien" to="/menage/produits" />
      <div className="hm-chips">
        {products.slice(0, 10).map((p) => (
          <a key={p.id} className="hm-chip" href={href('/menage/produits')}>
            <span className="dot" style={{ background: p.color, width: 8, height: 8 }} aria-hidden="true" />{p.name}
          </a>
        ))}
      </div>
      {!products.length && <p className="muted small hc-empty">Aucun produit enregistré.</p>}
    </section>
  );
}

/** Outils d'autiste : accès protégé, aucune donnée privée affichée sur l'accueil */
export function OutilsModule() {
  const pjO = usePrefs()?.design === 'pleinjour';
  const links = [['/outils/personnes', 'Personnes', PEOPLE], ['/outils/trancher', 'Trancher', 'M12 3v18M5 8h14M7 8l-3 7h6zM17 8l-3 7h6z'], ['/outils/simulations', 'Simulations', 'M4 19V5M4 19h16M8 15l3-4 3 2 5-6']];
  return (
    <section className="home-card">
      <Head icon={TOOLS_ICON} title="Outils d’autiste" to="/outils" />
      <div className="hm-links">
        {links.map(([to, l, ic], i) => <a key={to} className="hm-link" href={href(to)}>{pjO ? <GlassIcon kind={['partage', 'actions', 'rebours'][i]} size={30} /> : <Icon name={ic} size={18} />}<span>{l}</span></a>)}
      </div>
      <span className="muted small hm-lock"><Icon name={LOCK} size={13} />Protégé par ton code ou Face ID : rien de privé n’est affiché ici.</span>
    </section>
  );
}

/** Personnes (sous-rubrique des Outils d'autiste) */
export function PersonnesModule() {
  return (
    <a className="home-card hm-people" href={href('/outils/personnes')}>
      <Head icon={PEOPLE} title="Personnes" />
      <span className="muted small hm-lock"><Icon name={LOCK} size={13} />Fiches protégées : ouvre-les avec ton code ou Face ID.</span>
    </a>
  );
}
