/* Ratio — Export PDF d'une liste (et d'une liste intelligente), dans le style de l'appli. Chargé à la demande. */
import { getState, readLocalPrefs } from './store.js';
import { listColorOf } from './prefs.js';
const prefsOf = (st) => (st.profile?.prefs && Object.keys(st.profile.prefs).length ? st.profile.prefs : readLocalPrefs());
import { createKit, INK, MUTED, FAINT, LINE, CARD, mix } from './pdfKit.js';
import { formatPrice, priceTotal, durationLabel, durationTotal, dueInfo, childrenOf, taskMinutes, linkInfo } from './lists.js';
import { typeOfList, activeFields, hasNative, isStatusMode, statusOf, valueText, choiceOf } from './listTypes.js';
import { tagColor } from './tags.js';
import { groupingOf } from '../screens/ListDetail.jsx';

/** Les informations d'un élément, prêtes à dessiner : textes et pastilles */
function metasOf(i, items, type) {
  const texts = [], chips = [];
  let stars = 0;
  for (const fd of activeFields(type)) {
    if (fd.native) {
      if (fd.id === 'detail' && i.detail) texts.push(i.detail);
      if (fd.id === 'price') { const p = formatPrice(i); if (p) chips.push({ t: p }); }
      if (fd.id === 'duration') { const m = taskMinutes(i, items); if (m > 0) chips.push({ t: durationLabel(m) }); }
      if (fd.id === 'link') { const lk = linkInfo(i.link); if (lk) texts.push(lk.label); }
      if (fd.id === 'due' && i.due_date) { const d = dueInfo(i.due_date); if (d) chips.push({ t: i.done ? d.text.replace(/^En retard · /, '') : d.text, c: !i.done && d.tone === 'late' ? '#F08A75' : !i.done && d.tone === 'today' ? '#F5C451' : null }); }
      continue;
    }
    const v = i.fields?.[fd.id];
    if (v == null || v === '') continue;
    if (fd.kind === 'choice') { const o = choiceOf(fd, v); if (o) chips.push({ t: o.label, c: o.color }); continue; }
    if (fd.kind === 'rating') { stars = Number(v) || 0; continue; }
    if (fd.kind === 'photo') continue;
    const t = valueText(fd, v);
    if (!t) continue;
    if (fd.kind === 'longtext') { texts.push('\u0001' + fd.label.toUpperCase()); texts.push(t); } else if (fd.kind === 'text') texts.push(`${fd.label} : ${t}`); else chips.push({ t });
  }
  (i.tags || []).forEach((t) => chips.push({ t: '#' + t, c: tagColor(t) }));
  return { texts, chips, stars };
}

