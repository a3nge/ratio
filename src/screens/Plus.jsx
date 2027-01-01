// Ratio — « Plus » : toutes les rubriques en un coup d'œil (icône en verre + où elles en sont), et la recherche partout.
import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.js';
import { usePrefs } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { ymd } from '../lib/dates.js';
import { fuzzyScore } from '../lib/fuzzy.js';
import { isPlannedOn, stepsOn, progress } from '../lib/routines.js';
import GlassIcon from '../components/GlassIcon.jsx';
import { Icon } from '../components/ui.jsx';
import { GLYPH } from '../lib/glyphs.js';

const plural = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`;

export default function Plus() {
  const prefs = usePrefs();
  const s = useStore((x) => x);
  const [q, setQ] = useState('');
  const today = ymd(new Date());
  const doneLists = new Set((s.lists || []).filter((l) => l.kind === 'courses').map((l) => l.id));
  const courses = (s.list_items || []).filter((i) => doneLists.has(i.list_id) && !i.done).length;
  const tasks = (s.day_tasks || []).filter((t) => t.date === today);
  const diner = (s.meals || []).find((m) => m.date === today && m.slot === 'diner');
  const routinesToday = (s.routines || []).filter((r) => isPlannedOn(r) && stepsOn(r).length);
  const rDone = routinesToday.filter((r) => progress(r, (s.routine_logs || []).find((l) => l.routine_id === r.id && l.date === today)).complete).length;
  const nextTrip = (s.trips || []).filter((t) => t.start_date && t.start_date >= today).sort((a, b) => a.start_date.localeCompare(b.start_date))[0];
  const groups = (s.split_groups || []).length;
  const rub = [
    { id: 'journee', to: '/journee', label: 'Journée', sub: tasks.length ? `${plural(tasks.filter((t) => !t.done).length, 'activité')} à venir` : 'Organise ta journée' },
    { id: 'agenda', to: '/agenda', label: 'Agenda', sub: 'Jour, semaine, mois' },
    { id: 'listes', to: '/listes', label: 'Listes', sub: courses ? `${plural(courses, 'article')} à acheter` : `${plural((s.lists || []).length, 'liste')}` },
    { id: 'voyages', to: '/voyages', label: 'Voyages', sub: nextTrip ? nextTrip.name : 'Prépare le prochain' },
    { id: 'comptes', to: '/comptes', label: 'Comptes', sub: (s.bank_accounts || []).length ? plural(s.bank_accounts.length, 'compte') : 'Relie ta banque' },
    { id: 'menus', to: '/menus', label: 'Menus', sub: diner ? `ce soir : ${diner.title || diner.name || 'prévu'}` : 'La semaine de repas' },
    { id: 'routines', to: '/routines', label: 'Routines', sub: routinesToday.length ? `${rDone} / ${routinesToday.length} aujourd’hui` : 'Soins et habitudes' },
    { id: 'menage', to: '/menage', label: 'Ménage', sub: 'Pièces et tâches du foyer' },
    { id: 'partage', to: '/partage', label: 'Partage', sub: groups ? plural(groups, 'groupe') : 'Dépenses à plusieurs' },
  ];

  // Recherche partout, tolérante aux fautes de frappe
  const results = useMemo(() => {
    const t = q.trim();
    if (t.length < 2) return [];
    const pool = [
      ...rub.map((r) => ({ k: 'Rubrique', label: r.label, to: r.to, kind: r.id })),
      ...(s.lists || []).map((l) => ({ k: 'Liste', label: l.name, to: '/liste/' + l.id, kind: 'listes' })),
      ...(s.list_items || []).filter((i) => !i.parent_id).map((i) => ({ k: (s.lists || []).find((l) => l.id === i.list_id)?.name || 'Élément', label: i.text, to: '/element/' + i.id, kind: 'taches' })),
      ...(s.events || []).map((e) => ({ k: 'Agenda', label: e.title, to: '/evenement/' + e.id, kind: 'agenda' })),
      ...(s.trips || []).map((tr) => ({ k: 'Voyage', label: tr.name, to: '/voyage/' + tr.id, kind: 'voyages' })),
      ...(s.routines || []).map((r) => ({ k: 'Routine', label: r.name, to: '/routine/' + r.id, kind: 'routines' })),
    ].filter((x) => x.label);
    return pool.map((x) => ({ ...x, sc: fuzzyScore(t, x.label) })).filter((x) => x.sc < Infinity).sort((a, b) => a.sc - b.sc).slice(0, 14);
  }, [q, s]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <main className="screen plus-screen" style={{ gap: 16 }}>
      <header className="between">
        <h1>Tout Ratio</h1>
        <a className="icon-btn settings-btn" href={href('/reglages')} aria-label="Réglages" title="Réglages"><Icon name="gear" size={20} /></a>
      </header>
      <label className="glass-search">
        <Icon name={GLYPH.recherche} size={18} />
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher partout : une liste, un événement…" aria-label="Chercher partout" enterKeyHint="search" />
        {q && <button type="button" className="gs-x" aria-label="Effacer la recherche" onClick={() => setQ('')}><Icon name="close" size={16} /></button>}
      </label>
      {q.trim().length >= 2 ? (
        <div className="card-rows plus-results">
          {results.map((r, i) => (
            <a key={i} className="item-row" href={href(r.to)}>
              <GlassIcon kind={r.kind} size={34} />
              <span className="grow" style={{ minWidth: 0 }}><b className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{r.label}</b><span className="muted small">{r.k}</span></span>
              <Icon name="right" size={16} />
            </a>
          ))}
          {!results.length && <p className="muted small" style={{ margin: 0, padding: 14 }}>Rien trouvé pour « {q.trim()} ».</p>}
        </div>
      ) : (
        <>
          <div className="plus-grid">
            {rub.map((r) => (
              <a key={r.id} className="plus-tile" href={href(r.to)}>
                <GlassIcon kind={r.id} size={44} />
                <b>{r.label}</b>
                <span className="ellipsis">{r.sub}</span>
              </a>
            ))}
          </div>
          <div className="card-rows">
            <a className="item-row" href={href('/outils')}><GlassIcon kind="outils" size={34} /><span className="grow"><b style={{ display: 'block', fontWeight: 600 }}>Outils d’autiste</b><span className="muted small">Protégé par ton code</span></span><Icon name="right" size={16} /></a>
            <a className="item-row" href={href('/reglages')}><GlassIcon kind="reglages" size={34} /><span className="grow"><b style={{ display: 'block', fontWeight: 600 }}>Réglages</b><span className="muted small">Profil, apparence, rubriques</span></span><Icon name="right" size={16} /></a>
            <a className="item-row" href={href('/reglages/onglets')}><GlassIcon kind="plus" size={34} /><span className="grow"><b style={{ display: 'block', fontWeight: 600 }}>Choisir les onglets de la barre</b><span className="muted small">{prefs.tabs?.length ? 'Personnalisée' : 'Accueil, Agenda, Listes, Voyages'}</span></span><Icon name="right" size={16} /></a>
          </div>
        </>
      )}
    </main>
  );
}
