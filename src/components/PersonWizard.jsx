/* Ratio — Outils d'autiste : créer une personne en étapes (comme un voyage) */
import { useState } from 'react';
import Sheet from './Sheet.jsx';
import { Icon } from './ui.jsx';
import { useStore, insertMany } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { createPerson, RELATIONS, LINK_KINDS, today, syncBirthday, ageOf } from '../lib/people.js';
import { MBTI_TYPES, ENNEA } from '../lib/typology.js';
import { defaultAvatar } from '../lib/avatars.js';
import { PersonFace, SourcePicker, FieldInput } from './PeopleParts.jsx';

const STEPS = ['Qui ?', 'Apparence', 'Identité', 'Personnalité', 'Liens'];

function Fld({ f, value, src, onValue, onSrc }) {
  return (
    <div className="pp-wfld">
      <div className="between" style={{ gap: 8, flexWrap: 'wrap' }}><span className="q-lab" style={{ margin: 0 }}>{f.label}</span><SourcePicker compact value={src} onChange={onSrc} /></div>
      <FieldInput f={f} value={value} onChange={onValue} />
    </div>
  );
}

export function PersonWizard({ me = false, onClose, onCreated }) {
  const people = useStore((s) => s.people);
  const steps = me ? STEPS.slice(0, 4) : STEPS;
  const [step, setStep] = useState(0);
  const [f, setF] = useState({ name: '', mbtiStatus: 'none', hyp: [], links: {} });
  const [src, setSrc] = useState({});
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const fld = (id, def) => <Fld f={{ id, ...def }} value={f[id]} src={src[id] || (me ? 'dit' : null)} onValue={(x) => set({ [id]: x })} onSrc={(s) => setSrc((o) => ({ ...o, [id]: s }))} />;
  const last = step === steps.length - 1;

  function build() {
    const data = {};
    const at = today();
    for (const id of ['pronoms', 'relation', 'taille', 'poids', 'pointure', 'naissance', 'ville', 'genre']) {
      if (f[id] != null && String(f[id]).trim() !== '') data[id] = { v: String(f[id]).trim(), src: src[id] || (me ? 'dit' : null), at };
    }
    if (f.mbtiStatus === 'sure' && f.mbti) data.mbti = { v: f.mbti, status: 'sure', hyp: [], src: src.mbti || null, at };
    if (f.mbtiStatus === 'hyp' && f.hyp.length) data.mbti = { v: '', status: 'hyp', hyp: f.hyp, src: 'sup', at };
    if (f.ennea) data.ennea = { v: { type: f.ennea, sub: null, wing: null }, src: src.ennea || null, at };
    return data;
  }
  async function create() {
    const name = f.name.trim();
    if (!name) { setStep(0); return; }
    const data = build();
    const p = await createPerson({ name, is_me: me, data, avatar: defaultAvatar(name, data.pronoms?.v) });
    const links = Object.entries(f.links).filter(([, k]) => k).map(([b, kind]) => ({ a: p.id, b, kind, intensity: 2 }));
    if (links.length) await insertMany('people_links', links);
    syncBirthday(p);
    haptic('success');
    onClose();
    onCreated?.(p);
  }
  function next(e) {
    e?.preventDefault();
    if (step === 0 && !f.name.trim()) return;
    if (last) create(); else setStep(step + 1);
  }
  const preview = { name: f.name || (me ? 'Moi' : 'Nouvelle personne'), data: { pronoms: { v: f.pronoms } }, avatar: defaultAvatar(f.name || 'x', f.pronoms) };
  const title = me ? 'Ma fiche' : 'Nouvelle personne';
  const age = ageOf(f.naissance);
  return (
    <Sheet title={title} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={next}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label={step ? 'Étape précédente' : 'Fermer'} onClick={() => (step ? setStep(step - 1) : onClose())}><Icon name={step ? 'back' : 'close'} size={18} /></button>
          <b>{step && f.name.trim() ? f.name.trim() : title}</b><span />
        </div>
        <div className="q-steps">{steps.map((s, i) => <i key={s} className={i <= step ? 'on' : ''} />)}<span style={{ marginLeft: 6 }}>Étape {step + 1} sur {steps.length} · {steps[step]}</span></div>

        {step === 0 && <>
          <label className="q-lab" htmlFor="pw-name">{me ? 'Ton prénom' : 'Prénom ou surnom'}</label>
          <input id="pw-name" className="input big-input" value={f.name} onChange={(e) => set({ name: e.target.value })} autoFocus enterKeyHint="next" />
          <span className="q-lab">Pronoms</span>
          <FieldInput f={{ id: 'pronoms', label: 'Pronoms', kind: 'choice', options: ['elle', 'il', 'iel'] }} value={f.pronoms} onChange={(x) => set({ pronoms: x })} />
          {!me && <>
            <span className="q-lab">Ce que cette personne est pour moi</span>
            <FieldInput pr={f.pronoms} f={{ id: 'relation', label: 'Relation', kind: 'choice', options: RELATIONS }} value={f.relation} onChange={(x) => set({ relation: x })} />
          </>}
          <div className="pp-wprev"><PersonFace person={preview} size={58} /><span><b>{preview.name}</b><small className="muted">{[f.pronoms, f.relation].filter(Boolean).join(' · ') || 'Aperçu'}</small><small className="muted">Avatar ou photo : à personnaliser depuis la fiche.</small></span></div>
        </>}
        {step === 1 && <>
          {fld('taille', { label: 'Taille', kind: 'number', unit: 'cm' })}
          {fld('poids', { label: 'Poids', kind: 'number', unit: 'kg' })}
          {fld('pointure', { label: 'Pointure', kind: 'number' })}
        </>}
        {step === 2 && <>
          {fld('naissance', { label: 'Date de naissance', kind: 'date' })}
          {age != null && <span className="muted small" style={{ marginTop: -8 }}>{age} ans · l’anniversaire sera ajouté à l’Agenda</span>}
          {fld('ville', { label: 'Lieu de vie', kind: 'text' })}
          {fld('genre', { label: 'Genre', kind: 'choice', options: ['Femme', 'Homme', 'Non-binaire', 'Agenre', 'Genderfluid'] })}
          <p className="muted small" style={{ margin: 0 }}>Pour chaque information : <b>Dit</b>, <b>Observé</b> ou <b>Supposé</b>. La date du jour est notée.</p>
        </>}
        {step === 3 && <>
          <span className="q-lab">{me ? 'Ton type MBTI' : 'Son type MBTI'}</span>
          <div className="stack" style={{ gap: 6 }} role="radiogroup" aria-label="MBTI">
            {[['sure', me ? 'Je le connais' : 'Je le connais', 'Choisir le type : la pile des 8 fonctions s’affiche sur la fiche.'], ['hyp', 'J’ai des hypothèses', 'Plusieurs types possibles, à trancher plus tard.'], ['none', 'Aucune idée pour l’instant', 'Tu pourras y revenir quand tu veux.']].map(([k, t, s]) => (
              <button key={k} type="button" role="radio" aria-checked={f.mbtiStatus === k} className="pp-opt" onClick={() => set({ mbtiStatus: k })}><span className="pp-radio" aria-hidden="true" /><span><b>{t}</b><small>{s}</small></span></button>
            ))}
          </div>
          {f.mbtiStatus !== 'none' && (
            <div className="pp-mbti-grid">
              {MBTI_TYPES.map((t) => { const on = f.mbtiStatus === 'hyp' ? f.hyp.includes(t) : f.mbti === t; return <button key={t} type="button" aria-pressed={on} className={on ? 'on' : ''} onClick={() => (f.mbtiStatus === 'hyp' ? set({ hyp: on ? f.hyp.filter((x) => x !== t) : [...f.hyp, t] }) : set({ mbti: t }))}>{t}</button>; })}
            </div>
          )}
          <span className="q-lab">Ennéagramme</span>
          <div className="pp-ennea">{[1, 2, 3, 4, 5, 6, 7, 8, 9].map((n) => <button key={n} type="button" aria-pressed={f.ennea === n} className={f.ennea === n ? 'on' : ''} onClick={() => set({ ennea: f.ennea === n ? null : n })}>{n}</button>)}</div>
          {f.ennea && <p className="muted small" style={{ margin: 0 }}>{f.ennea} · {ENNEA[f.ennea].name} : {ENNEA[f.ennea].core} Le sous-type et l’aile se choisissent sur la fiche.</p>}
        </>}
        {step === 4 && <>
          <p className="muted small" style={{ margin: 0 }}>Les liens de {f.name.trim() || 'cette personne'} avec les gens que tu as déjà ajoutés. Touche un type de lien pour chacun.</p>
          {people.filter((p) => !p.is_me).length ? people.filter((p) => !p.is_me).map((p) => (
            <div key={p.id} className="pp-wlink">
              <span className="row" style={{ gap: 10 }}><PersonFace person={p} size={34} /><b>{p.name}</b></span>
              <div className="q-chips">{LINK_KINDS.map((k) => <button key={k.id} type="button" aria-pressed={f.links[p.id] === k.id} className={f.links[p.id] === k.id ? 'on' : ''} onClick={() => set({ links: { ...f.links, [p.id]: f.links[p.id] === k.id ? null : k.id } })}><span className="dot" style={{ width: 8, height: 8, background: k.color }} />{k.label}</button>)}</div>
            </div>
          )) : <p className="muted small">Personne d’autre pour l’instant.</p>}
        </>}

        <div className="q-foot">
          <button type="submit" className={'btn primary q-main' + (!f.name.trim() ? ' is-missing' : '')} aria-disabled={!f.name.trim()}>{last ? (me ? 'Créer ma fiche' : `Créer la fiche${f.name.trim() ? ' de ' + f.name.trim() : ''}`) : 'Continuer'}</button>
          {!f.name.trim() && <span className="q-why">Donne au moins un prénom.</span>}
          {step > 0 && !last && <button type="button" className="btn ghost" onClick={() => setStep(step + 1)}>Passer cette étape</button>}
          {step > 0 && step < steps.length - 1 && <button type="button" className="link" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={create}>Créer maintenant, compléter plus tard</button>}
        </div>
      </form>
    </Sheet>
  );
}
