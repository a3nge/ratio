/* Ratio — Outils d'autiste : bibliothèque des personnes (fiches, tailles) */
import { useState } from 'react';
import { useStore } from '../lib/store.js';
import { usePrefs } from '../lib/prefs.js';
import { href, go } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from '../components/ui.jsx';
import { fuzzyFilter } from '../lib/fuzzy.js';
import { v, RELATIONS, CARD_OPTIONS } from '../lib/people.js';
import { avatarUri, FACE_BOX, IMG_SIZE } from '../lib/avatars.js';
import { PersonCard, PersonFace, avatarStyleOf } from '../components/PeopleParts.jsx';
import { PersonWizard } from '../components/PersonWizard.jsx';
import { PeopleMap, PeopleStats } from '../components/PeopleViz.jsx';

const searchText = (p) => [p.name, ...CARD_OPTIONS.map((o) => o.get(p)), v(p, 'ville'), v(p, 'metier')].filter(Boolean).join(' ');

/* ---------- Comparaison des tailles ---------- */
function Silhouette({ p, x, H, base, style }) {
  const k = H * 0.78, X = (n) => n * k, Y = (n) => n * H;
  const shirt = p.avatar?.clothesColor || '#9A9AA2';
  const body = `M${X(-0.11)} ${Y(0.17)} Q${X(-0.135)} ${Y(0.17)} ${X(-0.13)} ${Y(0.21)} L${X(-0.14)} ${Y(0.47)} L${X(-0.105)} ${Y(0.47)} L${X(-0.098)} ${Y(0.27)} L${X(-0.09)} ${Y(0.52)} L${X(0.09)} ${Y(0.52)} L${X(0.098)} ${Y(0.27)} L${X(0.105)} ${Y(0.47)} L${X(0.14)} ${Y(0.47)} L${X(0.13)} ${Y(0.21)} Q${X(0.135)} ${Y(0.17)} ${X(0.11)} ${Y(0.17)} Q0 ${Y(0.14)} ${X(-0.11)} ${Y(0.17)}z`;
  const legs = `M${X(-0.09)} ${Y(0.5)} L${X(-0.085)} ${Y(1)} L${X(-0.02)} ${Y(1)} L${X(-0.004)} ${Y(0.58)} L${X(0.004)} ${Y(0.58)} L${X(0.02)} ${Y(1)} L${X(0.085)} ${Y(1)} L${X(0.09)} ${Y(0.5)}z`;
  const r = 0.062 * H;
  const photo = p.use_photo && p.photo;
  const S = IMG_SIZE[style] || 280;
  return (
    <g transform={`translate(${x},${base - H})`}>
      <path d={legs} fill="#3A3A44" /><path d={body} fill={shirt} />
      {photo ? <>
        <clipPath id={'cl' + p.id}><circle cx="0" cy={r * 1.05} r={r * 1.15} /></clipPath>
        <image href={p.photo} x={-r * 1.15} y={r * 1.05 - r * 1.15} width={r * 2.3} height={r * 2.3} clipPath={`url(#cl${p.id})`} preserveAspectRatio="xMidYMid slice" />
      </> : (
        <svg x={-r * 1.6} y={-r * 0.55} width={r * 3.2} height={r * 3.2} viewBox={FACE_BOX[style] || FACE_BOX.avataaars}><image href={avatarUri({ ...p, use_photo: false }, style)} width={S} height={S} /></svg>
      )}
      <text x="0" y={H + 18} textAnchor="middle" fontSize="12" fontWeight="800" fill="currentColor">{p.name}</text>
      <text x="0" y={H + 33} textAnchor="middle" fontSize="11" fill="var(--muted)">{v(p, 'taille')} cm</text>
    </g>
  );
}
function Sizes({ people }) {
  const prefs = usePrefs();
  const style = avatarStyleOf(prefs);
  const measured = people.filter((p) => Number(v(p, 'taille')) > 30);
  const [picked, setPicked] = useState(() => measured.slice(0, 6).map((p) => p.id));
  const shown = measured.filter((p) => picked.includes(p.id)).sort((a, b) => Number(v(b, 'taille')) - Number(v(a, 'taille')));
  const max = Math.max(200, ...shown.map((p) => Number(v(p, 'taille'))));
  const base = 330, sc = 300 / max, gap = 66, w = Math.max(340, 40 + shown.length * gap);
  if (!measured.length) return <p className="muted">Ajoute la taille (section Corps) d’au moins une personne pour la comparer.</p>;
  return (
    <section className="stack" style={{ gap: 12 }}>
      <div className="pp-sizes">
        <svg viewBox={`0 0 ${w} 372`} width={w} height="372" role="img" aria-label={'Tailles : ' + shown.map((p) => `${p.name} ${v(p, 'taille')} cm`).join(', ')}>
          {[50, 100, 150, 200].filter((c) => c <= max).map((c) => <g key={c}><line x1="26" x2={w} y1={base - c * sc} y2={base - c * sc} stroke="var(--line)" /><text x="0" y={base - c * sc + 4} fontSize="10" fill="var(--muted)">{c}</text></g>)}
          <line x1="26" x2={w} y1={base} y2={base} stroke="var(--faint)" />
          {shown.map((p, i) => <Silhouette key={p.id} p={p} x={60 + i * gap} H={Number(v(p, 'taille')) * sc} base={base} style={style} />)}
        </svg>
      </div>
      <span className="q-lab">Qui comparer ?</span>
      <div className="pp-pick">
        {measured.map((p) => <button key={p.id} type="button" aria-pressed={picked.includes(p.id)} className={picked.includes(p.id) ? 'on' : ''} onClick={() => { haptic(); setPicked((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x, p.id])); }}><PersonFace person={p} size={40} /><small>{p.name}</small></button>)}
      </div>
    </section>
  );
}

