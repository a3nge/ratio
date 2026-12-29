/* Ratio — Boîte à outils commune des PDF, dans la direction artistique de l'appli :
   polices Bricolage Grotesque (titres) et Inter (texte), en-tête en dégradé lin → couleur avec grain,
   cartes arrondies, pastilles, cases rondes, pied de page signé. Chargé seulement à l'export. */
import { jsPDF } from 'jspdf';
import { inkFor } from './colors.js';

export const INK = [26, 18, 20];
export const MUTED = [110, 102, 96];
export const FAINT = [160, 152, 146];
export const LINE = [228, 221, 211];
export const CARD = [246, 242, 237];
export const PINK = '#FCCCDC';
export const WINE = '#702F3B';
export const LINEN = '#E4DDD3';
export const rgb = (h) => { const x = String(h || '#FCCCDC').replace('#', ''); const f = x.length === 3 ? x.split('').map((c) => c + c).join('') : x; return [0, 2, 4].map((i) => parseInt(f.slice(i, i + 2), 16) || 0); };
export const mix = (a, b, t) => { const A = rgb(a), B = rgb(b); return A.map((v, i) => Math.round(v + (B[i] - v) * t)); };
const hex = (c) => '#' + c.map((v) => v.toString(16).padStart(2, '0')).join('');
/** Couleur lisible sur fond blanc (les couleurs très claires sont assombries) */
export const onWhite = (h) => { const c = rgb(h); const l = (0.299 * c[0] + 0.587 * c[1] + 0.114 * c[2]) / 255; return l > 0.62 ? mix(h, '#1A1214', 0.55) : c; };

/** Signes absents des polices : on les remplace */
export const clean = (s) => String(s ?? '').replace(/→/g, '›').replace(/[\u202f]/g, ' ').replace(/[\u2009]/g, ' ')
  .replace(/[^\n\x20-\x7E\u00A0-\u024F\u2010-\u2027\u2030-\u205E\u20AC\u2122›]/g, '');

/* ---------- Polices ---------- */
const FONTS = [
  ['Inter-Regular.ttf', 'Inter', 'normal'], ['Inter-Italic.ttf', 'Inter', 'italic'], ['Inter-Bold.ttf', 'Inter', 'bold'],
  ['Inter-SemiBold.ttf', 'InterSemi', 'normal'], ['Bricolage-Bold.ttf', 'Bricolage', 'bold'], ['Bricolage-SemiBold.ttf', 'Bricolage', 'normal'],
];
let fontCache = null;
const toB64 = (buf) => { let s = ''; const b = new Uint8Array(buf); for (let i = 0; i < b.length; i += 0x8000) s += String.fromCharCode.apply(null, b.subarray(i, i + 0x8000)); return btoa(s); };
async function loadFonts() {
  if (fontCache) return fontCache;
  const base = (import.meta.env?.BASE_URL || '/') + 'fonts/pdf/';
  try {
    fontCache = await Promise.all(FONTS.map(async ([file, fam, style]) => {
      const r = await fetch(base + file);
      if (!r.ok) throw new Error(file);
      return [file, fam, style, toB64(await r.arrayBuffer())];
    }));
  } catch (e) { console.warn('Polices PDF indisponibles, repli sur Helvetica', e); fontCache = []; }
  return fontCache;
}

