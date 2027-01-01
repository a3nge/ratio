/**
 * L'assiette, dessinée comme une vraie : lumière en haut à gauche, ombre portée sur la table,
 * marli (bord) relevé avec son reflet, creux ombré sous le marli, émail légèrement moucheté.
 * Chaque élément du repas y est posé en photo réelle, découpée en portion aux contours irréguliers
 * (pas un rond parfait), aux bords fondus, avec son ombre de contact sur l'émail.
 */
import { useId } from 'react';
import { useFoodPhoto } from '../lib/foodPhotos.js';

const C = 100;          // centre
const R = 94;           // rayon de l'assiette
const W = 66;           // rayon du creux

// Emplacements dans le creux (en % de son diamètre) : 1 au centre, 2 côte à côte, 3 en triangle…
function spots(n) {
  // Portions généreuses qui se touchent un peu, comme dans une vraie assiette
  if (n <= 1) return [{ x: 50, y: 50, s: 80 }];
  if (n === 2) return [{ x: 30, y: 53, s: 60 }, { x: 70, y: 47, s: 60 }];
  if (n === 3) return [{ x: 51, y: 28, s: 55 }, { x: 28, y: 67, s: 55 }, { x: 73, y: 66, s: 55 }];
  if (n === 4) return [{ x: 30, y: 30, s: 50 }, { x: 70, y: 30, s: 50 }, { x: 30, y: 70, s: 50 }, { x: 70, y: 70, s: 50 }];
  const ring = Math.min(n - 1, 7);
  return [{ x: 50, y: 50, s: 42 }, ...Array.from({ length: ring }, (_, i) => {
    const a = (-90 + (360 / ring) * i) * (Math.PI / 180);
    return { x: 50 + Math.cos(a) * 31, y: 50 + Math.sin(a) * 31, s: ring > 5 ? 32 : 37 };
  })];
}

