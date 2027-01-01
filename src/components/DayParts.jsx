import { DATA_PATHS } from '../lib/iconSet.js';
import { usePrefs } from '../lib/prefs.js';
import GlassIcon from './GlassIcon.jsx';
import GlassPicker, { parseGlass } from './GlassPicker.jsx';
import { glassFor } from './glassLib.jsx';
import { isPJ } from '../lib/design.js';
/* Ratio — Journée : icône (embarquée ou Iconify), choix d'icône, de couleur et de texture, personnes. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { fuzzyMatch } from '../lib/fuzzy.js';
import { BUNDLED } from '../lib/dayIcons.js';
import { DAY_COLORS, TEXTURES, paint, dayColorName } from '../lib/day.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { Icon, AutoText } from './ui.jsx';
import { ComboPicker } from './PaletteSettings.jsx';
import { applyCombo, baseOf, elementInk } from '../lib/combos.js';
import { learnInk } from '../lib/taste.js';
import Sheet from './Sheet.jsx';
import ColorField from './ColorField.jsx';

/* ---------- Bibliothèque hors ligne (≈ 1 450 icônes), chargée à la première utilisation ---------- */
let LIB = null;
let loading = null;
let failed = false;
const waiting = new Set();
const wake = () => { waiting.forEach((f) => f()); waiting.clear(); };
export function loadIconLib() {
  if (LIB) return Promise.resolve(LIB);
  if (!loading) {
    loading = import('../lib/iconLib.js')
      .then((m) => { LIB = m; failed = false; wake(); return m; })
      // Hors ligne ou ancienne version en cache : les icônes passent par Iconify, et on réessaiera plus tard
      .catch((e) => { console.error(e); failed = true; loading = null; wake(); throw e; });
  }
  return loading;
}
function useIconLib(need = true) {
  const [, force] = useState(0);
  useEffect(() => {
    if (LIB || !need) return undefined;
    const f = () => force((x) => x + 1);
    waiting.add(f);
    loadIconLib().catch(() => {});
    return () => waiting.delete(f);
  }, [need]);
  return LIB;
}
/** Corps SVG et taille de grille d'une icône connue hors ligne, sinon null */
export function iconSvg(icon) {
  if (!icon) return null;
  if (BUNDLED[icon]) return { body: BUNDLED[icon].b, vb: 256 };
  const x = LIB?.ICONS[icon];
  return x ? { body: x[0], vb: x[1] } : null;
}

/** Icône d'une tâche : hors ligne (instantanée), sinon chargée depuis Iconify ; à défaut, l'initiale */
export function DayIcon({ icon, color = 'currentColor', size = 24, fallback = '' }) {
  // Icône en verre choisie (« glass:… »), ou, en Plein Jour, l'équivalent en verre d'une ancienne icône
  const pjMode = isPJ(usePrefs());
  const g = parseGlass(icon) || (pjMode && glassFor(icon) ? { kind: glassFor(icon), tint: null } : null);
  if (g) return <GlassIcon kind={g.kind} color={g.tint || undefined} size={size} />;
  if (pjMode && DATA_PATHS[icon]) return <GlassIcon kind={DATA_PATHS[icon]} size={Math.round(size * 1.3)} />;
  // Tracé SVG brut (« M… ») : icônes d'origine des types et listes intelligentes
  if (typeof icon === 'string' && /^M[\d.\s-]/.test(icon)) return <span style={{ color, display: 'inline-flex', flexShrink: 0 }} aria-hidden="true"><Icon name={icon} size={size} /></span>;
  return <DayIconInner icon={icon} color={color} size={size} fallback={fallback} />;
}
function DayIconInner({ icon, color, size, fallback }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [icon]);
  const local = !!icon && !BUNDLED[icon] && /^(ph|mdi):/.test(icon);
  useIconLib(local);
  const remote = useRemoteSvg(icon);
  const svg = iconSvg(icon);
  if (svg) {
    return (
      <svg width={size} height={size} viewBox={`0 0 ${svg.vb} ${svg.vb}`} fill="currentColor" aria-hidden="true" style={{ color, flexShrink: 0 }}
        dangerouslySetInnerHTML={{ __html: svg.body }} />
    );
  }
  if (local && !LIB && !failed) return <span style={{ width: size, height: size, flexShrink: 0 }} aria-hidden="true" />;
  // Icône Iconify d'une seule couleur attendue : sa forme, remplie de la couleur demandée (même si le fichier a ses propres couleurs)
  if (icon && !failed && !isEmojiIcon(icon) && remote !== 'failed') {
    if (!remote || remote === 'loading') return <span style={{ width: size, height: size, flexShrink: 0 }} aria-hidden="true" />;
    return <svg width={size} height={size} viewBox={remote.vb} aria-hidden="true" style={{ color, flexShrink: 0 }} fill="currentColor"
      dangerouslySetInnerHTML={{ __html: tint(remote.body) }} />;
  }
  if (icon && !failed) {
    const [set, name] = icon.split(':');
    const tint = color.startsWith('#') ? `?color=${encodeURIComponent(color)}` : '';
    return <img src={`https://api.iconify.design/${set}/${name}.svg${tint}`} width={size} height={size} alt="" loading="lazy" onError={() => setFailed(true)} style={{ flexShrink: 0 }} />;
  }
  return <span aria-hidden="true" style={{ width: size, height: size, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: size * 0.6, color, flexShrink: 0 }}>{(fallback || '•').slice(0, 1).toUpperCase()}</span>;
}

