/**
 * Dessin à plat (2D) des aliments dans l'assiette.
 * Deux façons : une portion dessinée (pâtes en fils, riz en grains, purée, frites en bâtonnets,
 * petits pois, nuggets, viande grillée, salade, rondelles, fleurettes, œuf, dés, sauce),
 * ou une illustration d'aliment entier (Fluent Emoji Flat, Microsoft, licence MIT).
 * Tout est net, en aplats : pas de flou, pas de photo découpée.
 */
import { createElement as h } from 'react';
import { fold } from './fuzzy.js';
import { foodOf } from './foods.js';

const key = fold;

export function rng(str) {
  let x = 2166136261;
  for (const c of String(str)) { x ^= c.charCodeAt(0); x = Math.imul(x, 16777619); }
  return () => { x ^= x << 13; x ^= x >>> 17; x ^= x << 5; return ((x >>> 0) % 10000) / 10000; };
}

/* Portion : forme ronde douce, nette (pas de flou) */
function mound(cx, cy, r, rand, wob = 0.07, k = 10) {
  const pts = Array.from({ length: k }, (_, i) => {
    const a = (i / k) * Math.PI * 2;
    const rr = r * (1 - wob + rand() * wob * 2);
    return [cx + Math.cos(a) * rr, cy + Math.sin(a) * rr];
  });
  return smooth(pts, true);
}
function smooth(pts, closed) {
  const k = pts.length;
  const p = (i) => (closed ? pts[(i + k) % k] : pts[Math.max(0, Math.min(k - 1, i))]);
  let d = `M${p(0)[0].toFixed(1)},${p(0)[1].toFixed(1)}`;
  for (let i = 0; i < (closed ? k : k - 1); i++) {
    const [a, b, c, e] = [p(i - 1), p(i), p(i + 1), p(i + 2)];
    d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`;
  }
  return closed ? d + 'Z' : d;
}
const inDisc = (rand, cx, cy, r) => { const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * r; return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]; };

const T = {
  // Pâtes longues, nouilles : un nid de fils emmêlés, sans contour (les bords sont faits des fils eux-mêmes)
  strands(c, cx, cy, r, rand) {
    const paths = Array.from({ length: 30 }, () => {
      const [x, y] = inDisc(rand, cx, cy, r * 0.5);
      let a = rand() * Math.PI * 2;
      const step = r * (0.2 + rand() * 0.1);
      const pts = [[x, y]];
      for (let j = 0; j < 6; j++) {
        a += (rand() - 0.5) * 1.6;
        const [px, py] = pts[pts.length - 1];
        let nx = px + Math.cos(a) * step, ny = py + Math.sin(a) * step;
        // les fils restent dans le nid : au-delà du bord, ils repartent vers le centre
        if (Math.hypot(nx - cx, ny - cy) > r * 0.92) { a += Math.PI * 0.8; nx = px + Math.cos(a) * step; ny = py + Math.sin(a) * step; }
        pts.push([nx, ny]);
      }
      return smooth(pts, false);
    });
    return [
      ...paths.map((d, i) => h('path', { key: 'u' + i, d, fill: 'none', stroke: c[1], strokeWidth: r * 0.11, strokeLinecap: 'round' })),
      ...paths.map((d, i) => h('path', { key: 'm' + i, d, fill: 'none', stroke: c[0], strokeWidth: r * 0.075, strokeLinecap: 'round' })),
      ...paths.filter((_, i) => i % 3 === 0).map((d, i) => h('path', { key: 'h' + i, d, fill: 'none', stroke: c[2], strokeWidth: r * 0.028, strokeLinecap: 'round', opacity: 0.9 })),
    ];
  },
  // Riz, semoule, quinoa : un tas de grains, sans contour (bord irrégulier fait des grains)
  grains(c, cx, cy, r, rand) {
    const lobes = Array.from({ length: 5 }, () => rand());
    const edge = (a) => r * (0.78 + 0.18 * Math.sin(a * 2 + lobes[0] * 6) * lobes[1] + 0.1 * Math.sin(a * 3 + lobes[2] * 6));
    const pick = () => { const a = rand() * Math.PI * 2, d = Math.sqrt(rand()) * edge(a); return [cx + Math.cos(a) * d, cy + Math.sin(a) * d]; };
    const grain = (key, [x, y], fill, k = 1) => h('ellipse', { key, cx: x, cy: y, rx: r * 0.08 * k, ry: r * 0.036 * k, transform: `rotate(${(rand() * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})`, fill });
    return [
      ...Array.from({ length: 110 }, (_, i) => grain('u' + i, pick(), c[1], 1.15)),
      ...Array.from({ length: 150 }, (_, i) => grain('m' + i, pick(), i % 5 === 0 ? c[2] : c[0])),
    ];
  },
  // Purée, compote, yaourt : une forme lisse, un tourbillon
  mash(c, cx, cy, r, rand) {
    return [
      h('path', { key: 'u', d: mound(cx + r * 0.04, cy + r * 0.06, r * 0.86, rand, 0.16, 7), fill: c[1] }),
      h('path', { key: 'b', d: mound(cx, cy, r * 0.84, rand, 0.16, 7), fill: c[0] }),
      h('path', { key: 's1', d: `M${cx - r * 0.45},${cy + r * 0.1} a${r * 0.45},${r * 0.4} 0 1,1 ${r * 0.72},${r * 0.22}`, fill: 'none', stroke: c[1], strokeWidth: r * 0.07, strokeLinecap: 'round' }),
      h('path', { key: 's2', d: `M${cx - r * 0.18},${cy + r * 0.05} a${r * 0.2},${r * 0.18} 0 1,1 ${r * 0.3},${r * 0.12}`, fill: 'none', stroke: c[1], strokeWidth: r * 0.06, strokeLinecap: 'round' }),
      h('ellipse', { key: 'h', cx: cx - r * 0.38, cy: cy - r * 0.42, rx: r * 0.16, ry: r * 0.08, fill: c[2] || '#fff', opacity: 0.7, transform: `rotate(-30 ${cx - r * 0.38} ${cy - r * 0.42})` }),
    ];
  },
  // Sauce : une flaque brillante
  sauce(c, cx, cy, r, rand) {
    return [
      h('path', { key: 'b', d: mound(cx, cy, r * 0.88, rand, 0.22, 8), fill: c[0] }),
      h('path', { key: 'i', d: mound(cx + r * 0.05, cy + r * 0.05, r * 0.6, rand, 0.12, 8), fill: c[1] }),
      h('ellipse', { key: 'h', cx: cx - r * 0.3, cy: cy - r * 0.35, rx: r * 0.14, ry: r * 0.06, fill: '#fff', opacity: 0.6, transform: `rotate(-30 ${cx - r * 0.3} ${cy - r * 0.35})` }),
    ];
  },
  // Frites, haricots verts, asperges : des bâtonnets en tas
  sticks(c, cx, cy, r, rand, id, o = {}) {
    const w = r * (o.w || 0.17), out = [];
    for (let i = 0; i < (o.n || 11); i++) {
      const [x, y] = inDisc(rand, cx, cy, r * 0.42);
      const L = r * (o.l || 1.05) * (0.75 + rand() * 0.4);
      const a = (rand() * 180).toFixed(0);
      out.push(h('g', { key: i, transform: `rotate(${a} ${x.toFixed(1)} ${y.toFixed(1)})` },
        h('rect', { x: x - L / 2, y: y - w / 2, width: L, height: w, rx: o.round ? w / 2 : w * 0.25, fill: c[i % 4 === 0 && c[3] ? 3 : 0], stroke: c[1], strokeWidth: r * 0.018 }),
        h('rect', { x: x - L / 2 + w * 0.5, y: y - w * 0.28, width: L - w, height: w * 0.18, rx: w * 0.09, fill: c[2], opacity: 0.8 })));
    }
    return out;
  },
  // Petits pois, maïs, pois chiches, haricots : des billes
  dots(c, cx, cy, r, rand, id, o = {}) {
    const n = o.n || 32, s = r * (o.s || 0.13), out = [];
    for (let i = 0; i < n; i++) {
      const d = r * 0.8 * Math.sqrt((i + 0.5) / n), a = i * 2.39996 + rand() * 0.3;
      const x = cx + Math.cos(a) * d, y = cy + Math.sin(a) * d, rr = s * (0.85 + rand() * 0.3);
      out.push(h('g', { key: i },
        o.oval ? h('ellipse', { cx: x, cy: y, rx: rr * 1.35, ry: rr * 0.85, transform: `rotate(${(rand() * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})`, fill: c[0], stroke: c[1], strokeWidth: r * 0.015 })
          : h('circle', { cx: x, cy: y, r: rr, fill: c[0], stroke: c[1], strokeWidth: r * 0.015 }),
        h('circle', { cx: x - rr * 0.3, cy: y - rr * 0.32, r: rr * 0.28, fill: c[2], opacity: 0.85 })));
    }
    return out;
  },
  // Nuggets, boulettes, falafels, pommes sautées : des morceaux dorés
  nuggets(c, cx, cy, r, rand, id, o = {}) {
    const n = o.n || 5, out = [];
    const at = [[0, 0], ...Array.from({ length: n - 1 }, (_, i) => { const a = (i / (n - 1)) * Math.PI * 2 + rand() * 0.4; return [Math.cos(a) * r * 0.5, Math.sin(a) * r * 0.5]; })];
    at.reverse().forEach(([dx, dy], i) => {
      const x = cx + dx, y = cy + dy, s = r * (o.s || 0.42) * (0.88 + rand() * 0.2);
      out.push(h('g', { key: i },
        h('path', { d: mound(x, y, s, rand, o.round ? 0.05 : 0.16, 8), fill: c[0], stroke: c[1], strokeWidth: r * 0.028 }),
        ...Array.from({ length: o.crumb === false ? 0 : 6 }, (_, j) => { const [px, py] = inDisc(rand, x, y, s * 0.7); return h('circle', { key: j, cx: px, cy: py, r: s * 0.06, fill: c[1], opacity: 0.55 }); }),
        h('ellipse', { cx: x - s * 0.3, cy: y - s * 0.35, rx: s * 0.28, ry: s * 0.13, fill: c[2], opacity: 0.8, transform: `rotate(-25 ${x - s * 0.3} ${y - s * 0.35})` })));
    });
    return out;
  },
  // Steak, blanc de poulet, filet de poisson : une pièce, avec ses marques de grill (ou ses stries)
  slab(c, cx, cy, r, rand, id, o = {}) {
    const a = (rand() * 50 - 25).toFixed(0);
    const rx = r * 0.92, ry = r * (o.ry || 0.62);
    const shape = `M${cx - rx},${cy} C${cx - rx},${cy - ry * 1.15} ${cx + rx * 0.9},${cy - ry * 1.1} ${cx + rx},${cy - ry * 0.1} C${cx + rx * 1.05},${cy + ry * 0.95} ${cx - rx * 0.8},${cy + ry * 1.15} ${cx - rx},${cy}Z`;
    const marks = o.stripes
      ? Array.from({ length: 6 }, (_, i) => h('path', { key: i, d: `M${cx - rx + (i + 1) * rx * 0.3},${cy - ry * 1.2} q${rx * 0.12},${ry} 0,${ry * 2.4}`, fill: 'none', stroke: c[2], strokeWidth: r * 0.05, opacity: 0.8 }))
      : o.crumb ? Array.from({ length: 26 }, (_, i) => { const [px, py] = inDisc(rand, cx, cy, ry * 0.95); return h('circle', { key: i, cx: px, cy: py, r: r * 0.035, fill: c[1], opacity: 0.6 }); })
      : Array.from({ length: 4 }, (_, i) => h('line', { key: i, x1: cx - rx + (i + 0.8) * rx * 0.42, y1: cy - ry * 1.2, x2: cx - rx + (i + 0.8) * rx * 0.42 - rx * 0.5, y2: cy + ry * 1.2, stroke: c[1], strokeWidth: r * 0.075, strokeLinecap: 'round' }));
    return [h('g', { key: 'g', transform: `rotate(${a} ${cx} ${cy})` },
      h('clipPath', { id }, h('path', { d: shape })),
      h('path', { d: shape, fill: c[0], stroke: c[3] || c[1], strokeWidth: r * 0.035 }),
      h('g', { clipPath: `url(#${id})` }, marks),
      h('ellipse', { cx: cx - rx * 0.35, cy: cy - ry * 0.45, rx: rx * 0.22, ry: ry * 0.12, fill: '#fff', opacity: 0.35 }))];
  },
  // Salade, épinards : des feuilles
  leaves(c, cx, cy, r, rand) {
    const out = [];
    for (let i = 0; i < 18; i++) {
      const [x, y] = inDisc(rand, cx, cy, r * 0.45);
      const a = Math.atan2(y - cy, x - cx) * 180 / Math.PI + (rand() * 60 - 30);
      const L = r * (0.5 + rand() * 0.25), W = L * 0.5;
      out.push(h('g', { key: i, transform: `rotate(${a.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})` },
        h('path', { d: `M${x},${y} C${x + L * 0.3},${y - W} ${x + L * 0.85},${y - W * 0.7} ${x + L},${y} C${x + L * 0.85},${y + W * 0.7} ${x + L * 0.3},${y + W} ${x},${y}Z`, fill: c[i % (c.length - 1)] }),
        h('path', { d: `M${x + L * 0.08},${y} L${x + L * 0.85},${y}`, stroke: '#fff', strokeOpacity: 0.35, strokeWidth: r * 0.025, strokeLinecap: 'round' })));
    }
    return out;
  },
  // Tomates, concombre, carottes, courgettes : des rondelles en rosace
  slices(c, cx, cy, r, rand, id, o = {}) {
    const out = [], n = o.n || 6;
    for (let i = n - 1; i >= 0; i--) {
      const a = (i / n) * Math.PI * 2 + 0.3, d = i === 0 && n > 5 ? 0 : r * 0.5;
      const x = cx + (i === 0 && n > 5 ? 0 : Math.cos(a) * d), y = cy + (i === 0 && n > 5 ? 0 : Math.sin(a) * d), s = r * 0.4;
      const inner = o.pattern === 'seeds'
        ? Array.from({ length: 6 }, (_, j) => { const b = (j / 6) * Math.PI * 2; return h('ellipse', { key: j, cx: x + Math.cos(b) * s * 0.45, cy: y + Math.sin(b) * s * 0.45, rx: s * 0.13, ry: s * 0.07, transform: `rotate(${(b * 180 / Math.PI).toFixed(0)} ${(x + Math.cos(b) * s * 0.45).toFixed(1)} ${(y + Math.sin(b) * s * 0.45).toFixed(1)})`, fill: c[2] }); })
        : [h('circle', { key: 'r', cx: x, cy: y, r: s * 0.3, fill: 'none', stroke: c[2], strokeWidth: s * 0.08 })];
      out.push(h('g', { key: i }, h('circle', { cx: x, cy: y, r: s, fill: c[0] }), h('circle', { cx: x, cy: y, r: s * 0.82, fill: c[1] }), ...inner));
    }
    return out;
  },
  // Brocolis, chou-fleur : des fleurettes
  florets(c, cx, cy, r, rand) {
    const out = [];
    const at = [[0, 0], [-0.45, -0.3], [0.45, -0.32], [-0.42, 0.38], [0.44, 0.36]];
    at.reverse().forEach(([dx, dy], i) => {
      const x = cx + dx * r, y = cy + dy * r, s = r * 0.36;
      out.push(h('g', { key: i },
        h('rect', { x: x - s * 0.18, y: y, width: s * 0.36, height: s * 0.9, rx: s * 0.12, fill: c[2] }),
        ...[[0, -0.25, 0.55], [-0.42, 0.05, 0.42], [0.42, 0.05, 0.42], [0, 0.2, 0.42]].map(([ox, oy, rr], j) => h('circle', { key: j, cx: x + ox * s, cy: y + oy * s, r: rr * s, fill: j % 2 ? c[1] : c[0] })),
        ...Array.from({ length: 5 }, (_, j) => { const [px, py] = inDisc(rand, x, y - s * 0.1, s * 0.6); return h('circle', { key: 'd' + j, cx: px, cy: py, r: s * 0.07, fill: c[1], opacity: 0.8 }); })));
    });
    return out;
  },
  // Œuf au plat
  egg(c, cx, cy, r, rand) {
    return [
      h('path', { key: 'w', d: mound(cx, cy, r * 0.9, rand, 0.13, 9), fill: '#FFFFFF', stroke: '#E8E1D6', strokeWidth: r * 0.03 }),
      h('circle', { key: 'y', cx: cx + r * 0.08, cy: cy - r * 0.04, r: r * 0.36, fill: c[0] || '#F6B028' }),
      h('ellipse', { key: 'h', cx: cx - r * 0.04, cy: cy - r * 0.16, rx: r * 0.11, ry: r * 0.06, fill: '#fff', opacity: 0.7 }),
    ];
  },
  // Garnitures parsemées par-dessus (herbes, épices, graines…) : quelques éclats par portion
  herb(c, cx, cy, r, rand) {
    return Array.from({ length: 9 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.8); const L = r * 0.13, a = (rand() * 180).toFixed(0);
      return h('path', { key: i, d: `M${x - L},${y} Q${x},${y - L * 0.9} ${x + L},${y} Q${x},${y + L * 0.9} ${x - L},${y}Z`, fill: c[i % c.length], transform: `rotate(${a} ${x.toFixed(1)} ${y.toFixed(1)})` }); });
  },
  pepper(c, cx, cy, r, rand) {
    return Array.from({ length: 22 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.85); return h('circle', { key: i, cx: x, cy: y, r: r * (0.018 + rand() * 0.02), fill: c[i % c.length] }); });
  },
  seeds(c, cx, cy, r, rand) {
    return Array.from({ length: 16 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.8); return h('ellipse', { key: i, cx: x, cy: y, rx: r * 0.045, ry: r * 0.024, fill: c[i % c.length], transform: `rotate(${(rand() * 180).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})` }); });
  },
  nuts(c, cx, cy, r, rand) {
    return Array.from({ length: 7 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.75); return h('path', { key: i, d: mound(x, y, r * 0.09, rand, 0.25, 6), fill: c[0], stroke: c[1], strokeWidth: r * 0.015 }); });
  },
  crumbs(c, cx, cy, r, rand) {
    return Array.from({ length: 10 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.78); const s = r * (0.07 + rand() * 0.06);
      return h('rect', { key: i, x: x - s / 2, y: y - s / 2, width: s, height: s, rx: s * 0.3, fill: c[i % 2], transform: `rotate(${(rand() * 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})` }); });
  },
  rings(c, cx, cy, r, rand) {
    return Array.from({ length: 9 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.8); return h('circle', { key: i, cx: x, cy: y, r: r * (0.04 + rand() * 0.03), fill: 'none', stroke: c[i % c.length], strokeWidth: r * 0.025 }); });
  },
  flakes(c, cx, cy, r, rand) {
    return Array.from({ length: 12 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.8); const s = r * 0.05;
      return h('path', { key: i, d: `M${x - s},${y - s * 0.4} L${x + s},${y - s * 0.7} L${x + s * 0.6},${y + s * 0.6} Z`, fill: c[i % c.length] }); });
  },
  shreds(c, cx, cy, r, rand) {
    return Array.from({ length: 16 }, (_, i) => { const [x, y] = inDisc(rand, cx, cy, r * 0.75); const L = r * (0.1 + rand() * 0.08), a = (rand() * 180).toFixed(0);
      return h('rect', { key: i, x: x - L / 2, y: y - r * 0.02, width: L, height: r * 0.04, rx: r * 0.02, fill: c[i % c.length], transform: `rotate(${a} ${x.toFixed(1)} ${y.toFixed(1)})` }); });
  },
  // Dés : tofu, feta, lardons, jambon
  cubes(c, cx, cy, r, rand, id, o = {}) {
    const out = [];
    for (let i = 0; i < (o.n || 9); i++) {
      const [x, y] = inDisc(rand, cx, cy, r * 0.62);
      const s = r * (o.s || 0.3) * (0.85 + rand() * 0.3);
      out.push(h('g', { key: i, transform: `rotate(${(rand() * 90).toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})` },
        h('rect', { x: x - s / 2, y: y - s / 2, width: s, height: s, rx: s * 0.2, fill: c[0], stroke: c[1], strokeWidth: r * 0.02 }),
        h('rect', { x: x - s * 0.32, y: y - s * 0.32, width: s * 0.4, height: s * 0.14, rx: s * 0.07, fill: c[2], opacity: 0.8 })));
    }
    return out;
  },
};

