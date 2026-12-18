// Export PDF de la Journée : la frise, ses capsules colorées et leurs icônes (chargé à la demande).
import { jsPDF } from 'jspdf';
import { getState } from './store.js';
import { MOIS, JOURS } from './dates.js';
import { inkFor } from './colors.js';
import { clusters, toMin, fromMin, endOf, durLabel, mixHex, branchLanes } from './day.js';
import { loadIconLib, iconSvg } from '../components/DayParts.jsx';

const INK = [26, 18, 20];
const MUTED = [120, 110, 104];
const LINE = [222, 214, 206];
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
/** Les polices standard du PDF ne couvrent pas tous les signes : on remplace les rares absents */
const clean = (s) => String(s ?? '').replace(/→/g, '>').replace(/[–—]/g, '-').replace(/…/g, '...').replace(/[\u202f\u00a0]/g, ' ')
  .replace(/[^\x20-\x7E\u00A0-\u00FF’‘“”•€œŒ]/g, '');
const euro = (n) => Number(n).toLocaleString('fr-FR', { minimumFractionDigits: Number(n) % 1 ? 2 : 0, maximumFractionDigits: 2 }).replace(/[\u202f\u00a0]/g, ' ') + ' €';

/** Icône dessinée en PNG (pour l'insérer dans le PDF) */
async function iconPng(icon, color) {
  if (!icon) return null;
  let svg;
  const local = iconSvg(icon);
  if (local) svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${local.vb} ${local.vb}" width="128" height="128" fill="${color}" style="color:${color}">${local.body.replaceAll('currentColor', color)}</svg>`;
  else {
    try {
      const [set, name] = icon.split(':');
      svg = await (await fetch(`https://api.iconify.design/${set}/${name}.svg?color=${encodeURIComponent(color)}&width=128&height=128`)).text();
    } catch { return null; }
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const c = document.createElement('canvas');
      c.width = c.height = 128;
      c.getContext('2d').drawImage(img, 0, 0, 128, 128);
      resolve(c.toDataURL('image/png'));
    };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

export async function buildDayPdf(date, tasks) {
  await loadIconLib();
  const st = getState();
  const people = st.day_people || [];
  const lists = st.lists || [];
  const d = new Date(date + 'T12:00:00');
  const title = `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]} ${d.getFullYear()}`;
  const placed = tasks.filter((t) => t.start != null);
  const loose = tasks.filter((t) => t.start == null).sort((a, b) => (a.position || 0) - (b.position || 0));

  // Icônes : une image par couple (icône, couleur d'encre)
  const pngs = new Map();
  await Promise.all(tasks.map(async (t) => {
    const k = t.icon + inkFor(t.color);
    if (t.icon && !pngs.has(k)) pngs.set(k, await iconPng(t.icon, inkFor(t.color)));
  }));

  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const W = 210, M = 16, R = W - M, BOTTOM = 282;
  let y = 0;
  const font = (style = 'normal', size = 10, color = INK) => { doc.setFont('helvetica', style); doc.setFontSize(size); doc.setTextColor(...color); };
  const ensure = (h) => { if (y + h > BOTTOM) { doc.addPage(); y = 18; } };

  // En-tête
  doc.setFillColor(...rgb('#F08A75'));
  doc.rect(0, 0, W, 34, 'F');
  font('bold', 22, INK);
  doc.text(clean(title.charAt(0).toUpperCase() + title.slice(1)), M, 18);
  const cost = tasks.reduce((s, t) => s + (t.price != null ? Number(t.price) : 0), 0);
  const span = placed.length ? ` · de ${placed.map((t) => t.start).sort()[0]} à ${fromMin(Math.max(...placed.map(endOf)))}` : '';
  font('normal', 10, INK);
  doc.text(clean(`${tasks.length} tâche${tasks.length > 1 ? 's' : ''}${span}${cost ? ` · coût prévu ${euro(cost)}` : ''}`), M, 26);
  y = 44;

  const XT = M, XP = M + 15, PW = 12, XC = M + 32;
  const capsule = (t, x, top, w, h) => {
    const c = rgb(t.color);
    doc.setFillColor(...c);
    doc.roundedRect(x, top, w, h, w / 2, w / 2, 'F');
    const png = pngs.get(t.icon + inkFor(t.color));
    const s = Math.min(w - 4, 7);
    if (png) doc.addImage(png, 'PNG', x + (w - s) / 2, top + (h - s) / 2, s, s, undefined, 'FAST');
    else { font('bold', 9, rgb(inkFor(t.color))); doc.text(clean(t.title.slice(0, 1).toUpperCase()), x + w / 2, top + h / 2 + 1.2, { align: 'center' }); }
  };
  const box = (x, top, done) => {
    doc.setDrawColor(...MUTED); doc.setFillColor(...MUTED); doc.setLineWidth(0.3);
    doc.roundedRect(x, top, 2.8, 2.8, 0.5, 0.5, done ? 'FD' : 'S');
  };
  /** Texte d'une tâche (titre, horaires, infos, sous-tâches) ; rend la hauteur utilisée */
  const details = (t, x, top, width, measure = false) => {
    let yy = top;
    const line = (txt, style, size, color, gap) => {
      font(style, size, color);
      const rows = doc.splitTextToSize(clean(txt), width);
      if (!measure) doc.text(rows, x, yy + size * 0.35);
      yy += rows.length * size * 0.42 + gap;
    };
    line(`${t.start} - ${fromMin(endOf(t))} · ${durLabel(t.duration)}${t.done ? ' · fait' : ''}`, 'normal', 8.5, MUTED, 1);
    line(t.title, 'bold', 12, INK, 1.2);
    const who = (t.people || []).map((id) => people.find((p) => p.id === id)?.name).filter(Boolean);
    const list = lists.find((l) => l.id === t.list_id);
    const meta = [t.place, t.price != null ? euro(t.price) : null, who.length ? 'avec ' + who.join(', ') : null, list ? 'liste « ' + list.name + ' »' : null].filter(Boolean);
    if (meta.length) line(meta.join('  ·  '), 'normal', 8.5, MUTED, 1);
    for (const s of [...(t.subtasks || [])].sort((a, b) => (a.time || '99').localeCompare(b.time || '99'))) {
      const p = people.find((x2) => x2.id === s.person);
      if (!measure) box(x, yy + 0.6, s.done);
      font('normal', 9, INK);
      const rows = doc.splitTextToSize(clean(`${s.time ? s.time + '  ' : ''}${s.title}${p ? ' (' + p.name + ')' : ''}`), width - 5);
      if (!measure) doc.text(rows, x + 4.5, yy + 3);
      yy += rows.length * 3.9 + 0.8;
    }
    if (t.notes) line(t.notes, 'italic', 8.5, MUTED, 1);
    return yy - top;
  };
  const capH = (dur) => Math.min(42, Math.max(13, 5 + Math.sqrt(dur) * 2.3));

  let prevEnd = null;
  for (const c of clusters(placed)) {
    if (prevEnd != null && c.start > prevEnd) {
      const gap = c.start - prevEnd;
      ensure(10);
      doc.setDrawColor(...LINE); doc.setLineWidth(0.8); doc.setLineDashPattern([1.2, 1.4], 0);
      doc.line(XP + PW / 2, y - 1.5, XP + PW / 2, y + (gap >= 10 ? 8 : 3));
      doc.setLineDashPattern([], 0);
      if (gap >= 10) { font('normal', 9, MUTED); doc.text(clean(`${durLabel(gap)} de libre`), XC, y + 4.2); }
      y += gap >= 10 ? 10 : 4;
    }
    if (c.tasks.length === 1) {
      const t = c.tasks[0];
      const h = Math.max(capH(t.duration), details(t, XC, 0, R - XC, true) + 2);
      ensure(h + 3);
      font('normal', 8.5, MUTED);
      doc.text(t.start, XT + 12, y + 3, { align: 'right' });
      doc.text(fromMin(endOf(t)), XT + 12, y + h - 0.5, { align: 'right' });
      capsule(t, XP, y, PW, h);
      details(t, XC, y + Math.max(0, (h - details(t, XC, 0, R - XC, true)) / 2), R - XC);
      y += h + 3;
    } else {
      // En parallèle : une colonne par personne (comme les branches de la frise)
      const lanes = branchLanes(c, people);
      const cols = lanes.map((l) => l.tasks);
      const n = cols.length;
      const gapX = 4;
      const colW = (R - XP - gapX * (n - 1)) / n;
      const hs = cols.map((col) => col.reduce((s, t) => s + Math.max(capH(t.duration) * 0.8, details(t, 0, 0, colW - 12, true) + 2) + 3, 0));
      const H = Math.max(...hs) + 7 + (lanes.some((l) => l.person) ? 8 : 0);
      ensure(H + 3);
      doc.setFillColor(...rgb(mixHex('#E4DDD3', '#FFFFFF', 0.5)));
      doc.roundedRect(XP - 2, y, R - XP + 2, H, 3, 3, 'F');
      font('bold', 8, MUTED);
      doc.text(clean(c.tasks.some((t) => (t.people || []).length) ? 'EN PARALLÈLE · À PLUSIEURS' : 'EN PARALLÈLE'), XP + 1, y + 4.5);
      font('normal', 8.5, MUTED);
      doc.text(fromMin(c.start), XT + 12, y + 8, { align: 'right' });
      doc.text(fromMin(c.end), XT + 12, y + H - 0.5, { align: 'right' });
      cols.forEach((col, ci) => {
        let yy = y + 7;
        const x = XP + ci * (colW + gapX);
        const who = people.find((p) => p.id === lanes[ci].person);
        if (who) {
          doc.setFillColor(...rgb(who.color));
          doc.circle(x + 3, yy + 2.5, 2.6, 'F');
          font('bold', 7.5, rgb(inkFor(who.color)));
          doc.text(clean(who.name.slice(0, 1).toUpperCase()), x + 3, yy + 3.6, { align: 'center' });
          font('bold', 9, INK);
          doc.text(clean(who.name), x + 7.5, yy + 3.8);
          yy += 8;
        }
        for (const t of col) {
          const h = Math.max(capH(t.duration) * 0.8, details(t, 0, 0, colW - 12, true) + 2);
          capsule(t, x, yy, 9, h);
          details(t, x + 12, yy, colW - 12);
          yy += h + 3;
        }
      });
      y += H + 3;
    }
    prevEnd = Math.max(prevEnd ?? 0, c.end);
  }

  if (loose.length) {
    ensure(16);
    y += 4;
    font('bold', 11, INK);
    doc.text('Méli-mélo (sans horaire)', M, y);
    y += 6;
    for (const t of loose) {
      const h = Math.max(9, details({ ...t, start: '--:--' }, XC, 0, R - XC, true) - 3);
      ensure(h + 2);
      capsule(t, XP, y, PW, 9);
      font('bold', 11, INK);
      doc.text(clean(t.title), XC, y + 4);
      font('normal', 8.5, MUTED);
      doc.text(clean(durLabel(t.duration) + (t.price != null ? '  ·  ' + euro(t.price) : '') + (t.place ? '  ·  ' + t.place : '')), XC, y + 8);
      y += Math.max(11, h) + 1;
    }
  }

  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    font('normal', 7.5, MUTED);
    doc.text(clean(`Ratio · ${title}${pages > 1 ? ` · page ${i}/${pages}` : ''}`), M, 291);
  }
  const name = `Journee-${date}.pdf`;
  return new File([doc.output('blob')], name, { type: 'application/pdf' });
}
