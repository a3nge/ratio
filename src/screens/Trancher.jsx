/* Ratio — Outils d'autiste : trancher un type MBTI à partir d'hypothèses, de certitudes, de doutes et d'observations */
import { useState } from 'react';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { href, go, back } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { Icon, AutoText } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import { Foot } from '../components/Quick.jsx';
import { MBTI_TYPES, stackOf } from '../lib/typology.js';
import { setValue, today, shortDate, v, val } from '../lib/people.js';
import { posterior, rankLabel, nextObservations, contrastOf, obsById, obsText, optText, OTHER_ANSWERS, answerLabel, countAnswered, LEVELS, LETTERS, FNS, FN_POS, certText, doubtSet, widenOnNone, explainResult, openOnAnswer } from '../lib/inquiry.js';
import { PersonFace } from '../components/PeopleParts.jsx';

const Banner = () => <p className="banner soft">Pour utiliser cet outil, lance la migration 042_outils_trancher_simulations.sql dans Supabase.</p>;

/* ---------- Liste des enquêtes ---------- */
function NewInquirySheet({ onClose }) {
  const people = useStore((s) => s.people);
  const inquiries = useStore((s) => s.people_inquiries);
  async function start(p) {
    const existing = inquiries.find((x) => x.person_id === p.id && x.status === 'open');
    if (existing) { onClose(); go('/outils/trancher/' + existing.id); return; }
    const m = val(p, 'mbti');
    const candidates = m?.v ? { [m.v]: 3 } : m?.hyp?.length ? Object.fromEntries(m.hyp.map((t) => [t, 2])) : {};
    const r = await insert('people_inquiries', { person_id: p.id, kind: 'mbti', candidates, certitudes: [], doubts: [], answers: [], status: 'open', updated_at: new Date().toISOString() });
    haptic('success'); onClose(); go('/outils/trancher/' + r.id);
  }
  const sorted = [...people].sort((a, b) => (b.is_me ? 1 : 0) - (a.is_me ? 1 : 0) || a.name.localeCompare(b.name, 'fr'));
  return (
    <Sheet title="Trancher le type de…" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Trancher le type de…</b><span /></div>
        <div className="card-rows">
          {sorted.map((p) => (
            <button key={p.id} type="button" className="item-row pp-row-btn" style={{ minHeight: 56 }} onClick={() => start(p)}>
              <PersonFace person={p} size={36} /><span className="grow"><b style={{ display: 'block' }}>{p.is_me ? `${p.name} (moi)` : p.name}</b><small className="muted">{v(p, 'mbti') ? `Noté ${v(p, 'mbti')}` : val(p, 'mbti')?.hyp?.length ? `Hypothèses : ${val(p, 'mbti').hyp.join(', ')}` : 'Pas encore de type'}</small></span><Icon name="right" size={16} />
            </button>
          ))}
        </div>
        {!people.some((p) => p.is_me) && <p className="muted small" style={{ margin: 0 }}>Pour trancher ton propre type, crée d’abord ta fiche depuis l’accueil des outils.</p>}
      </div>
    </Sheet>
  );
}
export function TrancherList() {
  const ok = useStore((s) => s.peopleToolsAvailable);
  const inquiries = useStore((s) => s.people_inquiries);
  const people = useStore((s) => s.people);
  const [sheet, setSheet] = useState(false);
  const list = [...inquiries].filter((x) => people.some((p) => p.id === x.person_id)).sort((a, b) => String(b.updated_at).localeCompare(String(a.updated_at)));
  return (
    <main className="screen" style={{ gap: 14 }}>
      <nav className="crumb" aria-label="Chemin"><a href={href('/outils')}><Icon name="left" size={18} />Outils d’autiste</a></nav>
      <h1 style={{ fontSize: 32 }}>Trancher un type</h1>
      <p className="muted small" style={{ margin: '-6px 0 0' }}>Pose tes hypothèses, tes certitudes et tes doutes : Ratio propose les observations qui départagent le mieux.</p>
      {!ok ? <Banner /> : <>
        {list.map((x) => {
          const p = people.find((y) => y.id === x.person_id);
          const post = posterior(x);
          const lab = rankLabel(post[0], 0, post);
          return (
            <a key={x.id} className="pp-tool" href={href('/outils/trancher/' + x.id)}>
              <PersonFace person={p} size={48} />
              <span className="grow"><b>{p.name}{p.is_me ? ' (moi)' : ''}</b><small>{post[0]?.t} · {lab.label} · {countAnswered(x)} observation{countAnswered(x) > 1 ? 's' : ''}{x.status === 'done' ? ' · tranché' : ''}</small></span>
              <Icon name="right" size={16} />
            </a>
          );
        })}
        {!list.length && <button className="empty list-empty" onClick={() => setSheet(true)}><span className="add-circle" style={{ background: 'var(--pink)', color: 'var(--on-pink)' }}><Icon name="plus" size={22} stroke={2.2} /></span>Commencer une enquête</button>}
        <button className="q-fab" onClick={() => { haptic(); setSheet(true); }}><Icon name="plus" size={20} stroke={2.4} />Enquête</button>
      </>}
      {sheet && <NewInquirySheet onClose={() => setSheet(false)} />}
    </main>
  );
}

