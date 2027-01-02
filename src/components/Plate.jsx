/**
 * L'assiette, en 2D à plat : une assiette en aplats (marli, creux, ombre portée nette) et des aliments
 * dessinés — portions (pâtes, riz, purée, frites…) ou illustrations d'aliments entiers.
 */
import { useEffect, useId, useState } from 'react';
import { artOf, drawPortion, rng, roleOf } from '../lib/foodArt.js';
import { toOklch, fromOklch } from '../lib/colors.js';

const C = 100, R = 92, W = 68;

// Emplacements du centre (en % du creux) : le premier (féculent ou plat) est le plus grand,
// les suivants se posent autour en le chevauchant un peu
function spots(n) {
  if (n <= 1) return [{ x: 50, y: 50, s: 78 }];
  if (n === 2) return [{ x: 36, y: 56, s: 64 }, { x: 70, y: 40, s: 52 }];
  if (n === 3) return [{ x: 35, y: 60, s: 60 }, { x: 66, y: 32, s: 48 }, { x: 72, y: 70, s: 44 }];
  if (n === 4) return [{ x: 34, y: 62, s: 56 }, { x: 64, y: 30, s: 46 }, { x: 74, y: 68, s: 40 }, { x: 32, y: 27, s: 38 }];
  const ring = Math.min(n - 1, 7);
  return [{ x: 50, y: 50, s: 42 }, ...Array.from({ length: ring }, (_, i) => {
    const a = (-90 + (360 / ring) * i) * (Math.PI / 180);
    return { x: 50 + Math.cos(a) * 31, y: 50 + Math.sin(a) * 31, s: ring > 5 ? 30 : 35 };
  })];
}
const at = (spot) => ({ cx: C - W + (spot.x / 100) * W * 2, cy: C - W + (spot.y / 100) * W * 2, r: (spot.s / 100) * W });

// Illustrations chargées à part (une fois), pour ne pas alourdir le reste de l'appli
let EMOJI = null;
let loading = null;
function useEmoji(need) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!need || EMOJI) return;
    let live = true;
    (loading ||= import('../lib/foodEmoji.js').then((m) => { EMOJI = m.default; })).then(() => live && tick((x) => x + 1));
    return () => { live = false; };
  }, [need]);
  return EMOJI;
}

function Emoji({ name, cx, cy, size, rot, emoji }) {
  const body = emoji?.[name];
  if (!body) return null;
  const s = size / 32;
  return <g transform={`translate(${(cx - size / 2).toFixed(1)} ${(cy - size / 2).toFixed(1)}) rotate(${rot} ${size / 2} ${size / 2}) scale(${s.toFixed(3)})`} dangerouslySetInnerHTML={{ __html: body }} />;
}

function Art({ item, spec, cx, cy, r, seed, id, emoji, big = 1.85 }) {
  if (spec.e) {
    const rand = rng(seed);
    if (spec.n > 1) {
      return <g>{Array.from({ length: spec.n }, (_, k) => {
        const a = (k / spec.n) * Math.PI * 2 - Math.PI / 2;
        return <Emoji key={k} name={spec.e} cx={cx + Math.cos(a) * r * 0.42} cy={cy + Math.sin(a) * r * 0.42} size={r * 1.15} rot={(rand() * 50 - 25).toFixed(0)} emoji={emoji} />;
      })}</g>;
    }
    return <Emoji name={spec.e} cx={cx} cy={cy} size={r * big} rot={(rand() * 30 - 15).toFixed(0)} emoji={emoji} />;
  }
  return (
    <g>
      {drawPortion(spec, cx, cy, r, seed, id)}
      {spec.unknown && <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={Math.max(8, r / 3.4)} fontWeight="700" fill="#6B5440">{item.n.length > 12 ? item.n.slice(0, 11) + '…' : item.n}</text>}
    </g>
  );
}

/* Teinte des aliments dans une couleur (ex. celle du module Repas de l'accueil)
   color : garde le relief (clair/foncé) et prend la teinte ; duo : camaïeu de la couleur ; wash : couleurs d'origine, lavées de la teinte */
