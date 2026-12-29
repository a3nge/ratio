/* Ratio — Outils d'autiste : carte relationnelle (groupes, ponts, tensions) et statistiques */
import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { go } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from './ui.jsx';
import Sheet from './Sheet.jsx';
import { Foot } from './Quick.jsx';
import { buildGraph, groupsOf, layout, insights } from '../lib/graph.js';
import { LINK_KINDS, linkKind, v, val, ageOf, daysToBirthday, useFields, SOURCES, RELATIONS, isEmpty } from '../lib/people.js';
import { MBTI_TYPES, stackOf, FN_COLORS, ENNEA } from '../lib/typology.js';
import { PersonFace, useSecrets } from './PeopleParts.jsx';
import { VALUES, OPPRESSIONS, DISORDERS, SCHEMAS, RELATION_TRAITS } from '../lib/peopleLists.js';
import { IDEOLOGIES, closestIdeologies } from '../lib/ideology.js';

/* ---------- Carte ---------- */
function GroupNameSheet({ group, onClose }) {
  const prefs = usePrefs();
  const [name, setName] = useState(group.name.startsWith('Groupe ') ? '' : group.name);
  return (
    <Sheet title="Nom du groupe" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); setPrefs({ peopleGroups: { ...(prefs.peopleGroups || {}), [group.key]: name.trim() || undefined } }); onClose(); }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Nom du groupe</b><span /></div>
        <label className="q-lab" htmlFor="pg-n">Nom</label>
        <input id="pg-n" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Lycée, Escalade, Famille…" autoFocus />
        <Foot label="Enregistrer" />
      </form>
    </Sheet>
  );
}
export function PeopleMap() {
  const people = useStore((s) => s.people);
  const links = useStore((s) => s.people_links);
  const prefs = usePrefs();
  const [filter, setFilter] = useState('all');
  const [sel, setSel] = useState(null);
  const [rename, setRename] = useState(null);
  const [hl, setHl] = useState(null);
  const { nodes, edges, meId } = useMemo(() => buildGraph(people, links), [people, links]);
  const groups = useMemo(() => groupsOf(nodes, edges, meId, prefs.peopleGroups || {}), [nodes, edges, meId, prefs.peopleGroups]);
  const W = 340, Hh = Math.max(320, Math.min(520, 160 + nodes.length * 9));
  const pos = useMemo(() => layout(nodes, edges, groups, meId, W, Hh), [nodes, edges, groups, meId, Hh]);
  const facts = useMemo(() => insights(nodes, edges, groups, meId), [nodes, edges, groups, meId]);
  const gOf = new Map(); groups.forEach((g) => g.members.forEach((id) => gOf.set(id, g)));
  const shown = edges.filter((e) => (filter === 'all' ? true : filter === 'nome' ? !e.me && e.a !== meId && e.b !== meId : e.kind === filter));
  const visibleNodes = filter === 'nome' ? nodes.filter((n) => n.id !== meId) : nodes;
  const big = nodes.length > 30;
  if (people.filter((p) => !p.is_me).length < 2) return <p className="muted">Ajoute au moins deux personnes et leurs liens (section Social de chaque fiche) pour voir la carte.</p>;
  const hulls = groups.map((g) => {
    const pts = g.members.map((id) => pos.get(id)).filter(Boolean);
    const cx = pts.reduce((s, p) => s + p[0], 0) / pts.length, cy = pts.reduce((s, p) => s + p[1], 0) / pts.length;
    const r = Math.max(26, ...pts.map((p) => Math.hypot(p[0] - cx, p[1] - cy))) + 16;
    return { g, cx, cy, r };
  });
  const selNode = sel && nodes.find((n) => n.id === sel);
  return (
    <section className="stack" style={{ gap: 12 }}>
      <div className="ag-tools" role="tablist" aria-label="Liens affichés">
        {[['all', 'Tous les liens'], ['ami', 'Amitié'], ['famille', 'Famille'], ['couple', 'Couple'], ['travail', 'Travail'], ['tension', 'Tensions'], ['nome', 'Sans moi']].map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={filter === k} className={'ag-chip' + (filter === k ? ' on' : '')} onClick={() => setFilter(k)}>{l}</button>)}
      </div>
      <div className="pp-map">
        <svg viewBox={`0 0 ${W} ${Hh}`} width="100%" role="img" aria-label={`Carte relationnelle : ${groups.length} groupes, ${nodes.length} personnes`}>
          {hulls.map(({ g, cx, cy, r }) => (
            <g key={g.key} onClick={() => setRename(g)} style={{ cursor: 'pointer' }}>
              <circle cx={cx} cy={cy} r={r} fill={g.color} opacity=".1" />
              <circle cx={cx} cy={cy} r={r} fill="none" stroke={g.color} strokeOpacity=".4" strokeDasharray="3 5" />
              <text x={cx} y={Math.max(11, cy - r - 4)} textAnchor="middle" fontSize="11" fontWeight="800" fill={g.color}>{g.name} · {g.members.length}</text>
            </g>
          ))}
          {shown.map((e) => {
            const a = pos.get(e.a), b = pos.get(e.b); if (!a || !b) return null;
            const k = linkKind(e.kind);
            const lit = hl ? hl.includes(e.a) && hl.includes(e.b) : sel ? e.a === sel || e.b === sel : true;
            return <line key={e.id} x1={a[0]} y1={a[1]} x2={b[0]} y2={b[1]} stroke={e.me ? 'var(--muted)' : k.color} strokeWidth={e.me ? 1 : 0.8 + e.w * 0.7} strokeDasharray={e.kind === 'tension' ? '4 4' : undefined} opacity={lit ? (e.me ? 0.35 : 0.8) : 0.08} />;
          })}
          {visibleNodes.map((n) => {
            const p = pos.get(n.id); if (!p) return null;
            const g = gOf.get(n.id);
            const r = n.id === meId ? 13 : 9;
            const dim = (hl && !hl.includes(n.id)) || (sel && sel !== n.id && !edges.some((e) => (e.a === sel && e.b === n.id) || (e.b === sel && e.a === n.id)));
            return (
              <g key={n.id} transform={`translate(${p[0]},${p[1]})`} opacity={dim ? 0.25 : 1} onClick={() => { haptic(); setSel(sel === n.id ? null : n.id); setHl(null); }} style={{ cursor: 'pointer' }}>
                <circle r="20" fill="transparent" />
                <circle r={r} fill={n.id === meId ? 'var(--text)' : g?.color || '#A8A29E'} stroke="var(--bg)" strokeWidth="2" />
                {n.id === meId && <text y="3.5" textAnchor="middle" fontSize="8.5" fontWeight="900" fill="var(--bg)">Moi</text>}
                {(!big || sel === n.id) && n.id !== meId && <text y={r + 11} textAnchor="middle" fontSize="9.5" fontWeight="700" fill="currentColor">{n.p.name}</text>}
              </g>
            );
          })}
        </svg>
      </div>
      {selNode && !selNode.virtual && (
        <button type="button" className="pp-tool" style={{ minHeight: 64 }} onClick={() => go('/personne/' + selNode.id)}>
          <PersonFace person={selNode.p} size={40} />
          <span className="grow"><b>{selNode.p.name}</b><small>{gOf.get(sel)?.name || 'Sans groupe'} · {edges.filter((e) => e.a === sel || e.b === sel).length} liens · Ouvrir la fiche</small></span>
          <Icon name="right" size={16} />
        </button>
      )}
      <div className="row" style={{ gap: 12, flexWrap: 'wrap', fontSize: 12.5, color: 'var(--muted)' }}>
        {LINK_KINDS.filter((k) => edges.some((e) => e.kind === k.id)).map((k) => <span key={k.id} className="row" style={{ gap: 5 }}><i style={{ width: 16, height: 0, borderTop: `3px ${k.id === 'tension' ? 'dashed' : 'solid'} ${k.color}`, display: 'inline-block' }} />{k.label}</span>)}
      </div>
      {facts.length > 0 && (
        <div className="card-rows">
          {facts.map((f, i) => (
            <button key={i} type="button" className="pp-fact" aria-pressed={hl === f.hl} onClick={() => { setHl(hl === f.hl ? null : f.hl || null); setSel(null); }}>
              <b>{f.t}</b><small>{f.s}</small>
            </button>
          ))}
        </div>
      )}
      <p className="muted small" style={{ margin: 0 }}>Touche un point pour voir ses liens, un groupe pour le renommer, une phrase pour l’éclairer sur la carte.</p>
      {rename && <GroupNameSheet group={rename} onClose={() => setRename(null)} />}
    </section>
  );
}

