/* Ratio — Outils d'autiste : fiche d'une personne, par sections, chaque information avec sa source */
import { useEffect, useState } from 'react';
import { useStore, update, remove, insert, toast } from '../lib/store.js';
import { href, go, back } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { Icon } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import { Foot } from '../components/Quick.jsx';
import { fuzzyFilter } from '../lib/fuzzy.js';
import { SECTIONS, useFields, sectionFields, valueText, setValue, today, isEmpty, v, val, ageOf, deletePerson, LINK_KINDS, linkKind, linksOf, otherOf, addLink, SOURCES, labelOf, agree, optionsOf } from '../lib/people.js';
import { oppressionLabel } from '../lib/peopleLists.js';
import { closestIdeologies, politicalSummary, politicalInsights } from '../lib/ideology.js';
import { encryptJson, decryptJson, useUnlocked } from '../lib/vault.js';
import { MBTI_TYPES, stackOf, ROLES, roleFull, FUNCTIONS, FN_COLORS, ENNEA, INSTINCTS, INSTINCT_TEXT, STACKS, wingsOf, WING_TEXT, enneaLabel } from '../lib/typology.js';
import { fnInPos, agreeTo } from '../lib/fnPositions.js';
import { PersonFace, SourcePill, SourcePicker, FieldInput, LockIcon } from '../components/PeopleParts.jsx';
import { AvatarEditor } from '../components/AvatarEditor.jsx';
import { useLiveError, FieldError, checkEmail } from '../components/LiveError.jsx';
import { supabase, isDemo } from '../lib/supabase.js';

/* ---------- Partie Santé chiffrée ---------- */
function useSecret(person) {
  const unlocked = useUnlocked();
  const [state, setState] = useState({ data: null, error: null });
  useEffect(() => {
    let live = true;
    if (!unlocked) { setState({ data: null, error: 'verrouillé' }); return; }
    decryptJson(person.secret).then((d) => live && setState({ data: d, error: null })).catch(() => live && setState({ data: null, error: 'illisible' }));
    return () => { live = false; };
  }, [person.secret, unlocked]);
  async function save(id, patch) {
    const cur = state.data || {};
    const next = { ...cur };
    const nv = { ...(cur[id] || {}), ...patch };
    if (!nv.at) nv.at = today();
    if (isEmpty(nv.v)) delete next[id]; else next[id] = nv;
    setState({ data: next, error: null });
    await update('people', person.id, { secret: await encryptJson(next), updated_at: new Date().toISOString() });
  }
  return { ...state, save };
}

