/* Ratio — Simulations : éditeur de règles personnelles.
   On compose la règle comme une phrase (« si l'une… et l'autre… avec… alors… ») et on voit en direct
   à quels duos de son entourage elle s'applique. */
import { useMemo, useState } from 'react';
import Sheet from './Sheet.jsx';
import { Foot } from './Quick.jsx';
import { Icon, Toggle } from './ui.jsx';
import { useStore, insert, update, remove } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { fuzzyMatch } from '../lib/fuzzy.js';
import { LINK_KINDS } from '../lib/people.js';
import { ruleMatches } from '../lib/simulate.js';
import { PersonFace } from './PeopleParts.jsx';
import {
  allRuleFields, ruleField, optionLabel, opsOf, needsValue, multiValue, countOp, defaultOp, condComplete,
  PAIR_TYPES, pairType, pairFields, pairComplete, POS_SETS, INST_POS, DIRS, FIELD_RELS, SRC_OPTS, specOf, rowOf, specText, effectText, specEmpty, TEMPLATES, autoName,
} from '../lib/ruleBuilder.js';
import { useSecrets } from './PeopleParts.jsx';

const MODES3 = [['amitie', 'Amitié'], ['couple', 'Couple'], ['travail', 'Travail']];
const stepLabel = (x) => (x === 0 ? '0' : (x > 0 ? '+' : '−') + Math.abs(x));
const LEVEL_WORDS = [[5, 'Un peu'], [10, 'Moyennement'], [15, 'Beaucoup'], [20, 'Énormément']];
const clone = (x) => JSON.parse(JSON.stringify(x));
const blankSpec = () => ({ A: { match: 'all', conds: [] }, B: { match: 'all', conds: [] }, sameAsA: false, ordered: false, pair: [], pairMatch: 'all', w: { amitie: 10, couple: 10, travail: 10 }, strong: false });

/* ---------- Choisir une information ---------- */
function FieldPickerSheet({ allowed, onPick, onClose, title = 'Sur quoi porte la condition ?' }) {
  const [q, setQ] = useState('');
  const all = useMemo(() => allRuleFields(), []);
  const list = all.filter((f) => (!allowed || allowed.includes(f.id)) && (!q.trim() || fuzzyMatch(q, `${f.label} ${f.group}`)));
  const groups = [...new Set(list.map((f) => f.group))];
  return (
    <Sheet title={title} onClose={onClose} full>
      <div className="stack re-pick">
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span /></div>
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher : MBTI, valeurs, âge…" aria-label="Chercher une information" enterKeyHint="search" />
        <small className="muted">{list.length} information{list.length > 1 ? 's' : ''} : toutes celles de la fiche, tes champs ajoutés, et des données calculées (fonctions, groupes de la carte, position politique…).</small>
        <div className="re-pick-list">
          {groups.map((g) => (
            <div key={g} className="stack" style={{ gap: 6 }}>
              <span className="q-lab">{g}</span>
              <div className="card-rows">{list.filter((f) => f.group === g).map((f) => (
                <button key={f.id} type="button" className="re-pick-row" onClick={() => { onPick(f.id); onClose(); }}><span className="grow">{f.label}</span><Icon name="right" size={16} /></button>
              ))}</div>
            </div>
          ))}
          {!list.length && <p className="muted small">Aucune information ne correspond à « {q} ».</p>}
        </div>
      </div>
    </Sheet>
  );
}