function hexRgb(hex) { const n = parseInt(String(hex).slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => v / 255); }
/** Nuances bien distinctes d'une couleur, une par aliment : plus claire, plus foncée, teinte décalée… */
function tintShades(hex) {
  try {
    const [L, C, H] = toOklch(String(hex).toUpperCase());
    const d = Math.PI / 180;
    // Clarté fixée (pas relative) pour que deux aliments voisins soient toujours très différents : foncé / clair / moyen…
    const mk = (l, dc, dh) => fromOklch(l, Math.min(0.32, Math.max(0.06, C * dc)), H + dh * d);
    return { main: [mk(0.72, 1.15, 0), mk(0.4, 1.2, 10), mk(0.9, 0.7, -18), mk(0.56, 1.3, -32), mk(0.82, 1, 32), mk(0.32, 1, -10)], bed: mk(0.36, 0.9, 10), dollop: mk(0.93, 0.5, -10), top: mk(0.26, 1.1, 25) };
  } catch { return { main: [hex], bed: hex, dollop: hex, top: hex }; }
}
/* Une nuance par aliment : relief gardé (niveaux de gris), remappé autour de la nuance —
   la clarté de l'aliment suit donc vraiment sa nuance, d'où des voisins bien distincts */
function shadeFilter(id, hex) {
  const [r, g, b] = hexRgb(hex);
  const lo = [r * 0.38, g * 0.38, b * 0.38], hi = [r + (1 - r) * 0.55, g + (1 - g) * 0.55, b + (1 - b) * 0.55];
  const t = (i) => `${lo[i].toFixed(3)} ${[r, g, b][i].toFixed(3)} ${[r, g, b][i].toFixed(3)} ${hi[i].toFixed(3)}`;
  return (
    <filter key={id} id={id} colorInterpolationFilters="sRGB" x="-10%" y="-10%" width="120%" height="120%">
      <feColorMatrix type="saturate" values="0" />
      <feComponentTransfer result="k"><feFuncR type="table" tableValues={t(0)} /><feFuncG type="table" tableValues={t(1)} /><feFuncB type="table" tableValues={t(2)} /></feComponentTransfer>
      {/* liseré sombre : la silhouette de l'aliment se détache de ses voisins, même de loin */}
      <feMorphology in="SourceAlpha" operator="dilate" radius="1.6" result="d" />
      <feFlood floodColor="#1A1214" floodOpacity=".55" result="o" />
      <feComposite in="o" in2="d" operator="in" result="e" />
      <feMerge><feMergeNode in="e" /><feMergeNode in="k" /></feMerge>
    </filter>
  );
}
function tintFilter(id, hex, mode) {
  if (mode === 'duo') {
    const [r, g, b] = hexRgb(hex);
    const dark = [r * 0.35, g * 0.35, b * 0.35], light = [r + (1 - r) * 0.85, g + (1 - g) * 0.85, b + (1 - b) * 0.85];
    const t = (i) => `${dark[i].toFixed(3)} ${[r, g, b][i].toFixed(3)} ${light[i].toFixed(3)}`;
    return (
      <filter id={id} colorInterpolationFilters="sRGB">
        <feColorMatrix type="saturate" values="0" />
        <feComponentTransfer><feFuncR type="table" tableValues={t(0)} /><feFuncG type="table" tableValues={t(1)} /><feFuncB type="table" tableValues={t(2)} /></feComponentTransfer>
      </filter>
    );
  }
  return (
    <filter id={id} colorInterpolationFilters="sRGB">
      <feFlood floodColor={hex} result="f" />
      <feBlend in="f" in2="SourceGraphic" mode="color" result="b" />
      <feComposite in="b" in2="SourceGraphic" operator="in" result="c" />
      {/* un peu plus de contraste dans chaque aliment, pour garder ses détails lisibles */}
      {mode === 'color' && <feComponentTransfer in="c" result="k"><feFuncR type="linear" slope="1.35" intercept="-.15" /><feFuncG type="linear" slope="1.35" intercept="-.15" /><feFuncB type="linear" slope="1.35" intercept="-.15" /></feComponentTransfer>}
      {/* liseré sombre autour de l'aliment : sa silhouette se détache de ses voisins, même de loin */}
      {mode === 'color' && <feMorphology in="SourceAlpha" operator="dilate" radius="1.6" result="d" />}
      {mode === 'color' && <feFlood floodColor="#1A1214" floodOpacity=".55" result="o" />}
      {mode === 'color' && <feComposite in="o" in2="d" operator="in" result="e" />}
      {mode === 'color' && <feMerge><feMergeNode in="e" /><feMergeNode in="k" /></feMerge>}
      {mode === 'wash' && <feComposite in="c" in2="SourceGraphic" operator="arithmetic" k2=".55" k3=".45" />}
    </filter>
  );
}

