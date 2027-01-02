import { useEffect, useMemo, useRef, useState } from 'react';
import { RubriqueGear } from '../components/RubriqueSettings.jsx';
import Sheet from '../components/Sheet.jsx';
import { haptic } from '../lib/haptics.js';
import { useStore, update } from '../lib/store.js';
import { href, go } from '../lib/router.js';
import { MOIS, MOIS_COURT, JOURS_COURT, cap, ymd, parseYmd, addDays, mondayOf, sameDay, hhmm, monthCells, longDay } from '../lib/dates.js';
import { makeLookup, eventsOnDay, spanOf, cellBackground, transportSummary, legsOf, getTripAgendaColor, isLong } from '../lib/events.js';
import { inkFor, tileVars, toOklch } from '../lib/colors.js';

/** Étiquettes posées sur un séjour : voile noir peu opaque sur fond clair, blanc sur fond foncé ; texte de la couleur du bloc */
function chipOn(bg, ink) {
  try {
    const [L] = toOklch(String(bg).toUpperCase());
    return { '--chip-bg': L > 0.62 ? 'rgba(0, 0, 0, .12)' : 'rgba(255, 255, 255, .16)', '--chip-ink': ink || inkFor(bg) };
  } catch { return {}; }
}
import { Icon, Grain } from '../components/ui.jsx';
import AgendaDay from '../components/AgendaDay.jsx';
import { usePrefs } from '../lib/prefs.js';
import { isPJ } from '../lib/design.js';

const FILTER_KEY = 'ratio-filtre-agenda';

/** Filtre de l'agenda : catégories, sous-catégories, sans catégorie, voyages, calendriers abonnés */
function FilterSheet({ categories, calendars, filter, onChange, onClose }) {
  const tops = categories.filter((c) => !c.parent_id).sort((a, b) => a.position - b.position);
  const subsOf = (id) => categories.filter((c) => c.parent_id === id).sort((a, b) => a.position - b.position);
  const toggle = (key) => {
    haptic();
    const next = new Set(filter);
    if (next.has(key)) next.delete(key); else next.add(key);
    onChange(next);
  };
  const Chip = ({ k, label, color, sub }) => (
    <button type="button" className={'filter-chip' + (sub ? ' sub' : '')} aria-pressed={filter.has(k)} onClick={() => toggle(k)}>
      {color && <span className="dot" style={{ background: color }} aria-hidden="true" />}{label}
    </button>
  );
  return (
    <Sheet title="Filtrer l’agenda" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <button type="button" className="link" style={{ color: 'var(--muted)', minHeight: 44 }} disabled={!filter.size} onClick={() => onChange(new Set())}>Tout afficher</button>
          <b>Filtrer</b>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <p className="muted small" style={{ margin: 0 }}>
          {filter.size ? 'Seuls les événements des éléments choisis s’affichent.' : 'Choisis ce que tu veux voir. Rien de choisi : tout s’affiche.'}
        </p>
        {tops.map((c) => (
          <div key={c.id} className="filter-group">
            <Chip k={c.id} label={c.name} color={c.color} />
            {subsOf(c.id).map((x) => <Chip key={x.id} k={x.id} label={x.name} color={x.color} sub />)}
          </div>
        ))}
        <div className="filter-group">
          <Chip k="aucune" label="Sans catégorie" color="#9C8B76" />
          <Chip k="voyages" label="Voyages" color={getTripAgendaColor()} />
          {calendars.map((c) => <Chip key={c.id} k={'cal:' + c.id} label={c.name} color={c.color} />)}
        </div>
        <div className="q-foot"><button type="button" className="btn primary block q-main" onClick={onClose}>{filter.size ? 'Voir les événements choisis' : 'Voir tout l’agenda'}</button></div>
      </div>
    </Sheet>
  );
}

function short(t) {
  return t.length > 22 ? t.slice(0, 21) + '…' : t;
}