/* ---------- Choisir une ou plusieurs valeurs ---------- */
function OptionsSheet({ f, value, multiple, onChange, onClose }) {
  const [q, setQ] = useState('');
  const opts = f.options();
  const shown = q.trim() ? opts.filter((o) => fuzzyMatch(q, o[1])) : opts;
  const groups = [...new Set(shown.map((o) => o[2] || ''))];
  const sel = multiple ? (Array.isArray(value) ? value : []) : value;
  const pick = (id) => {
    if (multiple) onChange(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]);
    else { onChange(id); onClose(); }
  };
  return (
    <Sheet title={f.label} onClose={onClose} full>
      <div className="stack re-pick">
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{f.label}</b><span /></div>
        <input className="input" type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Chercher" aria-label={`Chercher dans ${f.label}`} enterKeyHint="search" />
        <div className="re-pick-list">
          {groups.map((g) => (
            <div key={g} className="stack" style={{ gap: 6 }}>
              {g && <span className="q-lab">{g}</span>}
              {shown.filter((o) => (o[2] || '') === g).map(([id, label]) => {
                const on = multiple ? sel.includes(id) : sel === id;
                return (
                  <button key={id} type="button" role={multiple ? 'checkbox' : 'radio'} aria-checked={on} className="pp-check" onClick={() => pick(id)}>
                    <span className={'pp-box' + (multiple ? '' : ' round')} aria-hidden="true">{on && <Icon name="check" size={14} stroke={3} />}</span>
                    <span><b>{label}</b></span>
                  </button>
                );
              })}
            </div>
          ))}
        </div>
        {multiple && <Foot label={sel.length ? `Valider ${sel.length} choix` : 'Valider'} submit={false} onClick={onClose} />}
      </div>
    </Sheet>
  );
}
function ValuePicker({ f, op, value, onChange }) {
  const [open, setOpen] = useState(false);
  if (!needsValue(op)) return null;
  if (op === 'src') return <div className="q-chips" role="radiogroup" aria-label="Source">{SRC_OPTS.map(([id, l]) => <button key={id} type="button" role="radio" aria-checked={value === id} className={value === id ? 'on' : ''} onClick={() => onChange(id)}>{l}</button>)}</div>;
  const numInput = (v0, set, aria, unit) => <span className="price-input re-num"><input className="input" type="text" inputMode="decimal" value={v0 ?? ''} onChange={(e) => set(e.target.value.replace(',', '.').replace(/[^0-9.-]/g, ''))} placeholder="0" aria-label={aria} />{unit && <span aria-hidden="true">{unit}</span>}</span>;
  if (countOp(op)) return numInput(value, onChange, 'Nombre de choix', 'choix');
  if (op === 'between') { const [a, b] = Array.isArray(value) ? value : ['', '']; return <div className="row re-between">{numInput(a, (x) => onChange([x, b]), 'Minimum', f.unit)}<span>et</span>{numInput(b, (x) => onChange([a, x]), 'Maximum', f.unit)}</div>; }
  if (f.kind === 'number') return numInput(value, onChange, `${f.label} : valeur`, f.unit);
  if (f.kind === 'text') return <><input className="input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} placeholder={op === 'containsany' ? 'musique, cinéma, jeux' : 'Un mot, par exemple « musique »'} aria-label={`${f.label} : mot`} />{op === 'containsany' && <small className="muted">Sépare les mots par des virgules.</small>}</>;
  const opts = f.options();
  const multiple = multiValue(op);
  const sel = multiple ? (Array.isArray(value) ? value : []) : value;
  if (opts.length <= 9) {
    return (
      <div className="q-chips" role={multiple ? 'group' : 'radiogroup'} aria-label={f.label}>
        {opts.map(([id, label]) => {
          const on = multiple ? sel.includes(id) : sel === id;
          return <button key={id} type="button" role={multiple ? 'checkbox' : 'radio'} aria-checked={on} className={on ? 'on' : ''} onClick={() => onChange(multiple ? (on ? sel.filter((x) => x !== id) : [...sel, id]) : id)}>{label}</button>;
        })}
      </div>
    );
  }
  const chosen = multiple ? sel : sel ? [sel] : [];
  return (
    <>
      <button type="button" className="re-valbtn" onClick={() => setOpen(true)}>
        {chosen.length ? <span className="re-valchips">{chosen.map((id) => <span key={id} className="pp-chip">{optionLabel(f, id)}</span>)}</span> : <span className="muted">Choisir {multiple ? 'une ou plusieurs valeurs' : 'une valeur'}</span>}
        <Icon name="right" size={16} />
      </button>
      {open && <OptionsSheet f={f} value={value} multiple={multiple} onChange={onChange} onClose={() => setOpen(false)} />}
    </>
  );
}

