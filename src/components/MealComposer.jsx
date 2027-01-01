/**
 * Composer un repas élément par élément (« Nuggets », « Pâtes › Spaghetti »…), avec l'assiette en direct.
 * Chaque élément est dessiné à plat dans l'assiette ; on peut le préciser ou changer son dessin.
 */
import { useRef, useState } from 'react';
import { useDragSort } from '../lib/dragSort.js';
import Sheet from './Sheet.jsx';
import Plate from './Plate.jsx';
import { Icon, DragHandle } from './ui.jsx';
import { DurationField } from './ListParts.jsx';
import { FOOD_GROUPS, searchFoods, kidsOf, foodOf, itemsTitle } from '../lib/foods.js';
import { ART_CHOICES, hasArt, roleOf } from '../lib/foodArt.js';
import { fold } from '../lib/fuzzy.js';
import { usePrefs } from '../lib/prefs.js';
import { useStore, insert, update, remove, toast } from '../lib/store.js';
import { haptic } from '../lib/haptics.js';
import { ymd } from '../lib/dates.js';

const ROLE_LABEL = { main: 'au centre', bed: 'en fond', dollop: 'au bord', top: 'parsemé' };

/** Préciser un élément (« Pâtes » → « Spaghetti ») ou choisir son dessin */
function ItemSheet({ item, onChange, onRemove, onClose, onMove, index, count }) {
  const parent = item.p || (foodOf(item.n)?.kids ? item.n : null);
  const kids = parent ? kidsOf(parent) : [];
  const known = hasArt({ n: item.n, p: item.p });
  return (
    <Sheet title={item.n} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{item.n}</b><span />
        </div>
        <div className="mc-hero"><Plate items={[item]} size={170} /></div>
        {kids.length > 0 && (
          <div className="field">
            <span className="field-label">Préciser</span>
            <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
              <button type="button" aria-pressed={item.n === parent} onClick={() => onChange({ n: parent })}>{parent}, sans préciser</button>
              {kids.map((k) => <button key={k.name} type="button" aria-pressed={item.n === k.name} onClick={() => onChange({ n: k.name, p: parent })}>{k.name}</button>)}
            </div>
          </div>
        )}
        <div className="field">
          <span className="field-label">Dessin dans l’assiette</span>
          <div className="mc-arts" role="radiogroup" aria-label="Dessin">
            {known && (
              <button type="button" role="radio" aria-checked={!item.a} onClick={() => { haptic(); onChange({ ...item, a: undefined }); }}>
                <Plate items={[{ n: item.n, p: item.p }]} size={64} /><span>Automatique</span>
              </button>
            )}
            {ART_CHOICES.map(([label, a]) => (
              <button key={a} type="button" role="radio" aria-checked={item.a === a} onClick={() => { haptic(); onChange({ ...item, a }); }}>
                <Plate items={[{ n: label, a }]} size={64} /><span>{label}</span>
              </button>
            ))}
          </div>
          <span className="muted small">Illustrations : Fluent Emoji (Microsoft).</span>
        </div>
        {count > 1 && (
          <div className="row" style={{ gap: 8 }}>
            <button type="button" className="btn grow" disabled={index === 0} onClick={() => onMove(-1)}><Icon name="M12 19V5M6 11l6-6 6 6" size={16} />Avant</button>
            <button type="button" className="btn grow" disabled={index === count - 1} onClick={() => onMove(1)}><Icon name="M12 5v14M6 13l6 6 6-6" size={16} />Après</button>
          </div>
        )}
        <button type="button" className="q-danger" onClick={onRemove}><Icon name="trash" size={17} />Retirer de l’assiette</button>
      </div>
    </Sheet>
  );
}

