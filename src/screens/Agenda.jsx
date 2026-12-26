import { useMemo, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import { haptic } from '../lib/haptics.js';
import { useStore, update } from '../lib/store.js';
import { href, go } from '../lib/router.js';
import { MOIS, MOIS_COURT, JOURS_COURT, cap, ymd, parseYmd, addDays, mondayOf, sameDay, hhmm, monthCells, longDay } from '../lib/dates.js';
import { makeLookup, eventsOnDay, spanOf, cellBackground, transportSummary, legsOf, getTripAgendaColor, isLong } from '../lib/events.js';
import { inkFor } from '../lib/colors.js';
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
          <button type="button" className="btn primary" style={{ height: 40 }} onClick={onClose}>OK</button>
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
  return { style: { background: bg, color: ink }, mixed, soft: ink === '#FFFFFF' ? 'soft-dark' : 'soft-light' };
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
    ? `${cap(MOIS[cursor.m])} ${cursor.y}`
    : view === 'jour' ? cap(longDay(sel))
    : `${week.getDate()}${week.getMonth() !== w6.getMonth() ? ' ' + MOIS_COURT[week.getMonth()] : ''} – ${w6.getDate()} ${MOIS_COURT[w6.getMonth()]}`;

  return (
    <main className="screen" style={{ gap: 14 }}>
      {filtering && <FilterSheet categories={categories} calendars={calendars} filter={filter} onChange={setFilter} onClose={() => setFiltering(false)} />}
      <header className="stack" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 6 }}>
          <div className="segmented light" role="tablist" aria-label="Vue" style={{ borderRadius: 22, padding: 3, marginRight: 'auto' }}>
            {['mois', 'semaine', 'jour'].map((v) => (
              <button key={v} role="tab" aria-selected={view === v} onClick={() => switchView(v)} style={{ borderRadius: 19, padding: '0 11px' }}>{cap(v)}</button>
            ))}
          </div>
          <button className="btn today-btn" style={{ padding: '0 12px', fontSize: 13 }} aria-label="Aujourd’hui"
            onClick={() => { setSel(today); setCursor({ y: today.getFullYear(), m: today.getMonth() }); setWeek(mondayOf(today)); }}>
            <span className="long">Aujourd’hui</span><span className="short" aria-hidden="true">Auj.</span>
          </button>
          <button className={'icon-btn filter-btn' + (filter.size ? ' on' : '')} aria-label={filter.size ? `Filtre actif (${filter.size})` : 'Filtrer l’agenda'} onClick={() => setFiltering(true)}>
            <Icon name="M4 6h16M7 12h10M10 18h4" size={20} />
            {filter.size > 0 && <span className="badge" aria-hidden="true">{filter.size}</span>}
          </button>
          <a className="icon-btn" href={href('/calendriers')} aria-label="Calendriers, lien iCal et catégories"><Icon name="layers" size={20} /></a>
          <a className="icon-btn primary" href={href('/evenement/nouveau?jour=' + ymd(sel))} aria-label="Nouvel événement"><Icon name="plus" size={20} stroke={2} /></a>
        </div>
        <div className="between">
          <h1 style={{ fontSize: view === 'jour' ? 24 : 28, whiteSpace: 'nowrap' }}>{view === 'jour' && sameDay(sel, today) ? 'Aujourd’hui' : heading}</h1>
          <div className="row" style={{ gap: 4 }}>
            <button className="icon-btn ghost" aria-label={view === 'mois' ? 'Mois précédent' : view === 'jour' ? 'Jour précédent' : 'Semaine précédente'}
              onClick={() => (view === 'mois' ? shiftMonth(-1) : view === 'jour' ? shiftDay(-1) : shiftWeek(-1))}><Icon name="left" /></button>
            <button className="icon-btn ghost" aria-label={view === 'mois' ? 'Mois suivant' : view === 'jour' ? 'Jour suivant' : 'Semaine suivante'}
              onClick={() => (view === 'mois' ? shiftMonth(1) : view === 'jour' ? shiftDay(1) : shiftWeek(1))}><Icon name="right" /></button>
          </div>
        </div>
      </header>
      <CalendarToggles calendars={calendars} />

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
                const { style, soft } = dayStyle(longs, lookup);
                const key = ymd(d);
                const labels = longs.filter((e) => spanOf(e)[0] === key || d.getDay() === 1 || d.getDate() === 1);
                const isSel = sameDay(d, sel);
                const desc = [...longs.map((e) => e.title), ...timed.map((e) => `${hhmm(new Date(e.starts_at))} ${e.title}`)].join(', ');
                if (pjDesign) {
                  // Plein Jour : cases carrées, pastilles pour les événements, bande continue pour ceux de plusieurs jours
                  const prev = addDays(d, -1), next = addDays(d, 1);
                  const startsHere = !style || longs.some((e) => spanOf(e)[0] === key) || d.getDay() === 1 || !eventsOnDay(events, prev, lookup).longs.some((e) => longs.includes(e) || longs.some((x) => x.id === e.id));
                  const endsHere = !style || longs.some((e) => spanOf(e)[1] === key) || d.getDay() === 0 || !eventsOnDay(events, next, lookup).longs.some((e) => longs.some((x) => x.id === e.id));
                  return (
                    <button key={i} className={'cell pj-cell' + (isSel ? ' sel' : '') + (style ? ' long' : '') + (startsHere ? ' span-start' : '') + (endsHere ? ' span-end' : '') + (sameDay(d, today) ? ' is-today' : '')} style={style || undefined}
                      aria-label={`${longDay(d)}${desc ? ' : ' + desc : ''}`} aria-pressed={isSel} onClick={() => openDay(d)}>
                      <span className={'num' + (sameDay(d, today) ? ' today' : '')}>{d.getDate()}</span>
                      {labels.length > 0 && startsHere && (() => { const end = spanOf(labels[0])[1]; let n = 1; const t = new Date(d); while (t.getDay() !== 0 && n < 7) { t.setDate(t.getDate() + 1); if (ymd(t) > end || t.getMonth() !== d.getMonth()) break; n++; } return <span className="pj-long-t" lang="fr" style={{ '--span': n }}>{labels[0].title}</span>; })()}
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
              <a className="link" href={href('/evenement/nouveau?jour=' + ymd(sel))}>Ajouter</a>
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
          {weekDays.map((d) => {
            const { longs, timed } = eventsOnDay(events, d, lookup);
            const { style, mixed, soft } = dayStyle(longs, lookup);
            const isToday = sameDay(d, today);
            return (
              <div key={ymd(d)} className="week-row" style={style || undefined}>
                {style && <Grain />}
                <button type="button" className={'day' + (isToday ? ' today' : '')} onClick={() => openDay(d)} aria-label={`Voir la journée du ${longDay(d)}`}><span>{JOURS_COURT[d.getDay()]}</span><b>{d.getDate()}</b></button>
                <span className="items">
                  {longs.map((e) => {
                    const [a, b] = spanOf(e);
                    const A = parseYmd(a), Bd = parseYmd(b);
                    const range = a === b ? ' · journée'
                      : A.getMonth() === Bd.getMonth() ? ` · ${A.getDate()}–${Bd.getDate()} ${MOIS_COURT[Bd.getMonth()]}`
                      : ` · ${A.getDate()} ${MOIS_COURT[A.getMonth()]} – ${Bd.getDate()} ${MOIS_COURT[Bd.getMonth()]}`;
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
          })}
        </section>
      )}
      {dayPick && (
        <Sheet title={cap(longDay(dayPick.d))} onClose={() => setDayPick(null)}>
          <div className="stack" style={{ gap: 8 }}>
            <div className="between"><b>{cap(longDay(dayPick.d))}</b>
              <a className="btn primary" style={{ height: 40 }} href={href('/evenement/nouveau?jour=' + ymd(dayPick.d))}><Icon name="plus" size={16} stroke={2.2} />Ajouter</a></div>
            {dayPick.list.map((e) => (
              <a key={e.id} className="event-row tinted" style={{ '--c': lookup.color(e) }} href={href('/evenement/' + e.id + (e.occurrence ? '?date=' + e.occurrence : ''))} onClick={() => setDayPick(null)}>
                <span className="time">{isLong(e) || e.all_day ? 'Journée' : hhmm(new Date(e.starts_at))}</span>
                <span className="dot" style={{ background: lookup.color(e) }} />
                <span className="grow"><span className="title" style={{ display: 'block' }}>{e.title}</span><span className="meta">{transportSummary(e) || e.location || lookup.source(e)}</span></span>
              </a>
            ))}
          </div>
        </Sheet>
      )}
    </main>
  );
}
