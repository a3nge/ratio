import { isPJ } from '../lib/design.js';
/* Ratio — réglages du grain : intensité générale, niveau par type d'élément et par rubrique, aperçu en direct. */
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { GRAIN_DEFAULT, GRAIN_KINDS, GRAIN_LEVELS, GRAIN_SECTIONS, SECTION_KINDS, GRAIN_OBJECTS, grainLayers, sectionGrain, sectionZones, sectionObjects, mixHex } from '../lib/day.js';
import { useState } from 'react';
import { inkFor } from '../lib/colors.js';
import { href } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from './ui.jsx';

const PRESETS = [
  { label: 'Sans', k: 0 },
  { label: 'Léger', k: 0.25 },
  { label: 'Moyen', k: 0.5 },
  { label: 'Marqué', k: 0.8 },
  { label: 'Fort', k: 1.2 },
];
const factor = (lvl) => GRAIN_LEVELS.find((x) => x.id === lvl)?.f ?? 1;

/** Choix d'un niveau : Sans, Léger, Normal, Fort */
export function LevelSeg({ value = 'normal', onChange, label }) {
  return (
    <div className="level-seg" role="radiogroup" aria-label={label}>
      {GRAIN_LEVELS.map((l) => (
        <button key={l.id} type="button" role="radio" aria-checked={value === l.id} aria-pressed={value === l.id} onClick={() => { haptic(); onChange(l.id); }}>{l.label}</button>
      ))}
    </div>
  );
}

function setSection(prefs, id, lvl) {
  const sections = { ...(prefs.grainSections || {}) };
  (prefs.grainOff || []).forEach((x) => { if (!sections[x]) sections[x] = 'off'; });
  sections[id] = lvl;
  setPrefs({ grainSections: sections, grainOff: [] });
}

function setZone(prefs, section, kind, lvl) {
  const all = { ...(prefs.grainZones || {}) };
  all[section] = { ...(all[section] || {}), [kind]: lvl };
  setPrefs({ grainZones: all });
}
function setObject(prefs, section, id, lvl) {
  const all = { ...(prefs.grainObjects || {}) };
  all[section] = { ...(all[section] || {}), [id]: lvl };
  setPrefs({ grainObjects: all });
}
/** Réglage du grain d'une rubrique : toute la rubrique, puis chaque type d'objet séparément (ex. événements courts / longs) */
/** Plein Jour : pas de grain, donc pas de réglage */
export function GrainQuick(props) {
  return isPJ(usePrefs()) ? null : <GrainQuickInner {...props} />;
}
function GrainQuickInner({ section, title = 'Grain dans cette rubrique' }) {
  const prefs = usePrefs();
  const k = prefs.grain ?? GRAIN_DEFAULT;
  const objs = sectionObjects(prefs, section);
  const objects = GRAIN_OBJECTS[section] || [];
  const zones = sectionZones(prefs, section);
  const kinds = objects.length ? [] : (SECTION_KINDS[section] || []).map((id) => GRAIN_KINDS.find((x) => x.id === id)).filter(Boolean);
  const [open, setOpen] = useState(Object.keys(objects.length ? objs : zones).length > 0);
  return (
    <section className="card stack" style={{ gap: 10 }} aria-label={title}>
      <div className="between">
        <b>{title}</b>
        <a className="link small" href={href('/reglages/grain')}>Tout le site <Icon name="right" size={12} /></a>
      </div>
      <LevelSeg label={title} value={sectionGrain(prefs, section)} onChange={(lvl) => setSection(prefs, section, lvl)} />
      {objects.length > 0 && (open ? (
        <div className="stack" style={{ gap: 0, margin: '0 -14px' }}>
          {objects.map((o) => (
            <div key={o.id} className="grain-row">
              <span><b style={{ display: 'block' }}>{o.label}</b><span className="muted small">{o.desc}</span></span>
              <LevelSeg label={`Grain : ${o.label}`} value={objs[o.id] || 'normal'} onChange={(lvl) => setObject(prefs, section, o.id, lvl)} />
            </div>
          ))}
        </div>
      ) : <button type="button" className="link small" style={{ alignSelf: 'flex-start', minHeight: 44 }} onClick={() => setOpen(true)}>Régler chaque type d’objet séparément</button>)}
      {kinds.length > 0 && (open ? (
        <div className="stack" style={{ gap: 0, margin: '0 -14px' }}>
          {kinds.map((x) => (
            <div key={x.id} className="grain-row">
              <span><b style={{ display: 'block' }}>{x.label}</b><span className="muted small">{x.desc}</span></span>
              <LevelSeg label={`Grain : ${x.label}`} value={zones[x.id] || 'normal'} onChange={(lvl) => setZone(prefs, section, x.id, lvl)} />
            </div>
          ))}
        </div>
      ) : <button type="button" className="link small" style={{ alignSelf: 'flex-start' }} onClick={() => setOpen(true)}>Régler chaque zone séparément</button>)}
      {k <= 0.01 && <span className="muted small">Le grain est coupé partout : <button className="link small" onClick={() => setPrefs({ grain: GRAIN_DEFAULT })}>le remettre</button>.</span>}
    </section>
  );
}