/* ---------- Modifier une valeur ---------- */
const LONG_KINDS = ['multi', 'causes', 'schemas'];
const prettyDate = (d) => { try { return new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch { return d; } };
function ValueSheet({ field, value, onSave, onClose, person, onNext, nextLabel }) {
  const [x, setX] = useState(value?.v ?? (['multi', 'causes'].includes(field.kind) ? [] : field.kind === 'schemas' ? { central: null, secondary: [] } : ''));
  const title = labelOf(field, person);
  const [src, setSrc] = useState(value?.src || null);
  const [at, setAt] = useState(value?.at || today());
  const [dateOpen, setDateOpen] = useState(false);
  const long = LONG_KINDS.includes(field.kind);
  const typed = ['text', 'long', 'number'].includes(field.kind);
  const pack = (v = x) => {
    const empty = field.kind === 'schemas' && v && !v.central && !(v.secondary || []).length;
    return { v: empty ? '' : typeof v === 'string' ? v.trim() : v, src, at: at || today() };
  };
  function save(e, then) {
    e?.preventDefault();
    onSave(pack());
    haptic();
    if (then) then(); else onClose();
  }
  // Un choix unique s'enregistre dès qu'on le touche
  const onChange = (v) => {
    setX(v);
    if (field.kind === 'choice' && v && (field.options || []).includes(v)) { onSave(pack(v)); haptic(); setTimeout(onClose, 160); }
  };
  const sourceRow = (
    <div className="pp-meta">
      <span className="q-lab">Source</span>
      <SourcePicker value={src} onChange={setSrc} compact />
      {dateOpen ? <input className="input pp-date" type="date" value={at} onChange={(e) => setAt(e.target.value)} aria-label="Notée le" />
        : <button type="button" className="pp-datebtn" onClick={() => setDateOpen(true)}>Notée le {prettyDate(at)} · <u>changer</u></button>}
    </div>
  );
  return (
    <Sheet title={title} onClose={onClose} full={long}>
      <form className={'stack pp-vsheet' + (long ? ' long' : '')} style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span /></div>
        {long && sourceRow}
        <div className={long ? 'pp-vbody' : ''}>
          <FieldInput pr={person?.data?.pronoms?.v} f={{ ...field, label: title }} value={x} onChange={onChange} autoFocus={typed} />
        </div>
        {field.kind === 'choice' && <small className="muted" style={{ marginTop: -6 }}>Touche un choix : il s’enregistre tout de suite.</small>}
        {!long && sourceRow}
        {!long && !isEmpty(value?.v) && <button type="button" className="q-danger" onClick={() => { onSave({ v: '' }); onClose(); }}><Icon name="trash" size={17} />Effacer l’information</button>}
        <Foot label="Enregistrer">
          {onNext && <button type="button" className="btn pp-next" onClick={() => save(null, onNext)}><span className="pp-next-t">Enregistrer, puis {nextLabel}</span><Icon name="right" size={16} /></button>}
        </Foot>
      </form>
    </Sheet>
  );
}

/** Puces lisibles des engagements : la forme la plus précise seulement */
function causeChips(list) {
  const keep = list.filter((k) => !list.some((o) => o !== k && o.startsWith(k + '.')));
  return keep.map(oppressionLabel);
}
function FieldRow({ f, value, onOpen, person }) {
  const pr = person?.data?.pronoms?.v;
  const text = agree(valueText(f, value), pr);
  let chips = null;
  if (Array.isArray(value?.v) && value.v.length && f.kind === 'multi') { const opts = optionsOf(f); chips = value.v.map((id) => opts.find((x) => x.id === id)?.label || id); }
  if (Array.isArray(value?.v) && value.v.length && f.kind === 'causes') chips = causeChips(value.v);
  return (
    <button type="button" className="pp-row" onClick={onOpen} aria-label={`${labelOf(f, person)} : ${chips ? chips.join(', ') : text || 'vide'}. Modifier`}>
      <span className="pp-row-k">{labelOf(f, person)}</span>
      {value?.src ? <SourcePill val={value} /> : <span className="pp-row-edit" aria-hidden="true"><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={15} /></span>}
      {chips ? <span className="pp-row-chips">{chips.map((c) => <span key={c} className="pp-chip">{c}</span>)}</span>
        : <span className={'pp-row-v' + (text ? '' : ' pp-add')}>{text || 'Ajouter'}</span>}
    </button>
  );
}

/* ---------- MBTI ---------- */
function MbtiSheet({ value, onSave, onClose }) {
  const [status, setStatus] = useState(value?.status || (value?.v ? 'sure' : value?.hyp?.length ? 'hyp' : 'sure'));
  const [type, setType] = useState(value?.v || '');
  const [hyp, setHyp] = useState(value?.hyp || []);
  const [src, setSrc] = useState(value?.src || null);
  const pickHyp = (t) => setHyp((h) => (h.includes(t) ? h.filter((x) => x !== t) : [...h, t]));
  function save(e) {
    e.preventDefault();
    if (status === 'none') onSave({ v: '', hyp: [], status: 'none' });
    else if (status === 'hyp') onSave({ v: '', hyp, status: 'hyp', src });
    else onSave({ v: type, hyp: [], status: 'sure', src });
    haptic(); onClose();
  }
  const missing = status === 'sure' && !type ? 'Choisis un type.' : status === 'hyp' && !hyp.length ? 'Choisis au moins une hypothèse.' : null;
  return (
    <Sheet title="Type MBTI" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Type MBTI</b><span /></div>
        <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label="Ce que je sais">
          {[['sure', 'Je le connais', 'La pile des 8 fonctions s’affiche.'], ['hyp', 'J’ai des hypothèses', 'Plusieurs types possibles, à trancher plus tard.'], ['none', 'Aucune idée pour l’instant', 'Tu pourras y revenir quand tu veux.']].map(([k, t, s]) => (
            <button key={k} type="button" role="radio" aria-checked={status === k} className="pp-opt" onClick={() => setStatus(k)}><span className="pp-radio" aria-hidden="true" /><span><b>{t}</b><small>{s}</small></span></button>
          ))}
        </div>
        {status !== 'none' && <>
          <span className="q-lab">{status === 'hyp' ? 'Types possibles (plusieurs)' : 'Type'}</span>
          <div className="pp-mbti-grid">
            {MBTI_TYPES.map((t) => { const on = status === 'hyp' ? hyp.includes(t) : type === t; return <button key={t} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => (status === 'hyp' ? pickHyp(t) : setType(t))}>{t}</button>; })}
          </div>
          {status === 'sure' && type && <p className="muted small" style={{ margin: 0 }}>Pile : {stackOf(type).slice(0, 4).join(' · ')} <span style={{ opacity: 0.6 }}>· ombre {stackOf(type).slice(4).join(' · ')}</span></p>}
          <span className="q-lab">D’où vient cette information ?</span>
          <SourcePicker value={src} onChange={setSrc} />
        </>}
        <Foot label="Enregistrer" missing={missing} />
      </form>
    </Sheet>
  );
}
function FunctionSheet({ fn, role, onClose, person }) {
  const F = FUNCTIONS[fn], R = ROLES[role];
  const here = fnInPos(fn, role);
  const who = person?.is_me ? 'toi' : person?.name;
  const pr = person?.data?.pronoms?.v;
  const A = (t) => agreeTo(t, pr);
  const title = `${fn}, ${roleFull(role)}`;
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 12 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span /></div>
        <div className="row" style={{ gap: 12 }}><span className="pp-fn-big" style={{ color: FN_COLORS[fn] }}>{fn}</span><span><b style={{ display: 'block' }}>{F.name}</b><small className="muted">Position {R.n} · {roleFull(role)}{R.shadow ? ` · ${R.pos}` : ''} · archétype de Beebe : {R.beebe}</small></span></div>
        <div className="pp-desc">
          {here && <>
            <p className="pp-here"><b>{fn} en {R.name.toLowerCase()}{who ? `, chez ${who}` : ''}.</b> {A(here.text)}</p>
            <p><b>Ce qu’on observe.</b></p><ul>{here.signs.map((x) => <li key={x}>{A(x)}</li>)}</ul>
          </>}
          <p><b>{fn} en général.</b> {F.what}</p>
          <p><b>La position {R.name.toLowerCase()}, quelle que soit la fonction.</b> {A(R.text)}</p>
          <ul>{R.signs.map((x) => <li key={x}>{A(x)}</li>)}</ul>
          <p><b>À ne pas confondre avec…</b></p><ul>{F.fakes.map((x) => <li key={x}>{x}</li>)}</ul>
        </div>
        <p className="muted small" style={{ margin: 0 }}>Sources : C. G. Jung, Types psychologiques ; J. Beebe, modèle à 8 fonctions ; descriptions de la communauté MBTI. Texte rédigé pour Ratio.</p>
        <div className="q-foot"><button type="button" className="btn primary q-main" onClick={onClose}>Fermer</button></div>
      </div>
    </Sheet>
  );
}
function MbtiBlock({ person }) {
  const value = val(person, 'mbti');
  const [sheet, setSheet] = useState(false);
  const [fnOpen, setFnOpen] = useState(null);
  const type = value?.v;
  const stack = stackOf(type);
  return (
    <section className="pp-block">
      <div className="between">
        <span className="q-lab">MBTI</span>
        {value?.src && <SourcePill val={value} />}
      </div>
      <button type="button" className="pp-mbti-head" onClick={() => setSheet(true)}>
        {type ? <><b>{type}</b><span className="pp-kw" style={{ '--c': '#9BD46A' }}>Tranché</span></>
          : value?.hyp?.length ? <><b>{value.hyp.join(' / ')}</b><span className="pp-kw" style={{ '--c': '#E8C26B' }}>Hypothèses</span></>
            : <span className="muted">Ajouter le type</span>}
        <Icon name="right" size={16} />
      </button>
      {stack.length > 0 && <>
        <span className="q-lab">Fonctions conscientes</span>
        <div className="pp-stack">{stack.slice(0, 4).map((f, i) => <button key={f} type="button" className="pp-fn" style={{ '--c': FN_COLORS[f] }} onClick={() => setFnOpen([f, i])}><span className="pp-fn-f">{f}</span><span className="pp-fn-r">{ROLES[i].n} · {ROLES[i].name}<small>{ROLES[i].short}</small></span></button>)}</div>
        <span className="q-lab">Fonctions d’ombre</span>
        <div className="pp-stack">{stack.slice(4).map((f, i) => <button key={f} type="button" className="pp-fn sh" style={{ '--c': FN_COLORS[f] }} onClick={() => setFnOpen([f, i + 4])}><span className="pp-fn-f">{f}</span><span className="pp-fn-r">{ROLES[i + 4].n} · {ROLES[i + 4].name}<small>{ROLES[i + 4].pos}</small></span></button>)}</div>
      </>}
      {sheet && <MbtiSheet value={value} onSave={(patch) => setValue(person, 'mbti', patch)} onClose={() => setSheet(false)} />}
      {fnOpen && <FunctionSheet person={person} fn={fnOpen[0]} role={fnOpen[1]} onClose={() => setFnOpen(null)} />}
    </section>
  );
}