/** Fond et couleur de texte d'un jour selon ses événements longs */
function dayStyle(longs, lookup) {
  const colors = longs.map((e) => lookup.color(e));
  const bg = cellBackground(colors);
  if (!bg) return { style: null, mixed: false };
  const inks = [...new Set(colors.map(inkFor))];
  const mixed = inks.length > 1;
  const ink = mixed ? '#1A1214' : inks[0];
  return { style: { background: bg, color: ink }, mixed, soft: ink === '#FFFFFF' ? 'soft-dark' : 'soft-light', one: colors.length === 1 || new Set(colors.map((c) => c.toUpperCase())).size === 1 ? colors[0] : null };
}

/** Calendriers abonnés : un appui pour les montrer ou les masquer, directement depuis l'agenda */
function CalendarToggles({ calendars }) {
  if (!calendars.length) return null;
  return (
    <div className="chips cal-toggles" role="group" aria-label="Calendriers abonnés à afficher">
      {calendars.map((c) => {
        const on = c.visible !== false;
        return (
          <button key={c.id} type="button" aria-pressed={on} onClick={() => { haptic(); update('calendars', c.id, { visible: !on }); }}
            aria-label={`${c.name || 'Calendrier abonné'} : ${on ? 'affiché, toucher pour masquer' : 'masqué, toucher pour afficher'}`}>
            <span className="dot" style={{ background: on ? c.color : 'transparent', boxShadow: `inset 0 0 0 2px ${c.color}` }} aria-hidden="true" />
            {c.name || 'Calendrier abonné'}
            <Icon name={on ? 'eye' : 'M3 3l18 18M10.6 10.6a2 2 0 0 0 2.8 2.8M9.9 5.2A9.8 9.8 0 0 1 12 5c5 0 9 5 9 7a10 10 0 0 1-2.4 3.4M6.6 6.6C4.4 8 3 10.4 3 12c0 2 4 7 9 7a9.5 9.5 0 0 0 4.4-1.1'} size={15} />
          </button>
        );
      })}
    </div>
  );
}