/* Dessin de chaque aliment : « forme|couleurs|options » ou « e:illustration[×nombre] » */
const S = {
  // Féculents
  'pates': 'sticks|#F2C766,#D29F3E,#FFE6A3|w=.2,l=.55,n=14', 'spaghetti': 'strands|#F1C766,#DDA53E,#FFE39B', 'tagliatelles': 'strands|#F3CC6E,#D9A13C,#FFE6A6',
  'nouilles': 'strands|#EFC46A,#D39A3A,#FFE09A', 'nouilles sautees': 'strands|#D9A24E,#A9722A,#F2C97A', 'ramen': 'e:steaming-bowl', 'udon': 'strands|#F6E7C3,#DCC79A,#FFF6DF', 'vermicelles de riz': 'strands|#F7F2E6,#E3DAC6,#FFFFFF',
  'penne': 'sticks|#F2C766,#D29F3E,#FFE6A3|w=.2,l=.55,n=14', 'coquillettes': 'dots|#F3CB6A,#D6A040,#FFE6A6|oval=1,s=.14,n=26', 'farfalle': 'nuggets|#F3CB6A,#D6A040,#FFE6A6|n=7,s=.3,crumb=0',
  'fusilli': 'sticks|#F3CA68,#D39E3D,#FFE4A0|w=.22,l=.5,n=13', 'macaronis': 'dots|#F3CB6A,#D6A040,#FFE6A6|oval=1,s=.15,n=24', 'raviolis': 'cubes|#F4D486,#D6AA55,#FFEDBE|n=7,s=.36',
  'tortellinis': 'nuggets|#F4D486,#D6AA55,#FFEDBE|n=7,s=.28,crumb=0,round=1', 'gnocchis': 'nuggets|#F1DFA8,#CDB679,#FFF4CF|n=8,s=.26,crumb=0,round=1', 'lasagnes': 'slab|#E0563A,#F1C766,#F7D98E,#B8412A|ry=.75,stripes=1', 'lasagne': 'slab|#E0563A,#F1C766,#F7D98E,#B8412A|ry=.75,stripes=1',
  'pates fraiches': 'strands|#F5D37A,#DDAB4A,#FFEAB0', 'riz': 'grains|#FBF8F0,#EFE8D8,#FFFFFF', 'riz blanc': 'grains|#FBF8F0,#EFE8D8,#FFFFFF', 'riz basmati': 'grains|#F8F2E2,#EADFC6,#FFFFFF',
  'riz complet': 'grains|#D9BE90,#C2A06D,#EAD6B0', 'riz cantonais': 'grains|#F5E2A8,#E8C86E,#86B85A', 'risotto': 'grains|#F5EAC8,#E6D4A2,#FFFBEA', 'riz au curry': 'grains|#F2C64B,#E0A92E,#FFE189',
  'pommes de terre': 'nuggets|#EDC46B,#C99A3F,#FFE3A0|n=6,s=.36,crumb=0', 'frites': 'sticks|#F5C64E,#D9982B,#FFE69A|n=16,w=.15', 'puree': 'mash|#F8E7B4,#E7CD86,#FFFFFF', 'pommes sautees': 'nuggets|#EDB553,#C3862C,#FFDB8E|n=7,s=.32',
  'pommes vapeur': 'nuggets|#F2DDA0,#CFB46E,#FFF1C8|n=5,s=.4,crumb=0,round=1', 'pommes au four': 'e:roasted-sweet-potato', 'potatoes': 'sticks|#E8A945,#B9761E,#FFD58A|w=.3,l=.6,n=9', 'gratin dauphinois': 'mash|#F2D58E,#D9A94E,#FFF0C4', 'rosti': 'nuggets|#E9B04E,#B97E22,#FFD98F|n=1,s=.85', 'chips': 'dots|#F6D16B,#DBA53B,#FFEBA6|s=.2,n=14,oval=1',
  'semoule': 'grains|#F4DE9E,#E6C878,#FFF1C8', 'couscous': 'e:shallow-pan-of-food', 'quinoa': 'grains|#EEDDB8,#D9BE8C,#C98E5A', 'boulgour': 'grains|#DDB77A,#C49A58,#EFD2A0', 'polenta': 'mash|#F6CE4E,#E0AC2A,#FFE797',
  'pain': 'e:bread', 'baguette': 'e:baguette-bread', 'pain de mie': 'e:bread', 'pain complet': 'e:bread', 'pain burger': 'e:hamburger', 'naan': 'e:flatbread', 'tortillas': 'e:flatbread',
  // Viandes
  'poulet': 'e:poultry-leg', 'nuggets': 'nuggets|#E0A145,#A9681F,#F7CD7E|n=6,s=.36', 'tenders': 'sticks|#E0A145,#A9681F,#F7CD7E|w=.32,l=.7,n=6', 'blanc de poulet': 'slab|#EFCB95,#C9965A,#FFF,#C9965A',
  'cuisse de poulet': 'e:poultry-leg', 'poulet roti': 'e:poultry-leg', 'ailes de poulet': 'e:poultry-leg×3', 'escalope panee': 'slab|#E2A44C,#B0742A,#FFF,#B0742A|crumb=1', 'cordon bleu': 'slab|#E2A44C,#B0742A,#FFF,#B0742A|crumb=1', 'poulet curry': 'sauce|#E8A23A,#F2BE5C',
  'boeuf': 'e:cut-of-meat', 'steak': 'slab|#8E4A30,#5B2A1A,#FFF,#5B2A1A', 'steak hache': 'slab|#7D4430,#4F2718,#FFF,#4F2718|ry=.85', 'roti de boeuf': 'slab|#B4584A,#7A3226,#FFF,#7A3226', 'boeuf bourguignon': 'nuggets|#6E3325,#4A1E14,#9C5A43|n=7,s=.3,crumb=0',
  'boulettes': 'nuggets|#8A5034,#5E3020,#B57A58|n=6,s=.33,round=1,crumb=0', 'bavette': 'slab|#8E4A30,#5B2A1A,#FFF,#5B2A1A', 'entrecote': 'e:cut-of-meat',
  'porc': 'slab|#E8B89A,#B98264,#FFF,#B98264', 'cote de porc': 'e:meat-on-bone', 'roti de porc': 'slab|#EBC0A2,#B98264,#FFF,#B98264', 'jambon': 'slab|#F2A7A4,#D98580,#FFD2CF,#D98580|stripes=1', 'lardons': 'cubes|#E99A8E,#C4746A,#FFD9D2|n=12,s=.22', 'bacon': 'e:bacon',
  'saucisses': 'e:hot-dog', 'chipolatas': 'sticks|#C8735A,#8F4632,#E89C82|w=.24,l=1,n=4,round=1', 'merguez': 'sticks|#B84A35,#7E2A1C,#DC7A62|w=.2,l=1.1,n=4,round=1', 'saucisse de toulouse': 'sticks|#C8735A,#8F4632,#E89C82|w=.3,l=1.2,n=2,round=1', 'knacks': 'sticks|#E79B6F,#B86A42,#F8C19D|w=.24,l=1.1,n=3,round=1',
  'dinde': 'slab|#EFCB95,#C9965A,#FFF,#C9965A', 'escalope de dinde': 'slab|#EFCB95,#C9965A,#FFF,#C9965A', 'canard': 'slab|#B2584A,#742F24,#F4D3A0,#742F24|stripes=1', 'magret': 'slab|#B2584A,#742F24,#F4D3A0,#742F24|stripes=1', 'confit de canard': 'e:poultry-leg',
  'agneau': 'e:meat-on-bone', 'gigot': 'e:meat-on-bone', 'cotelettes': 'e:meat-on-bone×2', 'veau': 'slab|#E9C3A4,#B98A68,#FFF,#B98A68', 'blanquette': 'sauce|#F6EBCF,#FBF3DE', 'escalope de veau': 'slab|#E9C3A4,#B98A68,#FFF,#B98A68',
  // Poissons
  'poisson': 'e:fish', 'saumon': 'slab|#F28A5E,#D0663C,#FFD7C2,#D0663C|stripes=1', 'cabillaud': 'slab|#F6EEE2,#DCCFBC,#FFFFFF,#DCCFBC|stripes=1', 'colin': 'slab|#F6EEE2,#DCCFBC,#FFFFFF,#DCCFBC|stripes=1',
  'thon': 'slab|#B55C5A,#7E3836,#FFF,#7E3836', 'poisson pane': 'sticks|#E2A44C,#B0742A,#F8D08A|w=.32,l=.8,n=5', 'truite': 'slab|#F4A27E,#D07A58,#FFE0CF,#D07A58|stripes=1', 'sardines': 'e:fish×3', 'maquereau': 'e:fish',
  'fruits de mer': 'e:shrimp×3', 'crevettes': 'e:shrimp×3', 'moules': 'e:oyster×3', 'calamars': 'e:squid', 'saint-jacques': 'nuggets|#F6E8CF,#D7C29E,#FFFFFF|n=5,s=.36,round=1,crumb=0',
  // Œufs, végétarien
  'oeufs': 'egg|#F6B028', 'oeufs au plat': 'egg|#F6B028', 'omelette': 'slab|#F6D35A,#DDB23A,#FFF,#DDB23A|ry=.7', 'oeufs brouilles': 'nuggets|#F8DC6A,#E0BA3C,#FFF0B0|n=8,s=.3,crumb=0', 'oeufs durs': 'e:egg×2', 'oeuf mollet': 'egg|#F29A1D', 'oeuf poche': 'egg|#F4A523',
  'tofu': 'cubes|#F5EEDC,#DCD2BA,#FFFFFF', 'falafels': 'e:falafel', 'steak vegetal': 'slab|#8C6B3E,#5E4522,#FFF,#5E4522|ry=.85', 'pois chiches': 'dots|#E4BE7E,#BF9554,#F6DDA9|s=.15,n=26', 'lentilles': 'dots|#9A6B3A,#6E4A24,#C08E5A|s=.08,n=90', 'haricots rouges': 'dots|#8E2F2B,#5E1B18,#B85450|oval=1,s=.13,n=28',
  // Légumes
  'haricots verts': 'sticks|#5FA84A,#3E7E31,#9BD07E|w=.1,l=1.4,n=14,round=1', 'brocolis': 'florets|#4E9A3F,#3A7A2F,#A8CF78', 'carottes': 'slices|#EE8A2E,#F6A04A,#D46E16|n=6', 'petits pois': 'dots|#7CC251,#5A9A37,#B4E08A|s=.13,n=34',
  'courgettes': 'slices|#4E8A3A,#DCEBB4,#A9C97C|n=6,pattern=seeds', 'epinards': 'leaves|#3E7E36,#4F9343,#2F6528,#285A22', 'ratatouille': 'cubes|#C8462E,#8E2A1A,#F3A05A|n=12,s=.26', 'salade verte': 'leaves|#8CC657,#6FAE43,#A9D97A,#5B9A36',
  'tomates': 'slices|#E3453A,#F0675A,#F6D26A|n=6,pattern=seeds', 'champignons': 'slices|#A8825C,#D9C2A0,#8A6644|n=6', 'chou-fleur': 'florets|#F4ECD6,#E3D6B4,#BFD9A0', 'poelee de legumes': 'cubes|#F0A040,#C06A1A,#8FC860|n=12,s=.26', 'legumes rotis': 'cubes|#E08A3A,#A85A1C,#F6C070|n=11,s=.3',
  'aubergines': 'slices|#5B3468,#F2E6C8,#C9B48A|n=6,pattern=seeds', 'poivrons': 'e:bell-pepper×2', 'mais': 'dots|#F7D13D,#DDB11F,#FFEC8A|s=.12,n=40', 'avocat': 'e:avocado', 'concombre': 'slices|#4F9A3C,#D9EDB8,#A8CE84|n=6,pattern=seeds',
  'betteraves': 'cubes|#9A2548,#6A1530,#C95A7C|n=10', 'poireaux': 'slices|#8FBF5A,#EEF3D2,#C9DE9E|n=6', 'potiron': 'cubes|#F08C2C,#C4661A,#FFC07A|n=9', 'endives': 'leaves|#F4F1C8,#E8E2A6,#D9E8A2,#CFD98C', 'asperges': 'sticks|#7FB04A,#5A8A30,#B6D98A|w=.12,l=1.5,n=8,round=1',
  'carottes rapees': 'strands|#F29A3E,#E27E1E,#FFC078', 'crudites': 'e:green-salad',
  // Fromages
  'fromage': 'e:cheese-wedge', 'camembert': 'e:cheese-wedge', 'comte': 'e:cheese-wedge', 'emmental rape': 'shreds|#F8E08A,#EFCB5A', 'mozzarella': 'slices|#FFFFFF,#F7F3EA,#EDE6D6|n=5', 'chevre': 'slices|#FAF7EE,#F1EBDC,#E0D6C0|n=4',
  'raclette': 'sauce|#F6D36A,#FBE49A', 'parmesan': 'shreds|#F6E6A8,#E6CF7E', 'brie': 'e:cheese-wedge', 'roquefort': 'e:cheese-wedge',
  // Sauces
  'sauce': 'sauce|#C9462E,#E0613F', 'sauce tomate': 'sauce|#D9412E,#EA5F44', 'bolognaise': 'sauce|#A6402A,#C65A3C', 'carbonara': 'sauce|#F4E2AE,#FBEFC8', 'pesto': 'sauce|#5F9A35,#7CB84C', 'bechamel': 'sauce|#F8F2E2,#FFFAEE',
  'sauce au poivre': 'sauce|#B28A5A,#C9A372', 'sauce curry': 'sauce|#E8A23A,#F2BE5C', 'creme fraiche': 'mash|#FBF7EC,#EFE7D2,#FFFFFF', 'vinaigrette': 'sauce|#D9B04A,#EACB6E', 'sauce soja': 'sauce|#4A2A1A,#6B3F28', 'ketchup': 'sauce|#D8322A,#EC4B3E',
  'mayonnaise': 'mash|#FAF0C8,#EDDC9E,#FFFFFF', 'moutarde': 'mash|#E3B436,#C9951E,#FFE27A', 'sauce blanche': 'mash|#FBF9F2,#ECE6D8,#FFFFFF',
  // Plats
  'pizza': 'e:pizza', 'burger': 'e:hamburger', 'quiche': 'e:pie', 'tacos': 'e:taco', 'kebab': 'e:stuffed-flatbread', 'sushis': 'e:sushi×3', 'croque-monsieur': 'e:sandwich', 'hachis parmentier': 'mash|#EBC46E,#C9973E,#FFE6A6',
  'curry': 'e:curry-rice', 'chili con carne': 'dots|#8E2F2B,#5E1B18,#C4543A|oval=1,s=.13,n=30', 'soupe': 'e:pot-of-food', 'veloute': 'sauce|#EE9A3A,#F6B75C', 'soupe de legumes': 'e:pot-of-food', 'soupe a l’oignon': 'e:pot-of-food',
  'pot-au-feu': 'e:pot-of-food', 'paella': 'e:shallow-pan-of-food', 'tartiflette': 'mash|#EFC66A,#CC9A3A,#FFE6A6', 'fondue': 'e:fondue', 'crepes': 'e:pancakes', 'galette bretonne': 'egg|#F6B028', 'wrap': 'e:burrito', 'sandwich': 'e:sandwich',
  'salade composee': 'e:green-salad', 'salade cesar': 'e:green-salad', 'salade nicoise': 'e:green-salad', 'poke bowl': 'e:bento-box', 'tarte salee': 'e:pie', 'gratin de pates': 'mash|#EDB85A,#C98A2E,#FFE09A', 'cassoulet': 'dots|#EFD9B0,#C8A572,#A4532E|oval=1,s=.13,n=28', 'choucroute': 'strands|#F1E7B4,#DCCF8E,#FFF6D4',
  // Desserts, fruits
  'fruit': 'e:red-apple', 'pomme': 'e:red-apple', 'banane': 'e:banana', 'orange': 'e:tangerine', 'fraises': 'e:strawberry×3', 'poire': 'e:pear', 'raisin': 'e:grapes', 'kiwi': 'e:kiwi-fruit', 'clementine': 'e:tangerine×2', 'mangue': 'e:mango', 'melon': 'e:melon', 'pasteque': 'e:watermelon', 'salade de fruits': 'cubes|#F6B23A,#E06A4A,#8FC860|n=12,s=.26',
  'yaourt': 'mash|#FBFAF6,#EDE9DF,#FFFFFF', 'fromage blanc': 'mash|#FBFAF6,#EDE9DF,#FFFFFF', 'compote': 'mash|#EBC97A,#D2A850,#FFF0C4', 'mousse au chocolat': 'mash|#6B3E26,#4E2A18,#9A6A4A', 'creme dessert': 'mash|#7A4A2E,#5A321C,#A87858',
  'gateau': 'e:shortcake', 'gateau au chocolat': 'e:birthday-cake', 'tarte aux pommes': 'e:pie', 'cheesecake': 'e:shortcake', 'brownie': 'cubes|#5A3420,#3C2012,#7E5238|n=4,s=.5', 'fondant': 'e:cupcake',
  'glace': 'e:ice-cream', 'tiramisu': 'cubes|#C9A27A,#8E6A48,#F4E6CE|n=2,s=.75', 'creme brulee': 'e:custard', 'flan': 'e:custard', 'cookies': 'e:cookie×3', 'riz au lait': 'grains|#FBF5E6,#EFE4CA,#FFFFFF',
  // Ajouts : féculents, viandes, poissons, végétarien, légumes
  'ble': 'grains|#E3C27E,#C9A35A,#F3DCA6', 'orzo': 'grains|#F3D58A,#DDB55E,#FFE9B4', 'patate douce': 'nuggets|#EE8E3C,#C2661C,#FFB877|n=6,s=.36,crumb=0', 'patate douce rotie': 'nuggets|#E97F2E,#B95A12,#FFAE6A|n=6,s=.36,crumb=0',
  'frites de patate douce': 'sticks|#EE8A34,#C2641A,#FFB474|n=14,w=.16', 'puree de patate douce': 'mash|#F2A052,#D37E2E,#FFD3A0', 'galettes de riz': 'slices|#F4E9CF,#FBF4E2,#E6D8B6|n=4', 'pommes dauphines': 'nuggets|#E7AE4E,#B97E22,#FFD68C|n=7,s=.3,round=1', 'croquettes': 'sticks|#E2A44C,#B0742A,#F8D08A|w=.3,l=.6,n=6,round=1',
  'wedges': 'sticks|#E8A945,#B9761E,#FFD58A|w=.3,l=.6,n=9', 'pommes grenaille': 'nuggets|#E9C070,#B88C3C,#FFE2A2|n=7,s=.3,round=1,crumb=0', 'pain pita': 'e:flatbread', 'pain grille': 'e:bread', 'bagel': 'e:bagel', 'ciabatta': 'e:bread',
  'poulet tikka': 'nuggets|#D9642E,#A8461A,#F59A62|n=6,s=.33', 'brochettes de poulet': 'sticks|#E8B36A,#B97E3A,#FFD9A0|w=.3,l=1.3,n=2,round=1', 'poulet pane': 'slab|#E2A44C,#B0742A,#FFF,#B0742A|crumb=1', 'pilons': 'e:poultry-leg×3',
  'brochettes de boeuf': 'sticks|#8E4A30,#5B2A1A,#B9705A|w=.3,l=1.3,n=2,round=1', 'carpaccio': 'slices|#C8505A,#D9707A,#F0C9CC|n=6', 'tartare': 'mash|#B4404A,#8E2A32,#E27A82', 'boeuf hache': 'nuggets|#7D4430,#4F2718,#A8684E|n=9,s=.24',
  'travers de porc': 'e:meat-on-bone×2', 'porc effiloche': 'strands|#B0683E,#7E4324,#D8935E', 'chorizo': 'slices|#C0392B,#D9544A,#F2B38C|n=6', 'jambon cru': 'slab|#D8675E,#B04A42,#F4D6CE,#B04A42|stripes=1', 'saucisson': 'slices|#9A3A3A,#B84E4A,#F2D9C8|n=6,pattern=seeds', 'filet mignon': 'slices|#E6B09A,#F2C8B4,#C98A72|n=5',
  'kefta': 'sticks|#8A5034,#5E3020,#B57A58|w=.28,l=.9,n=3,round=1', 'charcuterie': 'slices|#D87A78,#E89C98,#F8D8D2|n=6', 'pate': 'cubes|#B07A58,#80553A,#D4A080|n=2,s=.6', 'rillettes': 'mash|#C9966E,#A8774E,#E8C4A0', 'foie gras': 'cubes|#F0CFA0,#D2AE78,#FFE9C8|n=2,s=.6',
  'saumon fume': 'slices|#F48A66,#F7A488,#FFD2C0|n=5', 'dorade': 'e:fish', 'bar': 'e:fish', 'thon en boite': 'nuggets|#C9A58A,#9E7C62,#E8CBB2|n=8,s=.26,crumb=0', 'poisson frit': 'e:fried-shrimp×2', 'surimi': 'sticks|#F7F0E8,#E0553F,#FFFFFF|w=.22,l=.7,n=6', 'crabe': 'e:crab', 'homard': 'e:lobster', 'huitres': 'e:oyster×3', 'gambas': 'e:shrimp×3',
  'haricots blancs': 'dots|#F3E9D2,#D6C8A8,#FFFFFF|oval=1,s=.13,n=28', 'feves': 'dots|#9CCB6A,#6E9E44,#C8E59E|oval=1,s=.15,n=20', 'edamame': 'e:pea-pod×3', 'seitan': 'cubes|#B88E60,#8A6440,#D8B486|n=8', 'tempeh': 'cubes|#D9B27A,#A9824A,#F0D4A2|n=7',
  'houmous': 'mash|#E9CFA0,#CBA870,#F8E6C4', 'guacamole': 'mash|#8DB84A,#6A9330,#B6D97A',
  'radis': 'slices|#D9405A,#F8F0F2,#F2C8D0|n=6', 'chou': 'leaves|#A9CF7A,#8DBB5A,#C6E29E,#7DAA4A', 'chou rouge': 'strands|#8E3A78,#6E2A5C,#B966A2', 'choux de bruxelles': 'dots|#7FB04A,#5A8A30,#A8D078|s=.2,n=12', 'chou de bruxelles': 'dots|#7FB04A,#5A8A30,#A8D078|s=.2,n=12',
  'fenouil': 'slices|#DCEBB8,#F4F8E6,#BFD890|n=5', 'navets': 'slices|#F4EEF2,#FFFFFF,#C98AB2|n=5', 'artichaut': 'leaves|#8AA85A,#6E8E44,#A9C47A,#5A7838', 'celeri': 'sticks|#A9CF7A,#7FAA50,#D0E8A8|w=.14,l=1,n=9', 'pois gourmands': 'e:pea-pod×3',
  'oignons': 'e:onion×2', 'salade de tomates': 'slices|#E3453A,#F0675A,#F6D26A|n=6,pattern=seeds', 'taboule': 'grains|#EAD28E,#5FA84A,#E3453A', 'coleslaw': 'strands|#F4F1DC,#EE9A3E,#C8DCA0', 'roquette': 'leaves|#4E8A3A,#5E9E44,#3E7530,#355F28', 'mache': 'leaves|#5E9E44,#72B04E,#4A8A36,#3E7530',
  'panais': 'sticks|#F2E4BC,#D3BE86,#FFF4D6|w=.2,l=.9,n=8', 'butternut': 'cubes|#F29A3A,#C8741C,#FFC27A|n=9', 'legumes vapeur': 'cubes|#F08A2E,#4E9A3F,#F7D13D|n=12,s=.24', 'piperade': 'strands|#E0453A,#F2C14E,#5FA84A', 'gaspacho': 'sauce|#E0503F,#EE6E58',
  'poelee de champignons': 'slices|#9A7450,#C9AE88,#7A5836|n=7', 'tomates cerises': 'dots|#E3453A,#B92E24,#FF9A8E|s=.2,n=10', 'petits pois carottes': 'dots|#7CC251,#EE8A2E,#B4E08A|s=.13,n=30', 'olives': 'e:olive×3', 'cornichons': 'sticks|#6E8E3A,#4E6A24,#9CB862|w=.22,l=.6,n=6,round=1',
  // Herbes, épices, garnitures (parsemées par-dessus)
  'herbes': 'herb|#4E9A3F,#6FB84E,#3C7A30', 'persil': 'herb|#4E9A3F,#6FB84E,#3C7A30', 'basilic': 'herb|#3E8A34,#58A844', 'ciboulette': 'rings|#5FA84A,#4A8E38', 'coriandre': 'herb|#5CAA48,#7CC25E', 'menthe': 'herb|#4FAF6A,#6FC884',
  'aneth': 'shreds|#6FAE4A,#8CC462', 'thym': 'pepper|#6E8A4A,#8AA060', 'romarin': 'shreds|#4E7A48,#6A9260', 'epices': 'pepper|#8E4A2A,#C0662E', 'poivre': 'pepper|#2A2420,#4A3E36', 'paprika': 'pepper|#C0392B,#D9542E',
  'piment': 'flakes|#D9362B,#B82A20', 'curry en poudre': 'pepper|#E0A22E,#C8861A', 'cannelle': 'pepper|#8E5A2E,#A8703E', 'fleur de sel': 'crumbs|#FFFFFF,#F2EEE8', 'herbes de provence': 'pepper|#6E8A4A,#8E7A4A',
  'graines': 'seeds|#F4E8C8,#E0D0A4', 'sesame': 'seeds|#F4E8C8,#E0D0A4', 'graines de sesame': 'seeds|#F4E8C8,#E0D0A4', 'graines de courge': 'seeds|#5E8A3A,#7AA04E', 'graines de tournesol': 'seeds|#8A8070,#C8BCA8', 'graines de chia': 'pepper|#3A3632,#6E6860',
  'fruits secs': 'nuts|#B07A48,#7E5230', 'noix': 'nuts|#B07A48,#7E5230', 'amandes': 'nuts|#E8CFA6,#B9905E', 'amandes effilees': 'shreds|#F2E0BE,#E0C89A', 'pignons': 'seeds|#F2DDA6,#DCC07E', 'cacahuetes': 'nuts|#D9A566,#A8763A', 'noisettes': 'nuts|#A8703E,#7A4C24',
  'oignons frits': 'flakes|#C8862E,#A8661C,#E0A24E', 'croutons': 'crumbs|#E2A44C,#C8862E', 'capres': 'dots|#6E8A3A,#4E6A24,#9CB862|s=.05,n=10', 'ail': 'crumbs|#F8F2E2,#EDE4CC', 'echalote': 'rings|#C98AA8,#E3B2C8', 'echalotes': 'rings|#C98AA8,#E3B2C8', 'oignon rouge': 'rings|#A83E6E,#C8609A',
  'zeste de citron': 'shreds|#F2D23A,#F7E06A', 'copeaux de parmesan': 'flakes|#F6E6A8,#E6CF7E', 'fromage rape': 'shreds|#F8E08A,#EFCB5A', 'gruyere rape': 'shreds|#F8E08A,#EFCB5A', 'chapelure': 'pepper|#D9A24E,#B8842E', 'creme': 'mash|#FBF7EC,#EFE7D2,#FFFFFF', 'citron': 'e:lemon',
  // Plats en plus
  'hot-dog': 'e:hot-dog', 'hot dog': 'e:hot-dog', 'moussaka': 'slab|#8E4A6E,#F2D58E,#F6E2B0,#6E3452|ry=.75,stripes=1', 'bibimbap': 'e:curry-rice', 'pad thai': 'strands|#E8B45E,#C8863A,#F5D08A', 'nems': 'e:burrito×2', 'samoussas': 'e:stuffed-flatbread×2',
  'gyozas': 'e:dumpling×3', 'gyoza': 'e:dumpling×3', 'dim sum': 'e:dumpling×3', 'tajine': 'e:pot-of-food', 'chakchouka': 'egg|#F6B028', 'burrito': 'e:burrito', 'quesadilla': 'e:flatbread', 'nachos': 'flakes|#F2C14E,#E0A22E', 'empanadas': 'e:dumpling×2', 'bo bun': 'strands|#F7F2E6,#8CC657,#E3B06A',
  'gratin de legumes': 'mash|#EDB85A,#C98A2E,#FFE09A', 'parmentier': 'mash|#EBC46E,#C9973E,#FFE6A6', 'welsh': 'mash|#F2B83A,#D9962A,#FFDC80', 'bruschetta': 'e:bread', 'avocado toast': 'e:avocado', 'oeufs benedicte': 'egg|#F6B028', 'raclette (plat)': 'sauce|#F6D36A,#FBE49A',
  'club sandwich': 'e:sandwich', 'dahl': 'sauce|#E8A23A,#F2BE5C', 'fajitas': 'e:burrito',
  // Desserts en plus
  'donut': 'e:doughnut', 'crumble': 'crumbs|#D9A24E,#B8842E', 'panna cotta': 'e:custard', 'eclair': 'sticks|#5A3420,#3C2012,#F2E2C4|w=.34,l=1.2,n=2,round=1', 'muffin': 'e:cupcake', 'pain perdu': 'e:bread', 'gaufre': 'e:waffle', 'macarons': 'dots|#F2A7C0,#D9789A,#FFD2E0|s=.2,n=7',
  'madeleines': 'nuggets|#EDB860,#C9902E,#FFDC96|n=4,s=.4,crumb=0', 'tarte au citron': 'e:pie', 'chocolat': 'e:chocolate-bar', 'ile flottante': 'mash|#FBF7EE,#F2C14E,#FFFFFF', 'smoothie bowl': 'mash|#C75A9A,#A8407A,#F2A0C8', 'profiteroles': 'nuggets|#E9C48A,#5A3420,#FFE6BC|n=4,s=.4,crumb=0,round=1',
  'ananas': 'e:pineapple', 'cerises': 'e:cherries', 'myrtilles': 'e:blueberries', 'framboises': 'dots|#D9365A,#B0243F,#F27A92|s=.16,n=12', 'peche': 'e:peach', 'noix de coco': 'e:coconut',
  // Petit-déjeuner en plus
  'muesli': 'grains|#E3C08A,#B98E58,#8E5A3A', 'granola': 'crumbs|#D9A24E,#A8742A', 'beurre': 'e:butter', 'confiture': 'e:honey-pot', 'miel': 'e:honey-pot', 'pate a tartiner': 'mash|#6B3E26,#4E2A18,#9A6A4A', 'bacon grille': 'e:bacon',
  // Condiments et sauces ajoutés
  'condiment': 'mash|#E3B436,#C9951E,#FFE27A', 'harissa': 'mash|#C8362A,#A8281E,#E86A5A', 'tzatziki': 'mash|#F4F6EE,#CFE0BE,#FFFFFF', 'aioli': 'mash|#FAF0C8,#EDDC9E,#FFFFFF', 'creme de balsamique': 'sauce|#3A1E1A,#5A2E28', 'sriracha': 'mash|#D8322A,#B82418,#F07060',
  'sauce barbecue': 'sauce|#6E2E1E,#8E3E2A', 'sauce samourai': 'mash|#F29A4A,#D97A2A,#FFC48A', 'sauce algerienne': 'mash|#F2A04A,#D9802A,#FFCA8A', 'sauce fromagere': 'sauce|#F6C84E,#FBDA7A', 'sauce fromage': 'sauce|#F6C84E,#FBDA7A', 'sauce champignons': 'sauce|#C9A47A,#DCBC94',
  'beurre blanc': 'sauce|#F8EED0,#FCF6E2', 'sauce aigre-douce': 'sauce|#E0462E,#F0683E', 'aigre-douce': 'sauce|#E0462E,#F0683E', 'sauce teriyaki': 'sauce|#5A2E1A,#7A4228', 'sauce arrabbiata': 'sauce|#C8301E,#E04A30', 'jus de viande': 'sauce|#7A4226,#95583A',
  'huile d’olive': 'sauce|#C9B33A,#DCC85A', 'sauce piquante': 'sauce|#C8301E,#E04A30', 'bearnaise': 'sauce|#F2D46A,#F8E496', 'hollandaise': 'sauce|#F6D35A,#FBE286', 'samourai': 'mash|#F29A4A,#D97A2A,#FFC48A', 'sauce tomate-basilic': 'sauce|#D9412E,#EA5F44',
  // Petit-déjeuner
  'croissant': 'e:croissant', 'pain au chocolat': 'e:croissant', 'cereales': 'dots|#E9B45A,#C48A30,#FFDC96|s=.15,n=26', 'tartines': 'e:bread', 'pancakes': 'e:pancakes', 'porridge': 'grains|#EAD9B4,#D6BE8C,#FFF4DA', 'brioche': 'e:bread',
};

