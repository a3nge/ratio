/* Ratio — Outils d'autiste : simulations de compatibilité, règles (intégrées et ajoutées par soi), observations */
import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { Icon, Toggle } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import { Foot } from '../components/Quick.jsx';
import { MODES, pairScore, groupScore, verdict, BUILTIN_RULES, CUSTOM_FIELDS, ruleStats } from '../lib/simulate.js';
import { MBTI_TYPES, ENNEA } from '../lib/typology.js';
import { RELATIONS, BASE_FIELDS, today, shortDate } from '../lib/people.js';
import { PersonFace, useSecrets } from '../components/PeopleParts.jsx';
import { VALUES, OPPRESSIONS } from '../lib/peopleLists.js';

const Banner = () => <p className="banner soft">Pour utiliser les Simulations, lance la migration 042_outils_trancher_simulations.sql dans Supabase.</p>;
const statText = (st) => (st ? `tes notes l’ont confirmée ${st.hit} fois, contredite ${st.miss} fois` : 'pas encore vérifiée par tes notes');
const useText = (n, total) => (!total ? 'aucun duo à analyser' : n ? `s’applique à ${n} duo${n > 1 ? 's' : ''} sur ${total}` : `ne s’applique à aucun de tes ${total} duos`);

function useCtx(sel = []) {
  const links = useStore((s) => s.people_links);
  const notes = useStore((s) => s.people_notes);
  const custom = useStore((s) => s.people_rules);
  const prefs = usePrefs();
  const secrets = useSecrets(sel);
  return useMemo(() => ({ links, notes, custom, secrets, disabled: prefs.simDisabled || [] }), [links, notes, custom, secrets, prefs.simDisabled]);
}

function Reason({ r }) {
  const s = r.pts > 0 ? '+' : r.pts < 0 ? '−' : '·';
  const c = r.pts > 0 ? '#9BD46A' : r.pts < 0 ? '#FF8C9A' : '#B4B4BA';
  return (
    <div className="pp-why"><span className="pp-why-s" style={{ '--c': c }} aria-label={r.pts > 0 ? 'Rapproche' : 'Éloigne'}>{s}</span><span><b>{r.title || (r.pts > 0 ? 'Rapproche' : 'Éloigne')}</b><small>{r.why}</small></span></div>
  );
}

function NoteSheet({ people, mode, reasons, onClose }) {
  const [verdictV, setVerdict] = useState(1);
  const [note, setNote] = useState('');
  const [at, setAt] = useState(today());
  function save(e) {
    e.preventDefault();
    insert('people_notes', { people: people.map((p) => p.id), mode, verdict: verdictV, note: note.trim() || null, at, rules: reasons.filter((r) => r.id !== 'obs' && Math.abs(r.pts) >= 1).map((r) => ({ id: r.id, sign: Math.sign(r.pts) })) });
    haptic('success'); toast('Observation notée : les règles concernées gagnent ou perdent en confiance.');
    onClose();
  }
  return (
    <Sheet title="Noter une observation" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Noter une observation</b><span /></div>
        <p className="muted small" style={{ margin: 0 }}>{people.map((p) => p.name).join(', ')} · {MODES.find((m) => m.id === mode)?.label}</p>
        <div className="segmented light" role="tablist" aria-label="Comment ça s’est passé">
          <button type="button" role="tab" aria-selected={verdictV === 1} onClick={() => setVerdict(1)}>Ça s’est bien passé</button>
          <button type="button" role="tab" aria-selected={verdictV === -1} onClick={() => setVerdict(-1)}>Ça a frotté</button>
        </div>
        <label className="q-lab" htmlFor="sn-n">Ce qui s’est passé</label>
        <textarea id="sn-n" className="input pp-area" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Au dîner, ils ont débattu toute la soirée…" />
        <label className="q-lab" htmlFor="sn-d">Date</label>
        <input id="sn-d" className="input" type="date" value={at} onChange={(e) => setAt(e.target.value)} />
        <Foot label="Noter l’observation" />
      </form>
    </Sheet>
  );
}

