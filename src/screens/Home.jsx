import { useMemo } from 'react';
import { useStore, update } from '../lib/store.js';
import { isDemo } from '../lib/supabase.js';
import { href } from '../lib/router.js';
import { cap, longDay, greeting, daysUntil, hhmm, shortDay, ymd } from '../lib/dates.js';
import { makeLookup, eventsOnDay, nextCountdowns, eventStart, spanOf } from '../lib/events.js';
import { Icon, Grain } from '../components/ui.jsx';
import { useBank, WALLET, useCurrentPlanAlerts } from '../lib/bankData.js';
import { isPlannedOn, stepsOn, progress, MOMENTS, momentOf } from '../lib/routines.js';
import { leftToLive, money } from '../lib/bank.js';
import { timing, ymdLocal, durLabel, toMin, nowMin, fromMin, endOf, paint } from '../lib/day.js';

/** Accueil : « Connecter ma banque » tant qu'aucune n'est reliée, puis un résumé des comptes */
function BankCard() {
  const { accounts, available, regular, plans, txs } = useBank();
  const alerts = useCurrentPlanAlerts(txs.filter((t) => accounts.some((a) => a.id === t.account_id && !a.hidden)), txs);
  const visible = accounts.filter((a) => !a.hidden);
  const ltl = useMemo(() => leftToLive(visible, regular.items, new Date(), plans), [visible, regular, plans]);
  if (!available) return null;
  if (!accounts.length) {
    return (
      <a className="bank-cta" href={href('/comptes')}>
        <span className="tile" style={{ background: 'linear-gradient(140deg,#E4DDD3,#FCCCDC)', color: '#1A1214' }}><Grain blend="multiply" /><span style={{ position: 'relative', display: 'flex' }}><Icon name={WALLET} size={22} /></span></span>
        <span className="grow">
          <b style={{ display: 'block' }}>Connecter ma banque</b>
          <span className="muted small">Suis tes comptes, tes dépenses et ton reste à vivre. Lecture seule.</span>
        </span>
        <Icon name="right" size={18} />
      </a>
    );
  }
  const total = visible.reduce((s, a) => s + (Number(a.balance) || 0), 0);
  return (
    <a className="bank-cta" href={href('/comptes')}>
      <span className="tile" style={{ background: 'linear-gradient(140deg,#E4DDD3,#FCCCDC)', color: '#1A1214' }}><Grain blend="multiply" /><span style={{ position: 'relative', display: 'flex' }}><Icon name={WALLET} size={22} /></span></span>
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="muted small">Comptes · {money(total, 'EUR', true)}</span>
        <b style={{ display: 'block' }}>{money(ltl.left, 'EUR', true)} de reste à vivre</b>
        <span className="muted small">jusqu’au {new Date(ltl.until + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}</span>
        {alerts?.over.length > 0 && <span className="small minus" style={{ display: 'block' }}>⚠ {alerts.over.map((o) => `${o.title} : +${money(o.over, 'EUR', true)}`).join(' · ')}</span>}
      </span>
      <Icon name="right" size={18} />
    </a>
  );
}

const TOOLS = [
  { to: '/agenda', label: 'Agenda', icon: 'calendar', bg: 'linear-gradient(140deg,#FCCCDC,#E4DDD3)', ink: '#1A1214' },
  { to: '/listes?type=todo', label: 'À faire', icon: 'check', bg: 'linear-gradient(140deg,#A24A5B,#702F3B)', ink: '#FCCCDC', blend: 'overlay' },
  { to: '/listes?type=achats', label: 'Achats', icon: 'bag', bg: 'linear-gradient(140deg,#F3EEE8,#E4DDD3)', ink: '#1A1214' },
  { to: '/listes?type=courses', label: 'Courses', icon: 'cart', bg: 'linear-gradient(140deg,#B5CE8A,#8DB051)', ink: '#1A1214' },
  { to: '/listes?type=chansons', label: 'Chansons', icon: 'music', bg: 'linear-gradient(140deg,#FCCCDC,#C76B86)', ink: '#1A1214' },
  { to: '/voyages', label: 'Voyages', icon: 'plane', bg: 'linear-gradient(140deg,#FCCCDC,#702F3B)', ink: '#1A1214', blend: 'overlay' },
  { to: '/menus', label: 'Menus', icon: 'menus', bg: 'linear-gradient(140deg,#8DB051,#E4DDD3)', ink: '#1A1214' },
  { to: '/routines', label: 'Routines', icon: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z', bg: 'linear-gradient(140deg,#E4DDD3,#C76B86)', ink: '#1A1214' },
  { to: '/journee', label: 'Journée', icon: 'M12 3v18M8 7h8M8 12h8M8 17h8', bg: 'linear-gradient(140deg,#F5C451,#F08A75)', ink: '#1A1214' },
  { to: '/evenement/nouveau?rebours=1', label: 'Rebours', icon: 'timer', bg: 'linear-gradient(140deg,#702F3B,#4A1F28)', ink: '#FCCCDC', blend: 'overlay' },
];

export default function Home() {
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const lists = useStore((s) => s.lists);
  const items = useStore((s) => s.list_items);
  const meals = useStore((s) => s.meals);
  const dayTasks = useStore((s) => s.day_tasks);
  const now = new Date();
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);

  const countdowns = useMemo(() => nextCountdowns(events), [events]);
  const next = countdowns[0];
  const today = useMemo(() => eventsOnDay(events, now, lookup), [events, lookup]); // eslint-disable-line
  const todayList = [...today.longs, ...today.timed].slice(0, 4);
  const todoIds = new Set(lists.filter((l) => l.kind === 'todo').map((l) => l.id));
  const todos = items.filter((i) => todoIds.has(i.list_id) && !i.done && !i.parent_id)
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.position - b.position).slice(0, 3);
  const routines = useStore((s) => s.routines);
  const routineLogs = useStore((s) => s.routine_logs);
  // Routines prévues aujourd'hui et pas encore terminées
  const todayRoutines = routines.filter((r) => isPlannedOn(r) && stepsOn(r).length)
    .map((r) => ({ r, p: progress(r, routineLogs.find((l) => l.routine_id === r.id && l.date === ymd(now))) }))
    .filter((x) => !x.p.complete)
    .sort((a, b) => MOMENTS.findIndex((m) => m.id === a.r.moment) - MOMENTS.findIndex((m) => m.id === b.r.moment));
  const todayMeals = ['midi', 'diner'].map((slot) => meals.find((m) => m.date === ymd(now) && m.slot === slot)).filter(Boolean);

  let countText = null;
  if (next) {
    const n = daysUntil(eventStart(next), now);
    countText = n > 1 ? { big: n, unit: 'jours' } : n === 1 ? { big: 1, unit: 'jour' } : { big: '0', unit: n === 0 ? 'c’est aujourd’hui' : 'en cours' };
  }

  return (
    <main className="screen">
      <header className="between" style={{ alignItems: 'flex-end' }}>
        <div>
          <p className="eyebrow">{cap(longDay(now))}</p>
          <h1 style={{ fontSize: 34 }}>{greeting(now)}</h1>
        </div>
        <a className="icon-btn" href={href('/reglages')} aria-label="Réglages : notifications, widgets, compte">
          <Icon name="gear" size={20} />
        </a>
      </header>

      {isDemo && <p className="banner">Mode démo : les données restent dans ce navigateur. Configure Supabase pour les synchroniser.</p>}

      <div className="home-grid">
      <div className="stack" style={{ gap: 18 }}>
      {next ? (
        <a className="hero" href={href('/evenement/' + next.id)}>
          <Grain />
          <div className="between">
            <span className="caps" style={{ color: 'var(--ink)' }}>Compte à rebours</span>
            {countdowns.length > 1 && <span className="pill" style={{ background: 'var(--wine)', color: 'var(--pink)', fontSize: 12 }}>{countdowns.length} en cours</span>}
          </div>
          <div className="row" style={{ alignItems: 'baseline', gap: 12, marginTop: 26, flexWrap: 'wrap' }}>
            <span className="big">{countText.big}<span style={{ fontSize: 20, fontWeight: 500, letterSpacing: 0 }}> {countText.unit}</span></span>
            <span style={{ fontSize: 14, fontWeight: 500 }}>{next.title} · {shortDay(eventStart(next))}</span>
          </div>
        </a>
      ) : (
        <a className="hero" href={href('/evenement/nouveau?rebours=1')}>
          <Grain />
          <span className="caps" style={{ color: 'var(--ink)' }}>Compte à rebours</span>
          <p style={{ margin: '28px 0 0', fontSize: 16, fontWeight: 600 }}>Ajoute un événement et coche « Compte à rebours » pour le suivre ici.</p>
        </a>
      )}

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
              <span className="now-ico" style={{ background: paint(t.color, t.texture) }} aria-hidden="true" />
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

      <section className="stack" style={{ gap: 8 }}>
        <div className="between">
          <h2>Aujourd’hui</h2>
          <a className="link" href={href('/agenda')}>Voir l’agenda</a>
        </div>
        {todayList.map((e) => {
          const [a, b] = spanOf(e);
          return (
            <a key={e.id} className="event-row" href={href('/evenement/' + e.id)}>
              <span className="time">{e.all_day || a !== b ? 'Journée' : hhmm(new Date(e.starts_at))}</span>
              <span className="dot" style={{ background: lookup.color(e) }} />
              <span className="grow"><span className="title ellipsis" style={{ display: 'block' }}>{e.title}</span><span className="meta">{lookup.source(e)}</span></span>
            </a>
          );
        })}
        {todos.map((i) => (
          <label key={i.id} className="event-row">
            <input type="checkbox" checked={i.done} onChange={() => update('list_items', i.id, { done: !i.done })} style={{ width: 22, height: 22, margin: 0, accentColor: '#FCCCDC' }} />
            <span className="grow"><span className="title" style={{ display: 'block' }}>{i.text}</span><span className="meta">À faire · {lists.find((l) => l.id === i.list_id)?.name}</span></span>
          </label>
        ))}
        {todayMeals.map((m) => (
          <a key={m.id} className="event-row" href={href('/menus')}>
            <span className="time" style={{ color: 'var(--green)' }}>{m.slot === 'midi' ? 'Midi' : 'Dîner'}</span>
            <span className="grow"><span className="title" style={{ display: 'block' }}>{m.title}</span><span className="meta">Menus{m.tags ? ' · ' + m.tags : ''}</span></span>
          </a>
        ))}
        {todayRoutines.map(({ r, p }) => (
          <a key={r.id} className="event-row" href={href('/routine/' + r.id)}>
            <span className="time">{momentOf(r.moment).label}</span>
            <span className="dot" style={{ background: r.color }} />
            <span className="grow">
              <span className="title" style={{ display: 'block' }}>{r.name}</span>
              <span className="meta">Routine · {p.done}/{p.total} étapes</span>
            </span>
          </a>
        ))}
        {!todayList.length && !todos.length && !todayMeals.length && !todayRoutines.length && <p className="empty">Rien de prévu aujourd’hui.</p>}
      </section>
      <BankCard />

      </div>
      <section className="stack" style={{ gap: 12 }}>
        <h2>Mes outils</h2>
        <div className="tools">
          {TOOLS.map((t) => (
            <a key={t.label} className="tool" href={href(t.to)}>
              <span className="tile" style={{ background: t.bg, color: t.ink }}>
                <Grain blend={t.blend || 'multiply'} />
                <span style={{ position: 'relative', display: 'flex' }}><Icon name={t.icon} size={24} /></span>
              </span>
              {t.label}
            </a>
          ))}
        </div>
      </section>
      </div>
    </main>
  );
}
