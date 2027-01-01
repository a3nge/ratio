/* Ratio — Jours : un jour à la fois, avec sa carte, le logement comme point de départ et le temps de trajet entre les étapes.
   Sur ordinateur : les jours et les idées à placer à gauche, la journée au centre, la carte à droite. */
import { useState } from 'react';
import { update, toast } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { href } from '../lib/router.js';
import { parseYmd, longDay, cap } from '../lib/dates.js';
import { TRANSPORTS, transportSummary } from '../lib/events.js';
import { itemKindOf, eur } from '../lib/trips.js';
import { Icon } from './ui.jsx';
import { ItemSheet, AddChooser } from './TripPlan.jsx';
import { useTrip, dayEntries, Leg, TripMap, dayTitle, dayShort, HOME, MOON, MOMENT_LABEL, momentOfTime } from './TripParts.jsx';

export default function TripDays({ trip, day: initial, onDay, onTab, onBooking, onNewTrajet }) {
  const t = useTrip(trip);
  const [day, setDayState] = useState(() => initial || (t.days.includes(t.today) ? t.today : t.days[0]));
  const [sheet, setSheet] = useState(null);
  const [adding, setAdding] = useState(false);
  const setDay = (d) => { setDayState(d); onDay?.(d); };
  const idx = t.days.indexOf(day);
  const entries = dayEntries(t, day);
  const prevNight = idx > 0 ? t.lodgingFor(t.days[idx - 1]) : null;
  const night = idx < t.days.length - 1 || trip.dates_tbd ? t.lodgingFor(day) : null;
  const home = (l) => (l?.address_lat != null ? { lat: l.address_lat, lon: l.address_lon, label: l.title } : null);
  const start = prevNight && home(prevNight);
  const cost = entries.reduce((s, e) => s + (e.type === 'item' && e.x.amount != null && !e.idea ? Number(e.x.amount) : 0), 0);
  const ideasN = entries.filter((e) => e.idea).length;
  const stops = entries.filter((e) => !e.idea).length;
  const points = [
    ...(start ? [{ ...start, kind: 'home' }] : night && home(night) ? [{ ...home(night), kind: 'home' }] : []),
    ...entries.filter((e) => e.place).map((e) => ({ ...e.place, kind: e.idea ? 'idea' : 'stop', n: e.n, id: e.type === 'item' ? e.x.id : null, label: e.title })),
  ];
  const open = (id) => { const x = t.items.find((i) => i.id === id); if (x) setSheet({ item: x }); };

  // Sur ordinateur, une idée se glisse sur un jour
  const dropOn = (d) => (ev) => {
    ev.preventDefault();
    const id = ev.dataTransfer.getData('text/ratio-idea');
    if (!id) return;
    update('trip_items', id, { day: d });
    haptic(); toast(`Placée le ${dayShort(d)}.`);
  };
  const allow = (ev) => { if ([...ev.dataTransfer.types].includes('text/ratio-idea')) ev.preventDefault(); };

  let lastMoment = null;
  let prevPlace = start || null;
  const rows = [];
  if (prevNight) rows.push(
    <div key="start" className="tj-stop bare"><span className="tj-n home"><Icon name={HOME} size={15} stroke={2.2} /></span><span className="grow"><b>Départ de {prevNight.title}</b>{prevNight.address && <span className="tj-meta">{prevNight.address.split(',')[0]}</span>}</span></div>,
  );
  for (const e of entries) {
    const m = e.at ? momentOfTime(e.at) : e.type === 'item' && e.x.moment ? e.x.moment : momentOfTime(e.sort);
    if (m !== lastMoment) { rows.push(<span key={'m' + e.key} className="tj-moment">{MOMENT_LABEL[m]}</span>); lastMoment = m; }
    if (e.place && prevPlace) rows.push(<Leg key={'l' + e.key} a={prevPlace} b={e.place} />);
    if (e.place) prevPlace = e.place;
    if (e.type === 'item') {
      const k = itemKindOf(e.x.kind);
      rows.push(
        <div key={e.key} className={'tj-stop' + (e.idea ? ' idea' : '')}>
          <button className="tj-main" onClick={() => setSheet({ item: e.x })} aria-label={`${e.idea ? 'Idée' : k.label} : ${e.title}`}>
            <span className={'tj-n' + (e.idea ? ' idea' : '')}>{e.n || <Icon name={k.icon} size={14} />}</span>
            <span className="grow" style={{ minWidth: 0 }}>
              <b className="tj-title">{e.title}{e.idea && <span className="plan-idea-tag">idée</span>}</b>
              <span className="tj-meta">{[e.idea ? 'peut-être' : k.label.toLowerCase(), e.x.place && e.x.place.split(',')[0], e.x.amount != null && (e.idea ? `~${eur(e.x.amount)}` : eur(e.x.amount))].filter(Boolean).join(' · ')}</span>
            </span>
            {!e.idea && e.at && <span className="tj-time">{e.at}</span>}
          </button>
          {e.idea && <button className="tj-keep" onClick={() => { haptic(); update('trip_items', e.x.id, { status: 'prevu' }); }}>Garder</button>}
        </div>,
      );
    } else if (e.type === 'ride') {
      rows.push(
        <button key={e.key} className="tj-stop tj-main solid" onClick={() => onBooking(e.r.id)}>
          <span className="tj-n ride"><Icon name={TRANSPORTS.find((x) => x.id === e.r.mode)?.d || 'plane'} size={15} /></span>
          <span className="grow" style={{ minWidth: 0 }}><b className="tj-title">{e.title}</b><span className="tj-meta">{e.r.meta}</span></span>
          <span className="tj-time">{e.at}</span>
        </button>,
      );
    } else {
      rows.push(
        <a key={e.key} className="tj-stop tj-main solid" href={href('/evenement/' + e.e.id)}>
          <span className="tj-n">{e.n || <Icon name="M5.5 5h13a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2V7a2 2 0 0 1 2-2zM3.5 10h17" size={14} />}</span>
          <span className="grow" style={{ minWidth: 0 }}><b className="tj-title">{e.title}</b><span className="tj-meta">{[transportSummary(e.e), e.e.location?.split(',')[0]].filter(Boolean).join(' · ') || 'événement'}</span></span>
          <span className="tj-time">{e.at || 'Journée'}</span>
        </a>,
      );
    }
  }
  if (night) rows.push(
    <div key="night" className="tj-stop bare"><span className="tj-n night"><Icon name={MOON} size={15} stroke={2.2} /></span><span className="grow"><b>Nuit à {night.title}</b><span className="tj-meta">nuit {idx + 1} sur {Math.max(1, t.days.length - 1)}</span></span></div>,
  );

  return (
    <section className="tj-layout">
      <aside className="tj-aside">
        <span className="caps">Le séjour</span>
        <div className="tj-daylist">
          {t.days.map((d) => (
            <button key={d} className="tj-dayrow" aria-current={d === day} onClick={() => setDay(d)} onDragOver={allow} onDrop={dropOn(d)}>
              <b>{dayShort(d).split(' ')[0]}</b><span className="grow ellipsis">{dayTitle(trip, t, d)}</span><span className="muted small">{dayEntries(t, d, { ideas: false }).length}</span>
            </button>
          ))}
        </div>
        {t.unplaced.length > 0 && <>
          <span className="caps" style={{ marginTop: 10 }}>Idées à placer · {t.unplaced.length}</span>
          <div className="stack" style={{ gap: 6 }}>
            {t.unplaced.map((x) => (
              <button key={x.id} className="tj-drag" draggable onDragStart={(ev) => { ev.dataTransfer.setData('text/ratio-idea', x.id); ev.dataTransfer.effectAllowed = 'move'; }} onClick={() => setSheet({ item: x })}>
                <Icon name="M9 5h.01M9 12h.01M9 19h.01M15 5h.01M15 12h.01M15 19h.01" size={15} /><span className="grow ellipsis">{x.title}</span>{x.amount != null && <span className="muted small">{eur(x.amount)}</span>}
              </button>
            ))}
          </div>
          <span className="muted small">Glisse une idée sur un jour pour la placer.</span>
        </>}
      </aside>

      <div className="tj-main-col">
        <div className="tj-chips" role="tablist" aria-label="Jour">
          {t.days.map((d) => {
            const x = parseYmd(d);
            return <button key={d} role="tab" aria-selected={d === day} className={dayEntries(t, d, { ideas: false }).length ? '' : 'empty'} onClick={() => setDay(d)}>
              <span>{dayShort(d).split(' ')[0]}</span><b>{x.getDate()}</b>
            </button>;
          })}
        </div>
        <div>
          <h2 className="tj-h">{cap(longDay(parseYmd(day)).split(' ')[0])} · {dayTitle(trip, t, day)}</h2>
          <span className="muted small">{[`${stops} étape${stops > 1 ? 's' : ''}`, ideasN && `${ideasN} idée${ideasN > 1 ? 's' : ''}`, cost && eur(cost)].filter(Boolean).join(' · ')}{trip.dates_tbd ? ' · dates à fixer' : ''}</span>
        </div>
        {points.length > 0 && <div className="tj-map-mobile"><TripMap points={points} onPick={open} label={`Carte du ${longDay(parseYmd(day))}`} /></div>}
        <div className="tj-list">
          {rows}
          {!entries.length && <p className="empty" style={{ margin: 0 }}>Rien de prévu ce jour-là. Ajoute une étape ou pioche dans tes idées.</p>}
        </div>
        <div className="mp-actions">
          <button className="btn grow" onClick={() => onTab('idees')}>Piocher une idée</button>
          <button className="btn primary grow" onClick={() => setAdding(true)}><Icon name="plus" size={18} stroke={2.4} />Ajouter</button>
        </div>
      </div>

      <div className="tj-map-col">
        <TripMap points={points} onPick={open} label={`Carte du ${longDay(parseYmd(day))}`} />
      </div>

      {adding && <AddChooser trip={trip} day={day} onClose={() => setAdding(false)}
        onPick={(p) => { setAdding(false); if (p.trajet) onNewTrajet(day); else setSheet({ preset: { ...p, day } }); }} />}
      {sheet && <ItemSheet key={sheet.item?.id || 'new'} trip={trip} item={sheet.item} preset={sheet.preset} onClose={() => setSheet(null)} />}
    </section>
  );
}
