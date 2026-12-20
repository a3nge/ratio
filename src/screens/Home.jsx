import { useMemo, useRef, useState } from 'react';
import { useStore, update, getState } from '../lib/store.js';
import { isDemo } from '../lib/supabase.js';
import { href } from '../lib/router.js';
import { cap, longDay, greeting, daysUntil, hhmm, shortDay, ymd } from '../lib/dates.js';
import { makeLookup, eventsOnDay, nextCountdowns, eventStart, spanOf } from '../lib/events.js';
import { Icon, Grain } from '../components/ui.jsx';
import { useBank, WALLET, useCurrentPlanAlerts } from '../lib/bankData.js';
import { isPlannedOn, stepsOn, progress, MOMENTS, momentOf } from '../lib/routines.js';
import { leftToLive, money } from '../lib/bank.js';
import { timing, ymdLocal, durLabel, toMin, nowMin, fromMin, endOf, paint, mixHex } from '../lib/day.js';
import { inkFor } from '../lib/colors.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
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
  { id: 'agenda', to: '/agenda', label: 'Agenda', icon: 'calendar', bg: 'linear-gradient(140deg,#FCCCDC,#E4DDD3)', ink: '#1A1214' },
  { id: 'todo', to: '/listes?type=todo', label: 'À faire', icon: 'check', bg: 'linear-gradient(140deg,#A24A5B,#702F3B)', ink: '#FCCCDC', blend: 'overlay' },
  { id: 'achats', to: '/listes?type=achats', label: 'Achats', icon: 'bag', bg: 'linear-gradient(140deg,#F3EEE8,#E4DDD3)', ink: '#1A1214' },
  { id: 'courses', to: '/listes?type=courses', label: 'Courses', icon: 'cart', bg: 'linear-gradient(140deg,#B5CE8A,#8DB051)', ink: '#1A1214' },
  { id: 'chansons', to: '/listes?type=chansons', label: 'Chansons', icon: 'music', bg: 'linear-gradient(140deg,#FCCCDC,#C76B86)', ink: '#1A1214' },
  { id: 'voyages', to: '/voyages', label: 'Voyages', icon: 'plane', bg: 'linear-gradient(140deg,#FCCCDC,#702F3B)', ink: '#1A1214', blend: 'overlay' },
  { id: 'menus', to: '/menus', label: 'Menus', icon: 'menus', bg: 'linear-gradient(140deg,#8DB051,#E4DDD3)', ink: '#1A1214' },
  { id: 'routines', to: '/routines', label: 'Routines', icon: 'M12 3c3 4 6 7 6 11a6 6 0 0 1-12 0c0-4 3-7 6-11z', bg: 'linear-gradient(140deg,#E4DDD3,#C76B86)', ink: '#1A1214' },
  { id: 'journee', to: '/journee', label: 'Journée', icon: 'M12 3v18M8 7h8M8 12h8M8 17h8', bg: 'linear-gradient(140deg,#F5C451,#F08A75)', ink: '#1A1214' },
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
    return c ? { ...t, bg: `linear-gradient(140deg, ${mixHex(c, '#FFFFFF', 0.3)}, ${c})`, ink: inkFor(c), blend: 'multiply', custom: c } : t;
  };
  const all = [...TOOLS].sort((a, b) => rank(a) - rank(b)).map(styled);
  return { shown: all.filter((t) => !hidden.has(t.id)), hidden: all.filter((t) => hidden.has(t.id)), home };
}