/** Émojis et icônes en plusieurs couleurs : montrés tels quels, jamais recolorés */
export const isEmojiIcon = (icon) => /^(fluent-emoji|noto|twemoji|openmoji|emojione|fxemoji)/.test(icon || '') && !String(icon).endsWith('-high-contrast');

/* Icônes Iconify (hors bibliothèque) : le SVG est récupéré une fois, pour servir de masque (une image d'un autre site
   ne sert pas toujours de masque, Safari la remplace alors par un carré plein) */
const REMOTE = new Map();          // nom → data URI | 'loading' | 'failed'
const remoteWaiters = new Map();
function useRemoteSvg(icon) {
  const [, force] = useState(0);
  const need = !!icon && !iconSvg(icon) && !(/^(ph|mdi):/.test(icon) && !LIB);
  useEffect(() => {
    if (!need) return undefined;
    const st = REMOTE.get(icon);
    if (st && st !== 'loading') return undefined;
    const f = () => force((x) => x + 1);
    if (!remoteWaiters.has(icon)) remoteWaiters.set(icon, new Set());
    remoteWaiters.get(icon).add(f);
    if (!st) {
      REMOTE.set(icon, 'loading');
      const [set, name] = icon.split(':');
      fetch(`https://api.iconify.design/${set}/${name}.svg`)
        .then((r) => (r.ok ? r.text() : Promise.reject(new Error(String(r.status)))))
        .then((txt) => {
          // On garde le dessin lui-même (pas de masque CSS : Safari affichait parfois un carré plein à la place)
          const vb = (txt.match(/viewBox="([^"]+)"/) || [])[1] || '0 0 24 24';
          const body = txt.replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
          REMOTE.set(icon, { vb, body });
        })
        .catch(() => REMOTE.set(icon, 'failed'))
        .finally(() => { remoteWaiters.get(icon)?.forEach((w) => w()); remoteWaiters.delete(icon); });
    }
    return () => remoteWaiters.get(icon)?.delete(f);
  }, [icon, need]);
  const v = REMOTE.get(icon);
  return need ? v : null;
}

/** Couleurs figées d'un SVG (noir, blanc, #000…) ramenées à la couleur demandée */
const tint = (body) => String(body || '').replace(/(fill|stroke)="(#000|#000000|black)"/gi, '$1="currentColor"');