const SF = {};
for (const [k, v] of Object.entries(S)) SF[fold(k)] = v;
// Du plus long au plus court : « pommes de terre » avant « pommes »
const NAMES = Object.keys(SF).sort((a, b) => b.length - a.length);

/** Dessins proposés quand on choisit soi-même (aliment absent du catalogue) */
export const ART_CHOICES = [
  ['Pâtes', 'spaghetti'], ['Riz', 'riz'], ['Purée', 'puree'], ['Frites', 'frites'], ['Billes', 'petits pois'], ['Morceaux', 'nuggets'], ['Viande', 'steak'],
  ['Poisson', 'saumon'], ['Salade', 'salade verte'], ['Rondelles', 'tomates'], ['Dés', 'legumes rotis'], ['Sauce', 'sauce tomate'], ['Crème', 'creme fraiche'], ['Œuf', 'oeufs au plat'],
];

const parse = (str) => {
  if (!str) return null;
  if (str.startsWith('e:')) { const [e, n] = str.slice(2).split('×'); return { e, n: Number(n) || 1 }; }
  const [k, cols, opts] = str.split('|');
  const o = Object.fromEntries((opts || '').split(',').filter(Boolean).map((kv) => { const [a, b] = kv.split('='); return [a, Number(b)]; }));
  return { k, c: cols.split(','), o };
};