/* ---------- Une enquête ---------- */
function HypSheet({ inq, onClose }) {
  const [c, setC] = useState({ ...(inq.candidates || {}) });
  const cycle = (t) => setC((x) => { const n = { ...x }; const cur = n[t] || 0; const next = cur === 0 ? 3 : cur === 3 ? 2 : cur === 2 ? 1 : 0; if (next) n[t] = next; else delete n[t]; return n; });
  return (
    <Sheet title="Hypothèses" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); update('people_inquiries', inq.id, { candidates: c, updated_at: new Date().toISOString() }); onClose(); }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Hypothèses</b><span /></div>
        <p className="muted small" style={{ margin: 0 }}>Touche un type pour le passer à Probable, puis Possible, puis Peu probable, puis le retirer. Sans hypothèse, les 16 types sont envisagés.</p>
        <div className="pp-mbti-grid">
          {MBTI_TYPES.map((t) => { const l = LEVELS.find((x) => x.id === c[t]); return (
            <button key={t} type="button" aria-pressed={!!l} className={'pp-hyp' + (l ? ' l' + l.id : '')} onClick={() => cycle(t)}><span>{t}</span>{l && <small>{l.label}</small>}</button>
          ); })}
        </div>
        <Foot label="Enregistrer" />
      </form>
    </Sheet>
  );
}
function CertSheet({ inq, onClose }) {
  const [k, setK] = useState('letter');
  const [val2, setVal] = useState(null);
  const [pos, setPos] = useState('top2');
  function save(e) {
    e.preventDefault();
    if (!val2) return;
    const c = k === 'letter' ? { k, v: val2 } : { k, v: val2, pos };
    update('people_inquiries', inq.id, { certitudes: [...(inq.certitudes || []), c], updated_at: new Date().toISOString() });
    haptic(); onClose();
  }
  return (
    <Sheet title="Ajouter une certitude" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Ajouter une certitude</b><span /></div>
        <div className="segmented light" role="tablist"><button type="button" role="tab" aria-selected={k === 'letter'} onClick={() => { setK('letter'); setVal(null); }}>Une lettre</button><button type="button" role="tab" aria-selected={k === 'fn'} onClick={() => { setK('fn'); setVal(null); }}>Une fonction</button></div>
        {k === 'letter' ? (
          <div className="q-chips">{LETTERS.map(([l, n]) => <button key={l} type="button" aria-pressed={val2 === l} className={val2 === l ? 'on' : ''} onClick={() => setVal(l)}>{n} ({l})</button>)}</div>
        ) : <>
          <div className="q-chips">{FNS.map((f) => <button key={f} type="button" aria-pressed={val2 === f} className={val2 === f ? 'on' : ''} onClick={() => setVal(f)}>{f}</button>)}</div>
          <span className="q-lab">Position</span>
          <div className="q-chips">{FN_POS.map(([p, l]) => <button key={p} type="button" aria-pressed={pos === p} className={pos === p ? 'on' : ''} onClick={() => setPos(p)}>{l}</button>)}</div>
        </>}
        <p className="muted small" style={{ margin: 0 }}>Les types incompatibles avec une certitude sont écartés tout de suite.</p>
        <Foot label="Ajouter" missing={!val2 ? 'Choisis une lettre ou une fonction.' : null} />
      </form>
    </Sheet>
  );
}
function DoubtSheet({ inq, onClose }) {
  const [text, setText] = useState('');
  const [fns, setFns] = useState([]);
  return (
    <Sheet title="Ajouter un doute" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; update('people_inquiries', inq.id, { doubts: [...(inq.doubts || []), { text: text.trim(), fns }], updated_at: new Date().toISOString() }); onClose(); }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Ajouter un doute</b><span /></div>
        <label className="q-lab" htmlFor="dt">Ce qui te fait hésiter</label>
        <AutoText id="dt" className="input" value={text} onChange={(e) => setText(e.target.value)} placeholder="Parfois très logique, parfois très émotif" autoFocus />
        <span className="q-lab">Fonctions concernées (facultatif)</span>
        <div className="q-chips">{FNS.map((f) => <button key={f} type="button" aria-pressed={fns.includes(f)} className={fns.includes(f) ? 'on' : ''} onClick={() => setFns((x) => (x.includes(f) ? x.filter((y) => y !== f) : [...x, f]))}>{f}</button>)}</div>
        <p className="muted small" style={{ margin: 0 }}>Les observations sur ces fonctions passeront en priorité.</p>
        <Foot label="Ajouter" missing={!text.trim() ? 'Écris ce qui te fait hésiter.' : null} />
      </form>
    </Sheet>
  );
}
function ObsCard({ o, shown, types, person, onAnswer, current }) {
  const [note, setNote] = useState('');
  const [noting, setNoting] = useState(false);
  const idx = shown?.length ? shown : o.opts.map((_, i) => i);
  return (
    <div className="pp-obs">
      <span className="pp-obs-lab">{contrastOf(o, idx, types)}</span>
      <span className="pp-obs-q">{obsText(o, person)}</span>
      <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label="Réaction la plus proche">
        {idx.map((i, k) => (
          <button key={i} type="button" role="radio" aria-checked={current === i} className="pp-scn" onClick={() => onAnswer(o, i, note, idx, types)}>
            <span className="pp-scn-l" aria-hidden="true">{String.fromCharCode(65 + k)}</span><span>{optText(o.opts[i], person)}</span>
          </button>
        ))}
      </div>
      <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>{OTHER_ANSWERS.map((a) => <button key={a.id} type="button" className={'ag-chip' + (current === a.id ? ' on' : '')} onClick={() => onAnswer(o, a.id, note, idx, types)}>{a.label}</button>)}</div>
      <small className="muted">« Aucune ne correspond » rouvre d’autres types : ce n’est pas une mauvaise réponse.</small>
      <span className="pp-obs-lab">Ne compte pas si</span><span className="muted small">{o.not}</span>
      {noting ? <input className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ce que tu as vu, avant de choisir (facultatif)" aria-label="Note" autoFocus />
        : <button type="button" className="link" style={{ alignSelf: 'flex-start', fontSize: 14 }} onClick={() => setNoting(true)}>Ajouter une note avant de choisir</button>}
    </div>
  );
}
function AnswerSheet({ o, shown, types, inq, person, onAnswer, onClose }) {
  const prev = (inq.answers || []).find((a) => a.obs === o.id);
  return (
    <Sheet title="Observation" onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Observation</b><span /></div>
        <ObsCard o={o} shown={shown || prev?.shown} types={types} person={person} current={prev?.ans} onAnswer={(...x) => { onAnswer(...x); onClose(); }} />
      </div>
    </Sheet>
  );
}
function Synthesis({ inq }) {
  const x = explainResult(inq);
  if (!x || !x.n) return null;
  return (
    <section className="pp-block pp-synth">
      <span className="q-lab">Ce que montrent tes observations</span>
      <p className="pp-synth-h">{x.headline}</p>
      {x.pile && <p className="muted small" style={{ margin: 0 }}>{x.pile}</p>}
      {x.strengths.length > 0 && <><b className="pp-synth-t">{x.pile ? 'Ce qui le montre' : 'Ce qui ressort'}</b><ul>{x.strengths.map((t) => <li key={t}>{t}</li>)}</ul></>}
      {x.nuance.length > 0 && <><b className="pp-synth-t">Ce qui nuance</b><ul>{x.nuance.map((t) => <li key={t}>{t}</li>)}</ul></>}
      {x.gap && <><b className="pp-synth-t">Ce qui reste à départager</b><p style={{ margin: 0 }}>{x.gap}</p></>}
      {x.certs && <p className="muted small" style={{ margin: 0 }}>{x.certs}</p>}
      <p className="muted small" style={{ margin: 0 }}>{x.reliability}</p>
    </section>
  );
}