/** Icône peinte : la forme de l'icône remplie de la couleur et de sa texture (grain, dégradé…), sur fond neutre */
export function PaintedIcon({ icon, color, texture, size = 24, fallback = '' }) {
  const local = !!icon && !BUNDLED[icon] && /^(ph|mdi):/.test(icon);
  useIconLib(local);
  const remote = useRemoteSvg(icon);
  const pjP = isPJ(usePrefs());
  // Icône en verre : teintée de la couleur de l'activité (ou de la teinte choisie)
  const gl = parseGlass(icon) || (pjP && glassFor(icon) ? { kind: glassFor(icon), tint: null } : null);
  if (gl) return <GlassIcon kind={gl.kind} color={gl.tint || color} size={size} />;
  const svg = iconSvg(icon);
  if (!svg && (remote === 'loading' || (local && !LIB) || (!remote && icon && !isEmojiIcon(icon)))) return <span style={{ width: size, height: size, flexShrink: 0 }} aria-hidden="true" />;
  // Émojis et icônes en plusieurs couleurs : montrées telles quelles, un peu éteintes tant que l'activité n'est pas faite
  if (icon && isEmojiIcon(icon)) {
    return <span aria-hidden="true" style={{ width: size, height: size, flexShrink: 0, filter: 'grayscale(.75)', opacity: 0.75, display: 'grid' }}><DayIcon icon={icon} size={size} /></span>;
  }
  // Le dessin est inséré tel quel, rempli de la couleur de l'activité (plus de masque CSS : carrés pleins sur iPhone)
  const shape = svg ? { vb: `0 0 ${svg.vb} ${svg.vb}`, body: svg.body } : remote && remote !== 'failed' && remote !== 'loading' ? remote : null;
  if (shape) {
    const ink = String(color || '').startsWith('#') ? color : 'currentColor';
    return <svg width={size} height={size} viewBox={shape.vb} aria-hidden="true" className="painted-svg" style={{ color: ink, flexShrink: 0 }} fill="currentColor"
      dangerouslySetInnerHTML={{ __html: tint(shape.body) }} />;
  }
  return <span aria-hidden="true" className="painted-letter" style={{ width: size, height: size, fontSize: size * 0.6, background: bg }}>{(fallback || '•').slice(0, 1).toUpperCase()}</span>;
}

/**
 * Pastille d'une activité de la Journée :
 * pas faite → fond gris, icône peinte de sa couleur (grainée) ; faite → fond de sa couleur, icône noire ou blanche.
 */
export function TaskBadge({ t, done = t.done, size = 17, className = 'preset-pill', style }) {
  return done
    ? <span className={className} style={{ ...style, background: paint(t.color, t.texture) }}><DayIcon icon={t.icon} color={inkFor(t.color)} size={size} fallback={t.title} /></span>
    : <span className={className + ' undone'} style={style}><PaintedIcon icon={t.icon} color={t.color} texture={t.texture} size={size} fallback={t.title} /></span>;
}

/** Pastille de couleur avec sa texture */
export function PaintDot({ color, texture, size = 28, selected = false }) {
  return <span className={'paint-dot' + (selected ? ' on' : '')} style={{ width: size, height: size, background: paint(color, texture) }} aria-hidden="true" />;
}