export function SimulationsScreen() {
  const ok = useStore((s) => s.peopleToolsAvailable);
  const people = useStore((s) => s.people);
  const [picked, setPicked] = useState(() => people.filter((p) => !p.is_me).slice(0, 2).map((p) => p.id));
  const ctx = useCtx(people.filter((p) => picked.includes(p.id)));
  const [mode, setMode] = useState('amitie');
  const [all, setAll] = useState(false);
  const [noting, setNoting] = useState(false);
  const sel = people.filter((p) => picked.includes(p.id));
  const group = sel.length > 2;
  const m = group ? 'groupe' : mode === 'groupe' ? 'amitie' : mode;
  const res = sel.length < 2 ? null : group ? groupScore(sel, ctx) : pairScore(sel[0], sel[1], m, ctx);
  const vd = res && verdict(res.score);
  const mine = sel.length >= 2 ? ctx.notes.filter((n) => sel.every((p) => n.people?.includes(p.id))) : [];
  return (
    <main className="screen" style={{ gap: 14 }}>
      <nav className="crumb" aria-label="Chemin"><a href={href('/outils')}><Icon name="left" size={18} />Outils d’autiste</a></nav>
      <div className="between"><h1 style={{ fontSize: 32 }}>Simulations</h1><a className="ag-chip" href={href('/outils/regles')}>Règles</a></div>
      {!ok ? <Banner /> : <>
        <span className="q-lab">Qui ? (2 ou plus)</span>
        <div className="pp-pick">
          {people.map((p) => <button key={p.id} type="button" aria-pressed={picked.includes(p.id)} className={picked.includes(p.id) ? 'on' : ''} onClick={() => { haptic(); setPicked((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x, p.id])); }}><PersonFace person={p} size={40} /><small>{p.is_me ? 'Moi' : p.name}</small></button>)}
        </div>
        <div className="segmented light" role="tablist" aria-label="Type de relation">
          {MODES.map((x) => <button key={x.id} type="button" role="tab" aria-selected={m === x.id} disabled={group ? x.id !== 'groupe' : x.id === 'groupe'} onClick={() => setMode(x.id)}>{x.label}</button>)}
        </div>
        {!res ? <p className="muted">Choisis au moins deux personnes.</p> : <>
          <div className="pp-verdict">
            <span className="muted small" style={{ fontWeight: 700 }}>{sel.map((p) => (p.is_me ? 'Toi' : p.name)).join(sel.length > 2 ? ', ' : ' et ')}{group ? ', en groupe' : `, en ${MODES.find((x) => x.id === m).label.toLowerCase()}`}</span>
            <span className="pp-verdict-kw" style={{ color: vd.color }}>{vd.kw}</span>
            <span className="muted">{vd.sub}</span>
            <span className="pp-pct">{res.score} %</span>
          </div>
          {res.reasons.length ? <>
            <span className="q-lab">Pourquoi</span>
            <div className="card-rows" style={{ padding: '0 14px' }}>{res.reasons.slice(0, 4).map((r) => <Reason key={r.id} r={r} />)}</div>
          </> : <p className="muted small" style={{ margin: 0 }}>Pas assez d’informations pour expliquer : ajoute leur type MBTI, leur ennéagramme ou leurs liens.</p>}
          {!group && !res.known && <p className="muted small" style={{ margin: 0 }}>Il manque le type MBTI d’au moins une des deux personnes : les règles de fonctions ne s’appliquent pas.</p>}
          <div className="row" style={{ gap: 8, flexWrap: 'wrap' }}>
            <button type="button" className="btn" onClick={() => setNoting(true)}><Icon name="plus" size={17} stroke={2.4} />Noter une observation</button>
            {res.reasons.length > 0 && <button type="button" className="link" onClick={() => setAll(true)}>Les {res.reasons.length} règles appliquées</button>}
          </div>
          {mine.length > 0 && <>
            <span className="q-lab">Tes observations</span>
            <div className="card-rows">{mine.slice().reverse().map((n) => (
              <div key={n.id} className="item-row" style={{ minHeight: 52 }}>
                <span className="pp-why-s" style={{ '--c': n.verdict > 0 ? '#9BD46A' : '#FF8C9A' }}>{n.verdict > 0 ? '+' : '−'}</span>
                <span className="grow"><b style={{ display: 'block', fontSize: 14 }}>{n.verdict > 0 ? 'Bien passé' : 'A frotté'} · {MODES.find((x) => x.id === n.mode)?.label}</b><small className="muted">{n.note ? n.note + ' · ' : ''}{shortDate(n.at)}</small></span>
                <button type="button" className="icon-btn ghost" aria-label="Supprimer l’observation" onClick={async () => { if (await ask('Supprimer cette observation ?')) remove('people_notes', n.id); }}><Icon name="trash" size={16} /></button>
              </div>
            ))}</div>
          </>}
        </>}
      </>}
      {all && res && (
        <Sheet title="Règles appliquées" onClose={() => setAll(false)}>
          <div className="stack" style={{ gap: 12 }}>
            <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={() => setAll(false)}><Icon name="close" size={18} /></button><b>Règles appliquées</b><span /></div>
            <div className="card-rows" style={{ padding: '0 14px' }}>{res.reasons.map((r) => <div key={r.id}><Reason r={r} /><small className="muted" style={{ display: 'block', margin: '-4px 0 8px 34px' }}>{r.pts > 0 ? '+' : ''}{Math.round(r.pts)} points · {r.src}{r.stat || r.src !== 'Toi' ? ` · ${statText(r.stat)}` : ''}</small></div>)}</div>
            <p className="muted small" style={{ margin: 0 }}>Le score part de 55 et additionne les règles. Une règle confirmée par tes observations pèse plus, une règle contredite pèse moins.</p>
            <div className="q-foot"><button type="button" className="btn primary q-main" onClick={() => setAll(false)}>Fermer</button></div>
          </div>
        </Sheet>
      )}
      {noting && res && <NoteSheet people={sel} mode={m} reasons={res.reasons} onClose={() => setNoting(false)} />}
    </main>
  );
}