/* ---------- En-tête : dégradé lin → couleur, grain, coins arrondis (dessiné en image) ---------- */
function heroImage(color, wMM, hMM, rMM) {
  const S = 7;
  const w = Math.round(wMM * S), h = Math.round(hMM * S), r = rMM * S;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = '#FFFFFF'; g.fillRect(0, 0, w, h);
  g.beginPath(); g.moveTo(r, 0); g.arcTo(w, 0, w, h, r); g.arcTo(w, h, 0, h, r); g.arcTo(0, h, 0, 0, r); g.arcTo(0, 0, w, 0, r); g.closePath(); g.clip();
  // Comme sur l'appli : radial-gradient(130% 120% at 100% 0%, lin 0%, couleur 60%)
  g.save(); g.translate(w, 0); g.scale(1.3 * w, 1.2 * h);
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, 1);
  grad.addColorStop(0, LINEN); grad.addColorStop(0.6, color); grad.addColorStop(1, color);
  g.fillStyle = grad; g.fillRect(-1, -1, 2, 2); g.restore();
  // Grain
  const img = g.getImageData(0, 0, w, h); const d = img.data;
  const dark = inkFor(color) !== '#1A1214';
  for (let i = 0; i < d.length; i += 4) {
    const n = (Math.random() - 0.5) * (dark ? 26 : 20);
    d[i] = Math.max(0, Math.min(255, d[i] + n)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n));
  }
  g.putImageData(img, 0, 0);
  return c.toDataURL('image/jpeg', 0.86);
}

/** Icône (bibliothèque de l'appli ou Iconify) en PNG pour le PDF */
export async function iconPng(icon, color) {
  if (!icon) return null;
  let svg;
  try {
    const { iconSvg, loadIconLib } = await import('../components/DayParts.jsx');
    await loadIconLib();
    const local = iconSvg(icon);
    if (local) svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${local.vb} ${local.vb}" width="128" height="128" fill="${color}" style="color:${color}">${local.body.replaceAll('currentColor', color)}</svg>`;
  } catch { /* bibliothèque absente */ }
  if (!svg) {
    if (!icon.includes(':')) return null;
    try { const [set, name] = icon.split(':'); svg = await (await fetch(`https://api.iconify.design/${set}/${name}.svg?color=${encodeURIComponent(color)}&width=128&height=128`)).text(); } catch { return null; }
  }
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 128; c.getContext('2d').drawImage(img, 0, 0, 128, 128); resolve(c.toDataURL('image/png')); };
    img.onerror = () => resolve(null);
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
  });
}