// Recherche en français : chaque mot est aussi cherché dans sa traduction anglaise (noms et étiquettes des icônes)
const FR_EN = {
  neige: 'snow', hiver: 'winter', ete: 'summer', soleil: 'sun', lune: 'moon', nuit: 'night', pluie: 'rain', nuage: 'cloud', vent: 'wind', orage: 'lightning', froid: 'cold', chaud: 'hot',
  manger: 'food eat', repas: 'food meal', dejeuner: 'lunch food', diner: 'dinner food', gouter: 'snack', cuisine: 'cooking kitchen', cuisiner: 'cooking', boire: 'drink', boisson: 'drink',
  cafe: 'coffee', the: 'tea', eau: 'water drop', vin: 'wine', biere: 'beer', pain: 'bread', fruit: 'fruit', legume: 'vegetable carrot', viande: 'meat', poisson: 'fish', oeuf: 'egg', fromage: 'cheese', gateau: 'cake', bonbon: 'candy',
  courses: 'shopping cart', achats: 'shopping bag', magasin: 'store shop', panier: 'basket', argent: 'money', banque: 'bank', carte: 'card', payer: 'pay money', facture: 'receipt invoice', epargne: 'piggy savings',
  sport: 'sport fitness', courir: 'run', course: 'run', marcher: 'walk', marche: 'walk', velo: 'bike bicycle', nager: 'swim', natation: 'swim', piscine: 'pool swim', foot: 'soccer football', basket: 'basketball',
  tennis: 'tennis', golf: 'golf', ski: 'ski', randonnee: 'hike', muscu: 'barbell dumbbell', musculation: 'barbell dumbbell', yoga: 'yoga meditation', meditation: 'meditation', danse: 'dance', boxe: 'boxing',
  patinoire: 'skate', patin: 'skate', escalade: 'climbing', peche: 'fish', cheval: 'horse', equitation: 'horse', camping: 'tent camp', plage: 'beach', montagne: 'mountain', mer: 'sea wave', foret: 'tree forest',
  dormir: 'sleep bed', sieste: 'sleep', lit: 'bed', reveil: 'alarm', douche: 'shower', bain: 'bath', dents: 'tooth', cheveux: 'hair', toilette: 'toilet', maquillage: 'makeup', soin: 'care heart',
  medecin: 'doctor stethoscope', docteur: 'doctor', sante: 'health heart', medicament: 'pill medicine', pharmacie: 'pharmacy pill', hopital: 'hospital', dentiste: 'tooth', vaccin: 'syringe', sang: 'drop',
  maison: 'house home', menage: 'broom clean', nettoyer: 'clean broom', balai: 'broom', aspirateur: 'vacuum', linge: 'laundry tshirt', lessive: 'washing laundry', repasser: 'iron', vaisselle: 'dishwasher',
  poubelle: 'trash', jardin: 'garden plant', jardinage: 'gardening plant', plante: 'plant', fleur: 'flower', arroser: 'watering plant', bricolage: 'hammer wrench tool', outil: 'tool wrench', reparer: 'wrench tool',
  travail: 'work briefcase', bureau: 'desk office', reunion: 'meeting users', ordinateur: 'computer laptop', ecran: 'monitor', code: 'code', mail: 'envelope mail', email: 'envelope', telephone: 'phone',
  appel: 'phone call', message: 'chat message', visio: 'video camera', presentation: 'presentation', document: 'file document', imprimer: 'printer', dossier: 'folder',
  ecole: 'school student', etudes: 'graduation student', cours: 'book student', lire: 'book read', livre: 'book', ecrire: 'pencil pen write', dessin: 'pencil draw', dessiner: 'paint draw',
  peinture: 'paint brush', musique: 'music', chanter: 'microphone', guitare: 'guitar', piano: 'piano', ecouter: 'headphones', podcast: 'headphones microphone', film: 'film movie', cinema: 'film movie popcorn',
  serie: 'television', tele: 'television', jeu: 'game', jeux: 'game dice', photo: 'camera', video: 'video', theatre: 'mask theater', concert: 'music ticket', fete: 'party confetti', anniversaire: 'cake gift',
  cadeau: 'gift', noel: 'christmas tree gift', voiture: 'car', conduire: 'car steering', bus: 'bus', train: 'train', metro: 'subway train', tram: 'tram', avion: 'airplane', bateau: 'boat', taxi: 'taxi',
  essence: 'gas', parking: 'parking', trajet: 'path road', voyage: 'suitcase airplane', valise: 'suitcase', hotel: 'bed hotel', carte_: 'map', plan: 'map',
  bebe: 'baby', enfant: 'child baby', famille: 'family users', amis: 'users friends', couple: 'heart users', chien: 'dog', chat: 'cat', animal: 'paw', oiseau: 'bird', poisson_: 'fish',
  priere: 'pray hands', eglise: 'church', meditation_: 'meditation', vote: 'vote', poste: 'mail post', colis: 'package', livraison: 'truck package',
  rendez: 'calendar', agenda: 'calendar', heure: 'clock', minuteur: 'timer', pause: 'pause coffee', detente: 'couch armchair', canape: 'couch', bougie: 'candle', feu: 'fire',
};
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').trim();
/** Variantes cherchées pour un mot : lui-même, sa traduction, sans « s » final */
function variants(w) {
  const out = new Set([w]);
  const base = w.endsWith('s') && w.length > 3 ? w.slice(0, -1) : w;
  out.add(base);
  for (const k of [w, base]) if (FR_EN[k]) FR_EN[k].split(' ').forEach((x) => out.add(x));
  return [...out];
}
// Collections d'icônes d'une seule couleur (recolorables) et d'émojis, pour la recherche élargie
const MONO_SETS = ['material-symbols', 'mdi', 'tabler', 'lucide', 'solar', 'mingcute', 'ri', 'iconoir', 'carbon', 'fa6-solid', 'healthicons', 'game-icons', 'icon-park-solid', 'streamline', 'fluent', 'akar-icons', 'uil', 'bx', 'ic'];
const EMOJI_SETS = ['fluent-emoji-flat', 'noto', 'twemoji', 'openmoji'];
const SETS = [
  { id: 'ph', label: 'Pleines', suffix: '-fill' },
  { id: 'ph-line', label: 'Traits', prefix: 'ph', suffix: '-bold' },
  { id: 'fluent-emoji-flat', label: 'Émojis' },
  { id: 'mdi', label: 'Material' },
];

