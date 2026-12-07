// Export PDF d'un voyage (chargé seulement quand on clique sur « Exporter en PDF »).
import { jsPDF } from 'jspdf';
import { getState } from './store.js';
import { parseYmd, longDay, hhmm, cap, shortDay, ymd } from './dates.js';
import { spanOf, transportSummary, legsByDirection, legSummary } from './events.js';
const legDay = (legs) => { const d = legs.find((l) => l.depart_at)?.depart_at; return d ? cap(shortDay(new Date(d))) + ' · ' : ''; };
import { kindOf, catOf, eur, tripDays, isSpanEvent, budgetLines } from './trips.js';
import { dateRange } from '../screens/Trips.jsx';

const INK = [26, 18, 20];
const MUTED = [110, 102, 96];
const WINE = [112, 47, 59];
const PINK = [252, 204, 220];
const LINEN = [228, 221, 211];
const GREEN = [141, 176, 81];
const hexRgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Les polices standard du PDF ne couvrent pas tous les signes : on remplace les rares absents. */
const clean = (s) => String(s ?? '')
  .replace(/→/g, '>').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[  ]/g, ' ')
  .replace(/[^\x20-\x7E -ÿ’‘“”•€œŒ]/g, '');

export function buildTripPdf(trip) {
  const st = getState();
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16, R = W - M;
  let y = 0;

  const font = (style = 'normal', size = 10, color = INK) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color); };
  const ensure = (h) => { if (y + h > 280) { doc.addPage(); y = 20; } };
  const text = (s, x, opts = {}) => doc.text(clean(s), x, y, opts);
  const wrap = (s, width) => doc.splitTextToSize(clean(s), width);
  const section = (title) => {
    ensure(34);
    y += 6;
    font('bold', 13, WINE); text(title, M);
    doc.setDrawColor(...PINK); doc.setLineWidth(0.6); doc.line(M, y + 2, R, y + 2);
    y += 9;
  };

  // En-tête
  doc.setFillColor(...hexRgb(trip.color || '#FCCCDC')); doc.rect(0, 0, W, 46, 'F');
  doc.setFillColor(...LINEN); doc.triangle(W - 70, 0, W, 0, W, 46, 'F');
  y = 14; font('bold', 8.5, INK); text('RATIO  ·  CARNET DE VOYAGE', M);
  y = 29; font('bold', 26, INK); text(trip.name, M);
  y = 38; font('normal', 11, INK); text([dateRange(trip), trip.destination].filter(Boolean).join('   ·   '), M);
  y = 56;

  // Chiffres clés
  const bookings = st.bookings.filter((b) => b.trip_id === trip.id);
  const packing = st.packing.filter((p) => p.trip_id === trip.id);
  const { planned, paid, byCat, lines } = budgetLines(trip, st.bookings, st.expenses);
  const ok = bookings.filter((b) => b.status === 'confirme').length;
  const stats = [
    ['Réservations', `${ok} confirmée${ok > 1 ? 's' : ''}`, `${bookings.length - ok} à réserver`],
    ['Budget', eur(planned) + ' prévus', trip.budget != null ? `sur ${eur(trip.budget)}` : `${eur(paid)} payés`],
    ['Valise', `${packing.filter((p) => p.done).length} / ${packing.length}`, 'objets prêts'],
  ];
  const bw = (R - M - 8) / 3;
  stats.forEach(([label, big, small], i) => {
    const x = M + i * (bw + 4);
    doc.setFillColor(245, 241, 236); doc.roundedRect(x, y, bw, 22, 3, 3, 'F');
    const yy = y;
    y = yy + 6.5; font('bold', 7.5, MUTED); text(label.toUpperCase(), x + 4);
    y = yy + 13.5; font('bold', 12, INK); text(big, x + 4);
    y = yy + 18.5; font('normal', 8.5, MUTED); text(small, x + 4);
    y = yy;
  });
  y += 30;

  // Programme
  const events = st.events.filter((e) => e.trip_id === trip.id && !isSpanEvent(e, trip));
  section('Programme');
  tripDays(trip).forEach((d, i) => {
    const key = ymd(d);
    const list = events.filter((e) => spanOf(e)[0] === key).sort((a, b) => String(a.starts_at).localeCompare(String(b.starts_at)));
    ensure(12);
    font('bold', 10.5, INK); text(`Jour ${i + 1} · ${cap(longDay(d))}`, M); y += 5.5;
    if (!list.length) { font('italic', 9.5, MUTED); text('Libre', M + 4); y += 6; return; }
    list.forEach((e) => {
      const route = transportSummary(e) || null;
      const detail = [route, e.location, e.notes].filter(Boolean).join(' · ');
      const body = wrap(e.title, R - M - 26);
      const sub = detail ? wrap(detail, R - M - 26) : [];
      ensure(5 * body.length + 4.5 * sub.length + 2);
      font('bold', 9.5, WINE); text(e.all_day ? 'Journée' : hhmm(new Date(e.starts_at)), M + 4);
      font('normal', 10, INK); doc.text(body, M + 24, y); y += 5 * body.length;
      if (sub.length) { font('normal', 8.5, MUTED); doc.text(sub, M + 24, y - 0.5); y += 4.5 * sub.length; }
      y += 1;
    });
    y += 2;
  });

  // Réservations
  if (bookings.length) {
    section('Réservations');
    [...bookings].sort((a, b) => String(a.date).localeCompare(String(b.date))).forEach((b) => {
      const { aller, retour } = legsByDirection(Array.isArray(b.legs) ? b.legs : []);
      const route = [aller.length && (retour.length ? 'Aller : ' : '') + legDay(aller) + legSummary(aller), retour.length && 'Retour : ' + legDay(retour) + legSummary(retour)].filter(Boolean);
      const meta = [route.length ? null : b.date ? cap(shortDay(parseYmd(b.date))) + (b.time ? ' ' + b.time : '') : null, b.address, b.reference ? 'Réf. ' + b.reference : null, b.details].filter(Boolean).join(' · ');
      const metaLines = [...route.flatMap((r) => wrap(r, R - M - 52)), ...(meta ? wrap(meta, R - M - 52) : [])];
      ensure(8 + 4.5 * metaLines.length);
      const status = b.status === 'confirme' ? 'Confirmé' : 'À réserver';
      doc.setFillColor(...(b.status === 'confirme' ? GREEN : WINE)); doc.roundedRect(R - 26, y - 4, 26, 6, 2, 2, 'F');
      font('bold', 7.5, b.status === 'confirme' ? INK : PINK); text(status, R - 13, { align: 'center' });
      const kl = kindOf(b.kind).label;
      font('bold', 10, INK); text(b.title.toLowerCase().startsWith(kl.toLowerCase()) ? b.title : `${kl} · ${b.title}`, M, { maxWidth: R - M - 52 });
      if (b.amount != null) { font('normal', 9.5, INK); text(eur(b.amount), R - 30, { align: 'right' }); }
      y += 5;
      if (metaLines.length) { font('normal', 8.5, MUTED); doc.text(metaLines, M, y); y += 4.5 * metaLines.length; }
      y += 2.5;
    });
  }

  // Budget
  if (lines.length || trip.budget != null) {
    section('Budget');
    ensure(16);
    font('normal', 10, INK);
    text(`Prévu : ${eur(planned)}   ·   Déjà payé : ${eur(paid)}${trip.budget != null ? `   ·   Budget : ${eur(trip.budget)}` : ''}`, M);
    y += 6;
    if (planned > 0) {
      let x = M;
      byCat.forEach((c) => { const w = ((R - M) * c.total) / planned; doc.setFillColor(...hexRgb(c.color)); doc.rect(x, y, w, 4, 'F'); x += w; });
      y += 9;
      byCat.forEach((c) => { ensure(6); doc.setFillColor(...hexRgb(c.color)); doc.circle(M + 1.5, y - 1.2, 1.5, 'F'); font('normal', 9.5, INK); text(c.label, M + 6); text(eur(c.total), M + 70, { align: 'right' }); y += 5.5; });
      y += 2;
      lines.forEach((l) => {
        ensure(6);
        font('normal', 9, INK); text(l.label, M, { maxWidth: R - M - 60 });
        font('normal', 8.5, MUTED); text(`${catOf(l.category).label} · ${l.paid ? 'payé' : 'prévu'}`, R - 50);
        font('bold', 9, INK); text(eur(l.amount), R, { align: 'right' });
        y += 5.2;
      });
    }
  }

  // Valise
  if (packing.length) {
    section('Valise');
    const groups = [];
    packing.sort((a, b) => a.position - b.position).forEach((p) => { const g = p.section || 'Divers'; if (!groups.includes(g)) groups.push(g); });
    groups.forEach((g) => {
      ensure(10);
      font('bold', 9, WINE); text(g.toUpperCase(), M); y += 5;
      packing.filter((p) => (p.section || 'Divers') === g).forEach((p) => {
        ensure(6);
        doc.setDrawColor(...INK); doc.setLineWidth(0.3); doc.rect(M, y - 3.2, 3.6, 3.6);
        if (p.done) { doc.setDrawColor(...WINE); doc.setLineWidth(0.6); doc.line(M + 0.7, y - 1.4, M + 1.6, y - 0.3); doc.line(M + 1.6, y - 0.3, M + 3.2, y - 2.7); }
        font('normal', 9.5, p.done ? MUTED : INK); text(p.text, M + 6); y += 5.5;
      });
      y += 1.5;
    });
  }

  // Pied de page
  const pages = doc.getNumberOfPages();
  const stamp = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    font('normal', 7.5, MUTED);
    doc.text(clean(`${trip.name} · créé avec Ratio le ${stamp}`), M, 290);
    doc.text(`${i} / ${pages}`, R, 290, { align: 'right' });
  }
  return doc;
}

export async function exportTripPdf(trip) {
  const doc = buildTripPdf(trip);
  const name = `${trip.name.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'voyage'}.pdf`;
  const blob = doc.output('blob');
  const file = new File([blob], name, { type: 'application/pdf' });
  // Sur iPhone : feuille de partage (Messages, Mail, Fichiers…). Sinon : téléchargement.
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], title: trip.name });
      return;
    } catch (e) {
      if (e.name === 'AbortError') return;
    }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}
