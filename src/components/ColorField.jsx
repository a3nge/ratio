/* Ratio — choix d'une couleur, partout dans l'appli :
   Couleurs de Ratio · Nuancier (celui de la Journée) · Personnalisée (grille, spectre, curseurs, HEX, couleurs enregistrées). */
import { useEffect, useRef, useState } from 'react';
import { POP as POP_ORIG, POP_PJ, inkFor, autoDuo, customDuoOf } from '../lib/colors.js';
import { isPJ } from '../lib/design.js';
import { palettesOf } from '../lib/combos.js';
import { DAY_COLORS, NUANCIER } from '../lib/day.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { haptic } from '../lib/haptics.js';
import { toast } from '../lib/store.js';
import { Icon, Grain } from './ui.jsx';

/* ---------- Conversions ---------- */
export const normHex = (v) => {
  let h = String(v || '').trim().replace(/^#/, '');
  if (/^[0-9a-f]{3}$/i.test(h)) h = h.split('').map((c) => c + c).join('');
  return /^[0-9a-f]{6}$/i.test(h) ? '#' + h.toUpperCase() : null;
};
const toRgb = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (r, g, b) => '#' + [r, g, b].map((x) => Math.round(Math.max(0, Math.min(255, x))).toString(16).padStart(2, '0')).join('').toUpperCase();
function hslHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return toHex(f(0) * 255, f(8) * 255, f(4) * 255);
}
function hexHsl(hex) {
  const [r, g, b] = toRgb(hex).map((x) => x / 255);
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2;
  if (max === min) return [0, 0, l * 100];
  const d = max - min;
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [h * 60, s * 100, l * 100];
}
const same = (a, b) => (a || '').toUpperCase() === (b || '').toUpperCase();

// Grille façon iPhone : une ligne de gris, puis 12 teintes sur 9 clartés
const GRID_HUES = [200, 215, 235, 265, 290, 330, 355, 15, 35, 48, 60, 90];
const GRID = [
  Array.from({ length: 12 }, (_, i) => toHex(255 - i * (255 / 11), 255 - i * (255 / 11), 255 - i * (255 / 11))),
  ...[18, 26, 35, 44, 53, 62, 71, 80, 88].map((l) => GRID_HUES.map((h) => hslHex(h, l > 80 ? 75 : 85, l))),
];

const SITE = [...POP_ORIG, ...POP_PJ];
const tabOf = (v) => (SITE.some((x) => same(x.c, v)) ? 'ratio' : DAY_COLORS.some((x) => same(x.c, v)) ? 'nuancier' : 'perso');
const tabOfP = (v, prefs) => { const t = tabOf(v); return t === 'perso' && palettesOf(prefs).some((p) => p.combos.some((c) => same(c.bg, v))) ? 'palettes' : t; };

/** Spectre : teinte de gauche à droite, du clair (haut) au sombre (bas) */
function Spectrum({ value, onPick }) {
  const box = useRef(null);
  const [h, , l] = hexHsl(value);
  const pick = (e) => {
    const r = box.current.getBoundingClientRect();
    const x = Math.max(0, Math.min(1, (e.clientX - r.left) / r.width));
    const y = Math.max(0, Math.min(1, (e.clientY - r.top) / r.height));
    onPick(hslHex(x * 360, 100, (1 - y) * 100));
  };
  return (
    <div ref={box} className="cf-spectrum" role="slider" aria-label="Spectre des couleurs" aria-valuetext={value} tabIndex={0}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); pick(e); }}
      onPointerMove={(e) => { if (e.buttons) pick(e); }}>
      <span className="cf-spectrum-dot" style={{ left: `${(h / 360) * 100}%`, top: `${100 - l}%`, background: value }} />
    </div>
  );
}