/* ---------- Une condition sur une personne ---------- */
function CondCard({ c, onChange, onRemove }) {
  const [picking, setPicking] = useState(false);
  const f = ruleField(c.field);
  const setField = (field) => { const nf = ruleField(field); onChange({ field, op: defaultOp(nf.kind), value: '' }); };
  const setOp = (op) => {
    let value = c.value;
    if (op === 'src' || countOp(op) || c.op === 'src' || countOp(c.op)) value = '';
    if (op === 'between') value = ['', ''];
    else if (multiValue(op) && !Array.isArray(value)) value = value ? [value] : [];
    else if (!multiValue(op) && Array.isArray(value)) value = value[0] || '';
    onChange({ ...c, op, value });
  };
  return (
    <div className={'re-cond' + (condComplete(c) ? '' : ' todo')}>
      <div className="re-cond-head">
        <button type="button" className="re-field" onClick={() => setPicking(true)}><span className="grow">{f?.label || 'Choisir l’information'}</span><Icon name="M6 9l6 6 6-6" size={16} /></button>
        <button type="button" className="icon-btn ghost re-x" aria-label="Retirer la condition" onClick={onRemove}><Icon name="close" size={16} /></button>
      </div>
      {f && <>
        <div className="q-chips re-ops" role="radiogroup" aria-label="Condition">
          {opsOf(f).map(([id, label]) => <button key={id} type="button" role="radio" aria-checked={c.op === id} className={c.op === id ? 'on' : ''} onClick={() => setOp(id)}>{label}</button>)}
        </div>
        <ValuePicker f={f} op={c.op} value={c.value} onChange={(value) => onChange({ ...c, value })} />
        {f.typed && <small className="muted">Si le type n’est pas tranché, Ratio tient compte des hypothèses.</small>}
        {f.secret && <small className="muted">Partie Santé chiffrée : lue seulement sur ton téléphone, quand les outils sont déverrouillés.</small>}
      </>}
      {picking && <FieldPickerSheet onPick={setField} onClose={() => setPicking(false)} />}
    </div>
  );
}
function GroupEditor({ g, onChange, who }) {
  const [adding, setAdding] = useState(false);
  const conds = g.conds || [];
  const set = (i, c) => onChange({ ...g, conds: conds.map((x, k) => (k === i ? c : x)) });
  return (
    <div className="stack" style={{ gap: 8 }}>
      {conds.length > 1 && (
        <div className="segmented light" role="tablist" aria-label="Combien de conditions">
          <button type="button" role="tab" aria-selected={g.match !== 'any'} onClick={() => onChange({ ...g, match: 'all' })}>Toutes</button>
          <button type="button" role="tab" aria-selected={g.match === 'any'} onClick={() => onChange({ ...g, match: 'any' })}>Au moins une</button>
        </div>
      )}
      {conds.map((c, i) => (
        <div key={i} className="stack" style={{ gap: 6 }}>
          {i > 0 && <span className="re-join">{g.match === 'any' ? 'ou' : 'et'}</span>}
          <CondCard c={c} onChange={(x) => set(i, x)} onRemove={() => onChange({ ...g, conds: conds.filter((_, k) => k !== i) })} />
        </div>
      ))}
      {!conds.length && <p className="muted small" style={{ margin: 0 }}>Aucune condition : {who} peut être n’importe qui.</p>}
      <button type="button" className="re-add" onClick={() => setAdding(true)}><Icon name="plus" size={16} stroke={2.4} />Ajouter une condition</button>
      {adding && <FieldPickerSheet onPick={(field) => { const nf = ruleField(field); onChange({ ...g, conds: [...conds, { field, op: defaultOp(nf.kind), value: '' }] }); }} onClose={() => setAdding(false)} />}
    </div>
  );
}