/** Aperçu de chaque type d'élément, à l'intensité choisie */
function Gallery({ k, kinds }) {
  const g = (kind) => grainLayers(k * factor(kinds[kind] || 'normal'));
  const bg = (kind, c) => `${g(kind)}, ${c}`;
  const pink = '#F29CB8', blue = '#428ECA', green = '#8DB051';
  const cup = "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Cpath d='M80 56V24a8 8 0 0 1 16 0v32a8 8 0 0 1-16 0Zm40 8a8 8 0 0 0 8-8V24a8 8 0 0 0-16 0v32a8 8 0 0 0 8 8Zm32 0a8 8 0 0 0 8-8V24a8 8 0 0 0-16 0v32a8 8 0 0 0 8 8Zm96 56v8a40 40 0 0 1-37.51 39.91a96.59 96.59 0 0 1-27 40.09H208a8 8 0 0 1 0 16H32a8 8 0 0 1 0-16h24.54A96.3 96.3 0 0 1 24 136V88a8 8 0 0 1 8-8h176a40 40 0 0 1 40 40Zm-16 0a24 24 0 0 0-16-22.62V136a95.78 95.78 0 0 1-1.2 15A24 24 0 0 0 232 128Z'/%3E%3C/svg%3E\")";
  return (
    <div className="grain-gallery" aria-label="Aperçu">
      <figure><div className="gg-box" style={{ background: bg('zone', pink) }}><b style={{ color: inkFor(pink) }}>Activité faite</b></div><figcaption>Activités et zones</figcaption></figure>
      <figure><div className="gg-box" style={{ background: 'var(--surface-2)' }}><span style={{ width: 30, height: 30, background: bg('icon', blue), WebkitMaskImage: cup, maskImage: cup, WebkitMaskSize: 'contain', maskSize: 'contain' }} /></div><figcaption>Icône d’une activité à faire</figcaption></figure>
      <figure><div className="gg-box" style={{ background: bg('event', `color-mix(in srgb, ${green} 22%, var(--surface))`), boxShadow: `inset 4px 0 0 ${green}`, justifyItems: 'start', paddingLeft: 16 }}><span className="small"><b>19:30</b> Dîner chez Léa</span></div><figcaption>Événement</figcaption></figure>
      <figure><div className="gg-box" style={{ background: bg('hero', `linear-gradient(135deg, ${pink}, ${mixHex(pink, '#702F3B', 0.6)})`) }}><b style={{ color: '#1A1214' }}>Bandeau</b></div><figcaption>Bandeaux et cartes</figcaption></figure>
      <figure><div className="gg-box" style={{ background: 'var(--surface-2)' }}><span style={{ padding: '4px 10px', borderRadius: 9, fontWeight: 700, fontSize: 12, background: bg('badge', '#F5CF8B'), color: '#1A1214' }}>En retard</span></div><figcaption>Étiquettes</figcaption></figure>
      <figure><div className="gg-box" style={{ background: 'var(--surface-2)' }}><span style={{ width: 38, height: 38, borderRadius: '50%', display: 'grid', placeItems: 'center', fontWeight: 800, background: bg('face', '#A6C888'), color: '#1A1214' }}>L</span></div><figcaption>Initiales</figcaption></figure>
    </div>
  );
}