/** Le dessin d'un élément : choisi par l'utilisateur (a), sinon celui de l'aliment, sinon de sa famille */
export function artOf(item) {
  if (!item?.n) return null;
  if (item.a && SF[key(item.a)]) return parse(SF[key(item.a)]);
  const own = SF[key(item.n)];
  if (own) return parse(own);
  const f = foodOf(item.n);
  const fam = item.p || f?.parent;
  if (fam && SF[key(fam)]) return parse(SF[key(fam)]);
  // Nom libre (« Risotto aux champignons », « Gratin de mamie ») : le premier aliment connu qu'il contient
  const words = ` ${key(item.n)} `;
  // Le premier mot reconnu dans le nom (« Risotto aux champignons » → risotto), le plus long à égalité
  let hit = null, best = Infinity;
  for (const k of NAMES) {
    const at = Math.min(...[words.indexOf(` ${k} `), words.indexOf(` ${k}s `)].filter((x) => x >= 0), Infinity);
    if (at < best) { best = at; hit = k; }
  }
  if (hit) return parse(SF[hit]);
  return { k: 'mash', c: ['#E9DCCB', '#D4C2A8', '#FFFFFF'], o: {}, unknown: true };
}
export const hasArt = (item) => !artOf(item)?.unknown;

/** Rôle dans l'assiette : en fond (sauces), en petite touche au bord (condiments), parsemé dessus
 *  (herbes, épices, graines, fromage râpé), ou au centre (le reste) avec un ordre : féculent, protéine, légume */
