/* Ratio — Agenda, vue Jour : la journée heure par heure, avec les trajets des événements,
   et à côté (au choix) les activités de la Journée et les tâches à faire. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { useStore, update } from '../lib/store.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { href, go } from '../lib/router.js';
import { ymd, hhmm, sameDay } from '../lib/dates.js';
import { eventsOnDay, legsOf, legsByDirection, TRANSPORTS, distanceKm, spanOf } from '../lib/events.js';
import { stateOf, assigneeOf } from '../lib/menage.js';
import { paint } from '../lib/day.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from './ui.jsx';
import { DayIcon, PaintedIcon } from './DayParts.jsx';

const PX = 1.1;                        // pixels par minute
const toMin = (hm) => { const [h, m] = String(hm).split(':').map(Number); return h * 60 + (m || 0); };
const fmt = (min) => `${String(Math.floor(min / 60) % 24).padStart(2, '0')}:${String(Math.round(min % 60)).padStart(2, '0')}`;
const minOfDate = (d, day) => {
  const x = new Date(d);
  const base = new Date(day.getFullYear(), day.getMonth(), day.getDate());
  return Math.round((x - base) / 60000);
};

/** Trajets d'un événement, en minutes du jour : heures saisies, sinon estimées et calées sur le début ou la fin */
function legBlocks(e, day) {
  const { aller, retour } = legsByDirection(legsOf(e));
  const start = e.all_day ? null : minOfDate(e.starts_at, day);
  const end = e.all_day ? null : minOfDate(e.ends_at || e.starts_at, day);
  const est = (l) => {
    const t = TRANSPORTS.find((x) => x.id === l.mode);
    if (t && l.from?.lat != null && l.to?.lat != null) {
      const km = distanceKm(l.from, l.to);
      return Math.max(5, Math.round((l.mode === 'avion' ? km / t.speed + 0.5 : (km * 1.25) / t.speed) * 60));
    }
    return 20;
  };
  const out = [];
  // Aller : en remontant depuis le début de l'événement
  let cursor = start;
  for (const l of [...aller].reverse()) {
    let a = l.depart_at ? minOfDate(l.depart_at, day) : null;
    let b = l.arrive_at ? minOfDate(l.arrive_at, day) : null;
    let guess = false;
    if (b == null) { b = a != null ? a + est(l) : cursor; guess = l.arrive_at == null; }
    if (a == null) { a = b != null ? b - est(l) : null; guess = true; }
    if (a == null || b == null) continue;
    out.push({ leg: l, a, b, guess, dir: 'aller' });
    cursor = a;
  }
  cursor = end;
  for (const l of retour) {
    let a = l.depart_at ? minOfDate(l.depart_at, day) : null;
    let b = l.arrive_at ? minOfDate(l.arrive_at, day) : null;
    let guess = false;
    if (a == null) { a = b != null ? b - est(l) : cursor; guess = true; }
    if (b == null) { b = a != null ? a + est(l) : null; guess = true; }
    if (a == null || b == null) continue;
    out.push({ leg: l, a, b, guess, dir: 'retour' });
    cursor = b;
  }
  return out.filter((x) => x.b > 0 && x.a < 1440);
}

/** Répartit des blocs qui se chevauchent sur plusieurs colonnes */
function lanes(items) {
  const sorted = [...items].sort((x, y) => x.a - y.a || y.b - x.b);
  const ends = [];
  let group = [], groupEnd = -1;
  const flush = () => { const n = Math.max(...group.map((g) => g.lane)) + 1; group.forEach((g) => { g.lanes = n; }); group = []; };
  for (const it of sorted) {
    if (it.a >= groupEnd && group.length) { flush(); ends.length = 0; }
    let lane = ends.findIndex((e) => e <= it.a);
    if (lane < 0) { lane = ends.length; ends.push(it.b); } else ends[lane] = it.b;
    it.lane = lane;
    group.push(it);
    groupEnd = Math.max(groupEnd, it.b);
  }
  if (group.length) flush();
  return sorted;
}