/* ---------- Règles ---------- */
const optionsFor = (field) => {
  if (field === 'politique') return VALUES.map((x) => [x.id, x.label]);
  if (field === 'causes') return OPPRESSIONS.map((x) => [x.id, x.label]);
  if (field === 'mbti') return MBTI_TYPES;
  if (['heros', 'parent', 'inferieure', 'demon'].includes(field)) return ['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'];
  if (field === 'ennea') return ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
  if (field === 'instinct') return ['sp', 'so', 'sx'];
  if (field === 'relation') return RELATIONS;
  const f = BASE_FIELDS.find((x) => x.id === field);
  return f?.options || null;
};
function CondPicker({ label, value, onChange }) {
  const opts = optionsFor(value.field);
  return (
    <div className="pp-rulecond">
      <span className="q-lab">{label}</span>
      <div className="q-chips">{CUSTOM_FIELDS.map((f) => <button key={f.id} type="button" aria-pressed={value.field === f.id} className={value.field === f.id ? 'on' : ''} onClick={() => onChange({ field: f.id, value: '' })}>{f.label}</button>)}</div>
      {value.field && value.field !== 'any' && (opts ? (
        <div className="q-chips">{opts.map((o0) => { const [o, l] = Array.isArray(o0) ? o0 : [o0, o0]; return <button key={o} type="button" aria-pressed={String(value.value) === o} className={String(value.value) === o ? 'on' : ''} onClick={() => onChange({ ...value, value: o })}>{value.field === 'ennea' ? `${o} · ${ENNEA[o].name}` : l}</button>; })}</div>
      ) : <input className="input" value={value.value} onChange={(e) => onChange({ ...value, value: e.target.value })} placeholder="Valeur" aria-label={`${label} : valeur`} />)}
    </div>
  );
}
function RuleSheet({ rule, onClose }) {
  const [name, setName] = useState(rule?.name || '');
  const [a, setA] = useState(rule?.a || { field: 'heros', value: '' });
  const [b, setB] = useState(rule?.b || { field: 'heros', value: '' });
  const [sign, setSign] = useState(rule?.sign || '+');
  const [strength, setStrength] = useState(rule?.strength || 2);
  const [modes, setModes] = useState(rule?.modes || []);
  const [why, setWhy] = useState(rule?.why || '');
  const complete = (c) => c.field === 'any' || (c.field && String(c.value).trim());
  const missing = !name.trim() ? 'Donne un nom à la règle.' : !complete(a) || !complete(b) ? 'Complète les deux conditions.' : null;
  function save(e) {
    e.preventDefault();
    if (missing) return;
    const row = { name: name.trim(), a, b, sign, strength, modes, why: why.trim() || null };
    if (rule) update('people_rules', rule.id, row); else insert('people_rules', row);
    haptic('success'); onClose();
  }
  return (
    <Sheet title={rule ? 'Modifier la règle' : 'Nouvelle règle'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{rule ? 'Modifier la règle' : 'Nouvelle règle'}</b><span /></div>
        <label className="q-lab" htmlFor="rn">Nom de la règle</label>
        <input id="rn" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Deux Fi ne se disputent jamais" />
        <CondPicker label="Si une personne a…" value={a} onChange={setA} />
        <CondPicker label="…et l’autre a…" value={b} onChange={setB} />
        <span className="q-lab">Alors</span>
        <div className="segmented light" role="tablist"><button type="button" role="tab" aria-selected={sign === '+'} onClick={() => setSign('+')}>Ça rapproche</button><button type="button" role="tab" aria-selected={sign === '-'} onClick={() => setSign('-')}>Ça éloigne</button></div>
        <div className="q-chips">{[[1, 'Un peu'], [2, 'Moyennement'], [3, 'Beaucoup']].map(([n, l]) => <button key={n} type="button" aria-pressed={strength === n} className={strength === n ? 'on' : ''} onClick={() => setStrength(n)}>{l}</button>)}</div>
        <span className="q-lab">Pour quelles relations</span>
        <div className="q-chips">{MODES.filter((x) => x.id !== 'groupe').map((x) => <button key={x.id} type="button" aria-pressed={!modes.length || modes.includes(x.id)} className={!modes.length || modes.includes(x.id) ? 'on' : ''} onClick={() => setModes((cur) => { const base = cur.length ? cur : ['amitie', 'couple', 'travail']; const n = base.includes(x.id) ? base.filter((y) => y !== x.id) : [...base, x.id]; return n.length === 3 ? [] : n; })}>{x.label}</button>)}</div>
        <label className="q-lab" htmlFor="rw">Parce que…</label>
        <input id="rw" className="input" value={why} onChange={(e) => setWhy(e.target.value)} placeholder="{A} et {B} partagent…" />
        <span className="muted small" style={{ marginTop: -8 }}>{'{A}'} et {'{B}'} sont remplacés par les prénoms.</span>
        {rule && <button type="button" className="q-danger" onClick={async () => { if (await ask(`Supprimer la règle « ${rule.name} » ?`)) { remove('people_rules', rule.id); onClose(); } }}><Icon name="trash" size={17} />Supprimer la règle</button>}
        <Foot label={rule ? 'Enregistrer' : 'Ajouter la règle'} missing={missing} />
      </form>
    </Sheet>
  );
}
export function RulesScreen() {
  const ok = useStore((s) => s.peopleToolsAvailable);
  const custom = useStore((s) => s.people_rules);
  const notes = useStore((s) => s.people_notes);
  const prefs = usePrefs();
  const [sheet, setSheet] = useState(null);
  const disabled = prefs.simDisabled || [];
  const stats = ruleStats(notes);
  const people = useStore((s) => s.people);
  const links = useStore((s) => s.people_links);
  /* Combien de duos chaque règle touche, tous modes confondus (sans tenir compte des désactivations) */
  const usage = useMemo(() => {
    const u = {}; let total = 0;
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      total += 1;
      const seen = new Set();
      for (const mode of ['amitie', 'couple', 'travail']) for (const r of pairScore(people[i], people[j], mode, { links, notes: [], custom, disabled: [] }).reasons) seen.add(r.id);
      seen.forEach((id) => { u[id] = (u[id] || 0) + 1; });
    }
    return { u, total };
  }, [people, links, custom]);
  const cond = (c) => (c.field === 'any' ? 'n’importe qui' : `${CUSTOM_FIELDS.find((f) => f.id === c.field)?.label} = ${(optionsFor(c.field) || []).find((o) => Array.isArray(o) && o[0] === c.value)?.[1] || c.value}`);
  return (
    <main className="screen no-tabs" style={{ gap: 14 }}>
      <nav className="crumb" aria-label="Chemin"><a href={href('/outils/simulations')}><Icon name="left" size={18} />Simulations</a></nav>
      <h1 style={{ fontSize: 30 }}>Règles</h1>
      <p className="muted small" style={{ margin: '-6px 0 0' }}>Toutes les règles actives comptent dans les scores. Comme un scientifique, tu peux en ajouter, et noter depuis une simulation si ça s’est bien passé : les règles que tes notes confirment pèsent plus lourd, celles qu’elles contredisent moins.</p>
      {!ok ? <Banner /> : <>
        <span className="q-lab">Mes règles</span>
        {custom.length ? <div className="card-rows">{custom.map((r) => (
          <button key={r.id} type="button" className="pp-fact" onClick={() => setSheet({ rule: r })}><b>{r.sign === '+' ? '+' : '−'} {r.name}</b><small>Si {cond(r.a)} et {cond(r.b)} · {useText(usage.u[r.id] || 0, usage.total)} · {statText(stats[r.id])}</small></button>
        ))}</div> : <p className="muted small" style={{ margin: 0 }}>Aucune règle à toi pour l’instant.</p>}
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setSheet({})}><Icon name="plus" size={17} stroke={2.4} />Ajouter une règle</button>
        <span className="q-lab" style={{ marginTop: 8 }}>Règles de Ratio</span>
        <div className="card-rows">{BUILTIN_RULES.map((r) => (
          <div key={r.id} className="pp-rulerow">
            <Toggle checked={!disabled.includes(r.id)} onChange={(on) => setPrefs({ simDisabled: on ? disabled.filter((x) => x !== r.id) : [...disabled, r.id] })} label={r.title} />
            <small className="muted">{r.src} · {useText(usage.u[r.id] || 0, usage.total)} · {statText(stats[r.id])}</small>
          </div>
        ))}</div>
      </>}
      {sheet && <RuleSheet rule={sheet.rule} onClose={() => setSheet(null)} />}
    </main>
  );
}