export default function Agenda({ query }) {
  const pjDesign = isPJ(usePrefs());
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const [filter, setFilterState] = useState(() => {
    try { return new Set(JSON.parse(localStorage.getItem(FILTER_KEY) || '[]')); } catch { return new Set(); }
  });
  const [filtering, setFiltering] = useState(false);
  const setFilter = (next) => {
    setFilterState(next);
    try { localStorage.setItem(FILTER_KEY, JSON.stringify([...next])); } catch { /* stockage indisponible */ }
  };
  const lookup = useMemo(() => makeLookup(categories, calendars, trips, filter), [categories, calendars, trips, filter]);

  const initial = query.jour ? parseYmd(query.jour) : new Date();
  const [view, setView] = useState(['semaine', 'jour'].includes(query.vue) ? query.vue : 'mois');
  const [sel, setSel] = useState(initial);
  const [cursor, setCursor] = useState({ y: initial.getFullYear(), m: initial.getMonth() });
  const [week, setWeek] = useState(mondayOf(initial));
  const [dir, setDir] = useState('');
  const today = new Date();

  const switchView = (v) => {
    setView(v);
    if (v === 'semaine') setWeek(mondayOf(sel));
    else setCursor({ y: sel.getFullYear(), m: sel.getMonth() });
  };
  const shiftDay = (k) => { setDir(k > 0 ? 'slide-next' : 'slide-prev'); setSel((d) => addDays(d, k)); };
  const shiftWeek = (k) => { setDir(k > 0 ? 'slide-next' : 'slide-prev'); setWeek(addDays(week, 7 * k)); };
  const shiftMonth = (k) => setDir(k > 0 ? 'slide-next' : 'slide-prev') || setCursor(({ y, m }) => {
    const d = new Date(y, m + k, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const shift = (k) => (view === 'mois' ? shiftMonth(k) : view === 'jour' ? shiftDay(k) : shiftWeek(k));
  /** Aller directement à une période (depuis la liste déroulante) */
  const goTo = (d) => {
    setDir('');
    setSel(d);
    setCursor({ y: d.getFullYear(), m: d.getMonth() });
    setWeek(mondayOf(d));
  };
  const [picking, setPicking] = useState(false);
  // Balayage horizontal : période suivante ou précédente (remplace les flèches au toucher)
  const touch = useRef(null);
  const swipe = {
    onTouchStart: (e) => { const t = e.touches[0]; touch.current = { x: t.clientX, y: t.clientY, at: Date.now() }; },
    onTouchEnd: (e) => {
      const s0 = touch.current; touch.current = null;
      if (!s0) return;
      const t = e.changedTouches[0];
      const dx = t.clientX - s0.x, dy = t.clientY - s0.y;
      if (Math.abs(dx) > 56 && Math.abs(dx) > Math.abs(dy) * 1.6 && Date.now() - s0.at < 800) { haptic(); shift(dx < 0 ? 1 : -1); }
    },
  };

  const cells = useMemo(() => monthCells(cursor.y, cursor.m), [cursor]);
  const selInfo = eventsOnDay(events, sel, lookup);
  const [dayPick, setDayPick] = useState(null);
  // Toucher une case : la journée s'ouvre, heure par heure
  function openDay(d) {
    haptic();
    setSel(d);
    setDir('');
    setView('jour');
  }
  const selList = [...selInfo.longs, ...selInfo.timed];
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const w6 = weekDays[6];

  const heading = view === 'mois'
    ? `${cap(MOIS[cursor.m])}${cursor.y !== new Date().getFullYear() ? ' ' + cursor.y : ''}`
    : view === 'jour' ? cap(longDay(sel))
    : `${week.getDate()}${week.getMonth() !== w6.getMonth() ? ' ' + MOIS_COURT[week.getMonth()] : ''} – ${w6.getDate()} ${MOIS_COURT[w6.getMonth()]}`;

  return (
    <main className="screen" style={{ gap: 14 }}>
      {filtering && <FilterSheet categories={categories} calendars={calendars} filter={filter} onChange={setFilter} onClose={() => setFiltering(false)} />}
      <header className="stack" style={{ gap: 10 }}>
        <div className="between">
          <h1 style={{ fontSize: view === 'jour' ? 26 : 30, minWidth: 0, flex: 1 }}>
            <button type="button" className="ag-title" aria-haspopup="dialog" aria-label={`${view === 'jour' && sameDay(sel, today) ? 'Aujourd’hui' : heading} : choisir une autre période`} onClick={() => { haptic(); setPicking(true); }}>
              <span className="ellipsis">{view === 'jour' && sameDay(sel, today) ? 'Aujourd’hui' : heading}</span><Icon name="M6 9l6 6 6-6" size={20} stroke={2.4} />
            </button>
          </h1>
          <div className="row" style={{ gap: 4, flex: 'none' }}>
            <span className="ag-arrows row" style={{ gap: 4 }}>
            <button className="icon-btn ghost" aria-label={view === 'mois' ? 'Mois précédent' : view === 'jour' ? 'Jour précédent' : 'Semaine précédente'}
              onClick={() => (view === 'mois' ? shiftMonth(-1) : view === 'jour' ? shiftDay(-1) : shiftWeek(-1))}><Icon name="left" /></button>
            <button className="icon-btn ghost" aria-label={view === 'mois' ? 'Mois suivant' : view === 'jour' ? 'Jour suivant' : 'Semaine suivante'}
              onClick={() => (view === 'mois' ? shiftMonth(1) : view === 'jour' ? shiftDay(1) : shiftWeek(1))}><Icon name="right" /></button>
            </span>
            <RubriqueGear id="agenda" className="icon-btn ghost" />
          </div>
        </div>
        {pjDesign ? (
          // Plein Jour : vue et outils sur une seule ligne, pour laisser la place au calendrier
          <div className="ag-bar">
            <div className="segmented light ag-views" role="tablist" aria-label="Vue">
              {['mois', 'semaine', 'jour'].map((v) => (
                <button key={v} role="tab" aria-selected={view === v} onClick={() => switchView(v)}>{v === 'semaine' ? 'Sem.' : cap(v)}</button>
              ))}
            </div>
            <button className="icon-btn ag-ibtn" aria-label="Revenir à aujourd’hui" title="Aujourd’hui" onClick={() => { setSel(today); setCursor({ y: today.getFullYear(), m: today.getMonth() }); setWeek(mondayOf(today)); }}>
              <span className="ag-today-ico" aria-hidden="true">{today.getDate()}</span>
            </button>
            <button className={'icon-btn ag-ibtn' + (filter.size ? ' on' : '')} aria-label={filter.size ? `Filtrer (${filter.size} actif${filter.size > 1 ? 's' : ''})` : 'Filtrer'} title="Filtrer" onClick={() => setFiltering(true)}>
              <Icon name="M4 6h16M7 12h10M10 18h4" size={18} />{filter.size > 0 && <span className="ag-badge">{filter.size}</span>}
            </button>
            <a className="icon-btn ag-ibtn" href={href('/calendriers')} aria-label="Calendriers" title="Calendriers"><Icon name="layers" size={18} /></a>
          </div>
        ) : (
        <div className="segmented light ag-views" role="tablist" aria-label="Vue">
          {['mois', 'semaine', 'jour'].map((v) => (
            <button key={v} role="tab" aria-selected={view === v} onClick={() => switchView(v)}>{cap(v)}</button>
          ))}
        </div>
        )}
        {!pjDesign && <div className="ag-tools">
          <button className="ag-chip" onClick={() => { setSel(today); setCursor({ y: today.getFullYear(), m: today.getMonth() }); setWeek(mondayOf(today)); }}>
            <Icon name="timer" size={16} />Aujourd’hui
          </button>
          <button className={'ag-chip' + (filter.size ? ' on' : '')} onClick={() => setFiltering(true)}>
            <Icon name="M4 6h16M7 12h10M10 18h4" size={16} />{filter.size ? `Filtre · ${filter.size}` : 'Filtrer'}
          </button>
          <a className="ag-chip" href={href('/calendriers')}><Icon name="layers" size={16} />Calendriers</a>
        </div>}
      </header>
      {!pjDesign && <CalendarToggles calendars={calendars} />}

      {picking && <PeriodPicker view={view} sel={sel} cursor={cursor} week={week} onPick={(d) => { goTo(d); setPicking(false); }} onClose={() => setPicking(false)} />}
      <div className="ag-swipe" {...swipe}>
      {view === 'jour' ? (
        <div className={dir} key={ymd(sel)}><AgendaDay day={sel} lookup={lookup} /></div>
      ) : view === 'mois' ? (
        <div className="agenda-layout">
          <section className="month" aria-label={heading}>
            <div className="weekdays" aria-hidden="true"><span>Lun</span><span>Mar</span><span>Mer</span><span>Jeu</span><span>Ven</span><span className="we">Sam</span><span className="we">Dim</span></div>
            <div className={'month-grid ' + dir} key={`${cursor.y}-${cursor.m}`} style={{ '--rows': Math.ceil(cells.length / 7) }}>
              {cells.map((d, i) => {
                if (!d) {
                  // Jours du mois précédent ou suivant : estompés plutôt qu'une case noire vide
                  const lead = cells.findIndex(Boolean);
                  const od = new Date(cursor.y, cursor.m, 1 + i - lead);
                  return <span key={i} className={'cell out' + (i % 7 >= 5 ? ' we' : '')} aria-hidden="true"><span className="num">{od.getDate()}</span></span>;
                }
                const { longs, timed } = eventsOnDay(events, d, lookup);
                const { style, soft, one } = dayStyle(longs, lookup);
                const key = ymd(d);
                const labels = longs.filter((e) => spanOf(e)[0] === key || d.getDay() === 1 || d.getDate() === 1);
                const isSel = sameDay(d, sel);
                const desc = [...longs.map((e) => e.title), ...timed.map((e) => `${hhmm(new Date(e.starts_at))} ${e.title}`)].join(', ');
                if (pjDesign) {
                  // Plein Jour : cases carrées, pastilles pour les événements, bande continue pour ceux de plusieurs jours
                  const prev = addDays(d, -1), next = addDays(d, 1);
                  // Une bande ne se coupe pas quand un séjour en rejoint un autre : elle continue tant qu'un séjour se poursuit
                  const prevL = eventsOnDay(events, prev, lookup).longs, nextL = eventsOnDay(events, next, lookup).longs;
                  const has = (list, e) => list.some((x) => x.id === e.id);
                  const startsHere = !style || d.getDay() === 1 || d.getDate() === 1 || !longs.some((e) => has(prevL, e));
                  const endsHere = !style || d.getDay() === 0 || ymd(next).slice(0, 7) !== key.slice(0, 7) || !longs.some((e) => has(nextL, e));
                  // Chevauchement : couleurs l'une au-dessus de l'autre, fondues avec le jour d'avant et d'après (pas de coupure nette)
                  let cellStyle = style ? (one ? { ...style, ...tileVars(one), '--dow': (d.getDay() + 6) % 7 } : style) : undefined;
                  if (style && !one) {
                    const cont = longs.filter((e) => has(prevL, e));
                    const stay = longs.filter((e) => has(nextL, e));
                    const fades = [];
                    if (cont.length && cont.length < longs.length && !startsHere) fades.push(`linear-gradient(90deg, ${lookup.color(cont[0])} 0%, transparent 75%)`);
                    if (stay.length && stay.length < longs.length && !endsHere) fades.push(`linear-gradient(270deg, ${lookup.color(stay[0])} 0%, transparent 75%)`);
                    cellStyle = { ...style, background: [...fades, style.background].join(', ') };
                  }
                  const startLab = labels.find((e) => spanOf(e)[0] === key) || labels[0];
                  // Jour seul juste avant / après un chevauchement : son bord se fond dans la couleur unie du séjour
                  const afterMix = !!one && !startsHere && prevL.length > 1;
                  const beforeMix = !!one && !endsHere && nextL.length > 1;
                  return (
                    <button key={i} className={'cell pj-cell' + (isSel ? ' sel' : '') + (style ? ' long' : '') + (startsHere ? ' span-start' : '') + (endsHere ? ' span-end' : '') + (sameDay(d, today) ? ' is-today' : '') + (afterMix ? ' after-mix' : '') + (beforeMix ? ' before-mix' : '')} style={cellStyle}
                      aria-label={`${longDay(d)}${desc ? ' : ' + desc : ''}`} aria-pressed={isSel} onClick={() => openDay(d)}>
                      <span className={'num' + (sameDay(d, today) ? ' today' : '')}>{d.getDate()}</span>
                      {labels.length > 0 && (startsHere || spanOf(startLab)[0] === key) && (() => { const end = spanOf(startLab)[1]; let n = 1; const t = new Date(d); while (t.getDay() !== 0 && n < 7) { t.setDate(t.getDate() + 1); if (ymd(t) > end || t.getMonth() !== d.getMonth()) break; n++; } return <span className="pj-long-t" lang="fr" style={{ '--span': n }}>{startLab.title}</span>; })()}
                      {timed.slice(0, 2).map((e) => { const c = lookup.color(e); return <span key={e.id} className="pj-lab" lang="fr" style={{ '--c': c, '--on-c': inkFor(c) }}>{e.title}</span>; })}
                      {timed.length > 2 && <span className="pj-more">+{timed.length - 2}</span>}
                    </button>
                  );
                }
                return (
                  <button key={i} className={'cell' + (isSel ? ' sel' : '') + (style ? ' long' : '') + (i % 7 >= 5 ? ' we' : '') + (sameDay(d, today) ? ' is-today' : '')} style={style || undefined}
                    aria-label={`${longDay(d)}${desc ? ' : ' + desc : ''}`} aria-pressed={isSel} onClick={() => openDay(d)}>
                    {style && <Grain />}
                    <span className={'num' + (sameDay(d, today) ? ' today' : '')}>{d.getDate()}</span>
                    {labels.slice(0, 2).map((e) => (
                      <span key={e.id} lang="fr" className="label">{short(e.title)}</span>
                    ))}
                    {timed.slice(0, Math.max(1, 2 - Math.min(labels.length, 1))).map((e) => {
                      const c = lookup.color(e);
                      return (
                        <span key={e.id} lang="fr" className={'zone' + (style ? ' ' + soft : '')} style={{ '--c': c }}>
                          {!e.all_day && <b>{hhmm(new Date(e.starts_at))}</b>}
                          <span>{e.title}</span>
                        </span>
                      );
                    })}
                    {timed.length > Math.max(1, 2 - Math.min(labels.length, 1)) && <span className="more">+{timed.length - Math.max(1, 2 - Math.min(labels.length, 1))}</span>}
                  </button>
                );
              })}
            </div>
          </section>

          <section className="stack day-panel" style={{ gap: 8 }}>
            <div className="between">
              <h2>{sameDay(sel, today) ? 'Aujourd’hui · ' : ''}{cap(longDay(sel))}</h2>
            </div>
            {selList.map((e) => {
              const [a, b] = spanOf(e);
              const multi = a !== b;
              return (
                <a key={e.id} className="event-row tinted" style={{ '--c': lookup.color(e) }} href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))}>
                  <span className="time">{e.all_day || multi ? 'Journée' : hhmm(new Date(e.starts_at))}</span>
                  <span className={e.all_day || multi ? 'bar' : 'dot'} style={{ background: lookup.color(e) }} />
                  <span className="grow">
                    <span className="title" style={{ display: 'block' }}>{e.title}</span>
                    <span className="meta">
                      {lookup.source(e)}
                      {multi ? ` · du ${parseYmd(a).getDate()} ${MOIS_COURT[parseYmd(a).getMonth()]} au ${parseYmd(b).getDate()} ${MOIS_COURT[parseYmd(b).getMonth()]}` : ''}
                      {!e.all_day && !multi && e.ends_at ? ` · jusqu’à ${hhmm(new Date(e.ends_at))}` : ''}
                      {legsOf(e).length ? ` · ${transportSummary(e)}` : ''}
                    </span>
                  </span>
                </a>
              );
            })}
            {!selList.length && <p className="empty">Rien de prévu. Profite !</p>}
          </section>
        </div>
      ) : (
        <section className={'stack week-stack ' + dir} key={ymd(week)} style={{ gap: 1 }} aria-label={'Semaine du ' + heading}>
          {(() => {
            // Séries de jours couverts par le même séjour (même couleur) : un seul bloc, fondu continu de haut en bas
            const ones = weekDays.map((d) => dayStyle(eventsOnDay(events, d, lookup).longs, lookup).one || null);
            const run = ones.map((o, i) => { if (!o) return null; let a = i; while (a > 0 && ones[a - 1] === o) a--; let b = i; while (b < 6 && ones[b + 1] === o) b++; return { n: b - a + 1, i: i - a }; });
            return weekDays.map((d, wi) => {
            const { longs, timed } = eventsOnDay(events, d, lookup);
            const { style, mixed, soft, one } = dayStyle(longs, lookup);
            const isToday = sameDay(d, today);
            // Fond « à plat » de ce jour et du suivant : le bas de chaque jour se fond dans le jour d'après (pas de démarcation)
            const flat = (lg) => { const cs = [...new Set(lg.map((e) => lookup.color(e).toUpperCase()))]; return !cs.length ? null : cs.length === 1 ? `linear-gradient(${cs[0]}, ${cs[0]})` : cellBackground(cs).replace('180deg', '90deg'); };
            const nextFlat = pjDesign && style && wi < 6 ? flat(eventsOnDay(events, weekDays[wi + 1], lookup).longs) : null;
            // Plein Jour : même fondu que les autres blocs ; deux séjours à la fois, côte à côte (de gauche à droite)
            const cols = [...new Set(longs.map((e) => lookup.color(e).toUpperCase()))];
            const base = !style || !pjDesign ? null : { ...chipOn(one || cols[0], style.color), ...(nextFlat && nextFlat !== flat(longs) ? { '--next-bg': nextFlat } : {}) };
            const rowStyle = !style || !pjDesign ? style : one ? { ...style, ...tileVars(one), '--run': run[wi].n, '--ri': run[wi].i, ...base } : { ...style, background: cellBackground(cols).replace('180deg', '90deg'), ...base };
            const r = run[wi];
            return (
              <div key={ymd(d)} className={'week-row' + (pjDesign && style ? (one ? ' wk-long' + (r.i > 0 ? ' run-mid' : '') + (r.i < r.n - 1 ? ' run-cont' : '') : ' wk-mixed') : '')} style={rowStyle || undefined}>
                {style && <Grain />}
                <button type="button" className={'day' + (isToday ? ' today' : '')} onClick={() => openDay(d)} aria-label={`Voir la journée du ${longDay(d)}`}><span>{JOURS_COURT[d.getDay()]}</span><b>{d.getDate()}</b></button>
                <span className="items">
                  {longs.map((e) => {
                    const [a, b] = spanOf(e);
                    const A = parseYmd(a), Bd = parseYmd(b);
                    const range = a === b ? ' · journée'
                      : A.getMonth() === Bd.getMonth() ? ` · ${A.getDate()}–${Bd.getDate()} ${MOIS_COURT[Bd.getMonth()]}`
                      : ` · ${A.getDate()} ${MOIS_COURT[A.getMonth()]} – ${Bd.getDate()} ${MOIS_COURT[Bd.getMonth()]}`;
                    if (pjDesign && mixed) {
                      // Plein Jour : plusieurs séjours le même jour, écrits comme un séjour seul (pas en étiquette), avec une pastille de leur couleur
                      return <a key={e.id} className="long long-multi" href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))}><span className="dot" style={{ background: lookup.color(e) }} aria-hidden="true" />{e.title}{range}</a>;
                    }
                    return <a key={e.id} className={mixed ? 'timed ' + soft : 'long'} style={mixed ? { fontWeight: 700 } : undefined} href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))}>{e.title}{range}</a>;
                  })}
                  {timed.length > 0 && (
                    <span className="items wrap">
                      {timed.map((e) => {
                        // Même case que la vue Mois : teinte et liseré de la couleur, l'heure au-dessus, le nom dessous
                        const onLong = style && longs.some((l) => lookup.color(l).toUpperCase() === lookup.color(e).toUpperCase());
                        return (
                          <a key={e.id} className={'zone-w' + (style ? ' ' + soft : '')} style={{ '--c': lookup.color(e) }}
                            href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))} data-on-long={onLong || undefined}>
                            <b>{hhmm(new Date(e.starts_at))}</b><span>{e.title}</span>
                          </a>
                        );
                      })}
                    </span>
                  )}
                  {!longs.length && !timed.length && (
                    <a className="none" href={href('/evenement/nouveau?jour=' + ymd(d))}>Rien de prévu · ajouter</a>
                  )}
                </span>
              </div>
            );
          }); })()}
        </section>
      )}
      </div>
      {dayPick && (
        <Sheet title={cap(longDay(dayPick.d))} onClose={() => setDayPick(null)}>
          <div className="stack" style={{ gap: 8 }}>
            <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setDayPick(null)}><Icon name="close" size={18} /></button><b>{cap(longDay(dayPick.d))}</b><span /></div>
            {dayPick.list.map((e) => (
              <a key={e.id} className="event-row tinted" style={{ '--c': lookup.color(e) }} href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))} onClick={() => setDayPick(null)}>
                <span className="time">{isLong(e) || e.all_day ? 'Journée' : hhmm(new Date(e.starts_at))}</span>
                <span className="dot" style={{ background: lookup.color(e) }} />
                <span className="grow"><span className="title" style={{ display: 'block' }}>{e.title}</span><span className="meta">{transportSummary(e) || e.location || lookup.source(e)}</span></span>
              </a>
            ))}
            <div className="q-foot"><a className="btn primary block q-main" href={href('/evenement/nouveau?jour=' + ymd(dayPick.d))}><Icon name="plus" size={18} stroke={2.2} />Ajouter un événement ce jour-là</a></div>
          </div>
        </Sheet>
      )}
      <a className="q-fab" href={href('/evenement/nouveau?jour=' + ymd(sel))}><Icon name="plus" size={20} stroke={2.4} />Événement</a>
    </main>
  );
}