export default function People({ query }) {
  const people = useStore((s) => s.people);
  const [q, setQ] = useState('');
  const [rel, setRel] = useState(null);
  const [wizard, setWizard] = useState(false);
  const view = ['tailles', 'carte', 'stats'].includes(query?.vue) ? query.vue : 'fiches';
  const setView = (x) => go('/outils/personnes' + (x === 'fiches' ? '' : '?vue=' + x), { replace: true });
  const others = people.filter((p) => !p.is_me);
  const me = people.find((p) => p.is_me);
  const rels = RELATIONS.filter((r) => others.some((p) => v(p, 'relation') === r));
  const filtered = fuzzyFilter(others.filter((p) => !rel || v(p, 'relation') === rel), q, searchText).sort((a, b) => (q ? 0 : a.name.localeCompare(b.name, 'fr')));
  return (
    <main className="screen" style={{ gap: 14 }}>
      <nav className="crumb" aria-label="Chemin"><a href={href('/outils')}><Icon name="left" size={18} />Outils d’autiste</a></nav>
      <h1 style={{ fontSize: 32 }}>Personnes</h1>
      <div className="segmented light" role="tablist" aria-label="Affichage">
        <button type="button" role="tab" aria-selected={view === 'fiches'} onClick={() => setView('fiches')}>Fiches</button>
        <button type="button" role="tab" aria-selected={view === 'carte'} onClick={() => setView('carte')}>Carte</button>
        <button type="button" role="tab" aria-selected={view === 'tailles'} onClick={() => setView('tailles')}>Tailles</button>
        <button type="button" role="tab" aria-selected={view === 'stats'} onClick={() => setView('stats')}>Stats</button>
      </div>
      {view === 'tailles' ? <Sizes people={people} /> : view === 'carte' ? <PeopleMap /> : view === 'stats' ? <PeopleStats /> : <>
        {others.length > 3 && (
          <label className="lg-search"><Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
            <input className="input big-input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher : nom, type, ville…" aria-label="Chercher une personne" /></label>
        )}
        {rels.length > 1 && (
          <div className="ag-tools" role="tablist" aria-label="Relation">
            <button type="button" role="tab" aria-selected={!rel} className={'ag-chip' + (!rel ? ' on' : '')} onClick={() => setRel(null)}>Tous · {others.length}</button>
            {rels.map((r) => <button key={r} type="button" role="tab" aria-selected={rel === r} className={'ag-chip' + (rel === r ? ' on' : '')} onClick={() => setRel(r)}>{r}</button>)}
          </div>
        )}
        <div className="pp-grid">
          {filtered.map((p) => <PersonCard key={p.id} person={p} onClick={() => go('/personne/' + p.id)} />)}
        </div>
        {!others.length && (
          <button className="empty list-empty" onClick={() => setWizard(true)}>
            <span className="add-circle" style={{ background: 'var(--pink)', color: 'var(--on-pink)' }}><Icon name="plus" size={22} stroke={2.2} /></span>
            Ajoute les personnes que tu connais
          </button>
        )}
        {others.length > 0 && !filtered.length && <p className="muted">Personne ne correspond.</p>}
        {me && <a className="ag-chip" style={{ alignSelf: 'flex-start' }} href={href('/personne/' + me.id)}><PersonFace person={me} size={22} />Ma fiche</a>}
        <button className="q-fab" onClick={() => { haptic(); setWizard(true); }}><Icon name="plus" size={20} stroke={2.4} />Personne</button>
      </>}
      {wizard && <PersonWizard onClose={() => setWizard(false)} onCreated={(p) => go('/personne/' + p.id)} />}
    </main>
  );
}