/** Choix d'une icône : ≈ 1 450 icônes hors ligne, rangées par thème et cherchables en français, + Iconify */
export function IconPicker({ value, color, onPick, onClose }) {
  return (
    <Sheet title="Icône" onClose={onClose} full>
      <IconPickerBody value={value} color={color} onPick={(n) => { onPick(n); onClose(); }} onClose={onClose} withHead />
    </Sheet>
  );
}
/** Le contenu du choix d'icône, utilisable seul (IconPicker) ou dans le choix « Icône et couleur » */
export function IconPickerBody(props) {
  return isPJ(usePrefs()) ? <GlassPicker {...props} /> : <IconPickerLines {...props} />;
}
function IconPickerLines({ value, color, onPick, onClose, withHead = false }) {
  const lib = useIconLib(true);
  const [q, setQ] = useState('');
  const [section, setSection] = useState('courant');
  const [set, setSet] = useState(SETS[0]);
  const [remote, setRemote] = useState({ q: '', icons: [], loading: false, error: '' });
  const [more, setMore] = useState(false);
  const timer = useRef();
  const body = useRef(null);
  const f = fold(q);
  const found = useMemo(() => {
    if (!lib || !f) return [];
    const words = f.split(/\s+/).filter(Boolean).map(variants);
    const hits = [];
    for (const [n, text] of lib.INDEX) {
      const t = fold(text);
      if (words.every((vs) => vs.some((v) => t.includes(v)))) hits.push(n);
    }
    // Rien trouvé : on tolère les fautes de frappe
    if (!hits.length) for (const [n, text] of lib.INDEX) if (fuzzyMatch(f, text)) hits.push(n);
    return hits.slice(0, 240);
  }, [lib, f]);
  useEffect(() => {
    clearTimeout(timer.current);
    if (!more || f.length < 2) { setRemote({ q: '', icons: [], loading: false, error: '' }); return undefined; }
    timer.current = setTimeout(async () => {
      const query = f.split(/\s+/).map((w) => (FR_EN[w] || w).split(' ')[0]).join(' ');
      setRemote((r) => ({ ...r, loading: true, error: '' }));
      try {
        const prefix = set.prefix || set.id;
        const data = await (await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=160&prefixes=${prefix}`)).json();
        const pal0 = data.collections || {};
        let icons = (data.icons || []).filter((n) => set.id.includes('emoji') || !pal0[n.split(':')[0]]?.palette);
        if (set.suffix) { const keep = icons.filter((n) => n.endsWith(set.suffix)); icons = keep.length ? keep : icons; }
        let wider = false;
        if (!icons.length) {
          // Autres collections : seulement des icônes d'une seule couleur (recolorables), sauf pour les émojis.
          // Les icônes en plusieurs couleurs s'affichaient noires, bleues ou en carré une fois recolorées.
          const emoji = set.id.includes('emoji');
          const pool = emoji ? EMOJI_SETS : MONO_SETS;
          const all = await (await fetch(`https://api.iconify.design/search?query=${encodeURIComponent(query)}&limit=120&prefixes=${pool.join(',')}`)).json();
          const palette = all.collections || {};
          icons = (all.icons || []).filter((n) => { const c = palette[n.split(':')[0]]; return emoji ? true : !(c && c.palette); });
          // Une variante par icône (pas « -outline », « -duotone », « -twotone »… à côté de la pleine)
          const seen = new Set();
          icons = icons.filter((n) => { const k = n.replace(/-(outline|outlined|rounded|sharp|duotone|twotone|light|thin|bold|fill|filled|solid|line|regular|broken|linear)\b/g, ''); if (seen.has(k)) return false; seen.add(k); return true; });
          wider = icons.length > 0;
        }
        setRemote({ q: f, icons: icons.filter((n) => !iconSvg(n)).slice(0, 60), loading: false, error: '', wider });
      } catch {
        setRemote({ q: f, icons: [], loading: false, error: 'Recherche en ligne indisponible.' });
      }
    }, 350);
    return () => clearTimeout(timer.current);
  }, [f, set, more]);
  useEffect(() => { body.current?.scrollTo({ top: 0 }); }, [section, f]);
  const pick = (n) => { haptic(); onPick(n); };
  const cell = (n) => (
    <button type="button" key={n} className={'icon-cell' + (value === n ? ' on' : '')} onClick={() => pick(n)} aria-label={n.split(':')[1].replace(/-fill$/, '').replace(/-/g, ' ')} title={n}>
      <DayIcon icon={n} color={color} size={26} />
    </button>
  );
  const current = lib?.SECTIONS.find((x) => x.id === section);
  return (
      <div className="picker">
        <div className="picker-head">
          {withHead && <div className="between">
            <button className="link" style={{ color: 'var(--muted)', minHeight: 40 }} onClick={() => onPick(null)}>Aucune</button>
            <b>Icône</b>
            <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          </div>}
          <label className="search-field">
            <Icon name="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" size={18} />
            <input className="input" type="search" enterKeyHint="search" value={q} onChange={(e) => { setQ(e.target.value); setMore(false); }}
              onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }} placeholder="Chercher : yoga, lessive, dentiste…" aria-label="Chercher une icône" />
            {q && <button type="button" className="icon-btn ghost sm" aria-label="Effacer" onClick={() => setQ('')}><Icon name="M6 6l12 12M18 6L6 18" size={14} /></button>}
          </label>
          {!f && lib && (
            <div className="chips picker-tabs" role="tablist" aria-label="Thèmes">
              {lib.SECTIONS.map((x) => <button key={x.id} role="tab" aria-selected={section === x.id} aria-pressed={section === x.id} onClick={() => setSection(x.id)}>{x.label}</button>)}
            </div>
          )}
        </div>
        <div className="picker-body" ref={body}>
          {!lib && <p className="muted small">Chargement de la bibliothèque…</p>}
          {lib && !f && current && <div className="icon-grid">{current.names.map(cell)}</div>}
          {lib && f && (
            <>
              {found.length > 0 ? <div className="icon-grid">{found.map(cell)}</div> : <p className="muted small" style={{ margin: 0 }}>Rien dans la bibliothèque pour « {q} ».</p>}
              <section className="stack" style={{ gap: 8, marginTop: 14 }}>
                {!more ? (
                  <button type="button" className="btn block" onClick={() => setMore(true)}><Icon name="M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18zM3 12h18M12 3c2.5 3 2.5 15 0 18M12 3c-2.5 3-2.5 15 0 18" size={16} />Chercher plus en ligne (Iconify)</button>
                ) : (
                  <>
                    <div className="chips" role="tablist" aria-label="Style d’icônes">
                      {SETS.map((x) => <button key={x.id} role="tab" aria-selected={set.id === x.id} aria-pressed={set.id === x.id} onClick={() => setSet(x)}>{x.label}</button>)}
                    </div>
                    {remote.loading && <p className="muted small" style={{ margin: 0 }}>Recherche…</p>}
                    {!remote.loading && remote.wider && <p className="muted small" style={{ margin: 0 }}>Rien dans ce style : voici d’autres collections.</p>}
                    {remote.error && <p className="muted small" style={{ margin: 0 }}>{remote.error}</p>}
                    {!remote.loading && !remote.error && remote.q && !remote.icons.length && <p className="muted small" style={{ margin: 0 }}>Rien trouvé en ligne non plus.</p>}
                    <div className="icon-grid">{remote.icons.map(cell)}</div>
                  </>
                )}
              </section>
            </>
          )}
        </div>
      </div>
  );
}