/* ---------- Conditions entre les deux ---------- */
function Chips({ value, options, onChange, label }) {
  return <div className="q-chips" role="radiogroup" aria-label={label}>{options.map(([id, l]) => <button key={id} type="button" role="radio" aria-checked={value === id} className={value === id ? 'on' : ''} onClick={() => onChange(id)}>{l}</button>)}</div>;
}
function PairCard({ c, onChange, onRemove }) {
  const [picking, setPicking] = useState(false);
  const t = pairType(c.type);
  const f = ruleField(c.field);
  const fields = pairFields(t);
  const n = (label, unit) => (
    <label className="re-n"><span>{label}</span><span className="price-input re-num"><input className="input" type="text" inputMode="numeric" value={c.n ?? ''} onChange={(e) => onChange({ ...c, n: e.target.value.replace(/[^0-9]/g, '') })} aria-label={label} />{unit && <span aria-hidden="true">{unit}</span>}</span></label>
  );
  return (
    <div className={'re-cond' + (pairComplete(c) ? '' : ' todo') + (c.neg ? ' neg' : '')}>
      <div className="re-cond-head"><b className="grow re-ptitle">{t?.label}</b><button type="button" className="icon-btn ghost re-x" aria-label="Retirer la condition" onClick={onRemove}><Icon name="close" size={16} /></button></div>
      {fields && <button type="button" className="re-field" onClick={() => setPicking(true)}><span className="grow">{f?.label || 'Choisir l’information'}</span><Icon name="M6 9l6 6 6-6" size={16} /></button>}
      {c.type === 'common' && n('Au moins', 'en commun')}
      {c.type === 'gap' && f && <>
        <Chips label="Écart" value={c.op === 'lte' ? 'lte' : 'gte'} options={[['gte', 'Au moins'], ['lte', 'Au plus']]} onChange={(op) => onChange({ ...c, op })} />
        {n('Écart', f.unit)}
      </>}
      {c.type === 'friends' && n('Au moins', 'proche(s)')}
      {c.type === 'opposed' && n('Au moins', 'paire(s) opposée(s)')}
      {c.type === 'cross' && <>
        <span className="q-lab">Quelle fonction</span>
        <Chips label="Fonction" value={c.fn || ''} options={[['', 'N’importe laquelle'], ...['Ni', 'Ne', 'Si', 'Se', 'Ti', 'Te', 'Fi', 'Fe'].map((f) => [f, f])]} onChange={(fn) => onChange({ ...c, fn: fn || null })} />
        <span className="q-lab">Sa position chez la personne 1</span>
        <Chips label="Position chez la personne 1" value={c.pa} options={POS_SETS} onChange={(pa) => onChange({ ...c, pa })} />
        <span className="q-lab">Sa position chez la personne 2</span>
        <Chips label="Position chez la personne 2" value={c.pb} options={POS_SETS} onChange={(pb) => onChange({ ...c, pb })} />
        <span className="q-lab">Sens</span>
        <Chips label="Sens" value={c.dir || 'either'} options={DIRS} onChange={(dir) => onChange({ ...c, dir })} />
        <small className="muted">Exemples : la dominante de 1 est le démon de 2 ; Fi est consciente chez 1 et d’ombre chez 2 ; la dom de chacun est l’inf de l’autre (dans les deux sens).</small>
      </>}
      {c.type === 'icross' && <>
        <span className="q-lab">Quel instinct</span>
        <Chips label="Instinct" value={c.inst || ''} options={[['', 'N’importe lequel'], ['sp', 'sp'], ['so', 'so'], ['sx', 'sx']]} onChange={(inst) => onChange({ ...c, inst: inst || null })} />
        <span className="q-lab">Sa place chez la personne 1</span>
        <Chips label="Place chez la personne 1" value={c.pa} options={INST_POS} onChange={(pa) => onChange({ ...c, pa })} />
        <span className="q-lab">Sa place chez la personne 2</span>
        <Chips label="Place chez la personne 2" value={c.pb} options={INST_POS} onChange={(pb) => onChange({ ...c, pb })} />
        <span className="q-lab">Sens</span>
        <Chips label="Sens" value={c.dir || 'either'} options={DIRS} onChange={(dir) => onChange({ ...c, dir })} />
      </>}
      {c.type === 'fields' && <>
        <span className="q-lab">Chez la personne 1</span>
        <button type="button" className="re-field" onClick={() => setPicking('fa')}><span className="grow">{ruleField(c.fa)?.label || 'Choisir l’information'}</span><Icon name="M6 9l6 6 6-6" size={16} /></button>
        <Chips label="Comparaison" value={c.rel} options={FIELD_RELS} onChange={(rel) => onChange({ ...c, rel })} />
        <span className="q-lab">Chez la personne 2</span>
        <button type="button" className="re-field" onClick={() => setPicking('fb')}><span className="grow">{ruleField(c.fb)?.label || 'Choisir l’information'}</span><Icon name="M6 9l6 6 6-6" size={16} /></button>
        <span className="q-lab">Sens</span>
        <Chips label="Sens" value={c.dir || 'either'} options={DIRS} onChange={(dir) => onChange({ ...c, dir })} />
        <small className="muted">Exemples : la dominante de 1 est dans les fonctions d’ombre de 2 ; l’âge de 1 est plus grand que celui de 2.</small>
      </>}
      {c.type === 'ennea' && <>
        <Chips label="Lien" value={c.value} options={[['growth', 'Point de croissance'], ['stress', 'Point de stress'], ['arrow', 'L’un ou l’autre'], ['wing', 'Types voisins (ailes)']]} onChange={(value) => onChange({ ...c, value })} />
        {['growth', 'stress'].includes(c.value) && <><span className="q-lab">Sens</span><Chips label="Sens" value={c.dir || 'either'} options={[['either', 'Dans un sens ou l’autre'], ['ordered', 'Le type de 2 est celui de 1'], ['mutual', 'Réciproque']]} onChange={(dir) => onChange({ ...c, dir })} /></>}
      </>}
      {c.type === 'group' && <Chips label="Groupes" value={c.value} options={[['same', 'Même groupe'], ['diff', 'Groupes différents'], ['outside', 'Au moins l’un hors groupe']]} onChange={(value) => onChange({ ...c, value })} />}
      {c.type === 'link' && <>
        <Chips label="Lien" value={c.value} options={[['any', 'N’importe quel lien'], ...LINK_KINDS.map((k) => [k.id, k.label]), ['none', 'Aucun lien']]} onChange={(value) => onChange({ ...c, value })} />
        {c.value !== 'none' && <><span className="q-lab">Intensité du lien</span><Chips label="Intensité" value={c.min || 1} options={[[1, 'Peu importe'], [2, 'Moyenne ou forte'], [3, 'Forte']]} onChange={(min) => onChange({ ...c, min })} /></>}
      </>}
      <Toggle checked={!!c.neg} onChange={(neg) => onChange({ ...c, neg })} label="Inverser : il ne faut PAS que ce soit vrai" />
      {picking && <FieldPickerSheet allowed={picking === true ? fields : null} onPick={(f0) => onChange(picking === true ? { ...c, field: f0 } : { ...c, [picking]: f0 })} onClose={() => setPicking(false)} title={picking === 'fb' ? 'Information de la personne 2' : picking === 'fa' ? 'Information de la personne 1' : 'Quelle information comparer ?'} />}
    </div>
  );
}
function PairTypeSheet({ onPick, onClose }) {
  return (
    <Sheet title="Entre les deux" onClose={onClose}>
      <div className="stack" style={{ gap: 10 }}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Entre les deux</b><span /></div>
        <div className="card-rows">{PAIR_TYPES.map((t) => (
          <button key={t.id} type="button" className="re-pick-row" onClick={() => { onPick(t.id); onClose(); }}><span className="grow">{t.label}</span><Icon name="right" size={16} /></button>
        ))}</div>
      </div>
    </Sheet>
  );
}