/** Dessine les éléments d'un groupe (avec leurs sous-éléments) dans une carte arrondie */
function drawItems(k, rows, { items, type, color, status }) {
  const { doc, M, R } = k;
  const X = M + 5, TX = X + 7.5, TW = R - TX - 5;
  const measure = (i, sub) => {
    const m = metasOf(i, items, type);
    k.font(sub ? 'body' : 'semi', sub ? 9.5 : 10.5, INK);
    const title = k.wrap(i.text || '', TW - (status ? 26 : 0) - (sub ? 6 : 0));
    k.font('body', 8.5, MUTED);
    const texts = m.texts.flatMap((t) => (t.startsWith('\u0001') ? [t] : k.wrap(t, TW - (sub ? 6 : 0))));
    const h = title.length * (sub ? 4.4 : 4.9) + texts.length * 3.9 + (m.chips.length || m.stars ? 5.4 : 0) + (sub ? 2.4 : 3.6);
    return { m, title, texts, h };
  };
  const blocks = rows.map((i) => ({ i, a: measure(i, false), kids: childrenOf(items, i.id).sort((a, b) => a.position - b.position).map((c) => ({ i: c, a: measure(c, true) })) }));
  // La carte peut être coupée entre deux éléments si elle ne tient pas sur la page
  let start = 0;
  while (start < blocks.length) {
    let h = 4, end = start;
    while (end < blocks.length) {
      const bh = blocks[end].a.h + blocks[end].kids.reduce((s, c) => s + c.a.h, 0);
      if (k.y + h + bh + 3 > k.BOTTOM && end > start) break;
      h += bh; end += 1;
      if (k.y + h + 3 > k.BOTTOM) break;
    }
    if (k.ensure(Math.min(h + 3, 60))) continue;
    doc.setFillColor(...CARD); doc.roundedRect(M, k.y, R - M, h + 1, 4, 4, 'F');
    let y = k.y + 4.6;
    for (let n = start; n < end; n++) {
      const { i, a, kids } = blocks[n];
      const draw = (it, A, sub) => {
        const x0 = sub ? X + 6 : X, tx = sub ? TX + 6 : TX;
        if (status) {
          const st = statusOf(it, type);
          const w = k.chip(st.label, R - 5 - (k.width(st.label) + 4.6), y + 2.8, { bg: mix(st.color, '#FFFFFF', 0.55), color: INK, size: 7 });
          void w;
        } else k.box(x0, y - 0.4, !!it.done, color, sub ? 3.4 : 4);
        k.font(sub ? 'body' : 'semi', sub ? 9.5 : 10.5, it.done && !status ? FAINT : INK);
        doc.text(A.title, tx, y + 2.9);
        if (it.done && !status) { // barré, comme dans l'appli
          doc.setDrawColor(...FAINT); doc.setLineWidth(0.25);
          A.title.forEach((ln, li) => { const yy = y + 1.8 + li * (sub ? 4.4 : 4.9); doc.line(tx, yy, tx + k.width(ln), yy); });
        }
        let yy = y + A.title.length * (sub ? 4.4 : 4.9);
        A.texts.forEach((ln) => {
          if (ln.startsWith('\u0001')) { k.font('caps', 6.5, FAINT); k.text(ln.slice(1), tx, yy + 3.2); } else { k.font('body', 8.5, MUTED); k.text(ln, tx, yy + 2.6); }
          yy += 3.9;
        });
        if (A.m.chips.length || A.m.stars) {
          let cx = tx; const cy = yy + 3.4;
          for (const c of A.m.chips) {
            const label = c.t; k.font('semi', 7, INK);
            if (cx + k.width(label) + 6 > R - 4) break;
            cx += k.chip(label, cx, cy, { bg: c.c ? mix(c.c, '#FFFFFF', 0.6) : [255, 255, 255], color: INK, size: 7 }) + 1.6;
          }
          if (A.m.stars) k.stars(cx + 1, cy + 0.4, A.m.stars);
          yy += 5.4;
        }
        y = yy + (sub ? 2.4 : 3.6);
      };
      draw(i, a, false);
      kids.forEach((c) => draw(c.i, c.a, true));
      if (n < end - 1) { doc.setDrawColor(...LINE); doc.setLineWidth(0.25); doc.line(TX, y - 1.8, R - 5, y - 1.8); }
    }
    k.y += h + 6;
    start = end;
  }
}