/** Choix de la couleur et de la texture */
export function ColorPicker({ color, texture, icon, onChange, onClose }) {
  return (
    <Sheet title="Couleur" onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        <div className="between">
          <span style={{ width: 60 }} />
          <b>Couleur</b>
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
        </div>
        <div className="color-preview" style={{ background: paint(color, texture) }}>
          <DayIcon icon={icon} color={inkFor(color)} size={34} />
          <span style={{ color: inkFor(color) }}>{dayColorName(color)}</span>
        </div>
        <div className="chips" role="radiogroup" aria-label="Texture" style={{ marginRight: 0 }}>
          {TEXTURES.map((t) => (
            <button key={t.id} role="radio" aria-checked={(texture || 'uni') === t.id} aria-pressed={(texture || 'uni') === t.id} onClick={() => { haptic(); onChange({ texture: t.id }); }}>
              <PaintDot color={color} texture={t.id} size={16} />{t.label}
            </button>
          ))}
        </div>
        <ColorField label="Couleur" value={color} onChange={(c) => onChange({ color: c })} />
      </div>
    </Sheet>
  );
}

/** Pastille d'une personne */
export function Avatar({ person, size = 22 }) {
  if (!person) return null;
  return (
    <span className="avatar" title={person.name} style={{ width: size, height: size, fontSize: size * 0.48, background: person.color, color: inkFor(person.color) }}>
      {person.name.slice(0, 1).toUpperCase()}
    </span>
  );
}