/* ---------- Ennéagramme ---------- */
function EnneaSheet({ value, onSave, onClose }) {
  const cur = value?.v || {};
  const [type, setType] = useState(cur.type || null);
  const [sub, setSub] = useState(cur.sub || null);
  const [wing, setWing] = useState(cur.wing || null);
  const [stack, setStack] = useState(cur.stack || null);
  const [src, setSrc] = useState(value?.src || null);
  const E = type ? ENNEA[type] : null;
  function save(e) {
    e.preventDefault();
    if (!type) return;
    onSave({ v: { type, sub, wing, stack: stack || null }, src });
    haptic(); onClose();
  }
  const label = type ? enneaLabel({ type, sub, wing }) : '';
  return (
    <Sheet title="Ennéagramme" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Ennéagramme</b><span /></div>
        <span className="q-lab">Type</span>
        <div className="pp-ennea" role="radiogroup" aria-label="Type">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} type="button" role="radio" aria-checked={type === n} className={type === n ? 'on' : ''} onClick={() => { setType(n); setWing(null); }}>{n}</button>)}</div>
        {E && <div className="pp-desc"><p><b>{type} · {E.name}.</b> {E.core}</p><p className="muted small" style={{ margin: 0 }}>Peur de fond : {E.fear} · Passion : {E.passion} · Centre : {E.center}</p></div>}
        {E && <>
          <span className="q-lab">Sous-type instinctif</span>
          <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label="Sous-type">
            {['sp', 'so', 'sx'].map((k) => (
              <button key={k} type="button" role="radio" aria-checked={sub === k} className="pp-opt" onClick={() => setSub(sub === k ? null : k)}>
                <span className="pp-radio" aria-hidden="true" />
                <span><b>{k} · « {E.sub[k].name} »{E.sub[k].countertype ? <span className="pp-kw" style={{ '--c': '#C9A2F0', marginLeft: 6 }}>contre-type</span> : null}</b><small>{E.sub[k].text}</small></span>
              </button>
            ))}
          </div>
          <span className="q-lab">Aile</span>
          <div className="q-chips">{wingsOf(type).map((w) => <button key={w} type="button" aria-pressed={wing === w} className={wing === w ? 'on' : ''} onClick={() => setWing(wing === w ? null : w)}>{type}w{w}</button>)}<button type="button" aria-pressed={!wing} className={!wing ? 'on' : ''} onClick={() => setWing(null)}>Je ne sais pas</button></div>
          {wing && <p className="muted small" style={{ margin: 0 }}>{WING_TEXT(type, wing)}</p>}
          <span className="q-lab">Ordre des instincts (facultatif)</span>
          <div className="q-chips">{STACKS.map((s) => <button key={s} type="button" aria-pressed={stack === s} className={stack === s ? 'on' : ''} onClick={() => setStack(stack === s ? null : s)}>{s}</button>)}</div>
          {(stack || sub) && <p className="muted small" style={{ margin: 0 }}>{INSTINCTS[(stack || sub).slice(0, 2)]} : {INSTINCT_TEXT[(stack || sub).slice(0, 2)]}</p>}
          <span className="q-lab">D’où vient cette information ?</span>
          <SourcePicker value={src} onChange={setSrc} />
        </>}
        <p className="muted small" style={{ margin: 0 }}>Sous-types d’après C. Naranjo et B. Chestnut ; textes rédigés pour Ratio.</p>
        <Foot label={label ? `Enregistrer · ${label}` : 'Enregistrer'} missing={!type ? 'Choisis un type.' : null} />
      </form>
    </Sheet>
  );
}
function EnneaBlock({ person }) {
  const value = val(person, 'ennea');
  const [sheet, setSheet] = useState(false);
  const x = value?.v;
  return (
    <section className="pp-block">
      <div className="between"><span className="q-lab">Ennéagramme</span>{value?.src && <SourcePill val={value} />}</div>
      <button type="button" className="pp-mbti-head" onClick={() => setSheet(true)}>
        {x?.type ? <span className="grow" style={{ textAlign: 'left' }}><b>{enneaLabel(x)}</b><small className="muted" style={{ display: 'block' }}>{ENNEA[x.type].name}{x.sub ? ` · « ${ENNEA[x.type].sub[x.sub].name} »` : ''}{x.stack ? ` · ${x.stack}` : ''}</small></span> : <span className="muted grow" style={{ textAlign: 'left' }}>Ajouter le type</span>}
        <Icon name="right" size={16} />
      </button>
      {sheet && <EnneaSheet value={value} onSave={(patch) => setValue(person, 'ennea', patch)} onClose={() => setSheet(false)} />}
    </section>
  );
}