export default function MealComposer({ meal, date, slot, heading, ownerId, onDone, onToPool }) {
  const prefs = usePrefs();
  const itemsOk = useStore((st) => st.mealItemsAvailable);
  const extras = useStore((st) => st.mealExtrasAvailable);
  const prepOk = useStore((st) => st.mealPrepAvailable);
  const cats = prefs.mealCategories || [];
  const start = meal?.items?.length ? meal.items : meal?.title ? [{ n: meal.title }] : [];
  const uid = useRef(0);
  const tag = (x) => ({ ...x, _k: 'k' + (uid.current++) });
  const [items, setItems] = useState(() => start.map(tag));
  const listRef = useRef(null);
  const dnd = useDragSort((ids) => { haptic(); setItems((xs) => ids.map((k) => xs.find((x) => x._k === k)).filter(Boolean)); });
  const clean = (xs) => xs.map(({ _k, ...x }) => x);
  const move = (i, d) => setItems((xs) => { const j = i + d; if (j < 0 || j >= xs.length) return xs; const c = [...xs]; [c[i], c[j]] = [c[j], c[i]]; setOpen(j); return c; });
  const [name, setName] = useState(meal?.items?.length && meal.title !== itemsTitle(meal.items) ? meal.title : '');
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(null);        // index de l'élément ouvert
  const [family, setFamily] = useState(null);    // famille dont on montre les précisions
  const [details, setDetails] = useState(false);
  const [category, setCategory] = useState(meal?.category || null);
  const [servings, setServings] = useState(meal?.servings ?? null);
  const [prep, setPrep] = useState(meal?.prep_minutes ?? null);
  const [ingredients, setIngredients] = useState(meal?.ingredients || '');
  const [notes, setNotes] = useState(meal?.notes || '');
  const results = searchFoods(q, 12);

  const add = (n, p) => {
    haptic();
    setItems((xs) => {
      if (xs.some((x) => fold(x.n) === fold(n))) return xs;
      const it = tag(p ? { n, p } : { n });
      // Rangé à sa place logique : un féculent avant la viande, la viande avant les légumes (modifiable ensuite)
      const r = roleOf(it);
      if (r.role !== 'main') return [...xs, it];
      const at = xs.findIndex((x) => { const q = roleOf(x); return q.role === 'main' && q.rank > r.rank; });
      return at < 0 ? [...xs, it] : [...xs.slice(0, at), it, ...xs.slice(at)];
    });
    setQ('');
    setFamily(null);
  };
  const tapFamily = (it) => (it.kids.length ? setFamily(family === it.name ? null : it.name) : add(it.name));

  async function save() {
    if (!items.length && !name.trim()) { toast('Ajoute au moins un élément à l’assiette.'); return; }
    const title = name.trim() || itemsTitle(items);
    const saved = clean(items);
    const row = { title, ...(itemsOk ? { items: saved.length ? saved : null } : {}), ingredients: ingredients.trim() || null, notes: notes.trim() || null,
      ...(prepOk ? { prep_minutes: prep } : {}), ...(extras ? { servings, category } : {}) };
    haptic();
    if (meal) await update('meals', meal.id, row);
    else await insert('meals', { ...row, date: ymd(date), slot, ...(ownerId ? { user_id: ownerId } : {}) });
    onDone();
  }
  async function del() { await remove('meals', meal.id); onDone(); }

  return (
    <Sheet title={heading} onClose={onDone}>
      <div className="stack mc" style={{ gap: 14 }}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onDone}><Icon name="close" size={18} /></button>
          <b>{heading}</b><span />
        </div>
        <div className="mc-hero"><Plate items={items} size={200} /></div>

        {items.length > 0 && (
          <div className="field">
            <span className="field-label">Dans l’assiette <span className="muted">· glisse ≡ pour réordonner</span></span>
            <div className="mc-list" ref={listRef}>
              {items.map((it, i) => (
                <div key={it._k} data-id={it._k} className="drag-row mc-row">
                  <button type="button" className="mc-row-main" onClick={() => setOpen(i)} aria-label={`${it.n} : préciser, changer le dessin ou déplacer`}>
                    <Plate items={[it]} size={36} />
                    <span className="grow">{it.p && <small>{it.p} › </small>}<b>{it.n}</b></span>
                    <small className="muted">{ROLE_LABEL[roleOf(it).role]}</small>
                  </button>
                  {items.length > 1 && <DragHandle dnd={dnd} id={it._k} box={() => listRef.current} label={it.n} />}
                </div>
              ))}
            </div>
          </div>
        )}

        <label className="field"><span className="field-label">Nom du plat</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder={itemsTitle(items) || 'Lasagnes de mamie, Curry du dimanche…'} />
          <span className="muted small">{name.trim() ? 'Affiché à la place des aliments, qui restent dessinés dans l’assiette.' : 'Laisse vide pour afficher les aliments de l’assiette.'}</span></label>
        <label className="field"><span className="field-label">Ajouter un élément</span>
          <input className="input" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Nuggets, spaghetti, haricots verts…" enterKeyHint="done"
            onKeyDown={(e) => { if (e.key === 'Enter' && q.trim()) { e.preventDefault(); add(results[0] && fold(results[0].name) === fold(q.trim()) ? results[0].name : q.trim(), results[0]?.parent); } }} /></label>

        {q.trim() ? (
          <div className="mc-results">
            {results.map((f) => (
              <button key={f.name} type="button" onClick={() => add(f.name, f.parent)}>
                {f.parent && <small>{f.parent} ›</small>}<span>{f.name}</span>{f.kids ? <small>{f.kids} précisions</small> : null}
              </button>
            ))}
            {!results.some((f) => fold(f.name) === fold(q.trim())) && (
              <button type="button" className="mc-free" onClick={() => add(q.trim())}><Icon name="plus" size={16} stroke={2.4} />Ajouter « {q.trim()} »</button>
            )}
          </div>
        ) : (
          <div className="mc-families">
            {FOOD_GROUPS.map((g) => (
              <section key={g.title}>
                <h3 className="caps">{g.title}</h3>
                <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
                  {g.items.map((it) => (
                    <button key={it.name} type="button" aria-expanded={it.kids.length ? family === it.name : undefined} aria-pressed={items.some((x) => x.n === it.name || x.p === it.name)} onClick={() => tapFamily(it)}>
                      {it.name}{it.kids.length ? <Icon name={family === it.name ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} size={14} /> : null}
                    </button>
                  ))}
                </div>
                {g.items.some((it) => it.name === family) && (
                  <div className="mc-kids">
                    <button type="button" onClick={() => add(family)}>{family}, sans préciser</button>
                    {kidsOf(family).map((k) => <button key={k.name} type="button" aria-pressed={items.some((x) => x.n === k.name)} onClick={() => add(k.name, family)}>{k.name}</button>)}
                  </div>
                )}
              </section>
            ))}
          </div>
        )}

        <button type="button" className="mc-more" aria-expanded={details} onClick={() => setDetails(!details)}>
          <span>Temps, personnes, ingrédients…</span><Icon name={details ? 'M6 15l6-6 6 6' : 'M6 9l6 6 6-6'} size={16} />
        </button>
        {details && (
          <div className="stack" style={{ gap: 12 }}>
            {extras && cats.length > 0 && (
              <div className="field"><span className="field-label">Catégorie</span>
                <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
                  <button type="button" aria-pressed={!category} onClick={() => setCategory(null)}>Aucune</button>
                  {cats.map((c) => <button key={c.name} type="button" aria-pressed={category === c.name} onClick={() => setCategory(c.name)}><span className="dot" style={{ background: c.color, width: 10, height: 10, marginRight: 6 }} aria-hidden="true" />{c.name}</button>)}
                </div>
              </div>
            )}
            {extras && (
              <div className="field"><span className="field-label">Nombre de personnes</span>
                <div className="servings">
                  <button type="button" className="icon-btn" aria-label="Une personne de moins" disabled={!servings} onClick={() => setServings(servings > 1 ? servings - 1 : null)}><Icon name="M5 12h14" size={18} /></button>
                  <b aria-live="polite">{servings ? `${servings} personne${servings > 1 ? 's' : ''}` : 'Non précisé'}</b>
                  <button type="button" className="icon-btn" aria-label="Une personne de plus" onClick={() => setServings(Math.min(99, (servings || 0) + 1))}><Icon name="plus" size={18} /></button>
                </div>
              </div>
            )}
            {prepOk && <DurationField label="Temps de préparation (environ)" value={prep} onChange={setPrep} />}
            <label className="field"><span className="field-label">Autres ingrédients à acheter, un par ligne</span>
              <textarea className="input" rows={3} value={ingredients} onChange={(e) => setIngredients(e.target.value)} placeholder={'Crème fraîche\nParmesan'} />
              <span className="muted small">Les éléments de l’assiette partent déjà dans les courses.</span></label>
            <label className="field"><span className="field-label">Notes (facultatif)</span>
              <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Recette, lien, invités…" /></label>
          </div>
        )}

        {meal && (
          <div className="between" style={{ flexWrap: 'wrap', gap: 8 }}>
            {onToPool && slot !== 'semaine' ? <button type="button" className="link" onClick={onToPool}>Remettre dans la semaine, sans jour</button> : <span />}
            <button type="button" className="q-danger" onClick={del}><Icon name="trash" size={17} />Supprimer</button>
          </div>
        )}
        <div className="q-foot"><button type="button" className="btn primary q-main" onClick={save}>{meal ? 'Enregistrer' : 'Mettre au menu'}</button></div>
      </div>
      {open != null && items[open] && (
        <ItemSheet item={items[open]} index={open} count={items.length} onMove={(d) => move(open, d)} onClose={() => setOpen(null)}
          onChange={(it) => setItems((xs) => xs.map((x, i) => (i === open ? { ...it, _k: x._k } : x)))}
          onRemove={() => { setItems((xs) => xs.filter((_, i) => i !== open)); setOpen(null); }} />
      )}
    </Sheet>
  );
}