/**
 * Icône et couleur ensemble, toujours au même endroit : un aperçu en haut, puis « Icône » et « Couleur ».
 * look = { icon, color, texture } ; onChange(patch) ; textures : proposer les textures (Journée).
 */
export function LookSheet({ look, onChange, onClose: close, textures = false, title, start = 'icon', name = '', icons = true }) {
  const [tab, setTab] = useState(icons ? start : 'color');
  // En validant : le texte choisi à la main pour cet élément devient un exemple pour les propositions suivantes
  const startInk = useRef(elementInk(look.color));
  const onClose = () => {
    const k = elementInk(look.color);
    if (k && k !== startInk.current) learnInk({ bg: baseOf(look.color), ink: k });
    close();
  };
  title = title || (icons ? 'Icône et couleur' : 'Couleur');
  const ink = inkFor(look.color);
  return (
    <Sheet title={title} onClose={onClose} full>
      <div className="look-sheet">
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{title}</b><span /></div>
        <div className="look-preview" style={{ background: textures ? paint(look.color, look.texture) : look.color }}>
          {look.icon ? <DayIcon icon={look.icon} color={ink} size={34} fallback={name} /> : <span className="look-noicon" style={{ color: ink }}>{(name || '•').slice(0, 1).toUpperCase()}</span>}
          {name && <b style={{ color: ink }}>{name}</b>}
        </div>
        {icons && (
        <div className="segmented" role="tablist" aria-label="Icône ou couleur">
          <button type="button" role="tab" aria-selected={tab === 'icon'} onClick={() => setTab('icon')}>Icône</button>
          <button type="button" role="tab" aria-selected={tab === 'color'} onClick={() => setTab('color')}>Couleur</button>
        </div>
        )}
        {tab === 'icon' ? (
          <div className="look-body">
            <IconPickerBody value={look.icon} color={look.color && inkFor(look.color) === '#1A1214' ? look.color : look.color} onPick={(icon) => onChange({ icon })} onClose={onClose} />
            {look.icon && <button type="button" className="link" style={{ alignSelf: 'center', color: 'var(--muted)' }} onClick={() => onChange({ icon: null })}>Retirer l’icône</button>}
          </div>
        ) : (
          <div className="look-body stack" style={{ gap: 14, overflowY: 'auto' }}>
            {textures && (
              <div className="chips" role="radiogroup" aria-label="Texture" style={{ marginRight: 0 }}>
                {TEXTURES.map((t) => (
                  <button key={t.id} role="radio" aria-checked={(look.texture || 'uni') === t.id} aria-pressed={(look.texture || 'uni') === t.id} onClick={() => { haptic(); onChange({ texture: t.id }); }}>
                    <PaintDot color={look.color} texture={t.id} size={16} />{t.label}
                  </button>
                ))}
              </div>
            )}
            <ComboPicker bg={baseOf(look.color || '#FCCCDC')} ink={elementInk(look.color)}
              onChange={({ bg, ink: k }) => onChange({ color: applyCombo(look.color, bg, k) })} />
          </div>
        )}
        <div className="q-foot"><button type="button" className="btn primary q-main" onClick={onClose}>Valider</button></div>
      </div>
    </Sheet>
  );
}