/** Curseurs rouge, vert, bleu */
function Sliders({ value, onPick }) {
  const [r, g, b] = toRgb(value);
  const rows = [
    { k: 0, label: 'Rouge', v: r, from: toHex(0, g, b), to: toHex(255, g, b) },
    { k: 1, label: 'Vert', v: g, from: toHex(r, 0, b), to: toHex(r, 255, b) },
    { k: 2, label: 'Bleu', v: b, from: toHex(r, g, 0), to: toHex(r, g, 255) },
  ];
  return (
    <div className="cf-sliders">
      {rows.map((x) => (
        <label key={x.k} className="cf-slider">
          <span className="cf-slider-head"><span>{x.label}</span><b>{x.v}</b></span>
          <input type="range" min="0" max="255" value={x.v} style={{ '--from': x.from, '--to': x.to }} aria-label={x.label}
            onChange={(e) => { const c = [r, g, b]; c[x.k] = Number(e.target.value); onPick(toHex(...c)); }} />
        </label>
      ))}
    </div>
  );
}

export default function ColorField({ value, onChange, label = 'Couleur', onCombo, noPalettes = false, noDuo = false }) {
  const prefs = usePrefs();
  const pjMode = isPJ(prefs);
  const POP = pjMode ? POP_PJ : POP_ORIG;
  const palettes = palettesOf(prefs);
  const saved = prefs.colors || [];
  const [tab, setTab] = useState(() => { const t = tabOfP(value, prefs); return noPalettes && t === 'palettes' ? 'perso' : t; });
  const [mode, setMode] = useState('grille');
  const [hex, setHex] = useState(value || '');
  const [naming, setNaming] = useState(null);
  const [editSaved, setEditSaved] = useState(false);
  useEffect(() => setHex(value || ''), [value]);
  const pick = (c) => { haptic(); onChange(c); };
  const swatch = (c, name) => (
    <button key={c + name} type="button" className={'swatch' + (same(c, value) ? ' on' : '')} style={{ background: c }}
      aria-label={name} aria-pressed={same(c, value)} title={name} onClick={() => pick(c)}><Grain /></button>
  );
  function commitHex() {
    const h = normHex(hex);
    if (h) { if (!same(h, value)) pick(h); } else { setHex(value || '');  }
  }
  async function saveColor() {
    const name = (naming || '').trim();
    if (!name) { setNaming(null); return; }
    await setPrefs({ colors: [...saved.filter((x) => x.name !== name), { name, hex: normHex(value) || value }] });
    setNaming(null);
    toast(`Couleur « ${name} » enregistrée.`);
  }

  return (
    <div className="field color-field">
      <span className="field-label">{label}</span>
      <div className="segmented light cf-tabs" role="tablist" aria-label="Type de couleurs">
        {[['ratio', 'Ratio'], ['nuancier', 'Nuancier'], ...(noPalettes ? [] : [['palettes', 'Palettes']]), ['perso', 'Perso']].filter(Boolean).map(([id, l]) => (
          <button key={id} type="button" role="tab" aria-selected={tab === id} onClick={() => setTab(id)}>{l}</button>
        ))}
      </div>

      {tab === 'ratio' && (
        <>
          <div className="swatches">{POP.map((x) => swatch(x.c, x.name))}</div>
        </>
      )}
      {tab === 'nuancier' && (
        <div className="cf-themes">
          {NUANCIER.map((t) => (
            <div key={t.theme} className="cf-theme">
              <span className="cf-theme-name">{t.theme}</span>
              <div className="cf-ramp">{t.colors.map((x) => swatch(x.c, `${x.name} (${t.theme})`))}</div>
            </div>
          ))}
        </div>
      )}
      {tab === 'palettes' && (
        <div className="cf-themes">
          {palettes.map((pl) => (
            <div key={pl.id} className="cf-pal">
              <span className="cf-pal-name">{pl.name}</span>
              <div className="cf-combos">
                {pl.combos.map((c) => (
                  <button key={c.id} type="button" className={'cf-combo' + (same(c.bg, value) ? ' on' : '')}
                    aria-label={`${c.name || c.bg} (${pl.name})`} aria-pressed={same(c.bg, value)}
                    onClick={() => { haptic(); if (c.bg2) setPrefs({ duos: { ...(prefs.duos || {}), [String(c.bg).toUpperCase()]: c.bg2 } }); if (onCombo) onCombo(c); else onChange(c.bg); }}>
                    <span className="cf-combo-tile" style={{ background: c.bg2 ? `radial-gradient(80% 110% at 100% 100%, ${c.bg2} 0%, transparent 70%), ${c.bg}` : c.bg, color: c.ink || inkFor(c.bg) }}><Grain /><b>Aa</b></span>
                    <span className="cf-combo-name">{c.name || c.bg}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
          {!palettes.length && <p className="muted small" style={{ margin: 0 }}>Aucune palette pour l’instant.</p>}
          <a className="link small" href="#/reglages/palettes" style={{ alignSelf: 'flex-start', minHeight: 44, display: 'inline-flex', alignItems: 'center' }}>Créer et gérer mes palettes</a>
        </div>
      )}
      {tab === 'perso' && (
        <div className="cf-perso">
          <div className="cf-current">
            <span className="cf-preview" style={{ background: value }} aria-hidden="true" />
            <label className="cf-hex">
              <span>#</span>
              <input value={hex.replace(/^#/, '')} onChange={(e) => { const v = '#' + e.target.value.replace(/[^0-9a-f]/gi, '').slice(0, 6).toUpperCase(); setHex(v); if (v.length === 7 && !same(v, value)) onChange(v); }}
                onBlur={commitHex} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); commitHex(); e.currentTarget.blur(); } }}
                inputMode="text" autoCapitalize="characters" autoCorrect="off" spellCheck="false" maxLength={6} aria-label="Code HEX" />
            </label>
            {hex.replace(/^#/, '').length > 0 && hex.replace(/^#/, '').length < 6 && <span className="field-err" role="status">Encore {6 - hex.replace(/^#/, '').length} caractère{6 - hex.replace(/^#/, '').length > 1 ? 's' : ''} (0 à 9, A à F)</span>}
            {naming == null
              ? <button type="button" className="btn sm" onClick={() => setNaming('')}><Icon name="plus" size={14} stroke={2.2} />Enregistrer</button>
              : null}
          </div>
          {naming != null && (
            <div className="cf-name">
              <input className="input" autoFocus value={naming} onChange={(e) => setNaming(e.target.value)} placeholder="Nom de la couleur" aria-label="Nom de la couleur"
                onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); saveColor(); } }} />
              <button type="button" className="btn sm primary" onClick={saveColor}>Enregistrer</button>
              <button type="button" className="link" style={{ color: 'var(--muted)' }} onClick={() => setNaming(null)}>Annuler</button>
            </div>
          )}
          <div className="chips cf-modes" role="tablist" aria-label="Façon de choisir">
            {[['grille', 'Grille'], ['spectre', 'Spectre'], ['curseurs', 'Curseurs']].map(([id, l]) => (
              <button key={id} type="button" role="tab" aria-selected={mode === id} aria-pressed={mode === id} onClick={() => setMode(id)}>{l}</button>
            ))}
          </div>
          {mode === 'grille' && (
            <div className="cf-grid" role="group" aria-label="Grille de couleurs">
              {GRID.flat().map((c, i) => (
                <button key={i} type="button" className={same(c, value) ? 'on' : ''} style={{ background: c }} aria-label={c} onClick={() => pick(c)} />
              ))}
            </div>
          )}
          {mode === 'spectre' && <Spectrum value={normHex(value) || '#FF0000'} onPick={(c) => onChange(c)} />}
          {mode === 'curseurs' && <Sliders value={normHex(value) || '#808080'} onPick={(c) => onChange(c)} />}
          <div className="stack" style={{ gap: 6 }}>
            <div className="between">
              <span className="field-label">Mes couleurs</span>
              {saved.length > 0 && <button type="button" className="link small" onClick={() => setEditSaved(!editSaved)}>{editSaved ? 'Terminé' : 'Modifier'}</button>}
            </div>
            {saved.length ? (
              <div className="cf-saved">
                {saved.map((x) => (
                  <span key={x.name} className="cf-saved-item">
                    <button type="button" className={'cf-saved-btn' + (same(x.hex, value) ? ' on' : '')} onClick={() => pick(x.hex)} aria-label={`${x.name}, ${x.hex}`}>
                      <span className="cf-dot" style={{ background: x.hex }} />{x.name}
                    </button>
                    {editSaved && (
                      <button type="button" className="icon-btn sm ghost" aria-label={`Supprimer ${x.name}`}
                        onClick={() => setPrefs({ colors: saved.filter((y) => y.name !== x.name) })}><Icon name="M6 6l12 12M18 6L6 18" size={13} /></button>
                    )}
                  </span>
                ))}
              </div>
            ) : <span className="muted small">Choisis une couleur puis « Enregistrer » pour la retrouver ici, sous le nom de ton choix.</span>}
          </div>
        </div>
      )}
      {pjMode && !noDuo && normHex(value) && <DuoPart value={normHex(value)} />}
    </div>
  );
}

/* ---------- Deuxième couleur : automatique, ou choisie ----------
   Chaque couleur a une partenaire pour les dégradés (cartes floues, icônes en verre). Par défaut elle se choisit seule. */
function shift(hex, dh, dl = 0) {
  // variante de teinte et de clarté, pour les suggestions
  const [h, sat, l] = hexHsl(hex);
  return hslHex((h + dh + 360) % 360, Math.max(sat, 35), Math.max(12, Math.min(90, l + dl)));
}
function DuoPart({ value }) {
  const prefs = usePrefs();
  const custom = customDuoOf(value);
  const [two, setTwo] = useState(!!custom);
  useEffect(() => setTwo(!!customDuoOf(value)), [value]);
  const partner = custom || autoDuo(value);
  const save = (c) => { haptic(); setPrefs({ duos: { ...(prefs.duos || {}), [value.toUpperCase()]: c } }); };
  const clear = () => { haptic(); const d = { ...(prefs.duos || {}) }; delete d[value.toUpperCase()]; setPrefs({ duos: d }); };
  const ideas = [...new Set([autoDuo(value), shift(value, 40), shift(value, -40), shift(value, 0, 22), shift(value, 0, -22), shift(value, 180), ...POP_PJ.map((x) => x.c)].map((c) => c.toUpperCase()))]
    .filter((c) => !same(c, value)).slice(0, 10);
  return (
    <div className="cf-duo">
      <span className="field-label">Dégradé</span>
      <div className="segmented light" role="radiogroup" aria-label="Couleurs du dégradé">
        <button type="button" role="radio" aria-checked={!two} onClick={() => { setTwo(false); if (custom) clear(); }}>Une couleur</button>
        <button type="button" role="radio" aria-checked={two} onClick={() => { setTwo(true); if (!custom) save(autoDuo(value)); }}>Deux couleurs</button>
      </div>
      <span className="cf-duo-preview" style={{ '--tile': value, '--tile2': partner }} aria-hidden="true" />
      {two ? (
        <>
          <span className="muted small">Deuxième couleur</span>
          <div className="swatches">
            {ideas.map((c) => (
              <button key={c} type="button" className={'swatch' + (same(c, partner) ? ' on' : '')} style={{ background: c }}
                aria-label={`Deuxième couleur ${c}`} aria-pressed={same(c, partner)} onClick={() => save(c)} />
            ))}
            <label className="swatch cf-duo-custom" aria-label="Autre deuxième couleur">
              <Icon name="plus" size={16} stroke={2.4} />
              <input type="color" value={partner} onChange={(e) => save(normHex(e.target.value) || partner)} />
            </label>
          </div>
        </>
      ) : <span className="muted small">La deuxième couleur se choisit toute seule, assortie à la première.</span>}
    </div>
  );
}
