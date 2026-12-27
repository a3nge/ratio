/* Ratio — carte relationnelle : groupes repérés automatiquement (modularité, méthode de Louvain simplifiée),
   ponts entre groupes, tensions, disposition par forces. */
import { v } from './people.js';

const REL_KIND = { Famille: 'famille', 'Ami·e': 'ami', Couple: 'couple', Ex: 'ex', Collègue: 'travail', Connaissance: 'connaissance' };
export const ME_ID = '__moi';

/** Nœuds et liens : les liens saisis + le lien de chaque personne avec moi (champ « ce qu'elle est pour moi ») */
export function buildGraph(people, links) {
  const me = people.find((p) => p.is_me);
  const meId = me ? me.id : ME_ID;
  const nodes = people.map((p) => ({ id: p.id, p, me: !!p.is_me }));
  if (!me) nodes.push({ id: ME_ID, p: { id: ME_ID, name: 'Moi', is_me: true, data: {}, avatar: {} }, me: true, virtual: true });
  const ids = new Set(nodes.map((n) => n.id));
  const edges = links.filter((l) => ids.has(l.a) && ids.has(l.b) && l.a !== l.b).map((l) => ({ id: l.id, a: l.a, b: l.b, kind: l.kind, w: l.intensity || 2 }));
  for (const p of people) {
    if (p.is_me) continue;
    const r = v(p, 'relation');
    if (r && !edges.some((e) => (e.a === meId && e.b === p.id) || (e.b === meId && e.a === p.id))) edges.push({ id: 'me-' + p.id, a: meId, b: p.id, kind: REL_KIND[r] || 'connaissance', w: 2, me: true });
  }
  return { nodes, edges, meId };
}

/** Groupes : Louvain sur les liens positifs, sans moi (sinon tout le monde serait dans un seul groupe) */
export function communities(nodes, edges, meId) {
  const list = nodes.filter((n) => n.id !== meId).map((n) => n.id);
  const pos = edges.filter((e) => e.kind !== 'tension' && e.a !== meId && e.b !== meId);
  const adj = new Map(list.map((id) => [id, new Map()]));
  let m2 = 0;
  for (const e of pos) {
    if (!adj.has(e.a) || !adj.has(e.b)) continue;
    adj.get(e.a).set(e.b, (adj.get(e.a).get(e.b) || 0) + e.w);
    adj.get(e.b).set(e.a, (adj.get(e.b).get(e.a) || 0) + e.w);
    m2 += 2 * e.w;
  }
  const deg = new Map(list.map((id) => [id, [...adj.get(id).values()].reduce((s, x) => s + x, 0)]));
  const com = new Map(list.map((id) => [id, id]));
  const tot = new Map(list.map((id) => [id, deg.get(id)]));
  if (m2 === 0) return com;
  for (let pass = 0; pass < 12; pass++) {
    let moved = false;
    for (const id of list) {
      const c0 = com.get(id), k = deg.get(id);
      if (!k) continue;
      const wTo = new Map();
      for (const [nb, w] of adj.get(id)) wTo.set(com.get(nb), (wTo.get(com.get(nb)) || 0) + w);
      tot.set(c0, tot.get(c0) - k);
      let best = c0, gain = (wTo.get(c0) || 0) - (tot.get(c0) * k) / m2;
      for (const [c, w] of wTo) { const g = w - (tot.get(c) * k) / m2; if (g > gain + 1e-9) { gain = g; best = c; } }
      tot.set(best, (tot.get(best) || 0) + k);
      if (best !== c0) { com.set(id, best); moved = true; }
    }
    if (!moved) break;
  }
  return com;
}

const GROUP_COLORS = ['#7EC4EE', '#F29CB8', '#9BD46A', '#F5C451', '#C9A2F0', '#F08A75', '#7FD1B2', '#E8C9A0'];
/** Groupes d'au moins 2 personnes, du plus grand au plus petit */
export function groupsOf(nodes, edges, meId, names = {}) {
  const com = communities(nodes, edges, meId);
  const by = new Map();
  for (const [id, c] of com) { if (!by.has(c)) by.set(c, []); by.get(c).push(id); }
  const groups = [...by.values()].filter((g) => g.length >= 2).sort((a, b) => b.length - a.length);
  return groups.map((members, i) => {
    const key = [...members].sort()[0];
    return { key, members, color: GROUP_COLORS[i % GROUP_COLORS.length], name: names[key] || `Groupe ${i + 1}` };
  });
}

