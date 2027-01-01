// Ratio — Réglages › Apparence (Plein Jour) : un aperçu en direct en haut, on choisit une rubrique par son icône,
// puis sa couleur, son fond et la couleur de son icône en touchant de grandes pastilles. Les réglages généraux sont dessous.
import { useState } from 'react';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { useStore, update, toast } from '../lib/store.js';
import { ask } from '../lib/ask.js';
import { href } from '../lib/router.js';
import { PJ_TABS, pjOf, RUB_ACCENT, colorLabel } from '../lib/design.js';
import { POP_PJ, HARMO_PJ, newerColor, duoOf, inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import GlassIcon from './GlassIcon.jsx';
import ColorField from './ColorField.jsx';
import Sheet from './Sheet.jsx';
import { Icon } from './ui.jsx';

const SWATCHES = [...POP_PJ, ...HARMO_PJ];
const same = (a, b) => (a || '').toUpperCase() === (b || '').toUpperCase();

/** Rangée de pastilles : « Auto » (ou « Aucun »), les couleurs de la palette, puis « Autre… » */
function Swatches({ label, value, auto, autoLabel = 'Auto', onPick }) {
  const [other, setOther] = useState(false);
  const custom = value && !SWATCHES.some((x) => same(x.c, value));
  return (
    <div className="pja-field">
      <span className="field-label">{label}</span>
      <div className="pja-swatches" role="radiogroup" aria-label={label}>
        <button type="button" role="radio" aria-checked={!value} className={'pja-sw pja-auto' + (!value ? ' on' : '')} onClick={() => { haptic(); onPick(null); }}
          style={auto ? { '--c': auto } : undefined}>
          <span className="pja-dot" style={auto ? { background: auto } : undefined} aria-hidden="true" /><small>{autoLabel}</small>
        </button>
        {SWATCHES.map((x) => (
          <button key={x.c} type="button" role="radio" aria-checked={same(x.c, value)} aria-label={x.name} title={x.name}
            className={'pja-sw' + (same(x.c, value) ? ' on' : '')} onClick={() => { haptic(); onPick(x.c); }}>
            <span className="pja-dot" style={{ background: x.c }} aria-hidden="true" />
          </button>
        ))}
        <button type="button" role="radio" aria-checked={!!custom} className={'pja-sw' + (custom ? ' on' : '')} aria-label="Autre couleur" onClick={() => setOther(true)}>
          <span className="pja-dot pja-more" style={custom ? { background: value } : undefined} aria-hidden="true">{!custom && <Icon name="plus" size={16} stroke={2.4} />}</span>
        </button>
      </div>
      {other && (
        <Sheet title={label} onClose={() => setOther(false)}>
          <ColorField label={label} value={value || auto || '#F59BB8'} onChange={(c) => onPick(c)} />
          <button type="button" className="btn primary block" onClick={() => setOther(false)}>Terminé</button>
        </Sheet>
      )}
    </div>
  );
}

function Preview({ id, cfg, pj }) {
  const accent = cfg.halo || (cfg.bg ? null : RUB_ACCENT[id]) || '#F2F2F2';
  const bg = cfg.bg || '#0B0B0E';
  const ink = cfg.bg ? (cfg.ink || inkFor(cfg.bg)) : '#F5F5F5';
  const label = PJ_TABS.find((t) => t.id === id)?.label || '';
  return (
    <div className="pja-preview" aria-hidden="true" style={{ '--pbg': bg, '--pa': accent, '--pa2': duoOf(accent), '--pink': ink }}>
      <span className="pja-aurora" />
      <span className="pja-head"><b style={{ color: ink }}>{label}</b><span className="pja-gear" /></span>
      <span className="pja-row">
        <GlassIcon kind={id} size={56} />
        <span className="pja-card" style={{ '--tile': accent, '--tile2': duoOf(accent), color: inkFor(accent) }}><small>Carte</small><b>Aa</b></span>
      </span>
      <span className="pja-dock"><span className="pja-nav">{[0, 1, 2, 3].map((i) => <i key={i} style={i === 1 ? { background: accent } : undefined} />)}</span><span className="pja-plus" style={{ background: accent, color: inkFor(accent) }}>+</span></span>
      <small className="pja-cap">{pj.iconMode === 'rubrique' ? 'Icônes aux couleurs des rubriques' : 'Aperçu en direct'}</small>
    </div>
  );
}

export default function PJAppearance() {
  const prefs = usePrefs();
  const pj = pjOf(prefs);
  const [id, setId] = useState('accueil');
  const cfg = pj.tabs?.[id] || {};
  const save = (patch) => setPrefs({ pj: { ...pjOf(prefs), ...patch } });
  const setTab = (tid, patch) => {
    const tabs = { ...(pj.tabs || {}) };
    const next = { ...(tabs[tid] || {}), ...patch };
    Object.keys(next).forEach((k) => (next[k] == null || (typeof next[k] === 'object' && !Object.keys(next[k]).length)) && delete next[k]);
    if (Object.keys(next).length) tabs[tid] = next; else delete tabs[tid];
    save({ tabs });
  };
  const icon = cfg.icon || {};
  const iconMode = icon.mode || 'defaut';
  const label = PJ_TABS.find((t) => t.id === id)?.label || '';
  return (
    <>
      <Preview id={id} cfg={cfg} pj={pj} />

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="caps">Rubrique à personnaliser</h2>
        <div className="pja-tabs" role="tablist" aria-label="Rubrique">
          {PJ_TABS.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === id} className={'pja-tab' + (t.id === id ? ' on' : '')} onClick={() => { haptic(); setId(t.id); }}>
              <GlassIcon kind={t.id} size={40} /><span>{t.label.replace('Outils d’autiste', 'Outils')}</span>
            </button>
          ))}
        </div>
      </section>

      <section className="card stack" style={{ gap: 18 }}>
        <Swatches label={`Couleur · ${label}`} value={cfg.halo} auto={RUB_ACCENT[id]} onPick={(v) => setTab(id, { halo: v })} />
        <span className="muted small" style={{ marginTop: -10 }}>L’aurore du fond, l’onglet actif, le bouton « + » et le bouton principal.</span>
        <Swatches label="Fond de la page" value={cfg.bg} autoLabel="Sombre" onPick={(v) => setTab(id, { bg: v, ink: v ? cfg.ink : null })} />
        <div className="pja-field">
          <span className="field-label">Couleur de l’icône</span>
          <div className="segmented light" role="radiogroup" aria-label="Couleur de l’icône">
            {[['defaut', 'Comme les autres'], ['rubrique', 'Sa rubrique'], ['perso', 'Au choix']].map(([m, l]) => (
              <button key={m} type="button" role="radio" aria-checked={iconMode === m}
                onClick={() => setTab(id, { icon: m === 'defaut' ? null : { ...icon, mode: m, color: m === 'perso' ? icon.color || cfg.halo || RUB_ACCENT[id] : undefined } })}>{l}</button>
            ))}
          </div>
          {iconMode === 'perso' && <Swatches label="Teinte de l’icône" value={icon.color} auto={RUB_ACCENT[id]} autoLabel="Rubrique" onPick={(v) => setTab(id, { icon: v ? { mode: 'perso', color: v } : { mode: 'rubrique' } })} />}
        </div>
        {(cfg.halo || cfg.bg || cfg.icon) && <button type="button" className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)', minHeight: 44 }} onClick={() => setTab(id, { halo: null, bg: null, ink: null, icon: null })}>Remettre {label} par défaut</button>}
      </section>

      <section className="stack" style={{ gap: 10 }}>
        <h2 className="caps">Pour tout Ratio</h2>
        <div className="card stack" style={{ gap: 16 }}>
          <div className="pja-field">
            <span className="field-label">Couleur des icônes</span>
            <div className="segmented light" role="radiogroup" aria-label="Couleur des icônes">
              {[['origine', 'Chacune la sienne'], ['rubrique', 'Celle de leur rubrique']].map(([m, l]) => (
                <button key={m} type="button" role="radio" aria-checked={(pj.iconMode || 'origine') === m} onClick={() => save({ iconMode: m })}>{l}</button>
              ))}
            </div>
            <span className="muted small">« Celle de leur rubrique » accorde chaque icône à la couleur de fond de sa rubrique.</span>
          </div>
          <div className="pja-field">
            <span className="field-label">Quand tu ouvres une liste, un voyage, une pièce…</span>
            <div className="segmented light" role="radiogroup" aria-label="Couleur de l’objet ouvert">
              {[['aucun', 'Rien'], ['halo', 'Lueur'], ['complet', 'Tout le fond']].map(([m, l]) => (
                <button key={m} type="button" role="radio" aria-checked={pj.listMode === m} onClick={() => save({ listMode: m })}>{l}</button>
              ))}
            </div>
            <span className="muted small">Sa couleur colore le haut de la page (lueur) ou toute la page.</span>
          </div>
          <Swatches label="Bouton principal" value={pj.button} autoLabel="Rubrique" onPick={(v) => save({ button: v })} />
        </div>
        <a className="card row" href={href('/reglages/police')} style={{ minHeight: 56 }}><Icon name="M4 20l6-16h1l6 16M7 14h8" size={18} /><span className="grow">Police des titres<span className="muted small" style={{ display: 'block' }}>{pj.font || 'Bricolage Grotesque'}</span></span><Icon name="right" size={16} /></a>
        <ModernizeColors />
        {Object.keys(pj.tabs || {}).length > 0 && (
          <button type="button" className="link" style={{ alignSelf: 'center', color: 'var(--muted)', minHeight: 44 }}
            onClick={async () => { if (await ask('Remettre toutes les rubriques à leurs couleurs d’origine ?')) save({ tabs: {}, iconMode: 'origine', button: null }); }}>Tout remettre par défaut</button>
        )}
      </section>
    </>
  );
}