/* ---------- Statistiques ---------- */
function Bars({ rows, color = 'var(--pink)', unit = '' }) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="pp-bars">
      {rows.map((r) => (
        <div key={r.label} className="pp-bar"><span className="pp-bar-l">{r.label}</span><span className="pp-bar-t"><i style={{ width: `${(r.n / max) * 100}%`, background: r.color || color }} /></span><b>{r.n}{unit}</b></div>
      ))}
    </div>
  );
}
export function PeopleStats() {
  const people = useStore((s) => s.people);
  const fields = useFields();
  const others = people.filter((p) => !p.is_me);
  const secrets = useSecrets(others);
  if (!others.length) return <p className="muted">Ajoute des personnes pour voir les statistiques.</p>;
  const countIn = (list, get) => list.map((x) => ({ label: x.label, n: others.filter((p) => (get(p) || []).includes(x.id)).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  const arr = (x) => (Array.isArray(x) ? x : []);
  const valuesRows = countIn(VALUES, (p) => arr(v(p, 'politique'))).slice(0, 10);
  const causesRows = countIn(OPPRESSIONS, (p) => arr(v(p, 'causes')));
  const ideoRows = countIn(IDEOLOGIES, (p) => { const t = closestIdeologies(arr(v(p, 'politique')), arr(v(p, 'causes')))[0]; return t ? [t.ideology.id] : []; });
  const traitsRows = countIn(RELATION_TRAITS, (p) => arr(v(p, 'relation_note'))).slice(0, 10);
  const disordersRows = countIn(DISORDERS, (p) => arr(secrets[p.id]?.troubles?.v)).slice(0, 10);
  const centralRows = countIn(SCHEMAS, (p) => [secrets[p.id]?.schemas?.v?.central].filter(Boolean));
  const anySchemaRows = countIn(SCHEMAS, (p) => { const x = secrets[p.id]?.schemas?.v; return x ? [x.central, ...(x.secondary || [])] : []; }).slice(0, 8);
  const ages = others.map((p) => ageOf(v(p, 'naissance'))).filter((a) => a != null);
  const decades = [...new Set(ages.map((a) => Math.floor(a / 10) * 10))].sort((a, b) => a - b).map((d) => ({ label: `${d}–${d + 9} ans`, n: ages.filter((a) => Math.floor(a / 10) * 10 === d).length }));
  const types = MBTI_TYPES.map((t) => ({ label: t, n: others.filter((p) => v(p, 'mbti') === t).length })).filter((r) => r.n).sort((a, b) => b.n - a.n);
  const doms = ['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'].map((f) => ({ label: f + ' dom', n: others.filter((p) => stackOf(v(p, 'mbti'))[0] === f).length, color: FN_COLORS[f] })).filter((r) => r.n);
  const ennea = [1, 2, 3, 4, 5, 6, 7, 8, 9].map((t) => ({ label: `${t} · ${ENNEA[t].name.replace(/^L[’e] ?/, '')}`, n: others.filter((p) => v(p, 'ennea')?.type === t).length })).filter((r) => r.n);
  const rels = RELATIONS.map((r) => ({ label: r, n: others.filter((p) => v(p, 'relation') === r).length })).filter((r) => r.n);
  const heights = others.map((p) => Number(v(p, 'taille'))).filter((x) => x > 30);
  const allVals = others.flatMap((p) => Object.values(p.data || {}));
  const srcRows = SOURCES.map((s) => ({ label: s.label, n: allVals.filter((x) => x?.src === s.id).length, color: s.color }));
  const srcTotal = allVals.length || 1;
  const fillable = fields.filter((f) => f.section !== 'sante' && !f.hidden);
  const completeness = others.map((p) => ({ p, pct: Math.round((fillable.filter((f) => !isEmpty(val(p, f.id)?.v) || val(p, f.id)?.hyp?.length).length / fillable.length) * 100) })).sort((a, b) => a.pct - b.pct);
  const bdays = others.map((p) => ({ p, d: daysToBirthday(v(p, 'naissance')) })).filter((x) => x.d != null).sort((a, b) => a.d - b.d).slice(0, 5);
  return (
    <section className="stack" style={{ gap: 18 }}>
      <div className="pp-kpis">
        <div><b>{others.length}</b><small>personnes</small></div>
        <div><b>{ages.length ? Math.round(ages.reduce((s, a) => s + a, 0) / ages.length) : '–'}</b><small>ans en moyenne</small></div>
        <div><b>{heights.length ? Math.round(heights.reduce((s, a) => s + a, 0) / heights.length) : '–'}</b><small>cm en moyenne</small></div>
      </div>
      {bdays.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Prochains anniversaires</span><div className="card-rows">{bdays.map(({ p, d }) => <button key={p.id} type="button" className="item-row pp-row-btn" style={{ minHeight: 52 }} onClick={() => go('/personne/' + p.id)}><PersonFace person={p} size={32} /><span className="grow">{p.name}</span><span className="muted small">{d === 0 ? 'aujourd’hui' : `dans ${d} j`}</span></button>)}</div></div>}
      <div className="stack" style={{ gap: 6 }}><span className="q-lab">Ce que tu sais vraiment</span><Bars rows={srcRows.map((r) => ({ ...r, n: Math.round((r.n / srcTotal) * 100) }))} unit=" %" /><p className="muted small" style={{ margin: 0 }}>Part des informations dites, observées ou supposées.</p></div>
      {rels.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Relations</span><Bars rows={rels} /></div>}
      {types.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Types MBTI tranchés</span><Bars rows={types} color="#C9A2F0" /></div>}
      {doms.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Fonctions dominantes</span><Bars rows={doms} /></div>}
      {ennea.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Ennéagramme</span><Bars rows={ennea} color="#F5C451" /></div>}
      {decades.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Âges</span><Bars rows={decades} color="#7EC4EE" /></div>}
      {valuesRows.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Valeurs les plus présentes</span><Bars rows={valuesRows} color="#7FD1B2" /></div>}
      {ideoRows.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Courants de pensée les plus proches</span><Bars rows={ideoRows} color="#7FD1B2" /></div>}
      {causesRows.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Luttes actives</span><Bars rows={causesRows} color="#F08A75" /></div>}
      {traitsRows.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Tes relations</span><Bars rows={traitsRows} color="#E8C9A0" /></div>}
      {(disordersRows.length > 0 || anySchemaRows.length > 0) && <p className="muted small" style={{ margin: '4px 0 -10px', display: 'flex', gap: 6, alignItems: 'center' }}>Santé : déchiffrée sur ton téléphone pour ces statistiques.</p>}
      {disordersRows.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Troubles et neurodivergences</span><Bars rows={disordersRows} color="#A99BE8" /></div>}
      {centralRows.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Schémas centraux</span><Bars rows={centralRows} color="#C9A2F0" /></div>}
      {anySchemaRows.length > 0 && <div className="stack" style={{ gap: 6 }}><span className="q-lab">Schémas (centraux et secondaires)</span><Bars rows={anySchemaRows} color="#C9A2F0" /></div>}
      <div className="stack" style={{ gap: 6 }}><span className="q-lab">Fiches à compléter</span><div className="card-rows">{completeness.slice(0, 5).map(({ p, pct }) => <button key={p.id} type="button" className="item-row pp-row-btn" style={{ minHeight: 52 }} onClick={() => go('/personne/' + p.id)}><PersonFace person={p} size={32} /><span className="grow">{p.name}</span><span className="muted small">{pct} % rempli</span></button>)}</div></div>
    </section>
  );
}
