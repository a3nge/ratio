// Ratio — barre du bas (mobile) : une capsule de verre qui flotte au-dessus du contenu,
// avec 4 onglets au choix + « Plus », un bouton « + » à part pour créer, et au-dessus un bandeau
// qui suit ce qui compte maintenant (activité en cours, prochain rendez-vous).
import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../lib/store.js';
import { usePrefs } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { TabIcon, chosenTabs } from './ui.jsx';
import { GLYPH } from '../lib/glyphs.js';
import { timing, ymdLocal, durLabel, toMin, nowMin } from '../lib/day.js';
import { makeLookup, eventsOnDay } from '../lib/events.js';
import { hhmm } from '../lib/dates.js';

import { openCreer } from '../lib/creer.js';
export { openCreer };

function useMinute() {
  const [, set] = useState(0);
  useEffect(() => { const id = setInterval(() => set((n) => n + 1), 30000); return () => clearInterval(id); }, []);
}

/** Ce qui compte maintenant : activité de la Journée en cours ou à venir, sinon le prochain événement du jour */
export function useNow() {
  useMinute();
  const dayTasks = useStore((s) => s.day_tasks);
  const events = useStore((s) => s.events);
  const categories = useStore((s) => s.categories);
  const calendars = useStore((s) => s.calendars);
  const trips = useStore((s) => s.trips);
  const lookup = useMemo(() => makeLookup(categories, calendars, trips), [categories, calendars, trips]);
  const now = new Date();
  const today = (dayTasks || []).filter((t) => t.date === ymdLocal(now) && t.start != null && !t.done);
  const live = today.find((t) => timing(t, t.date, now).state === 'current');
  const next = live ? null : today.filter((t) => timing(t, t.date, now).state === 'future').sort((a, b) => toMin(a.start) - toMin(b.start))[0];
  const t = live || next;
  if (t) {
    const tm = timing(t, t.date, now);
    return {
      kind: 'task', title: t.title, color: t.color, to: '/journee', live: !!live, progress: live ? tm.progress : 0,
      meta: live ? `encore ${durLabel(Math.round(tm.left))}` : `à ${t.start}`,
      badge: live ? `${Math.round(tm.progress * 100)} %` : `dans ${durLabel(Math.max(1, Math.round(toMin(t.start) - nowMin(now))))}`,
    };
  }
  const ev = eventsOnDay(events || [], now, lookup).timed.find((e) => new Date(e.starts_at) > now);
  if (ev) {
    const mins = Math.round((new Date(ev.starts_at) - now) / 60000);
    return { kind: 'event', title: ev.title, color: lookup.color(ev), to: '/evenement/' + ev.id + (ev.occurrence ? '?date=' + ev.occurrence : ''), meta: hhmm(new Date(ev.starts_at)), badge: `dans ${durLabel(Math.max(1, mins))}` };
  }
  return null;
}

export default function Dock({ parts, banked }) {
  const prefs = usePrefs();
  const now = useNow();
  const saved = (prefs?.tabs || []).length >= 2;
  const base = chosenTabs(prefs, banked);
  const order = saved ? base : ['accueil', 'agenda', 'listes', 'voyages'].map((id) => base.find((t) => t.id === id) || chosenTabs({ tabs: [{ id }, { id: 'accueil' }] }, banked)[0]);
  const tabs = order.filter((t) => t && t.id !== 'plus' && t.id !== 'reglages').slice(0, 4).map((t) => (t.customIcon ? t : { ...t, icon: t.glyph || t.icon }));
  const anyOn = tabs.some((t) => t.match(parts));
  const plusOn = parts[0] === 'plus' || !anyOn;
  return (
    <div className="dock">
      {now && parts[0] !== 'journee' && (
        <a className="dock-acc" href={href(now.to)} aria-label={`${now.live ? 'En cours' : 'Ensuite'} : ${now.title}, ${now.meta}`}>
          <span className="dock-acc-dot" style={{ background: now.color || 'var(--pink)' }} aria-hidden="true" />
          <span className="dock-acc-text"><b>{now.title}</b><span> · {now.meta}</span></span>
          <span className="dock-acc-badge">{now.badge}</span>
          {now.live && <span className="dock-acc-bar" style={{ width: `${Math.round(now.progress * 100)}%`, background: now.color || 'var(--pink)' }} aria-hidden="true" />}
        </a>
      )}
      <div className="dock-row">
        <nav className="dock-nav" aria-label="Navigation principale" style={{ '--n': tabs.length + 1 }}>
          {tabs.map((t) => {
            const on = t.match(parts);
            return (
              <a key={t.id} href={href(t.to)} className={on ? 'on' : ''} aria-current={on ? 'page' : undefined}>
                <TabIcon icon={t.icon} size={22} />{t.label}
              </a>
            );
          })}
          <a href={href('/plus')} className={plusOn ? 'on' : ''} aria-current={plusOn ? 'page' : undefined}>
            <TabIcon icon={GLYPH.plus} size={22} />Plus
          </a>
        </nav>
        <button type="button" className="dock-plus" aria-label="Créer" onClick={openCreer}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
        </button>
      </div>
    </div>
  );
}