export default function AgendaDay({ day, lookup }) {
  const events = useStore((s) => s.events);
  const dayTasks = useStore((s) => s.day_tasks);
  const listItems = useStore((s) => s.list_items);
  const lists = useStore((s) => s.lists);
  const houseTasks = useStore((s) => s.house_tasks);
  const houseMembers = useStore((s) => s.house_members);
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const prefs = usePrefs();
  const show = { journee: true, taches: true, ...(prefs.agendaDay || {}) };
  const toggle = (k) => { haptic(); setPrefs({ agendaDay: { ...show, [k]: !show[k] } }); };
  const iso = ymd(day);
  const today = new Date();
  const isToday = sameDay(day, today);
  const scroller = useRef(null);

  const { longs, timed } = eventsOnDay(events, day, lookup);
  const evBlocks = useMemo(() => timed.map((e) => {
    const a = Math.max(0, minOfDate(e.starts_at, day));
    const b = Math.min(1440, Math.max(a + 20, minOfDate(e.ends_at || e.starts_at, day)));
    return { kind: 'event', e, a, b, legs: legBlocks(e, day) };
  }), [timed, day]);
  const agendaItems = useMemo(() => lanes([
    ...evBlocks,
    ...evBlocks.flatMap((x) => x.legs.map((l) => ({ kind: 'leg', e: x.e, ...l }))),
  ]), [evBlocks]);

  const tasks = useMemo(() => dayTasks.filter((t) => t.date === iso), [dayTasks, iso]);
  const timedTasks = useMemo(() => lanes(tasks.filter((t) => t.start).map((t) => {
    const a = toMin(t.start);
    return { kind: 'task', t, a, b: Math.min(1440, a + Math.max(15, Number(t.duration) || 30)) };
  })), [tasks]);
  const looseTasks = tasks.filter((t) => !t.start);
  const due = listItems.filter((i) => i.due_date === iso && !i.done);
  const myMembers = houseMembers.filter((m) => m.user_id === me).map((m) => m.id);
  const chores = houseTasks.filter((t) => {
    if (!t.due) return false;
    const st = stateOf(t, iso);
    if (!(st === 'jour' || (st === 'retard' && iso === ymd(today)))) return false;
    const who = assigneeOf(t);
    return !who || myMembers.includes(who);
  });

  // Plage affichée : de la première à la dernière chose de la journée (au moins 8 h – 20 h)
  const all = [...agendaItems, ...(show.journee ? timedTasks : [])];
  const nowMin = today.getHours() * 60 + today.getMinutes();
  const from = Math.max(0, Math.floor((Math.min(480, ...all.map((x) => x.a), isToday ? nowMin - 60 : 1440) - 30) / 60) * 60);
  const to = Math.min(1440, Math.ceil((Math.max(1200, ...all.map((x) => x.b)) + 30) / 60) * 60);
  const H = (to - from) * PX;
  const y = (min) => (min - from) * PX;
  useEffect(() => {
    if (!isToday || !scroller.current) return;
    scroller.current.scrollTop = Math.max(0, y(nowMin) - 120);
  }, [iso]); // eslint-disable-line react-hooks/exhaustive-deps

  const hours = [];
  for (let h = from; h <= to; h += 60) hours.push(h);
  const todoCount = looseTasks.length + due.length + chores.length;
  const hasTodo = show.taches && todoCount > 0;

  return (
    <section className="aday" aria-label={`Journée du ${iso}`}>
      <div className="aday-opts">
        <div className="chips" role="group" aria-label="Afficher à côté" style={{ marginRight: 0 }}>
          <button type="button" aria-pressed={show.journee} onClick={() => toggle('journee')}><Icon name="M4 6h16M4 12h10M4 18h6" size={14} />Activités</button>
          <button type="button" aria-pressed={show.taches} onClick={() => toggle('taches')}><Icon name="M9 11l3 3 8-8M20 12v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h9" size={14} />Tâches{todoCount ? ` · ${todoCount}` : ''}</button>
        </div>
        <a className="link small" href={href('/journee?jour=' + iso)}>Ouvrir la Journée</a>
      </div>

      {longs.length > 0 && (
        <div className="aday-longs">
          {longs.map((e) => {
            const [a, b] = spanOf(e);
            return (
              <a key={e.id} className="event-row tinted" style={{ '--c': lookup.color(e) }} href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))}>
                <span className="bar" style={{ background: lookup.color(e) }} />
                <span className="grow"><span className="title" style={{ display: 'block' }}>{e.title}</span><span className="meta">{a === b ? 'Toute la journée' : 'Sur plusieurs jours'}</span></span>
              </a>
            );
          })}
        </div>
      )}

      <div className={'aday-body' + (hasTodo ? ' with-todo' : '')}>
        <div className="aday-scroll" ref={scroller}>
          <div className={'aday-grid' + (show.journee ? ' two' : '')} style={{ height: H }}>
            <div className="aday-hours" aria-hidden="true">
              {hours.map((h) => <span key={h} style={{ top: y(h) }}>{fmt(h)}</span>)}
            </div>
            <div className="aday-col" aria-label="Agenda">
              {hours.map((h) => <i key={h} className="aday-line" style={{ top: y(h) }} />)}
              {!agendaItems.length && <span className="aday-empty">Aucun événement à heure fixe</span>}
              {agendaItems.map((it, k) => {
                const c = lookup.color(it.e);
                const style = { top: y(it.a), height: Math.max(22, (it.b - it.a) * PX - 2), left: `calc(${(it.lane / it.lanes) * 100}% + 2px)`, width: `calc(${100 / it.lanes}% - 4px)`, '--c': c };
                if (it.kind === 'leg') {
                  const t = TRANSPORTS.find((x) => x.id === it.leg.mode);
                  return (
                    <a key={'l' + k} className="aday-leg" style={style} href={href('/evenement/' + it.e.id)} title={`${t?.label || 'Trajet'} ${it.leg.line || ''}`}>
                      <Icon name={t?.d || 'M5 12h14'} size={14} />
                      <span className="grow ellipsis"><b>{t?.label || 'Trajet'}{it.leg.line ? ` ${it.leg.line}` : ''}</b> · {it.guess ? '≈ ' : ''}{fmt(it.a)} → {fmt(it.b)}{it.leg.to?.label ? ` · ${it.leg.to.label.split(',')[0]}` : ''}</span>
                    </a>
                  );
                }
                return (
                  <a key={'e' + it.e.id + k} className="aday-ev" style={style} href={href('/evenement/' + it.e.id + (it.e.occurrence ? '?date=' + it.e.occurrence : ''))}>
                    <b className="ellipsis">{it.e.title}</b>
                    <span className="small ellipsis">{fmt(it.a)} – {fmt(it.b)}{it.e.location ? ` · ${it.e.location.split(',')[0]}` : ''}</span>
                  </a>
                );
              })}
              {isToday && nowMin >= from && nowMin <= to && <i className="aday-now" style={{ top: y(nowMin) }} aria-label={`Il est ${fmt(nowMin)}`} />}
            </div>
            {show.journee && (
              <div className="aday-col tasks" aria-label="Activités de la Journée">
                {hours.map((h) => <i key={h} className="aday-line" style={{ top: y(h) }} />)}
                {!timedTasks.length && <span className="aday-empty">Aucune activité à heure fixe</span>}
                {timedTasks.map((it) => {
                  const t = it.t;
                  const style = { top: y(it.a), height: Math.max(22, (it.b - it.a) * PX - 2), left: `calc(${(it.lane / it.lanes) * 100}% + 2px)`, width: `calc(${100 / it.lanes}% - 4px)` };
                  return (
                    <a key={t.id} className={'aday-task' + (t.done ? ' done' : '')} style={{ ...style, ...(t.done ? { background: paint(t.color, t.texture), color: inkFor(t.color) } : {}) }} href={href('/journee?jour=' + iso)}>
                      {t.done ? <DayIcon icon={t.icon} color={inkFor(t.color)} size={15} fallback={t.title} /> : <PaintedIcon icon={t.icon} color={t.color} texture={t.texture} size={15} fallback={t.title} />}
                      <span className="grow ellipsis">{t.title}</span>
                    </a>
                  );
                })}
                {isToday && nowMin >= from && nowMin <= to && <i className="aday-now" style={{ top: y(nowMin) }} aria-hidden="true" />}
              </div>
            )}
          </div>
        </div>

        {hasTodo && (
          <aside className="aday-todo" aria-label="Tâches à faire">
            <h3 className="caps">À faire ce jour-là</h3>
            {looseTasks.length > 0 && (
              <div className="card-rows">
                {looseTasks.map((t) => (
                  <a key={t.id} className="form-row sp-row" href={href('/journee?jour=' + iso)}>
                    <span className="row" style={{ gap: 10, minWidth: 0 }}>
                      {t.done ? <DayIcon icon={t.icon} color={t.color} size={16} fallback={t.title} /> : <PaintedIcon icon={t.icon} color={t.color} texture={t.texture} size={16} fallback={t.title} />}
                      <span className={'ellipsis' + (t.done ? ' muted' : '')} style={t.done ? { textDecoration: 'line-through' } : undefined}>{t.title}</span>
                    </span>
                    <span className="muted small">Journée</span>
                  </a>
                ))}
              </div>
            )}
            {due.length > 0 && (
              <div className="card-rows">
                {due.map((i) => (
                  <label key={i.id} className="form-row" style={{ '--c': lists.find((l) => l.id === i.list_id)?.color }}>
                    <span className="row" style={{ gap: 10, minWidth: 0 }}>
                      <input type="checkbox" checked={!!i.done} onChange={() => { haptic('success'); update('list_items', i.id, { done: true }); }} aria-label={`Cocher ${i.text}`} />
                      <span className="ellipsis">{i.text}</span>
                    </span>
                    <a className="muted small" href={href('/liste/' + i.list_id)}>{lists.find((l) => l.id === i.list_id)?.name || 'Liste'}</a>
                  </label>
                ))}
              </div>
            )}
            {chores.length > 0 && (
              <div className="card-rows">
                {chores.map((t) => (
                  <a key={t.id} className="form-row sp-row" href={href('/menage')}>
                    <span className="ellipsis">{t.title}</span>
                    <span className="muted small">{stateOf(t, iso) === 'retard' ? 'Ménage · en retard' : 'Ménage'}</span>
                  </a>
                ))}
              </div>
            )}
          </aside>
        )}
      </div>
      <button type="button" className="sr-only" onClick={() => go('/evenement/nouveau?jour=' + iso)}>Ajouter un événement ce jour-là</button>
    </section>
  );
}