/** Remplace les couleurs de l'ancienne palette (rose poudré, lin, bordeaux…) par leurs équivalentes vives */
function ModernizeColors() {
  const st = useStore((x) => x);
  const prefs = usePrefs();
  const TABLES = ['lists', 'categories', 'calendars', 'trips', 'routines', 'house_rooms', 'split_groups'];
  const todo = TABLES.flatMap((t) => (st[t] || []).filter((r) => newerColor(r.color)).map((r) => [t, r]));
  const prefCols = Object.entries(prefs.listColors || {}).filter(([, c]) => newerColor(c));
  const n = todo.length + prefCols.length;
  if (!n) return null;
  async function run() {
    if (!await ask(`Passer ${n} couleur${n > 1 ? 's' : ''} à la palette vive ? Rose poudré devient Rose, Lin devient Sable, Bordeaux devient Framboise… Dans le design Original aussi. Tu pourras les rechanger une à une.`)) return;
    for (const [t, r] of todo) await update(t, r.id, { color: newerColor(r.color) });
    if (prefCols.length) await setPrefs({ listColors: { ...(prefs.listColors || {}), ...Object.fromEntries(prefCols.map(([lid, c]) => [lid, newerColor(c)])) } });
    toast('Couleurs mises à jour.');
  }
  return (
    <div className="card stack" style={{ gap: 8 }}>
      <b>Palette vive</b>
      <span className="muted small">{n} élément{n > 1 ? 's' : ''} (listes, catégories, voyages…) garde{n > 1 ? 'nt' : ''} les couleurs de l’Original ({colorLabel('#FCCCDC')}, {colorLabel('#E4DDD3')}…).</span>
      <button type="button" className="btn" onClick={run}>Passer à la palette vive</button>
    </div>
  );
}