/** En tête de formulaire : la pastille icône + couleur (ouvre LookSheet), à côté du nom */
export function LookButton({ icon, color, texture, name, onClick, size = 56, label = 'Changer l’icône et la couleur' }) {
  const ink = inkFor(color || '#FCCCDC');
  return (
    <button type="button" className="look-btn" onClick={onClick} aria-label={label} style={{ width: size, height: size, background: texture ? paint(color, texture) : color }}>
      {icon ? <DayIcon icon={icon} color={ink} size={Math.round(size * 0.48)} fallback={name} /> : <span className="look-noicon" style={{ color: ink, fontSize: size * 0.42 }}>{(name || '+').slice(0, 1).toUpperCase()}</span>}
      <span className="look-btn-edit" aria-hidden="true"><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={11} stroke={2.4} /></span>
    </button>
  );
}

/** Rangée de tête d'un formulaire : pastille icône + couleur, puis le champ du nom (enfants) */
export function LookField({ icon, color, texture, name, onChange, textures = false, children, allowIcon = true }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="look-row">
      <LookButton icon={allowIcon ? icon : null} color={color} texture={textures ? texture : null} name={name} onClick={() => setOpen(true)} label={allowIcon ? 'Changer l’icône et la couleur' : 'Changer la couleur'} />
      {children}
      {open && <LookSheet look={{ icon, color, texture }} name={name} textures={textures} icons={allowIcon} start={allowIcon ? 'icon' : 'color'} onChange={onChange} onClose={() => setOpen(false)} />}
    </div>
  );
}

/** En-tête commun des fiches de création et d'édition : libellé, pastille icône + couleur, nom */
export function NameLook({ label = 'Nom', value, onName, placeholder, icon, color, texture, onLook, allowIcon = true, textures = false, autoFocus = false, onBlur, inputProps = {} }) {
  return (
    <div className="field name-look">
      <span className="field-label">{label}</span>
      <LookField icon={icon} color={color} texture={texture} name={value} allowIcon={allowIcon} textures={textures} onChange={onLook}>
        <AutoText className="input" value={value} onChange={(e) => onName(e.target.value)} onBlur={onBlur} placeholder={placeholder} aria-label={label} autoFocus={autoFocus} {...inputProps} />
      </LookField>
    </div>
  );
}