/** PDF d'une liste. hideDone : sans les éléments cochés */
export async function buildListPdf(listId, { hideDone = false } = {}) {
  const st = getState();
  const list = st.lists.find((l) => l.id === listId);
  if (!list) throw new Error('Liste introuvable');
  const color = listColorOf(list, prefsOf(st)) || '#FCCCDC';
  const type = typeOfList(list, st);
  const items = st.list_items.filter((i) => i.list_id === list.id).sort((a, b) => a.position - b.position);
  const top = items.filter((i) => !i.parent_id);
  const status = isStatusMode(type);
  const done = top.filter((i) => i.done).length;
  const pct = top.length ? Math.round((done / top.length) * 100) : 0;
  const total = hasNative(type, 'price') ? priceTotal(items) : null;
  const time = hasNative(type, 'duration') ? durationTotal(items) : '';
  const late = hasNative(type, 'due') ? top.filter((i) => !i.done && dueInfo(i.due_date)?.tone === 'late').length : 0;

  const k = await createKit({ title: list.name, accent: color });
  const small = [time && `≈ ${time} restantes`, total && `Total ${total}`, late && `${late} en retard`].filter(Boolean).join(' · ') || (top.length ? `${top.length - done} restant${top.length - done > 1 ? 's' : ''}` : '');
  await k.hero({ eyebrow: `Liste · ${type.name}`, title: list.name, icon: list.icon, color, ring: { pct, big: top.length ? `${done} sur ${top.length}` : 'Liste vide', small } });

  // Pour une liste à statuts : la répartition par statut
  if (status && top.length) {
    let x = k.M;
    for (const s of type.statuses) {
      const n = top.filter((i) => statusOf(i, type).id === s.id).length;
      if (!n) continue;
      x += k.chip(`${s.label} · ${n}`, x, k.y, { bg: mix(s.color, '#FFFFFF', 0.55), size: 8 }) + 2;
    }
    k.y += 8;
  }

  const visible = hideDone ? top.filter((i) => !i.done) : top;
  const grouping = groupingOf(list, type);
  const keysUsed = [...new Set(visible.map(grouping.keyOf))];
  const sectionsOrder = []; items.forEach((i) => { if (i.section && !sectionsOrder.includes(i.section)) sectionsOrder.push(i.section); });
  const ordered = grouping.keys ? [...grouping.keys.filter((x) => keysUsed.includes(x)), ...keysUsed.filter((x) => x && !grouping.keys.includes(x))]
    : grouping.id === '' ? sectionsOrder.filter((g) => keysUsed.includes(g)) : keysUsed.filter(Boolean).sort((a, b) => a.localeCompare(b, 'fr'));
  const shown = [...(keysUsed.includes('') ? [''] : []), ...ordered.filter(Boolean)];
  if (!visible.length) { k.font('italic', 11, MUTED); k.text(hideDone && top.length ? 'Tout est coché.' : 'Cette liste est vide.', k.M, k.y + 4); }
  for (const s of shown) {
    const rows = visible.filter((i) => grouping.keyOf(i) === s);
    if (shown.length > 1 || s) {
      const c = s ? (grouping.color?.(s) || color) : '#A89F98';
      const label = s ? (grouping.id === 'tag' ? '#' + s : s) : (grouping.id === '' ? 'Sans groupe' : `Sans ${grouping.label.toLowerCase()}`);
      k.section(label, { color: c, count: status ? rows.length : rows.filter((i) => !i.done).length });
    }
    drawItems(k, rows, { items, type, color, status });
  }
  if (hideDone && done) { k.ensure(8); k.font('italic', 8.5, MUTED); k.text(`${done} élément${done > 1 ? 's cochés ne sont' : ' coché n’est'} pas repris.`, k.M, k.y); }
  k.finish(list.name);
  return k.file(list.name);
}

/** PDF d'une liste intelligente : les éléments regroupés par liste d'origine */
export async function buildSmartPdf(smart) {
  const st = getState();
  const { matches, ruleText } = await import('./smartLists.js');
  const found = matches(smart, st);
  const byList = [];
  found.forEach((m) => { let g = byList.find((x) => x.list.id === m.list.id); if (!g) { g = { list: m.list, type: m.type, rows: [] }; byList.push(g); } g.rows.push(m.item); });
  const color = smart.color || '#C9A2F0';
  const k = await createKit({ title: smart.name, accent: color });
  await k.hero({ eyebrow: 'Liste intelligente', title: smart.name, icon: smart.icon, color, subtitle: `${found.length} élément${found.length > 1 ? 's' : ''} pris dans ${byList.length} liste${byList.length > 1 ? 's' : ''}`, h: 54 });
  if (smart.rules?.length) {
    let x = k.M;
    k.font('caps', 7, MUTED); k.text('RÈGLES', x, k.y); k.y += 5;
    for (const r of smart.rules) {
      const t = ruleText(r, st); k.font('semi', 8, INK);
      if (x + k.width(t) + 6 > k.R) { x = k.M; k.y += 6.5; }
      x += k.chip(t, x, k.y, { size: 8 }) + 2;
    }
    k.y += 10;
  }
  if (!found.length) { k.font('italic', 11, MUTED); k.text('Aucun élément ne suit ces règles pour l’instant.', k.M, k.y + 4); }
  for (const g of byList) {
    const c = listColorOf(g.list, prefsOf(st)) || color;
    k.section(g.list.name, { color: c, count: g.rows.length });
    const items = st.list_items.filter((i) => i.list_id === g.list.id);
    drawItems(k, g.rows, { items, type: g.type, color: c, status: isStatusMode(g.type) });
  }
  k.finish(smart.name);
  return k.file(smart.name);
}