/* ---------- Le document ---------- */
export async function createKit({ title, accent = PINK } = {}) {
  const doc = new jsPDF({ unit: 'mm', format: 'a4' });
  const fonts = await loadFonts();
  fonts.forEach(([file, fam, style, b64]) => { doc.addFileToVFS(file, b64); doc.addFont(file, fam, style); });
  const has = fonts.length > 0;
  const W = 210, H = 297, M = 16, R = W - M, BOTTOM = 280;
  const k = { doc, W, H, M, R, BOTTOM, y: 18, accent, title };

  /** Rôles typographiques : display (Bricolage), body, semi, bold, italic, caps */
  k.font = (role = 'body', size = 10, color = INK) => {
    const map = has
      ? { display: ['Bricolage', 'bold'], displaySemi: ['Bricolage', 'normal'], body: ['Inter', 'normal'], semi: ['InterSemi', 'normal'], bold: ['Inter', 'bold'], italic: ['Inter', 'italic'], caps: ['Inter', 'bold'] }
      : { display: ['helvetica', 'bold'], displaySemi: ['helvetica', 'bold'], body: ['helvetica', 'normal'], semi: ['helvetica', 'bold'], bold: ['helvetica', 'bold'], italic: ['helvetica', 'italic'], caps: ['helvetica', 'bold'] };
    const [f, s] = map[role] || map.body;
    doc.setFont(f, s); doc.setFontSize(size); doc.setTextColor(...(typeof color === 'string' ? rgb(color) : color));
    doc.setCharSpace(role === 'caps' ? 0.35 : role === 'display' ? -0.15 : 0);
  };
  k.text = (s, x, y, opts) => doc.text(clean(s), x, y, opts);
  k.wrap = (s, w) => doc.splitTextToSize(clean(s), w);
  k.width = (s) => doc.getTextWidth(clean(s));
  /** Nouvelle page si la hauteur demandée ne tient pas ; rappel discret du titre en haut */
  k.ensure = (h) => {
    if (k.y + h <= BOTTOM) return false;
    doc.addPage(); k.y = 22;
    k.font('caps', 7, FAINT); k.text(String(k.title || '').toUpperCase(), M, 13);
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, 15.5, R, 15.5);
    return true;
  };

  /** Grand en-tête : sur-titre, titre, sous-titre, icône, anneau de progression ou chiffres */
  k.hero = async ({ eyebrow, title: t, subtitle, color = accent, icon, ring, h = 62 }) => {
    const ink = inkFor(color);
    const top = 12, hh = h;
    doc.addImage(heroImage(color, R - M, hh, 7), 'JPEG', M, top, R - M, hh, undefined, 'FAST');
    let x = M + 9;
    k.font('caps', 7.5, ink); if (eyebrow) k.text(String(eyebrow).toUpperCase(), x, top + 11);
    let ty = top + 25;
    if (icon) {
      const png = await iconPng(icon, ink);
      if (png) { doc.addImage(png, 'PNG', x, ty - 7.2, 9, 9, undefined, 'FAST'); x += 12; }
    }
    k.font('display', 25, ink);
    const lines = k.wrap(t || '', R - x - 12).slice(0, 2);
    doc.text(lines, x, ty);
    ty += (lines.length - 1) * 9.5;
    if (ring) {
      const cx = M + 9 + 7.5, cy = top + hh - 13.5;
      k.ring(cx, cy, 7.5, ring.pct, ink);
      k.font('bold', 8, ink); k.text(`${ring.pct}%`, cx, cy + 1.2, { align: 'center' });
      k.font('bold', 11, ink); k.text(ring.big || '', cx + 12, cy - 1);
      k.font('body', 8.5, ink); if (ring.small) k.text(ring.small, cx + 12, cy + 4.2, { maxWidth: R - cx - 24 });
    } else if (subtitle) {
      k.font('body', 10.5, ink);
      doc.text(k.wrap(subtitle, R - M - 18).slice(0, 2), M + 9, top + hh - 11);
    }
    k.y = top + hh + 10;
  };
  /** Anneau de progression */
  k.ring = (cx, cy, r, pct, color) => {
    const c = typeof color === 'string' ? rgb(color) : color;
    doc.setLineWidth(1.4);
    doc.setDrawColor(...c);
    doc.setGState(new doc.GState({ opacity: 0.22, 'stroke-opacity': 0.22 })); doc.circle(cx, cy, r, 'S'); doc.setGState(new doc.GState({ opacity: 1, 'stroke-opacity': 1 }));
    if (pct <= 0) return;
    doc.setDrawColor(...c);
    const n = Math.max(2, Math.round(48 * pct / 100));
    let px = cx, py = cy - r;
    for (let i = 1; i <= n; i++) {
      const a = -Math.PI / 2 + (2 * Math.PI * pct / 100) * (i / n);
      const nx = cx + r * Math.cos(a), ny = cy + r * Math.sin(a);
      doc.line(px, py, nx, ny); px = nx; py = ny;
    }
  };
  /** Rangée de chiffres clés en cartes arrondies */
  k.stats = (list) => {
    const n = list.length; const gap = 4; const bw = (R - M - gap * (n - 1)) / n;
    list.forEach(([label, big, small], i) => {
      const x = M + i * (bw + gap);
      doc.setFillColor(...CARD); doc.roundedRect(x, k.y, bw, 22, 3.5, 3.5, 'F');
      k.font('caps', 6.8, MUTED); k.text(String(label).toUpperCase(), x + 4.5, k.y + 6.5);
      k.font('display', 13, INK); k.text(big, x + 4.5, k.y + 14, { maxWidth: bw - 8 });
      k.font('body', 8, MUTED); if (small) k.text(small, x + 4.5, k.y + 18.8, { maxWidth: bw - 8 });
    });
    k.y += 30;
  };
  /** Titre de section : pastille colorée + titre Bricolage + compteur */
  k.section = (t, { color = accent, count } = {}) => {
    k.ensure(22);
    k.y += 3;
    doc.setFillColor(...onWhite(color)); doc.circle(M + 1.6, k.y - 1.6, 1.6, 'F');
    k.font('display', 14, INK); k.text(t, M + 6, k.y);
    if (count != null) { k.font('semi', 9, MUTED); k.text(String(count), R, k.y, { align: 'right' }); }
    k.y += 4;
    doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, k.y, R, k.y);
    k.y += 6;
  };
  /** Pastille arrondie ; rend sa largeur */
  k.chip = (s, x, y, { bg = CARD, color = INK, size = 7.5 } = {}) => {
    k.font('semi', size, color);
    const w = k.width(s) + 4.6;
    doc.setFillColor(...(typeof bg === 'string' ? rgb(bg) : bg)); doc.roundedRect(x, y - size * 0.36 - 1.4, w, size * 0.36 + 2.9, 1.6, 1.6, 'F');
    k.text(s, x + 2.3, y);
    return w;
  };
  /** Case à cocher arrondie, couleur de la liste */
  k.box = (x, y, done, color = accent, s = 4) => {
    const c = onWhite(color);
    doc.setLineWidth(0.4);
    if (done) {
      doc.setFillColor(...c); doc.setDrawColor(...c); doc.roundedRect(x, y, s, s, 1.1, 1.1, 'FD');
      const ink = rgb(inkFor(hex(c)));
      doc.setDrawColor(...ink); doc.setLineWidth(0.55);
      doc.line(x + s * 0.24, y + s * 0.52, x + s * 0.43, y + s * 0.72); doc.line(x + s * 0.43, y + s * 0.72, x + s * 0.78, y + s * 0.3);
    } else { doc.setDrawColor(...mix(hex(c), '#FFFFFF', 0.2)); doc.roundedRect(x, y, s, s, 1.1, 1.1, 'S'); }
  };
  /** Étoiles (note sur 5) */
  k.stars = (x, y, n, color = '#E8B04A') => {
    const c = rgb(color);
    for (let i = 0; i < 5; i++) {
      const cx = x + i * 3.4 + 1.4, cy = y - 1.3, R1 = 1.4, R2 = 0.6;
      const pts = [];
      for (let j = 0; j < 10; j++) { const a = -Math.PI / 2 + j * Math.PI / 5; const rr = j % 2 ? R2 : R1; pts.push([cx + rr * Math.cos(a), cy + rr * Math.sin(a)]); }
      const rel = pts.slice(1).map((p, j) => [p[0] - pts[j][0], p[1] - pts[j][1]]);
      doc.setFillColor(...(i < n ? c : LINE)); doc.lines(rel, pts[0][0], pts[0][1], [1, 1], 'F', true);
    }
    return 17;
  };
  /** Pied de page sur chaque page : « ratio » + date + pagination */
  k.finish = (label) => {
    const pages = doc.getNumberOfPages();
    const stamp = new Date().toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setDrawColor(...LINE); doc.setLineWidth(0.3); doc.line(M, 286, R, 286);
      doc.setFillColor(...rgb(PINK)); doc.circle(M + 1.3, 290.4, 1.3, 'F');
      k.font('display', 9, INK); k.text('ratio', M + 4, 291.4);
      k.font('body', 7.5, MUTED); k.text(`${label ? label + ' · ' : ''}${stamp}`, M + 15, 291.2);
      k.text(`${i} / ${pages}`, R, 291.2, { align: 'right' });
    }
  };
  /** Le PDF en fichier */
  k.file = (name) => {
    const safe = `${String(name || 'ratio').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'ratio'}.pdf`;
    return new File([doc.output('blob')], safe, { type: 'application/pdf' });
  };
  return k;
}