const TOP = new Set(['herb', 'pepper', 'seeds', 'nuts', 'crumbs', 'rings', 'flakes', 'shreds']);
const DOLLOP = new Set(['ketchup', 'mayonnaise', 'moutarde', 'sauce blanche', 'harissa', 'tzatziki', 'aioli', 'sriracha', 'sauce samourai', 'samourai', 'sauce algerienne', 'creme fraiche', 'creme', 'condiment']);
const GROUP_RANK = { 'Féculents': 0, 'Plats': 0, 'Viandes': 1, 'Poissons et fruits de mer': 1, 'Œufs et végétarien': 1, 'Légumes': 2, 'Fromages': 3, 'Desserts et fruits': 3, 'Petit-déjeuner': 2 };
export function roleOf(item) {
  const spec = artOf(item);
  if (!spec) return { role: 'main', rank: 2, spec };
  const k = key(item.a || item.n);
  if (spec.k && TOP.has(spec.k) && !item.a) return { role: 'top', spec };
  if (DOLLOP.has(k)) return { role: 'dollop', spec };
  if (spec.k === 'sauce' && !item.a) return { role: 'bed', spec };
  const f = foodOf(item.n);
  return { role: 'main', spec, rank: f ? (GROUP_RANK[f.group] ?? 2) : 2 };
}

/** Éléments SVG d'une portion dessinée */
export function drawPortion(spec, cx, cy, r, seed, id) {
  const fn = T[spec.k] || T.mash;
  return fn(spec.c, cx, cy, r, rng(seed), id, spec.o || {});
}