/** Disposition par forces, déterministe : les groupes s'attirent autour de leur centre */
export function layout(nodes, edges, groups, meId, W = 340, H = 340) {
  const gOf = new Map();
  groups.forEach((g, i) => g.members.forEach((id) => gOf.set(id, i)));
  const n = nodes.length;
  let seed = 7;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const centers = groups.map((_, i) => { const a = (i / Math.max(1, groups.length)) * Math.PI * 2 - Math.PI / 2; const r = groups.length > 1 ? Math.min(W, H) * 0.3 : 0; return [W / 2 + r * Math.cos(a), H / 2 + r * Math.sin(a)]; });
  const P = new Map(nodes.map((nd) => {
    if (nd.id === meId) return [nd.id, [W / 2, H / 2]];
    const g = gOf.get(nd.id);
    const c = g != null ? centers[g] : [W / 2 + (rnd() - 0.5) * W * 0.8, H / 2 + (rnd() - 0.5) * H * 0.8];
    return [nd.id, [c[0] + (rnd() - 0.5) * 40, c[1] + (rnd() - 0.5) * 40]];
  }));
  const ideal = Math.max(26, Math.min(60, (W * 0.9) / Math.sqrt(n + 1)));
  for (let it = 0; it < 260; it++) {
    const F = new Map(nodes.map((nd) => [nd.id, [0, 0]]));
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
      const a = nodes[i].id, b = nodes[j].id, pa = P.get(a), pb = P.get(b);
      let dx = pa[0] - pb[0], dy = pa[1] - pb[1]; const d2 = dx * dx + dy * dy + 0.01, d = Math.sqrt(d2);
      const f = (ideal * ideal) / d2 * 0.9;
      dx /= d; dy /= d;
      F.get(a)[0] += dx * f; F.get(a)[1] += dy * f; F.get(b)[0] -= dx * f; F.get(b)[1] -= dy * f;
    }
    for (const e of edges) {
      if (e.kind === 'tension' || !P.has(e.a) || !P.has(e.b)) continue;
      const pa = P.get(e.a), pb = P.get(e.b);
      const dx = pb[0] - pa[0], dy = pb[1] - pa[1], d = Math.sqrt(dx * dx + dy * dy) + 0.01;
      const f = ((d - ideal) / d) * (e.me ? 0.02 : 0.06 * e.w);
      F.get(e.a)[0] += dx * f; F.get(e.a)[1] += dy * f; F.get(e.b)[0] -= dx * f; F.get(e.b)[1] -= dy * f;
    }
    for (const nd of nodes) {
      const g = gOf.get(nd.id), p = P.get(nd.id), f = F.get(nd.id);
      if (g != null) { f[0] += (centers[g][0] - p[0]) * 0.03; f[1] += (centers[g][1] - p[1]) * 0.03; }
      if (nd.id === meId) { f[0] += (W / 2 - p[0]) * 0.1; f[1] += (H / 2 - p[1]) * 0.1; }
      const step = Math.max(0.5, 6 * (1 - it / 260));
      const l = Math.hypot(f[0], f[1]) || 1;
      p[0] += (f[0] / l) * Math.min(step, l); p[1] += (f[1] / l) * Math.min(step, l);
      p[0] = Math.max(14, Math.min(W - 14, p[0])); p[1] = Math.max(22, Math.min(H - 14, p[1]));
    }
  }
  return P;
}

/** Ce que la carte révèle, en phrases */
export function insights(nodes, edges, groups, meId) {
  const name = (id) => nodes.find((n) => n.id === id)?.p.name || '?';
  const gOf = new Map();
  groups.forEach((g, i) => g.members.forEach((id) => gOf.set(id, i)));
  const out = [];
  if (groups.length) out.push({ t: `${groups.length} groupe${groups.length > 1 ? 's' : ''} repéré${groups.length > 1 ? 's' : ''} automatiquement`, s: 'd’après les liens entre les personnes (sans compter les tiens)' });
  // Ponts : personnes liées à plusieurs groupes
  const bridges = [];
  for (const nd of nodes) {
    if (nd.id === meId) continue;
    const gs = new Set();
    for (const e of edges) {
      if (e.kind === 'tension' || e.me) continue;
      const o = e.a === nd.id ? e.b : e.b === nd.id ? e.a : null;
      if (o && gOf.has(o) && gOf.get(o) !== gOf.get(nd.id)) gs.add(gOf.get(o));
    }
    if (gs.size) bridges.push([nd.id, gs]);
  }
  const pairCount = new Map();
  for (const [id, gs] of bridges) for (const g of gs) { const k = [gOf.get(id) ?? -1, g].sort().join('-'); pairCount.set(k, [...(pairCount.get(k) || []), id]); }
  for (const [k, ids] of pairCount) {
    const [g1, g2] = k.split('-').map(Number);
    if (g1 < 0 || !groups[g1] || !groups[g2]) continue;
    out.push({ t: `${ids.map(name).join(' et ')} ${ids.length > 1 ? 'relient' : 'relie'} ${groups[g1].name} et ${groups[g2].name}`, s: ids.length <= 2 ? `${ids.length > 1 ? 'ce sont les seuls ponts' : 'c’est le seul pont'} entre ces deux groupes` : 'ces groupes se connaissent bien', hl: ids });
  }
  // Tensions et amis communs
  for (const e of edges.filter((x) => x.kind === 'tension')) {
    const nb = (id) => new Set(edges.filter((x) => x.kind !== 'tension' && !x.me && (x.a === id || x.b === id)).map((x) => (x.a === id ? x.b : x.a)));
    const A = nb(e.a), B = nb(e.b);
    const common = [...A].filter((x) => B.has(x)).length;
    const g = gOf.get(e.a) != null && gOf.get(e.a) === gOf.get(e.b) ? groups[gOf.get(e.a)] : null;
    out.push({ t: `Tension ${name(e.a)} · ${name(e.b)}${g ? ` au cœur de ${g.name}` : ''}`, s: common ? `${common} ami${common > 1 ? 's' : ''} en commun` : 'pas d’amis en commun', hl: [e.a, e.b] });
  }
  const alone = nodes.filter((nd) => nd.id !== meId && !edges.some((e) => !e.me && (e.a === nd.id || e.b === nd.id)));
  if (alone.length) out.push({ t: `${alone.length} personne${alone.length > 1 ? 's' : ''} sans lien avec les autres`, s: alone.slice(0, 4).map((n) => n.p.name).join(', ') + (alone.length > 4 ? '…' : '') + ' : ajoute leurs liens depuis la section Social', hl: alone.map((n) => n.id) });
  return out;
}
