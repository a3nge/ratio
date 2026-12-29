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
import { MODES, pairScore, groupScore, verdict, BUILTIN_RULES, ruleStats } from '../lib/simulate.js';
import { RuleSheet } from '../components/RuleEditor.jsx';
import { specOf, specText, effectText } from '../lib/ruleBuilder.js';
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
  const people = useStore((s) => s.people);
  return useMemo(() => ({ links, notes, custom, secrets, people, disabled: prefs.simDisabled || [] }), [links, notes, custom, secrets, people, prefs.simDisabled]);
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
  const secrets = useSecrets(people);
  /* Combien de duos chaque règle touche, tous modes confondus (sans tenir compte des désactivations) */
  const usage = useMemo(() => {
    const u = {}; let total = 0;
    for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
      total += 1;
      const seen = new Set();
      for (const mode of ['amitie', 'couple', 'travail']) for (const r of pairScore(people[i], people[j], mode, { links, people, secrets, notes: [], custom, disabled: [] }).reasons) seen.add(r.id);
      seen.forEach((id) => { u[id] = (u[id] || 0) + 1; });
    }
    return { u, total };
  }, [people, links, custom, secrets]);
  return (
    <main className="screen no-tabs" style={{ gap: 14 }}>
      <nav className="crumb" aria-label="Chemin"><a href={href('/outils/simulations')}><Icon name="left" size={18} />Simulations</a></nav>
      <h1 style={{ fontSize: 30 }}>Règles</h1>
      <p className="muted small" style={{ margin: '-6px 0 0' }}>Toutes les règles actives comptent dans les scores. Comme un scientifique, tu peux en ajouter, et noter depuis une simulation si ça s’est bien passé : les règles que tes notes confirment pèsent plus lourd, celles qu’elles contredisent moins.</p>
      {!ok ? <Banner /> : <>
        <span className="q-lab">Mes règles</span>
        {custom.length ? <div className="card-rows">{custom.map((r) => { const sp = specOf(r); const t = specText(sp); const on = !disabled.includes(r.id); return (
          <div key={r.id} className={'re-row' + (on ? '' : ' off')}>
            <button type="button" className="re-row-main" onClick={() => setSheet({ rule: r })}>
              <b>{r.name}</b>
              <small>{t.charAt(0).toUpperCase() + t.slice(1)} → {effectText(sp.w)}</small>
              <small className="muted">{useText(usage.u[r.id] || 0, usage.total)} · {statText(stats[r.id])}</small>
            </button>
            <Toggle checked={on} onChange={(v) => setPrefs({ simDisabled: v ? disabled.filter((x) => x !== r.id) : [...disabled, r.id] })} label={`Activer « ${r.name} »`} hideLabel />
          </div>
        ); })}</div> : <p className="muted small" style={{ margin: 0 }}>Aucune règle à toi pour l’instant. Pars d’un modèle ou compose la tienne : Ratio te montre en direct à quels duos elle s’applique.</p>}
        <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setSheet({})}><Icon name="plus" size={17} stroke={2.4} />Créer une règle</button>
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