/* ---------- Effet ---------- */
function EffectEditor({ w, onChange }) {
  const vals = MODES3.map(([m]) => w[m] || 0);
  const uniform = vals.every((x) => x === vals[0]);
  const [split, setSplit] = useState(!uniform);
  const base = vals.find((x) => x !== 0) ?? 10;
  const sign = base < 0 ? -1 : 1;
  const level = Math.abs(base) || 10;
  const setAll = (x) => onChange({ amitie: x, couple: x, travail: x });
  return (
    <div className="stack" style={{ gap: 10 }}>
      <div className="segmented light" role="tablist" aria-label="Effet">
        <button type="button" role="tab" aria-selected={!split} onClick={() => { setSplit(false); setAll(sign * level); }}>Pareil partout</button>
        <button type="button" role="tab" aria-selected={split} onClick={() => setSplit(true)}>Selon la relation</button>
      </div>
      {!split ? <>
        <div className="segmented light re-sign" role="tablist" aria-label="Sens">
          <button type="button" role="tab" aria-selected={sign > 0} onClick={() => setAll(level)}>Ça rapproche</button>
          <button type="button" role="tab" aria-selected={sign < 0} onClick={() => setAll(-level)}>Ça éloigne</button>
        </div>
        <div className="q-chips" role="radiogroup" aria-label="Force">
          {LEVEL_WORDS.map(([n, l]) => <button key={n} type="button" role="radio" aria-checked={level === n} className={level === n ? 'on' : ''} onClick={() => setAll(sign * n)}>{l} · {sign > 0 ? '+' : '−'}{n}</button>)}
        </div>
      </> : MODES3.map(([m, label]) => {
        const x = w[m] || 0;
        const word = x === 0 ? 'Ne compte pas' : `${x > 0 ? 'Rapproche' : 'Éloigne'} ${(LEVEL_WORDS.find(([n]) => n === Math.abs(x))?.[1] || '').toLowerCase()}`;
        const step = (d) => onChange({ ...w, [m]: Math.max(-20, Math.min(20, x + d)) });
        return (
          <div key={m} className="re-mode">
            <span className="re-mode-l">{label}</span>
            <div className="re-stepper">
              <button type="button" className="icon-btn" aria-label={`Moins en ${label.toLowerCase()}`} disabled={x <= -20} onClick={() => step(-5)}><Icon name="M5 12h14" size={18} stroke={2.4} /></button>
              <span className={'re-stepv' + (x > 0 ? ' pos' : x < 0 ? ' neg' : '')} aria-live="polite"><b>{stepLabel(x)}</b><small>{word}</small></span>
              <button type="button" className="icon-btn" aria-label={`Plus en ${label.toLowerCase()}`} disabled={x >= 20} onClick={() => step(5)}><Icon name="plus" size={18} stroke={2.4} /></button>
            </div>
          </div>
        );
      })}
      <small className="muted">En points ajoutés au score de 0 à 100 (le score part de 55). {effectText(w)}.</small>
    </div>
  );
}