export default function GrainSettings() {
  const prefs = usePrefs();
  const k = prefs.grain ?? GRAIN_DEFAULT;
  const kinds = prefs.grainKinds || {};
  const setKind = (id, lvl) => setPrefs({ grainKinds: { ...kinds, [id]: lvl } });
  const changed = prefs.grain != null || Object.keys(kinds).length > 0 || Object.keys(prefs.grainSections || {}).length > 0 || (prefs.grainOff || []).length > 0;
  return (
    <section className="stack" style={{ gap: 14 }}>
      <p className="muted" style={{ margin: 0 }}>Le grain donne une texture de papier aux couleurs. Règle-le pour tout le site, puis affine par type d’élément ou par rubrique : l’aperçu suit en direct.</p>
      <Gallery k={k} kinds={kinds} />

      <span className="caps">Intensité générale</span>
      <div className="card stack" style={{ gap: 12 }}>
        <div className="chips" role="radiogroup" aria-label="Intensité" style={{ marginRight: 0, flexWrap: 'wrap' }}>
          {PRESETS.map((p) => <button key={p.label} type="button" role="radio" aria-checked={Math.abs(k - p.k) < 0.01} aria-pressed={Math.abs(k - p.k) < 0.01} onClick={() => { haptic(); setPrefs({ grain: p.k }); }}>{p.label}</button>)}
        </div>
        <label className="field">
          <span className="field-label between">Réglage fin <b>{k <= 0.01 ? 'Sans grain' : `${Math.round(k * 100)} %`}</b></span>
          <input type="range" min="0" max="1.5" step="0.05" value={k} onChange={(e) => setPrefs({ grain: Number(e.target.value) })} aria-label="Intensité du grain" style={{ width: '100%', accentColor: 'var(--pink)' }} />
        </label>
      </div>

      <span className="caps">Par type d’élément</span>
      <div className="card" style={{ padding: 0 }}>
        {GRAIN_KINDS.map((x) => (
          <div key={x.id} className="grain-row">
            <span><b style={{ display: 'block' }}>{x.label}</b><span className="muted small">{x.desc}</span></span>
            <LevelSeg label={x.label} value={kinds[x.id] || 'normal'} onChange={(lvl) => setKind(x.id, lvl)} />
          </div>
        ))}
      </div>

      <span className="caps">Par rubrique</span>
      <div className="card" style={{ padding: 0 }}>
        {GRAIN_SECTIONS.map((x) => (
          <div key={x.id} className="grain-row">
            <b>{x.label}</b>
            <LevelSeg label={`Grain : ${x.label}`} value={sectionGrain(prefs, x.id)} onChange={(lvl) => setSection(prefs, x.id, lvl)} />
          </div>
        ))}
      </div>
      <p className="muted small" style={{ margin: 0 }}>Chaque activité garde aussi sa propre texture (Uni, Grain, Dégradé, Aurore), choisie dans sa couleur. Tu retrouves le réglage de la rubrique dans les réglages de la Journée, du Ménage, de l’Agenda et du Partage.</p>
      {changed && <button className="btn block" onClick={() => { haptic(); setPrefs({ grain: null, grainKinds: {}, grainSections: {}, grainOff: [], grainZones: {}, grainObjects: {} }); }}>Revenir aux réglages par défaut</button>}
    </section>
  );
}