/* ---------- Liens ---------- */
export function LinkSheet({ person, link, onClose }) {
  const people = useStore((s) => s.people);
  const [other, setOther] = useState(link ? otherOf(link, person.id) : null);
  const [kind, setKind] = useState(link?.kind || 'ami');
  const [intensity, setIntensity] = useState(link?.intensity || 2);
  const [note, setNote] = useState(link?.note || '');
  const [q, setQ] = useState('');
  const choices = fuzzyFilter(people.filter((p) => p.id !== person.id), q, (p) => p.name);
  function save(e) {
    e.preventDefault();
    if (!other) return;
    if (link) update('people_links', link.id, { a: person.id, b: other, kind, intensity, note: note.trim() || null });
    else insert('people_links', { a: person.id, b: other, kind, intensity, note: note.trim() || null });
    haptic(); onClose();
  }
  return (
    <Sheet title={link ? 'Modifier le lien' : 'Nouveau lien'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{link ? 'Modifier le lien' : 'Nouveau lien'}</b><span /></div>
        <span className="q-lab">Avec qui ?</span>
        {people.length > 8 && <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher" aria-label="Chercher une personne" />}
        <div className="pp-pick">
          {choices.map((p) => <button key={p.id} type="button" aria-pressed={other === p.id} className={other === p.id ? 'on' : ''} onClick={() => setOther(p.id)}><PersonFace person={p} size={40} /><small>{p.name}</small></button>)}
          {!choices.length && <span className="muted small">Ajoute d’abord d’autres personnes.</span>}
        </div>
        <span className="q-lab">Type de lien</span>
        <div className="q-chips">{LINK_KINDS.map((k) => <button key={k.id} type="button" aria-pressed={kind === k.id} className={kind === k.id ? 'on' : ''} onClick={() => setKind(k.id)}><span className="dot" style={{ width: 9, height: 9, background: k.color }} />{k.label}</button>)}</div>
        <span className="q-lab">Intensité</span>
        <div className="segmented light" role="tablist" aria-label="Intensité">{[[1, 'Faible'], [2, 'Moyenne'], [3, 'Forte']].map(([n, l]) => <button key={n} type="button" role="tab" aria-selected={intensity === n} onClick={() => setIntensity(n)}>{l}</button>)}</div>
        <label className="q-lab" htmlFor="pp-ln">Note</label>
        <input id="pp-ln" className="input" value={note} onChange={(e) => setNote(e.target.value)} placeholder="Ce que je sais de leur relation" />
        {link && <button type="button" className="q-danger" onClick={async () => { await remove('people_links', link.id); onClose(); }}><Icon name="trash" size={17} />Supprimer le lien</button>}
        <Foot label={link ? 'Enregistrer' : 'Ajouter le lien'} missing={!other ? 'Choisis une personne.' : null} />
      </form>
    </Sheet>
  );
}
function LinksBlock({ person }) {
  const links = useStore((s) => s.people_links);
  const people = useStore((s) => s.people);
  const [sheet, setSheet] = useState(null);
  const mine = linksOf(links, person.id);
  return (
    <section className="pp-block">
      <span className="q-lab">Liens avec les autres personnes</span>
      {mine.length ? (
        <div className="card-rows">
          {mine.map((l) => { const o = people.find((p) => p.id === otherOf(l, person.id)); if (!o) return null; const k = linkKind(l.kind); return (
            <button key={l.id} type="button" className="item-row pp-row-btn" style={{ minHeight: 56 }} onClick={() => setSheet({ link: l })}>
              <PersonFace person={o} size={36} />
              <span className="grow" style={{ textAlign: 'left' }}><b style={{ display: 'block' }}>{o.name}</b><small className="muted"><span className="dot" style={{ width: 8, height: 8, background: k.color, display: 'inline-block', marginRight: 5 }} />{k.label} · {['', 'faible', 'moyenne', 'forte'][l.intensity || 2]}{l.note ? ` · ${l.note}` : ''}</small></span>
              <Icon name="right" size={16} />
            </button>
          ); })}
        </div>
      ) : <p className="muted small" style={{ margin: 0 }}>Aucun lien pour l’instant.</p>}
      <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setSheet({})}><Icon name="plus" size={17} stroke={2.4} />Ajouter un lien</button>
      {sheet && <LinkSheet person={person} link={sheet.link} onClose={() => setSheet(null)} />}
    </section>
  );
}

/* ---------- Synthèse politique ---------- */
const closeness = (x) => (x >= 0.6 ? 'Très proche' : x >= 0.4 ? 'Proche' : 'Plutôt proche');
function PoliticsBlock({ person }) {
  const values = Array.isArray(v(person, 'politique')) ? v(person, 'politique') : [];
  const causes = Array.isArray(v(person, 'causes')) ? v(person, 'causes') : [];
  const people = useStore((s) => s.people);
  if (!values.length && !causes.length) return null;
  const top = closestIdeologies(values, causes);
  const pr = v(person, 'pronoms');
  const facts = politicalInsights(person, people);
  return (
    <section className="pp-block pp-politics">
      <span className="q-lab">Synthèse politique</span>
      {values.length > 0 && <p className="pp-pol-sum">{politicalSummary(values, pr, person.name, causes)}</p>}
      {facts.length > 0 && <div className="pp-pol-facts">{facts.map((f) => <p key={f.k}><b>{f.k}.</b> {f.t}</p>)}</div>}
      {top.length ? <>
        <div className="pp-pol-top"><span className="pp-kw" style={{ '--c': '#7FD1B2' }}>{closeness(top[0].score)}</span><b>{top[0].ideology.label}</b></div>
        <span className="muted small">{top[0].ideology.desc}</span>
        {top[1] && top[1].score >= top[0].score * 0.7 && <span className="muted small">Proche aussi : {top[1].ideology.label}{top[2] && top[2].score >= top[0].score * 0.7 ? `, ${top[2].ideology.label}` : ''}.</span>}
      </> : <span className="muted small">Coche au moins deux valeurs ou engagements pour trouver le courant de pensée le plus proche.</span>}
    </section>
  );
}

/* ---------- Compte Ratio relié ---------- */
function sharedWith(email, st) {
  if (!email) return [];
  const e = email.toLowerCase();
  const out = [];
  const lists = (st.list_members || []).filter((m) => [m.email, m.owner_email].some((x) => x?.toLowerCase() === e)).length;
  if (lists) out.push(`${lists} liste${lists > 1 ? 's' : ''}`);
  const sh = (st.shares || []).filter((x) => [x.email, x.owner_email].some((y) => y?.toLowerCase() === e));
  const trips = sh.filter((x) => x.kind === 'trip').length, other = sh.length - trips;
  if (trips) out.push(`${trips} voyage${trips > 1 ? 's' : ''}`);
  if (other) out.push(`${other} autre${other > 1 ? 's' : ''} partage${other > 1 ? 's' : ''}`);
  const groups = new Set((st.split_members || []).filter((m) => m.email?.toLowerCase() === e).map((m) => m.group_id)).size;
  if (groups) out.push(`${groups} groupe${groups > 1 ? 's' : ''} de dépenses`);
  return out;
}
function AccountSheet({ person, onClose }) {
  const [email, setEmail] = useState(person.account_email || '');
  const [busy, setBusy] = useState(false);
  const err = useLiveError(email, (x) => (x.trim() ? checkEmail(x) : ''));
  async function save(e) {
    e.preventDefault();
    const x = email.trim().toLowerCase();
    if (x && checkEmail(x)) return;
    if (x && !isDemo) {
      setBusy(true);
      const { data, error } = await supabase.rpc('ratio_account_exists', { p_email: x });
      setBusy(false);
      if (!error && data === false) { toast('Aucun compte Ratio avec cette adresse. Vérifie l’orthographe.'); return; }
    }
    update('people', person.id, { account_email: x || null });
    haptic('success'); onClose();
  }
  return (
    <Sheet title="Compte Ratio" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Compte Ratio</b><span /></div>
        <p className="muted small" style={{ margin: 0 }}>Relie cette fiche au compte Ratio de {person.name} : Ratio retrouve ce que vous partagez (listes, voyages, dépenses). La fiche reste privée : {person.name} ne la voit jamais.</p>
        <label className="q-lab" htmlFor="ac-e">Adresse e-mail de son compte</label>
        <input id="ac-e" className="input" type="email" inputMode="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="prenom@exemple.fr" />
        <FieldError msg={err} />
        {person.account_email && <button type="button" className="q-danger" onClick={() => { update('people', person.id, { account_email: null }); onClose(); }}><Icon name="trash" size={17} />Ne plus relier</button>}
        <Foot label={busy ? 'Vérification…' : 'Relier le compte'} missing={!email.trim() ? 'Indique l’adresse e-mail de son compte.' : null} />
      </form>
    </Sheet>
  );
}
function AccountBlock({ person }) {
  const ok = useStore((s) => s.peopleAccountAvailable);
  const st = useStore((s) => s);
  const [sheet, setSheet] = useState(false);
  if (!ok) return null;
  const shared = sharedWith(person.account_email, st);
  return (
    <section className="pp-block">
      <span className="q-lab">Compte Ratio</span>
      <button type="button" className="pp-mbti-head" onClick={() => setSheet(true)}>
        <span className="grow" style={{ textAlign: 'left' }}>{person.account_email ? <><b style={{ fontSize: 15, display: 'block' }}>{person.account_email}</b><small className="muted">{shared.length ? `En commun : ${shared.join(', ')}` : 'Rien en commun pour l’instant'}</small></> : <span className="muted">Relier à son compte Ratio</span>}</span>
        <Icon name="right" size={16} />
      </button>
      {sheet && <AccountSheet person={person} onClose={() => setSheet(false)} />}
    </section>
  );
}

/* ---------- Écran ---------- */
function RenameSheet({ person, onClose }) {
  const [name, setName] = useState(person.name);
  return (
    <Sheet title="Prénom ou surnom" onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={(e) => { e.preventDefault(); if (!name.trim()) return; update('people', person.id, { name: name.trim() }); onClose(); }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Prénom ou surnom</b><span /></div>
        <input className="input big-input" value={name} onChange={(e) => setName(e.target.value)} autoFocus aria-label="Prénom ou surnom" />
        <Foot label="Enregistrer" missing={!name.trim() ? 'Donne un prénom.' : null} />
      </form>
    </Sheet>
  );
}

export default function Person({ id, sub, query }) {
  const person = useStore((s) => s.people.find((p) => p.id === id));
  const fields = useFields();
  const [tab, setTab] = useState(SECTIONS.some((s) => s.id === query?.onglet) ? query.onglet : 'essentiel');
  const [edit, setEdit] = useState(null);
  const [rename, setRename] = useState(false);
  const secret = useSecret(person || { secret: null, id: null });
  if (!person) return <main className="screen"><p className="empty">Cette fiche n’existe plus.</p><a className="btn" href={href('/outils/personnes')}>Toutes les personnes</a></main>;
  if (sub === 'image') return <AvatarEditor person={person} onDone={() => back('/personne/' + id)} />;
  const age = ageOf(v(person, 'naissance'));
  const subline = [v(person, 'pronoms'), age != null ? `${age} ans` : null, v(person, 'ville')].filter(Boolean).join(' · ');
  const isSecret = tab === 'sante';
  const list = sectionFields(fields, tab).filter((f) => !['mbti', 'ennea'].includes(f.kind));
  const getVal = (f) => (isSecret ? secret.data?.[f.id] : val(person, f.id));
  const save = (f, patch) => (isSecret ? secret.save(f.id, patch) : setValue(person, f.id, patch));
  async function del() {
    if (!await ask(`Supprimer la fiche de ${person.name} ? Toutes ses informations et ses liens seront effacés.`)) return;
    deletePerson(person);
    go('/outils/personnes');
  }
  const mb = v(person, 'mbti') || (val(person, 'mbti')?.hyp?.length ? val(person, 'mbti').hyp.join('/') + ' ?' : null);
  const en = enneaLabel(v(person, 'ennea'));
  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between"><button className="icon-btn ghost back-btn" aria-label="Retour" onClick={() => back('/outils/personnes')}><Icon name="back" /></button><a className="ag-chip" href={href('/personne/' + id + '/image')}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={15} />Image</a></header>
      <div className="row" style={{ gap: 14 }}>
        <a href={href('/personne/' + id + '/image')} aria-label="Changer l’image"><PersonFace person={person} size={84} /></a>
        <div style={{ minWidth: 0 }}>
          <button type="button" className="pp-name" onClick={() => setRename(true)}>{person.name}</button>
          {subline && <div className="muted" style={{ fontSize: 14, marginTop: 2 }}>{subline}</div>}
          {(mb || en) && <div className="row" style={{ gap: 5, marginTop: 6 }}>{mb && <span className="pp-chip">{mb}</span>}{en && <span className="pp-chip">{en}</span>}</div>}
        </div>
      </div>
      <div className="ag-tools pp-tabs" role="tablist" aria-label="Sections de la fiche">
        {SECTIONS.map((s) => <button key={s.id} type="button" role="tab" aria-selected={tab === s.id} className={'ag-chip' + (tab === s.id ? ' on' : '')} onClick={(e) => { setTab(s.id); e.currentTarget.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); }}>{s.secret && <LockIcon size={13} />}{s.label}</button>)}
      </div>
      {tab === 'personnalite' && <><MbtiBlock person={person} /><EnneaBlock person={person} /></>}
      {isSecret && <p className="muted small" style={{ margin: 0, display: 'flex', gap: 6, alignItems: 'center' }}><LockIcon size={14} />Chiffré sur ton téléphone : personne d’autre ne peut lire cette partie.</p>}
      {isSecret && secret.error === 'illisible' ? <p className="banner soft">Cette partie n’a pas pu être déchiffrée avec la clé actuelle.</p> : (
        <div className="card-rows pp-rows">{list.map((f) => <FieldRow key={f.id} f={f} value={getVal(f)} onOpen={() => setEdit(f)} person={person} />)}</div>
      )}
      {tab === 'personnalite' && <PoliticsBlock person={person} />}
      {tab === 'social' && !person.is_me && <AccountBlock person={person} />}
      {tab === 'social' && <LinksBlock person={person} />}
      <button type="button" className="q-danger" style={{ marginTop: 18 }} onClick={del}><Icon name="trash" size={17} />Supprimer la fiche</button>
      {edit && (() => {
        const i = list.findIndex((f) => f.id === edit.id);
        const nxt = list.slice(i + 1).find((f) => isEmpty(getVal(f)?.v)) || list[i + 1];
        return <ValueSheet key={edit.id} person={person} field={edit} value={getVal(edit)} onSave={(patch) => save(edit, patch)} onClose={() => setEdit(null)}
          onNext={nxt ? () => setEdit(nxt) : null} nextLabel={nxt ? labelOf(nxt, person) : ''} />;
      })()}
      {rename && <RenameSheet person={person} onClose={() => setRename(false)} />}
    </main>
  );
}