/** Petit nombre pseudo-aléatoire stable, tiré du nom : chaque aliment garde sa forme */
function rng(str) {
  let h = 2166136261;
  for (const c of String(str)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 10000) / 10000; };
}
/** Contour d'une portion : cercle bosselé, lissé (Catmull-Rom → Bézier) */
function blob(cx, cy, r, seed) {
  const rand = rng(seed);
  const k = 11;
  const pts = Array.from({ length: k }, (_, i) => {
    const a = (i / k) * Math.PI * 2 + rand() * 0.25;
    const rr = r * (0.86 + rand() * 0.2);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  const p = (i) => pts[(i + k) % k];
  let d = `M${p(0)[0].toFixed(2)},${p(0)[1].toFixed(2)}`;
  for (let i = 0; i < k; i++) {
    const [p0, p1, p2, p3] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    d += `C${c1[0].toFixed(2)},${c1[1].toFixed(2)} ${c2[0].toFixed(2)},${c2[1].toFixed(2)} ${p2[0].toFixed(2)},${p2[1].toFixed(2)}`;
  }
  return d + 'Z';
}

function Portion({ item, spot, i, uid }) {
  const url = useFoodPhoto(item);
  const cx = C - W + (spot.x / 100) * W * 2;
  const cy = C - W + (spot.y / 100) * W * 2;
  const r = (spot.s / 100) * W;
  const d = blob(cx, cy, r, item.n + i);
  const id = `${uid}p${i}`;
  const rot = ((rng(item.n)() * 80) - 40).toFixed(1);
  if (!url || url === 'loading') {
    return (
      <g className={url === 'loading' ? 'plate-loading' : ''}>
        <path d={d} fill="#E9DCCB" stroke="rgba(110,80,50,.18)" strokeWidth=".6" />
        {url !== 'loading' && <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={Math.max(7, r / 3.4)} fontWeight="700" fill="#5B4330">{item.n.length > 14 ? item.n.slice(0, 13) + '…' : item.n}</text>}
      </g>
    );
  }
  // La photo est agrandie (on garde le cœur du plat, pas son fond) et tournée au hasard
  const z = r * 1.9;
  return (
    <g>
      <defs>
        <clipPath id={id + 'c'}><path d={d} /></clipPath>
        <mask id={id + 'm'} maskUnits="userSpaceOnUse" x="0" y="0" width="200" height="200">
          <path d={d} fill="#fff" filter={`url(#${uid}feather)`} />
        </mask>
      </defs>
      {/* ombre de contact, décalée à l'opposé de la lumière */}
      <path d={d} transform={`translate(${(r * 0.07).toFixed(2)} ${(r * 0.11).toFixed(2)})`} fill="#3a2a1c" opacity=".38" filter={`url(#${uid}soft)`} />
      <g mask={`url(#${id}m)`}>
        <image href={url} x={cx - z} y={cy - z} width={z * 2} height={z * 2} preserveAspectRatio="xMidYMid slice"
          transform={`rotate(${rot} ${cx} ${cy})`} style={{ filter: 'saturate(1.12) contrast(1.04)' }} />
        {/* volume : clair en haut à gauche, un peu d'ombre en bas à droite */}
        <path d={d} fill={`url(#${uid}vol)`} />
      </g>
    </g>
  );
}

export default function Plate({ items = [], size = 160, label }) {
  const uid = 'pl' + useId().replace(/[^a-zA-Z0-9]/g, '');
  const list = items.filter((x) => x?.n);
  const at = spots(list.length);
  const u = (n) => `url(#${uid}${n})`;
  return (
    <svg className="plate" width={size} height={size} viewBox="-8 -8 216 216" role="img"
      aria-label={label || (list.length ? 'Assiette : ' + list.map((x) => x.n).join(', ') : 'Assiette vide')}>
      <defs>
        <filter id={uid + 'table'} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="5" /></filter>
        <filter id={uid + 'soft'} x="-30%" y="-30%" width="160%" height="160%"><feGaussianBlur stdDeviation="2.6" /></filter>
        <filter id={uid + 'feather'} x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2" /></filter>
        {/* émail : grain très fin, à peine visible */}
        <filter id={uid + 'grain'} x="0" y="0" width="100%" height="100%">
          <feTurbulence type="fractalNoise" baseFrequency="1.1" numOctaves="2" seed="7" />
          <feColorMatrix values="0 0 0 0 .45  0 0 0 0 .4  0 0 0 0 .35  0 0 0 -1.6 .9" />
          <feComposite in2="SourceGraphic" operator="in" />
        </filter>
        <radialGradient id={uid + 'rim'} cx="38%" cy="34%" r="75%">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset=".55" stopColor="#F7F5F1" /><stop offset=".85" stopColor="#E6E1DA" /><stop offset="1" stopColor="#D3CDC4" />
        </radialGradient>
        <radialGradient id={uid + 'well'} cx="44%" cy="40%" r="62%">
          <stop offset="0" stopColor="#FFFFFF" /><stop offset=".7" stopColor="#F8F6F2" /><stop offset="1" stopColor="#ECE8E2" />
        </radialGradient>
        {/* pente du marli vers le creux : ombrée côté lumière (haut gauche), éclairée en face */}
        <linearGradient id={uid + 'slope'} x1="0.2" y1="0.15" x2="0.8" y2="0.85">
          <stop offset="0" stopColor="#B8B0A5" stopOpacity=".55" /><stop offset=".5" stopColor="#CFC8BE" stopOpacity=".2" /><stop offset="1" stopColor="#FFFFFF" stopOpacity=".9" />
        </linearGradient>
        <linearGradient id={uid + 'lip'} x1="0.15" y1="0.1" x2="0.85" y2="0.9">
          <stop offset="0" stopColor="#FFFFFF" stopOpacity=".95" /><stop offset=".45" stopColor="#FFFFFF" stopOpacity=".15" /><stop offset="1" stopColor="#A9A196" stopOpacity=".55" />
        </linearGradient>
        <radialGradient id={uid + 'vol'} cx="35%" cy="30%" r="80%">
          <stop offset="0" stopColor="#fff" stopOpacity=".16" /><stop offset=".55" stopColor="#fff" stopOpacity="0" /><stop offset="1" stopColor="#2a1a0c" stopOpacity=".28" />
        </radialGradient>
        <radialGradient id={uid + 'spec'} cx="30%" cy="22%" r="30%">
          <stop offset="0" stopColor="#fff" stopOpacity=".9" /><stop offset="1" stopColor="#fff" stopOpacity="0" />
        </radialGradient>
      </defs>

      {/* ombre portée sur la table */}
      <ellipse cx={C + 5} cy={C + 8} rx={R} ry={R * 0.98} fill="#000" opacity=".5" filter={u('table')} />
      {/* assiette : marli */}
      <circle cx={C} cy={C} r={R} fill={u('rim')} />
      <circle cx={C} cy={C} r={R - 0.6} fill="none" stroke={u('lip')} strokeWidth="1.6" />
      <circle cx={C} cy={C} r={R} fill="#fff" filter={u('grain')} opacity=".35" />
      {/* pente et creux */}
      <circle cx={C} cy={C} r={W + 7} fill={u('slope')} />
      <circle cx={C + 0.8} cy={C + 1.2} r={W + 1.5} fill="#B9B1A6" opacity=".35" filter={u('soft')} />
      <circle cx={C} cy={C} r={W} fill={u('well')} />
      {/* reflet de la lumière sur l'émail du marli */}
      <path d={`M ${C - R * 0.82} ${C - R * 0.3} A ${R * 0.87} ${R * 0.87} 0 0 1 ${C - R * 0.2} ${C - R * 0.84}`} fill="none" stroke="#fff" strokeOpacity=".85" strokeWidth="3.2" strokeLinecap="round" filter={u('feather')} />

      {list.slice(0, at.length).map((it, i) => <Portion key={it.n + i} item={it} spot={at[i]} i={i} uid={uid} />)}

      {/* brillance de l'émail par-dessus tout, très légère */}
      <circle cx={C} cy={C} r={R} fill={u('spec')} opacity=".28" style={{ mixBlendMode: 'screen' }} />
    </svg>
  );
}