export default function Plate({ items = [], size = 160, label, tint = null, tintMode = 'color' }) {
  const uid = 'pl' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const list = items.filter((x) => x?.n);
  const roles = list.map((it, i) => ({ it, i, ...roleOf(it) }));
  // Centre : dans l'ordre du repas (le 1er a le plus grand emplacement) ; l'ordre se règle en composant l'assiette
  const mains = roles.filter((x) => x.role === 'main');
  const beds = roles.filter((x) => x.role === 'bed');
  const dollops = roles.filter((x) => x.role === 'dollop');
  const tops = roles.filter((x) => x.role === 'top');
  const places = spots(Math.max(1, mains.length)).map(at);
  const emoji = useEmoji(list.some((it) => artOf(it)?.e));
  // Sauces en fond : sous le centre (la 1re sous le féculent, les suivantes sous les autres), plus larges que la portion
  const bedAt = (k) => {
    if (!mains.length) return { cx: C, cy: C, r: W * (beds.length > 1 ? 0.6 : 0.86) };
    const p = places[k % places.length];
    return { cx: p.cx + 2, cy: p.cy + 3, r: Math.min(W * 0.9, p.r * 1.25) };
  };
  // Condiments : une petite touche sur le bord du creux, en haut à droite puis autour
  const tf = (k) => (tint && tintMode === 'color' ? `url(#${uid}${k})` : undefined);
  const dollopAt = (k) => { const a = (-50 + k * 48) * (Math.PI / 180); return { cx: C + Math.cos(a) * W * 0.76, cy: C + Math.sin(a) * W * 0.76, r: W * 0.17 }; };
  return (
    <svg className="plate" width={size} height={size} viewBox="0 0 208 208" role="img"
      aria-label={label || (list.length ? 'Assiette : ' + list.map((x) => x.n).join(', ') : 'Assiette vide')}>
      {/* ombre portée nette, décalée vers le bas */}
      <circle cx={C + 4} cy={C + 7} r={R} fill="#000" opacity=".28" />
      {/* marli, filet, creux */}
      <circle cx={C} cy={C} r={R} fill="#F4F0EA" />
      <circle cx={C} cy={C} r={R - 5} fill="none" stroke="#E7E1D8" strokeWidth="1.2" />
      <circle cx={C} cy={C} r={W + 4} fill="#EAE4DB" />
      <circle cx={C} cy={C} r={W} fill="#FFFFFF" />
      {/* reflet en aplat sur le marli */}
      <path d={`M ${C - R * 0.8} ${C - R * 0.34} A ${R * 0.87} ${R * 0.87} 0 0 1 ${C - R * 0.3} ${C - R * 0.8}`} fill="none" stroke="#fff" strokeWidth="4" strokeLinecap="round" />
      {tint && <defs>{tintMode !== 'color' && tintFilter(uid + 'tint', tint, tintMode)}{tintMode === 'color' && (() => { const sh = tintShades(tint); return [
        ...sh.main.map((c, k) => shadeFilter(`${uid}tm${k}`, c)), shadeFilter(`${uid}tb`, sh.bed), shadeFilter(`${uid}td`, sh.dollop), shadeFilter(`${uid}tt`, sh.top)]; })()}</defs>}
      <g filter={tint && tintMode !== 'color' ? `url(#${uid}tint)` : undefined}>
      {beds.map((x, k) => { const p = bedAt(k); return <g key={'bg' + x.i} filter={tf('tb')}><Art key={'b' + x.i} item={x.it} spec={x.spec} {...p} seed={x.it.n + x.i} id={`${uid}b${x.i}`} emoji={emoji} /></g>; })}
      {mains.map((x, k) => k < places.length && <g key={'m' + x.i} filter={tf('tm' + (k % 6))}><Art item={x.it} spec={x.spec} {...places[k]} seed={x.it.n + x.i} id={`${uid}m${x.i}`} emoji={emoji} /></g>)}
      {dollops.map((x, k) => { const p = dollopAt(k); return <g key={'dg' + x.i} filter={tf('td')}><Art key={'d' + x.i} item={x.it} spec={{ ...x.spec, k: x.spec.k === 'sauce' ? 'sauce' : 'mash' }} {...p} seed={x.it.n + x.i} id={`${uid}d${x.i}`} emoji={emoji} /></g>; })}
      {/* Garnitures parsemées sur le dessus de chaque portion (ou sur tout le creux s'il n'y a rien d'autre) */}
      {tops.map((x) => (mains.length ? places.slice(0, mains.length) : [{ cx: C, cy: C, r: W * 0.8 }]).map((p, k) => (
        <g key={'t' + x.i + '-' + k} filter={tf('tt')}>{drawPortion(x.spec, p.cx, p.cy, p.r, x.it.n + x.i + k, `${uid}t${x.i}${k}`)}</g>
      )))}
      </g>
    </svg>
  );
}
