// Export PDF d'un voyage (chargé seulement quand on clique sur « Exporter en PDF »).
import { createKit, INK, MUTED, FAINT, LINE, CARD, rgb, mix, onWhite } from './pdfKit.js';
import { getState } from './store.js';
import { parseYmd, longDay, hhmm, cap, shortDay, ymd } from './dates.js';
import { spanOf, transportSummary, legsByDirection, legSummary } from './events.js';
const legDay = (legs) => { const d = legs.find((l) => l.depart_at)?.depart_at; return d ? cap(shortDay(new Date(d))) + ' · ' : ''; };
import { kindOf, catOf, eur, tripDays, isSpanEvent, budgetLines } from './trips.js';
import { dateRange } from '../screens/Trips.jsx';


export async function buildTripPdf(trip) {
  const st = getState();
  const color = trip.color || '#FCCCDC';
  const k = await createKit({ title: trip.name, accent: color });
  const { doc, M, R } = k;
  const bookings = st.bookings.filter((b) => b.trip_id === trip.id);
  const packing = st.packing.filter((p) => p.trip_id === trip.id);
  const things = packing.filter((p) => !p.is_box);
  const { planned, paid, byCat, lines } = budgetLines(trip, st.bookings, st.expenses, st.trip_items || []);
  const ok = bookings.filter((b) => b.status === 'confirme').length;

  await k.hero({ eyebrow: 'Carnet de voyage', title: trip.name, color, subtitle: [dateRange(trip), trip.destination].filter(Boolean).join('   ·   '), h: 58 });
  k.stats([
    ['Réservations', `${ok} confirmée${ok > 1 ? 's' : ''}`, `${bookings.length - ok} à réserver`],
    ['Budget', eur(planned), trip.budget != null ? `prévus sur ${eur(trip.budget)}` : `prévus · ${eur(paid)} payés`],
    ['Valise', `${things.filter((p) => p.done).length} / ${things.length}`, 'affaires prêtes'],
  ]);

  // Programme : une carte par jour
  const events = st.events.filter((e) => e.trip_id === trip.id && !isSpanEvent(e, trip));
  k.section('Programme', { color, count: tripDays(trip).length + ' jours' });
  tripDays(trip).forEach((d, i) => {
    const key = ymd(d);
    const list = events.filter((e) => spanOf(e)[0] === key).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
    const rows = list.map((e) => {
      const detail = [transportSummary(e) || null, e.location, e.notes].filter(Boolean).join(' · ');
      k.font('semi', 10, INK); const t = k.wrap(e.title, R - M - 36);
      k.font('body', 8.5, MUTED); const sub = detail ? k.wrap(detail, R - M - 36) : [];
      return { e, t, sub, h: t.length * 4.6 + sub.length * 3.9 + 3 };
    });
    const h = 11 + (rows.length ? rows.reduce((s2, r) => s2 + r.h, 0) : 5);
    k.ensure(h + 4);
    doc.setFillColor(...CARD); doc.roundedRect(M, k.y, R - M, h, 4, 4, 'F');
    const pill = `Jour ${i + 1}`;
    k.chip(pill, M + 4, k.y + 6.6, { bg: mix(color, '#FFFFFF', 0.45), color: INK, size: 7.5 });
    k.font('display', 11, INK); k.text(cap(longDay(d)), M + 6 + k.width(pill) * 1 + 8, k.y + 6.8);
    let y = k.y + 12.5;
    if (!rows.length) { k.font('italic', 9, MUTED); k.text('Journée libre', M + 6, y + 1.5); }
    rows.forEach(({ e, t, sub }) => {
      k.font('display', 9.5, onWhite(color)); k.text(e.all_day ? 'Journée' : hhmm(new Date(e.starts_at)), M + 6, y + 2.9);
      k.font('semi', 10, INK); doc.text(t, M + 26, y + 2.9);
      let yy = y + t.length * 4.6;
      if (sub.length) { k.font('body', 8.5, MUTED); doc.text(sub, M + 26, yy + 2.4); yy += sub.length * 3.9; }
      y = yy + 3;
    });
    k.y += h + 4;
  });

  // Réservations
  if (bookings.length) {
    k.section('Réservations', { color, count: bookings.length });
    [...bookings].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((b) => {
      const { aller, retour } = legsByDirection(Array.isArray(b.legs) ? b.legs : []);
      const route = [aller.length && (retour.length ? 'Aller : ' : '') + legDay(aller) + legSummary(aller), retour.length && 'Retour : ' + legDay(retour) + legSummary(retour)].filter(Boolean);
      const meta = [route.length ? null : b.date ? cap(shortDay(parseYmd(b.date))) + (b.time ? ' ' + b.time : '') : null, b.address, b.reference ? 'Réf. ' + b.reference : null, b.details].filter(Boolean).join(' · ');
      k.font('body', 8.5, MUTED);
      const metaLines = [...route.flatMap((r) => k.wrap(r, R - M - 50)), ...(meta ? k.wrap(meta, R - M - 50) : [])];
      const kl = kindOf(b.kind).label;
      const title = b.title.toLowerCase().startsWith(kl.toLowerCase()) ? b.title : `${kl} · ${b.title}`;
      k.font('semi', 10.5, INK); const tl = k.wrap(title, R - M - 50);
      const h = 8 + tl.length * 4.8 + metaLines.length * 3.9;
      k.ensure(h + 3);
      doc.setFillColor(...CARD); doc.roundedRect(M, k.y, R - M, h, 4, 4, 'F');
      doc.setFillColor(...rgb(catOf(kindOf(b.kind).cat)?.color || color)); doc.roundedRect(M + 2.5, k.y + 3, 1.6, h - 6, 0.8, 0.8, 'F');
      const conf = b.status === 'confirme';
      const label = conf ? 'Confirmé' : 'À réserver';
      k.font('semi', 7.5, INK);
      k.chip(label, R - 5 - k.width(label) - 4.6, k.y + 6.4, { bg: conf ? mix('#8DB051', '#FFFFFF', 0.45) : mix('#F08A75', '#FFFFFF', 0.5), size: 7.5 });
      if (b.amount != null) { k.font('display', 11, INK); k.text(eur(b.amount), R - 5, k.y + h - 4, { align: 'right' }); }
      k.font('semi', 10.5, INK); doc.text(tl, M + 7, k.y + 6.6);
      if (metaLines.length) { k.font('body', 8.5, MUTED); doc.text(metaLines, M + 7, k.y + 6.6 + tl.length * 4.8); }
      k.y += h + 3;
    });
  }

  // Budget : barre arrondie par catégorie, puis le détail
  if (lines.length || trip.budget != null) {
    k.section('Budget', { color, count: eur(planned) });
    k.ensure(30);
    k.font('body', 9.5, MUTED);
    k.text(`Prévu ${eur(planned)}   ·   Déjà payé ${eur(paid)}${trip.budget != null ? `   ·   Budget ${eur(trip.budget)}` : ''}`, M, k.y);
    k.y += 5;
    if (planned > 0) {
      const bw = R - M; let x = M;
      doc.setFillColor(...LINE); doc.roundedRect(M, k.y, bw, 5, 2.5, 2.5, 'F');
      byCat.forEach((c, i) => {
        const w = (bw * c.total) / planned;
        doc.setFillColor(...rgb(c.color));
        if (i === 0 || i === byCat.length - 1) doc.roundedRect(x, k.y, w, 5, 2.5, 2.5, 'F');
        doc.rect(x + (i === 0 ? 2.5 : 0), k.y, Math.max(0, w - (i === 0 ? 2.5 : 0) - (i === byCat.length - 1 ? 2.5 : 0)), 5, 'F');
        x += w;
      });
      k.y += 11;
      let cx = M;
      byCat.forEach((c) => {
        const t = `${c.label} ${eur(c.total)}`; k.font('semi', 8, INK);
        if (cx + k.width(t) + 10 > R) { cx = M; k.y += 6; }
        doc.setFillColor(...rgb(c.color)); doc.circle(cx + 1.5, k.y - 1.1, 1.5, 'F');
        k.text(t, cx + 4.5, k.y); cx += k.width(t) + 10;
      });
      k.y += 7;
      lines.forEach((l) => {
        k.ensure(6.5);
        k.font('body', 9.5, INK); k.text(l.label, M, k.y, { maxWidth: R - M - 70 });
        k.font('body', 8.5, MUTED); k.text(`${catOf(l.category).label} · ${l.paid ? 'payé' : 'prévu'}`, R - 58, k.y);
        k.font('semi', 9.5, INK); k.text(eur(l.amount), R, k.y, { align: 'right' });
        doc.setDrawColor(...LINE); doc.setLineWidth(0.2); doc.line(M, k.y + 2.2, R, k.y + 2.2);
        k.y += 6.2;
      });
    }
  }

  // Valise : par contenant (comme l'affichage Rangement), sinon par groupe
  if (things.length) {
    k.section('Valise', { color, count: `${things.filter((p) => p.done).length} / ${things.length}` });
    const boxes = packing.filter((p) => p.is_box);
    const pathOf = (id, guard = 0) => { const b = boxes.find((x) => x.id === id); if (!b || guard > 8) return []; return [...pathOf(b.parent_id, guard + 1), b.text]; };
    const groups = [];
    const keyOf = (p) => (boxes.length ? (p.parent_id && boxes.some((b) => b.id === p.parent_id) ? pathOf(p.parent_id).join(' › ') : 'À ranger') : (p.section || 'Divers'));
    [...things].sort((a, b) => (a.position || 0) - (b.position || 0)).forEach((p) => { const g = keyOf(p); if (!groups.includes(g)) groups.push(g); });
    if (boxes.length) groups.sort((a, b) => (a === 'À ranger') - (b === 'À ranger') || a.localeCompare(b, 'fr'));
    groups.forEach((g) => {
      const its = things.filter((p) => keyOf(p) === g);
      const box = boxes.find((b) => pathOf(b.id).join(' › ') === g);
      const cols = 2, colW = (R - M - 10) / cols;
      const rowsN = Math.ceil(its.length / cols);
      const h = 10 + rowsN * 5.6;
      k.ensure(h + 4);
      doc.setFillColor(...CARD); doc.roundedRect(M, k.y, R - M, h, 4, 4, 'F');
      doc.setFillColor(...onWhite(box?.color || color)); doc.circle(M + 6, k.y + 5.4, 1.5, 'F');
      k.font('caps', 7.5, INK); k.text(g.toUpperCase(), M + 9.5, k.y + 6.4);
      its.forEach((p, n) => {
        const cx = M + 5 + (n % cols) * (colW + 0), cy = k.y + 10.5 + Math.floor(n / cols) * 5.6;
        k.box(cx, cy - 0.2, !!p.done, box?.color || color, 3.6);
        k.font('body', 9.2, p.done ? FAINT : INK); k.text(p.text, cx + 5.6, cy + 2.8, { maxWidth: colW - 8 });
      });
      k.y += h + 4;
    });
  }

  k.finish(trip.name);
  return k;
}

export async function buildTripPdfFile(trip) {
  const k = await buildTripPdf(trip);
  return k.file(trip.name || 'voyage');
}