function Tile({ t, size = 54 }) {
  return (
    <span className="tile" style={{ background: t.bg, color: t.ink, width: size, height: size, borderRadius: size * 0.31 }}>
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
  const save = (patch) => setPrefs({ home: { order: shown.map((t) => t.id), hidden: hidden.map((t) => t.id), colors: home.colors || {}, ...patch } });
  const dnd = useDragSort((ids) => save({ order: ids }));
  const editing = colorOf ? [...shown, ...hidden].find((t) => t.id === colorOf) : null;
  return (
    <Sheet title="Personnaliser l’accueil" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <span style={{ width: 60 }} />
          <b>Mes outils</b>
          <button className="link" onClick={onClose}>OK</button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Glisse ≡ pour l’ordre, touche une tuile pour sa couleur, − pour la retirer de l’accueil.</p>
        <div className="card-rows" ref={listRef}>
          {shown.map((t) => (
            <div key={t.id} data-id={t.id} className="drag-row item-row tool-row">
              <button className="tool-row-tile" onClick={() => setColorOf(t.id)} aria-label={`Couleur de ${t.label}`}><Tile t={t} size={40} /></button>
              <span className="grow">{t.label}</span>
              <button className="icon-btn sm ghost" aria-label={`Retirer ${t.label} de l’accueil`} onClick={() => { haptic(); save({ hidden: [...hidden.map((x) => x.id), t.id], order: shown.filter((x) => x.id !== t.id).map((x) => x.id) }); }}>
                <Icon name="M5 12h14" size={18} stroke={2.4} />
              </button>
              <span className="drag-handle" role="button" tabIndex={-1} aria-label={`Déplacer ${t.label}`}
                onPointerDown={(e) => dnd.onPointerDown(e, t.id, listRef.current)} onPointerMove={dnd.onPointerMove} onPointerUp={dnd.onPointerUp} onPointerCancel={dnd.onPointerUp}>
                <Icon name="M5 9h14M5 15h14" size={18} />
              </span>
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
        <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={() => { if (window.confirm('Remettre l’accueil d’origine (ordre, couleurs et modules) ?')) setPrefs({ home: {} }); }}>Rétablir l’accueil d’origine</button>
      </div>
      {editing && (
        <Sheet title={`Couleur de ${editing.label}`} onClose={() => setColorOf(null)}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="between">
              <button className="link" style={{ color: 'var(--muted)', minHeight: 44 }} onClick={() => { const c = { ...(home.colors || {}) }; delete c[editing.id]; save({ colors: c }); setColorOf(null); }}>Couleur d’origine</button>
              <b>{editing.label}</b>
              <button className="link" style={{ minHeight: 44 }} onClick={() => setColorOf(null)}>OK</button>
            </div>
            <div className="row" style={{ justifyContent: 'center' }}><Tile t={editing} size={72} /></div>
            <ColorField label="Couleur de la tuile" value={editing.custom || '#FCCCDC'} onChange={(c) => save({ colors: { ...(home.colors || {}), [editing.id]: c } })} />
          </div>
        </Sheet>
      )}
    </Sheet>
  );
}


export default function Home() {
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
    .sort((a, b) => (a.due_date || '9999').localeCompare(b.due_date || '9999') || a.position - b.position).slice(0, 3);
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
            {countdowns.length > 1 && <span className="pill" style={{ background: 'var(--wine)', color: 'var(--pink-text, var(--pink))', fontSize: 12 }}>{countdowns.length} en cours</span>}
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
            <span className="time" style={{ color: 'var(--pink-text, var(--pink))' }}>{m.slot === 'midi' ? 'Midi' : 'Dîner'}</span>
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
        <div className="between">
          <h2>Mes outils</h2>
          <button className="link" onClick={() => setToolsOpen(true)}>Modifier</button>
        </div>
        <div className="tools">
          {tools.shown.map((t) => (
            <a key={t.id} className="tool" href={href(t.to)}>
              <Tile t={t} />
              {t.label}
            </a>
          ))}
          <button className="tool tool-add" onClick={() => setToolsOpen(true)} aria-label="Ajouter ou ranger les modules">
            <span className="tile"><Icon name="plus" size={22} stroke={2.2} /></span>
            {tools.hidden.length ? 'Ajouter' : 'Ranger'}
          </button>
        </div>
      </section>
      {toolsOpen && <ToolsSheet prefs={prefs} onClose={() => setToolsOpen(false)} />}
      </div>
    </main>
  );
}