/** Liste déroulante des périodes : mois, semaines ou jours, centrée sur la période affichée */
function PeriodPicker({ view, sel, cursor, week, onPick, onClose }) {
  const today = new Date();
  const items = useMemo(() => {
    const out = [];
    if (view === 'mois') {
      for (let k = -36; k <= 36; k++) {
        const d = new Date(cursor.y, cursor.m + k, 1);
        out.push({ key: `${d.getFullYear()}-${d.getMonth()}`, d, label: cap(MOIS[d.getMonth()]), sub: String(d.getFullYear()), cur: k === 0, now: d.getFullYear() === today.getFullYear() && d.getMonth() === today.getMonth(), group: String(d.getFullYear()) });
      }
    } else if (view === 'semaine') {
      for (let k = -52; k <= 52; k++) {
        const a = addDays(week, 7 * k), b = addDays(a, 6);
        out.push({ key: ymd(a), d: a, label: `${a.getDate()}${a.getMonth() !== b.getMonth() ? ' ' + MOIS_COURT[a.getMonth()] : ''} – ${b.getDate()} ${MOIS_COURT[b.getMonth()]}`, sub: `Semaine ${isoWeek(a)}`, cur: k === 0, now: sameDay(mondayOf(today), a), group: `${cap(MOIS[a.getMonth()])} ${a.getFullYear()}` });
      }
    } else {
      for (let k = -120; k <= 120; k++) {
        const d = addDays(sel, k);
        out.push({ key: ymd(d), d, label: cap(longDay(d)), sub: '', cur: k === 0, now: sameDay(d, today), group: `${cap(MOIS[d.getMonth()])} ${d.getFullYear()}` });
      }
    }
    return out;
  }, [view, sel, cursor, week]); // eslint-disable-line react-hooks/exhaustive-deps
  const box = useRef(null);
  useEffect(() => {
    const t = setTimeout(() => box.current?.querySelector('[aria-current="true"]')?.scrollIntoView({ block: 'center' }), 60);
    return () => clearTimeout(t);
  }, []);
  const title = view === 'mois' ? 'Choisir un mois' : view === 'semaine' ? 'Choisir une semaine' : 'Choisir un jour';
  let lastGroup = null;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 10 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span style={{ width: 44 }} /></div>
        <button type="button" className="ag-chip" style={{ alignSelf: 'flex-start' }} onClick={() => { haptic(); onPick(today); }}><Icon name="timer" size={16} />Revenir à aujourd’hui</button>
        <div className="period-list" ref={box}>
          {items.map((it) => {
            const head = view !== 'mois' && it.group !== lastGroup ? it.group : view === 'mois' && it.group !== lastGroup ? it.group : null;
            lastGroup = it.group;
            return (
              <div key={it.key}>
                {head && <span className="caps muted period-group">{head}</span>}
                <button type="button" className={'period-row' + (it.cur ? ' cur' : '')} aria-current={it.cur ? 'true' : undefined} onClick={() => { haptic(); onPick(it.d); }}>
                  <span className="grow">{it.label}</span>
                  {it.now && <span className="period-now">{view === 'jour' ? 'Aujourd’hui' : 'En cours'}</span>}
                  {it.sub && view === 'semaine' && <span className="muted small">{it.sub}</span>}
                </button>
              </div>
            );
          })}
        </div>
      </div>
    </Sheet>
  );
}
function isoWeek(d) {
  const t = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const n = t.getUTCDay() || 7;
  t.setUTCDate(t.getUTCDate() + 4 - n);
  const y0 = new Date(Date.UTC(t.getUTCFullYear(), 0, 1));
  return Math.ceil(((t - y0) / 86400000 + 1) / 7);
}