export function TrancherDetail({ id }) {
  const inq = useStore((s) => s.people_inquiries.find((x) => x.id === id));
  const person = useStore((s) => s.people.find((p) => p.id === inq?.person_id));
  const [sheet, setSheet] = useState(null);
  if (!inq || !person) return <main className="screen"><p className="empty">Cette enquête n’existe plus.</p><a className="btn" href={href('/outils/trancher')}>Toutes les enquêtes</a></main>;
  const post = posterior(inq);
  const alive = post.filter((r) => !r.ruled);
  const next = nextObservations(inq, 4);
  const doubt = doubtSet(inq, post);
  const answered = (inq.answers || []).filter((a) => obsById(a.obs));
  const nAns = countAnswered(inq);
  const top = alive[0];
  const save = (patch) => update('people_inquiries', inq.id, { ...patch, updated_at: new Date().toISOString() });
  function answer(o, ans, note, shown, types) {
    const rest = (inq.answers || []).filter((a) => a.obs !== o.id);
    const patch = { answers: [...rest, { obs: o.id, ans, shown: shown || null, note: note?.trim() || null, at: today() }] };
    if (ans === 'none') {
      // La réponse ne correspond à aucune piste proposée : on rouvre les types qui l'expliqueraient
      const w = widenOnNone(inq, o, shown || o.opts.map((_, i) => i));
      if (w.fresh.length) patch.candidates = { ...(inq.candidates || {}), ...Object.fromEntries(w.fresh.map((t) => [t, w.fresh.length > 4 ? 1 : 2])) };
      if (w.types.length) patch.doubts = [...(inq.doubts || []).filter((d) => d.text !== w.text), { text: w.text, fns: w.fns, auto: true }];
      toast(w.fresh.length ? `Ratio rouvre ${w.fresh.length} type${w.fresh.length > 1 ? 's' : ''} : ${w.fresh.slice(0, 4).join(', ')}${w.fresh.length > 4 ? '…' : ''}.` : `Doute ouvert : ${w.fns.join(' ou ')}.`);
    }
    if (typeof ans === 'number') {
      // Une réponse qui ne colle pas au type en tête ouvre un doute sur les types qu'elle soutient
      const w = openOnAnswer(inq, o, shown || o.opts.map((_, i) => i), ans, types);
      if (w) {
        if (w.fresh.length) { patch.candidates = { ...(inq.candidates || {}), ...Object.fromEntries(w.fresh.map((t) => [t, 2])) }; toast(`Doute ouvert : ${w.fresh.join(', ')} ${w.fresh.length > 1 ? 'reviennent' : 'revient'} dans les hypothèses.`); }
        patch.doubts = [...(inq.doubts || []).filter((d) => d.text !== w.text), { text: w.text, fns: w.fns, auto: true }];
      }
    }
    save(patch);
    haptic(typeof ans === 'number' ? 'success' : 'light');
  }
  async function apply() {
    await setValue(person, 'mbti', { v: top.t, status: 'sure', hyp: [], src: 'obs', at: today() });
    save({ status: 'done', result: top.t });
    toast(`${top.t} est inscrit sur la fiche de ${person.name}.`);
  }
  const hasCand = Object.keys(inq.candidates || {}).length > 0;
  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between"><button className="icon-btn ghost back-btn" aria-label="Retour" onClick={() => back('/outils/trancher')}><Icon name="back" /></button></header>
      <div className="row" style={{ gap: 12 }}><PersonFace person={person} size={52} /><div><h1 style={{ fontSize: 26 }}>{person.name}{person.is_me ? ' (moi)' : ''}</h1><span className="muted small">{nAns} observations · depuis le {shortDate(String(inq.created_at).slice(0, 10))}</span></div></div>

      <section className="pp-block">
        <div className="between"><span className="q-lab">Hypothèses</span><button type="button" className="link" style={{ fontSize: 14 }} onClick={() => setSheet('hyp')}>{hasCand ? 'Modifier' : 'Choisir'}</button></div>
        <div className="card-rows">
          {(hasCand ? post : post.slice(0, 5)).map((r, i) => { const l = rankLabel(r, i, post); return (
            <div key={r.t} className="pp-hyprow"><b style={{ opacity: l.label === 'Écarté' ? 0.45 : 1 }}>{r.t}</b><span className="pp-kw" style={{ '--c': l.color }}>{l.label}</span><span className="pp-pct">{Math.round(r.p * 100)} %</span></div>
          ); })}
        </div>
        {!hasCand && <p className="muted small" style={{ margin: 0 }}>Sans hypothèse, les 16 types sont envisagés : voici les 5 premiers.</p>}
        {top && top.p >= 0.8 && nAns < 5 && <p className="muted small" style={{ margin: 0 }}>{top.t} se détache. Encore {5 - nAns} observation{5 - nAns > 1 ? 's' : ''} pour pouvoir l’inscrire sur la fiche.</p>}
        {top && top.p >= 0.8 && nAns >= 5 && v(person, 'mbti') !== top.t && <button type="button" className="btn primary pp-big" onClick={apply}>Inscrire {top.t} sur la fiche</button>}
        {inq.status === 'done' && v(person, 'mbti') === top?.t && <p className="muted small" style={{ margin: 0 }}>Tranché : {top.t} est inscrit sur la fiche. Tu peux continuer à observer.</p>}
      </section>

      <Synthesis inq={inq} />

      <section className="pp-block">
        <div className="between"><span className="q-lab">Certitudes</span><button type="button" className="link" style={{ fontSize: 14 }} onClick={() => setSheet('cert')}>Ajouter</button></div>
        {(inq.certitudes || []).length ? <div className="q-chips">{inq.certitudes.map((c, i) => <button key={i} type="button" className="on" aria-label={`Retirer : ${certText(c)}`} onClick={() => save({ certitudes: inq.certitudes.filter((_, j) => j !== i) })}>{certText(c)} <Icon name="close" size={13} /></button>)}</div> : <p className="muted small" style={{ margin: 0 }}>Ce dont tu es sûr : une lettre ou une fonction. Les types incompatibles sont écartés.</p>}
      </section>

      <section className="pp-block">
        <div className="between"><span className="q-lab">Doutes</span><button type="button" className="link" style={{ fontSize: 14 }} onClick={() => setSheet('doubt')}>Ajouter</button></div>
        {(inq.doubts || []).length ? <div className="card-rows">{inq.doubts.map((d, i) => <div key={i} className="item-row" style={{ minHeight: 48 }}><span className="grow">{d.auto && <small className="pp-kw" style={{ '--c': '#C9A2F0', marginRight: 6 }}>ouvert par Ratio</small>}{d.text}{!d.auto && d.fns?.length ? <small className="muted"> · {d.fns.join(', ')}</small> : null}</span><button type="button" className="icon-btn ghost" aria-label="Retirer ce doute" onClick={() => save({ doubts: inq.doubts.filter((_, j) => j !== i) })}><Icon name="close" size={16} /></button></div>)}</div> : <p className="muted small" style={{ margin: 0 }}>Ce qui te fait hésiter : les observations liées passeront en priorité.</p>}
      </section>

      {next.length > 0 ? <>
        <span className="q-lab" style={{ marginTop: 6 }}>La question la plus utile maintenant</span>
        <p className="muted small" style={{ margin: '-4px 0 0' }}>{next[0].verify ? `Vérification de ${next[0].types[0]} face à ses voisins (${next[0].types.slice(1).join(', ')}) : si une réponse va ailleurs, Ratio rouvre le doute.` : `Doute entre ${doubt.map((r) => r.t).join(', ')} : seules les réactions qui les départagent sont proposées.`}</p>
        <ObsCard key={next[0].o.id} o={next[0].o} shown={next[0].shown} types={next[0].types} person={person} onAnswer={answer} />
        {next.length > 1 && <>
          <span className="q-lab">Autres questions utiles</span>
          <div className="card-rows">{next.slice(1).map((x) => <button key={x.o.id} type="button" className="pp-fact" onClick={() => setSheet({ obs: x.o, shown: x.shown, types: x.types })}><b>{obsText(x.o, person)}</b><small>{contrastOf(x.o, x.shown, x.types)}</small></button>)}</div>
        </>}
      </> : <p className="muted">{alive.length <= 1 ? 'Il ne reste qu’un type possible.' : 'Toutes les observations utiles ont reçu une réponse.'}</p>}

      {answered.length > 0 && <>
        <span className="q-lab" style={{ marginTop: 6 }}>Déjà observé</span>
        <div className="card-rows">{[...answered].reverse().map((a) => { const o = obsById(a.obs); return (
          <button key={a.obs} type="button" className="pp-fact" onClick={() => setSheet({ obs: o })}><b>{obsText(o, person)}</b><small>{answerLabel(o, a)}{a.note ? ` · « ${a.note} »` : ''} · {shortDate(a.at)}</small></button>
        ); })}</div>
      </>}
      <p className="muted small" style={{ margin: 0 }}>Chaque réaction correspond à une fonction ; selon sa place dans la pile de Beebe de chaque type, la réponse ajuste la probabilité des types. Une seule observation compte peu, plusieurs concordantes comptent beaucoup.</p>
      <button type="button" className="q-danger" onClick={async () => { if (await ask('Supprimer cette enquête et ses observations ?')) { remove('people_inquiries', inq.id); go('/outils/trancher'); } }}><Icon name="trash" size={17} />Supprimer l’enquête</button>
      {sheet === 'hyp' && <HypSheet inq={inq} onClose={() => setSheet(null)} />}
      {sheet === 'cert' && <CertSheet inq={inq} onClose={() => setSheet(null)} />}
      {sheet === 'doubt' && <DoubtSheet inq={inq} onClose={() => setSheet(null)} />}
      {sheet?.obs && <AnswerSheet o={sheet.obs} shown={sheet.shown} types={sheet.types || doubt.map((r) => r.t)} inq={inq} person={person} onAnswer={answer} onClose={() => setSheet(null)} />}
    </main>
  );
}