/* ---------- La feuille complète ---------- */
export function RuleSheet({ rule, onClose }) {
  const people = useStore((s) => s.people);
  const links = useStore((s) => s.people_links);
  const secrets = useSecrets(people);
  const [spec, setSpec] = useState(() => (rule ? clone(specOf(rule)) : blankSpec()));
  const [name, setName] = useState(rule?.name || '');
  const [why, setWhy] = useState(rule?.why || '');
  const [pairAdd, setPairAdd] = useState(false);
  const set = (p) => setSpec((s) => ({ ...s, ...p }));
  const auto = specText(spec);
  const finalName = name.trim() || autoName(spec);
  const draft = useMemo(() => ({ id: rule?.id || 'brouillon', ...rowOf(spec, finalName, why) }), [spec, finalName, why, rule?.id]);
  const hits = useMemo(() => (specEmpty(spec) ? [] : ruleMatches(draft, people, links, secrets)), [draft, people, links, spec, secrets]);
  const total = (people.length * (people.length - 1)) / 2;
  const todo = [...spec.A.conds, ...(spec.sameAsA ? [] : spec.B.conds)].some((c) => !condComplete(c)) || spec.pair.some((c) => !pairComplete(c));
  const missing = specEmpty(spec) ? 'Ajoute au moins une condition.' : todo ? 'Termine les conditions encadrées en pointillés, ou retire-les.' : Object.values(spec.w).every((x) => !x) ? 'Choisis un effet.' : null;
  function applyTemplate(t) { setSpec({ ...blankSpec(), ...clone(t.spec) }); setName(t.name); setWhy(t.why); haptic(); }
  function save(e) {
    e.preventDefault();
    if (missing) return;
    const row = rowOf(spec, finalName, why.trim());
    if (rule) update('people_rules', rule.id, row); else insert('people_rules', row);
    haptic('success'); onClose();
  }
  const title = rule ? 'Modifier la règle' : 'Nouvelle règle';
  const insertTag = (tag) => setWhy((w) => (w ? w.replace(/\s*$/, ' ') : '') + tag + ' ');
  return (
    <Sheet title={title} onClose={onClose} full>
      <form className="stack re" onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span /></div>
        <div className="re-body">
          {!rule && (
            <div className="stack" style={{ gap: 6 }}>
              <span className="q-lab">Partir d’un modèle</span>
              <div className="re-templates">{TEMPLATES.map((t) => <button key={t.name} type="button" className="ag-chip" onClick={() => applyTemplate(t)}>{t.name}</button>)}</div>
            </div>
          )}

          <section className="re-sec">
            <h3 className="re-h"><span className="re-step">1</span>Personne 1</h3>
            <small className="muted" style={{ marginTop: -6 }}>Dans chaque duo, Ratio essaie les deux sens : la personne 1 est celle qui remplit ces conditions.</small>
            <GroupEditor g={spec.A} onChange={(A) => set({ A })} who="la personne 1" />
          </section>

          <section className="re-sec">
            <h3 className="re-h"><span className="re-step">2</span>Personne 2</h3>
            <Toggle checked={spec.sameAsA} onChange={(on) => set({ sameAsA: on })} label="Mêmes conditions que la personne 1" />
            {!spec.sameAsA && <>
              <GroupEditor g={spec.B} onChange={(B) => set({ B })} who="la personne 2" />
            </>}
          </section>

          <section className="re-sec">
            <h3 className="re-h"><span className="re-step">3</span>Entre la personne 1 et la personne 2 <small className="muted">facultatif</small></h3>
            {spec.pair.length > 1 && (
              <div className="segmented light" role="tablist" aria-label="Combien de conditions entre les deux">
                <button type="button" role="tab" aria-selected={spec.pairMatch !== 'any'} onClick={() => set({ pairMatch: 'all' })}>Toutes</button>
                <button type="button" role="tab" aria-selected={spec.pairMatch === 'any'} onClick={() => set({ pairMatch: 'any' })}>Au moins une</button>
              </div>
            )}
            {spec.pair.map((c, i) => (
              <div key={i} className="stack" style={{ gap: 6 }}>
                {i > 0 && <span className="re-join">{spec.pairMatch === 'any' ? 'ou' : 'et'}</span>}
                <PairCard c={c} onChange={(x) => set({ pair: spec.pair.map((y, k) => (k === i ? x : y)) })} onRemove={() => set({ pair: spec.pair.filter((_, k) => k !== i) })} />
              </div>
            ))}
            <button type="button" className="re-add" onClick={() => setPairAdd(true)}><Icon name="plus" size={16} stroke={2.4} />Comparer les deux personnes</button>
          </section>

          <section className="re-sec">
            <h3 className="re-h"><span className="re-step">4</span>Alors</h3>
            <EffectEditor w={spec.w} onChange={(w) => set({ w })} />
            <Toggle checked={spec.strong} onChange={(on) => set({ strong: on })} label="Mettre en avant dans « Pourquoi »" />
          </section>

          <section className="re-sec">
            <h3 className="re-h"><span className="re-step">5</span>Comment l’expliquer</h3>
            <label className="q-lab" htmlFor="re-why">Phrase affichée dans la simulation</label>
            <textarea id="re-why" className="input pp-area" rows={2} value={why} onChange={(e) => setWhy(e.target.value)} placeholder="{A} et {B} aiment tous les deux…" />
            <div className="row" style={{ gap: 6 }}>
              <button type="button" className="ag-chip" onClick={() => insertTag('{A}')}>Insérer le prénom 1</button>
              <button type="button" className="ag-chip" onClick={() => insertTag('{B}')}>Insérer le prénom 2</button>
            </div>
            <label className="q-lab" htmlFor="re-name" style={{ marginTop: 6 }}>Nom de la règle</label>
            <input id="re-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={finalName || 'Deux Fi ne se disputent jamais'} />
            <small className="muted">Facultatif : sans nom, la règle est décrite automatiquement.</small>
          </section>

          {rule && <button type="button" className="q-danger" onClick={async () => { if (await ask(`Supprimer la règle « ${rule.name} » ?`)) { remove('people_rules', rule.id); onClose(); } }}><Icon name="trash" size={17} />Supprimer la règle</button>}
        </div>

        <div className="re-live" aria-live="polite">
          <p className="re-sum"><b>{specEmpty(spec) ? 'Ajoute une condition pour commencer.' : auto.charAt(0).toUpperCase() + auto.slice(1)}</b>{!specEmpty(spec) && <> → {effectText(spec.w)}</>}</p>
          {!specEmpty(spec) && (
            <div className="re-hits">
              {hits.length ? <>
                <span className="re-faces" aria-hidden="true">{hits.slice(0, 4).map(([a, b]) => <span key={a.id + b.id} className="re-duo"><PersonFace person={a} size={22} round /><PersonFace person={b} size={22} round /></span>)}</span>
                <small>S’applique à {hits.length} duo{hits.length > 1 ? 's' : ''} sur {total} : {hits.slice(0, 3).map(([a, b]) => `${a.name} et ${b.name}`).join(', ')}{hits.length > 3 ? '…' : ''}</small>
              </> : <small className="muted">Ne s’applique à aucun de tes {total} duos pour l’instant.</small>}
            </div>
          )}
          <Foot label={rule ? 'Enregistrer' : 'Ajouter la règle'} missing={missing} />
        </div>
      </form>
      {pairAdd && <PairTypeSheet onPick={(type) => set({ pair: [...spec.pair, ({ link: { type, value: 'any' }, friends: { type, n: 1 }, gap: { type, op: 'gte', n: '' }, common: { type, n: 1 }, opposed: { type, n: 1 }, cross: { type, pa: 0, pb: 7, dir: 'either', fn: null }, icross: { type, pa: 0, pb: 2, dir: 'either' }, fields: { type, fa: 'heros', fb: 'ombre', rel: 'in', dir: 'ordered' }, ennea: { type, value: 'growth' }, group: { type, value: 'same' } })[type] || { type }] })} onClose={() => setPairAdd(false)} />}
    </Sheet>
  );
}
