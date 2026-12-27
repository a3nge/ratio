/* Ratio — Journée : icône (embarquée ou Iconify), choix d'icône, de couleur et de texture, personnes. */
import { useEffect, useMemo, useRef, useState } from 'react';
import { fuzzyMatch } from '../lib/fuzzy.js';
import { BUNDLED } from '../lib/dayIcons.js';
import { DAY_COLORS, TEXTURES, paint, dayColorName } from '../lib/day.js';
import { inkFor } from '../lib/colors.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from './ui.jsx';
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
    return <span aria-hidden="true" className="painted-icon" style={{ width: size, height: size, background: color, WebkitMaskImage: remote, maskImage: remote }} />;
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
        .then((txt) => REMOTE.set(icon, `url("data:image/svg+xml,${encodeURIComponent(txt)}")`))
        .catch(() => REMOTE.set(icon, 'failed'))
        .finally(() => { remoteWaiters.get(icon)?.forEach((w) => w()); remoteWaiters.delete(icon); });
    }
    return () => remoteWaiters.get(icon)?.delete(f);
  }, [icon, need]);
  const v = REMOTE.get(icon);
  return need ? v : null;
}

/** Icône peinte : la forme de l'icône remplie de la couleur et de sa texture (grain, dégradé…), sur fond neutre */
export function PaintedIcon({ icon, color, texture, size = 24, fallback = '' }) {
  const local = !!icon && !BUNDLED[icon] && /^(ph|mdi):/.test(icon);
  useIconLib(local);
  const remote = useRemoteSvg(icon);
  const svg = iconSvg(icon);
  const bg = paint(color, texture, 'icon');
  let mask = null;
  if (svg) mask = `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${svg.vb} ${svg.vb}' fill='black'>${svg.body}</svg>`)}")`;
  else if (remote && remote !== 'loading' && remote !== 'failed') mask = remote;
  if (!mask && (remote === 'loading' || (local && !LIB))) return <span style={{ width: size, height: size, flexShrink: 0 }} aria-hidden="true" />;
  // Émojis et icônes en plusieurs couleurs : montrées telles quelles, un peu éteintes tant que l'activité n'est pas faite
  if (mask && isEmojiIcon(icon)) {
    return <span aria-hidden="true" style={{ width: size, height: size, flexShrink: 0, filter: 'grayscale(.75)', opacity: 0.75, display: 'grid' }}><DayIcon icon={icon} size={size} /></span>;
  }
  if (mask) {
    return <span aria-hidden="true" className="painted-icon" style={{ width: size, height: size, background: bg, WebkitMaskImage: mask, maskImage: mask }} />;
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
  const pick = (n) => { haptic(); onPick(n); onClose(); };
  const cell = (n) => (
    <button type="button" key={n} className={'icon-cell' + (value === n ? ' on' : '')} onClick={() => pick(n)} aria-label={n.split(':')[1].replace(/-fill$/, '').replace(/-/g, ' ')} title={n}>
      <DayIcon icon={n} color={color} size={26} />
    </button>
  );
  const current = lib?.SECTIONS.find((x) => x.id === section);
  return (
    <Sheet title="Icône" onClose={onClose} full>
      <div className="picker">
        <div className="picker-head">
          <div className="between">
            <button className="link" style={{ color: 'var(--muted)', minHeight: 40 }} onClick={() => { onPick(null); onClose(); }}>Aucune</button>
            <b>Icône</b>
            <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          </div>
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
    </Sheet>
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
