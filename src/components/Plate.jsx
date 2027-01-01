/**
 * L'assiette, en 2D à plat : une assiette en aplats (marli, creux, ombre portée nette) et des aliments
 * dessinés — portions (pâtes, riz, purée, frites…) ou illustrations d'aliments entiers.
 */
import { useEffect, useId, useState } from 'react';
import { artOf, drawPortion, rng } from '../lib/foodArt.js';

const C = 100, R = 92, W = 68;

// Emplacements dans le creux (en % de son diamètre)
function spots(n) {
  if (n <= 1) return [{ x: 50, y: 50, s: 78 }];
  if (n === 2) return [{ x: 30, y: 52, s: 58 }, { x: 70, y: 48, s: 58 }];
  if (n === 3) return [{ x: 51, y: 28, s: 52 }, { x: 28, y: 67, s: 52 }, { x: 73, y: 66, s: 52 }];
  if (n === 4) return [{ x: 30, y: 30, s: 48 }, { x: 70, y: 30, s: 48 }, { x: 30, y: 70, s: 48 }, { x: 70, y: 70, s: 48 }];
  const ring = Math.min(n - 1, 7);
  return [{ x: 50, y: 50, s: 40 }, ...Array.from({ length: ring }, (_, i) => {
    const a = (-90 + (360 / ring) * i) * (Math.PI / 180);
    return { x: 50 + Math.cos(a) * 31, y: 50 + Math.sin(a) * 31, s: ring > 5 ? 30 : 35 };
  })];
}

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

function Portion({ item, spot, i, uid, emoji }) {
  const spec = artOf(item);
  const cx = C - W + (spot.x / 100) * W * 2;
  const cy = C - W + (spot.y / 100) * W * 2;
  const r = (spot.s / 100) * W;
  const seed = item.n + i;
  if (!spec) return null;
  if (spec.e) {
    const rand = rng(seed);
    if (spec.n > 1) {
      return <g>{Array.from({ length: spec.n }, (_, k) => {
        const a = (k / spec.n) * Math.PI * 2 - Math.PI / 2;
        return <Emoji key={k} name={spec.e} cx={cx + Math.cos(a) * r * 0.42} cy={cy + Math.sin(a) * r * 0.42} size={r * 1.15} rot={(rand() * 50 - 25).toFixed(0)} emoji={emoji} />;
      })}</g>;
    }
    return <Emoji name={spec.e} cx={cx} cy={cy} size={r * 1.85} rot={(rand() * 30 - 15).toFixed(0)} emoji={emoji} />;
  }
  return (
    <g>
      {drawPortion(spec, cx, cy, r, seed, `${uid}c${i}`)}
      {spec.unknown && <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={Math.max(8, r / 3.4)} fontWeight="700" fill="#6B5440">{item.n.length > 12 ? item.n.slice(0, 11) + '…' : item.n}</text>}
    </g>
  );
}

export default function Plate({ items = [], size = 160, label }) {
  const uid = 'pl' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const list = items.filter((x) => x?.n);
  const at = spots(list.length);
  const emoji = useEmoji(list.some((it) => artOf(it)?.e));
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
      {list.slice(0, at.length).map((it, i) => <Portion key={it.n + i} item={it} spot={at[i]} i={i} uid={uid} emoji={emoji} />)}
    </svg>
  );
}
