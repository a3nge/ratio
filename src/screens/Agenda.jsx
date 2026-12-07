import { useMemo, useState } from 'react';
import Sheet from '../components/Sheet.jsx';
import { haptic } from '../lib/haptics.js';
import { useStore } from '../lib/store.js';
import { href } from '../lib/router.js';
import { MOIS, MOIS_COURT, JOURS_COURT, cap, ymd, parseYmd, addDays, mondayOf, sameDay, hhmm, monthCells, longDay } from '../lib/dates.js';
import { makeLookup, eventsOnDay, spanOf, cellBackground, transportSummary, legsOf } from '../lib/events.js';
import { inkFor } from '../lib/colors.js';
import { Icon, Grain } from '../components/ui.jsx';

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
          <Chip k="voyages" label="Voyages" color="#FCCCDC" />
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
  return { style: { background: bg, color: mixed ? '#1A1214' : inks[0] }, mixed };
}

export default function Agenda({ query }) {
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
  const [view, setView] = useState(query.vue === 'semaine' ? 'semaine' : 'mois');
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
  const shiftWeek = (k) => { setDir(k > 0 ? 'slide-next' : 'slide-prev'); setWeek(addDays(week, 7 * k)); };
  const shiftMonth = (k) => setDir(k > 0 ? 'slide-next' : 'slide-prev') || setCursor(({ y, m }) => {
    const d = new Date(y, m + k, 1);
    return { y: d.getFullYear(), m: d.getMonth() };
  });

  const cells = useMemo(() => monthCells(cursor.y, cursor.m), [cursor]);
  const selInfo = eventsOnDay(events, sel, lookup);
  const selList = [...selInfo.longs, ...selInfo.timed];
  const weekDays = Array.from({ length: 7 }, (_, i) => addDays(week, i));
  const w6 = weekDays[6];

  const heading = view === 'mois'
    ? `${cap(MOIS[cursor.m])} ${cursor.y}`
    : `${week.getDate()}${week.getMonth() !== w6.getMonth() ? ' ' + MOIS_COURT[week.getMonth()] : ''} – ${w6.getDate()} ${MOIS_COURT[w6.getMonth()]}`;

  return (
    <main className="screen" style={{ gap: 14 }}>
      {filtering && <FilterSheet categories={categories} calendars={calendars} filter={filter} onChange={setFilter} onClose={() => setFiltering(false)} />}
      <header className="stack" style={{ gap: 8 }}>
        <div className="row" style={{ gap: 6 }}>
          <div className="segmented light" role="tablist" aria-label="Vue" style={{ borderRadius: 22, padding: 3, marginRight: 'auto' }}>
            {['mois', 'semaine'].map((v) => (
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
          <h1 style={{ fontSize: 28, whiteSpace: 'nowrap' }}>{heading}</h1>
          <div className="row" style={{ gap: 4 }}>
            <button className="icon-btn ghost" aria-label={view === 'mois' ? 'Mois précédent' : 'Semaine précédente'}
              onClick={() => (view === 'mois' ? shiftMonth(-1) : shiftWeek(-1))}><Icon name="left" /></button>
            <button className="icon-btn ghost" aria-label={view === 'mois' ? 'Mois suivant' : 'Semaine suivante'}
              onClick={() => (view === 'mois' ? shiftMonth(1) : shiftWeek(1))}><Icon name="right" /></button>
          </div>
        </div>
      </header>

      {view === 'mois' ? (
        <div className="agenda-layout">
          <section className="month" aria-label={heading}>
            <div className="weekdays" aria-hidden="true"><span>L</span><span>M</span><span>M</span><span>J</span><span>V</span><span>S</span><span>D</span></div>
            <div className={'month-grid ' + dir} key={`${cursor.y}-${cursor.m}`}>
              {cells.map((d, i) => {
                if (!d) return <span key={i} className="cell blank" />;
                const { longs, timed } = eventsOnDay(events, d, lookup);
                const { style, mixed } = dayStyle(longs, lookup);
                const key = ymd(d);
                const labels = longs.filter((e) => spanOf(e)[0] === key || d.getDay() === 1 || d.getDate() === 1);
                const isSel = sameDay(d, sel);
                const desc = [...longs.map((e) => e.title), ...timed.map((e) => `${hhmm(new Date(e.starts_at))} ${e.title}`)].join(', ');
                return (
                  <button key={i} className={'cell' + (isSel ? ' sel' : '')} style={style || undefined}
                    aria-label={`${longDay(d)}${desc ? ' : ' + desc : ''}`} aria-pressed={isSel} onClick={() => setSel(d)}>
                    {style && <Grain />}
                    <span className={'num' + (sameDay(d, today) ? ' today' : '')}>{d.getDate()}</span>
                    {labels.slice(0, 2).map((e) => (
                      <span key={e.id} lang="fr" className={mixed ? 'tchip' : 'label'} style={mixed ? { fontWeight: 700 } : undefined}>{short(e.title)}</span>
                    ))}
                    {timed.slice(0, Math.max(1, 3 - Math.min(labels.length, 2))).map((e) => {
                      const c = lookup.color(e);
                      const clash = longs.some((l) => lookup.color(l).toUpperCase() === c.toUpperCase());
                      return <span key={e.id} lang="fr" className="tchip" style={clash ? undefined : { background: c, color: inkFor(c) }}>{short(e.title)}</span>;
                    })}
                    {timed.length > Math.max(1, 3 - Math.min(labels.length, 2)) && <span className="more">+{timed.length - Math.max(1, 3 - Math.min(labels.length, 2))}</span>}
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
                <a key={e.id} className="event-row" href={href('/evenement/' + e.id)}>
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
            const { style, mixed } = dayStyle(longs, lookup);
            const isToday = sameDay(d, today);
            return (
              <div key={ymd(d)} className="week-row" style={style || undefined}>
                {style && <Grain />}
                <span className={'day' + (isToday ? ' today' : '')}><span>{JOURS_COURT[d.getDay()]}</span><b>{d.getDate()}</b></span>
                <span className="items">
                  {longs.map((e) => {
                    const [a, b] = spanOf(e);
                    const A = parseYmd(a), Bd = parseYmd(b);
                    const range = a === b ? ' · journée'
                      : A.getMonth() === Bd.getMonth() ? ` · ${A.getDate()}–${Bd.getDate()} ${MOIS_COURT[Bd.getMonth()]}`
                      : ` · ${A.getDate()} ${MOIS_COURT[A.getMonth()]} – ${Bd.getDate()} ${MOIS_COURT[Bd.getMonth()]}`;
                    return <a key={e.id} className={mixed ? 'timed' : 'long'} style={mixed ? { fontWeight: 700 } : undefined} href={href('/evenement/' + e.id)}>{e.title}{range}</a>;
                  })}
                  {timed.map((e) => (
                    <a key={e.id} className="timed" href={href('/evenement/' + e.id)}
                      style={longs.some((l) => lookup.color(l).toUpperCase() === lookup.color(e).toUpperCase()) ? undefined : { background: lookup.color(e), color: inkFor(lookup.color(e)) }}>
                      {hhmm(new Date(e.starts_at))}  {e.title}
                    </a>
                  ))}
                  {!longs.length && !timed.length && (
                    <a className="none" href={href('/evenement/nouveau?jour=' + ymd(d))}>Rien de prévu · ajouter</a>
                  )}
                </span>
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}
