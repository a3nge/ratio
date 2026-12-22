// Script Scriptable (https://scriptable.app) généré pour l'utilisateur, avec son lien secret de widget.
export function buildWidgetScript(api, app) {
  return `// Ratio — widget pour Scriptable
// Paramètre du widget (appui long sur le widget > Modifier le widget > Parameter) :
//   agenda  ·  semaine (agenda en colonnes, widget moyen ou grand)  ·  journee  ·  frise (journée verticale, widget grand ou petit)
//   rebours  ·  courses  ·  liste:Nom  ·  calendrier:Nom
// Ce script contient ton lien secret de widget : ne le partage pas.
const API = ${JSON.stringify(api)};
const APP = ${JSON.stringify(app)};

const C = { bg: "#141213", card: "#1F1B1C", text: "#F3EEE8", muted: "#A89F98", pink: "#FCCCDC", wine: "#702F3B", linen: "#E4DDD3", green: "#8DB051", ink: "#1A1214" };
const param = (args.widgetParameter || "agenda").trim();
const cut = param.indexOf(":");
const type = (cut < 0 ? param : param.slice(0, cut)).trim().toLowerCase();
const nom = cut < 0 ? "" : param.slice(cut + 1).trim();
const family = config.widgetFamily || "medium";
const maxRows = family === "large" ? 10 : family === "small" ? 3 : 4;

const col = (h) => new Color(h);
function txt(stack, s, size, color, weight) {
  const t = stack.addText(String(s));
  t.font = weight === "heavy" ? Font.heavySystemFont(size) : weight ? Font.semiboldSystemFont(size) : Font.systemFont(size);
  t.textColor = col(color);
  t.lineLimit = 1;
  return t;
}
function pill(stack, color, w, h) {
  const d = stack.addStack();
  d.size = new Size(w, h);
  d.cornerRadius = Math.min(w, h) / 2;
  d.backgroundColor = col(color);
  return d;
}
function lum(hex) {
  const v = [1, 3, 5].map((i) => { const c = parseInt(hex.slice(i, i + 2), 16) / 255; return c <= 0.03928 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4); });
  return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2];
}

async function load() {
  const days = type === "semaine" ? (family === "large" ? 7 : family === "small" ? 3 : 4) : 0;
  const r = new Request(API + "&v=2&type=" + encodeURIComponent(type) + (days ? "&jours=" + days : "") + (nom ? "&nom=" + encodeURIComponent(nom) : ""));
  r.timeoutInterval = 15;
  return await r.loadJSON();
}

let data;
try { data = await load(); } catch (e) { data = { error: "Connexion impossible. Le widget réessaiera." }; }

const w = new ListWidget();
w.setPadding(14, 14, 14, 14);
w.refreshAfterDate = new Date(Date.now() + 15 * 60 * 1000);
w.url = APP + (data.path || "");

if (data.error) {
  w.backgroundColor = col(C.bg);
  txt(w, "Ratio", 12, C.pink, true);
  w.addSpacer(6);
  const t = txt(w, data.error, 13, C.text);
  t.lineLimit = 4;
} else if (type === "rebours") {
  const g = new LinearGradient();
  g.colors = [col(C.pink), col(C.pink), col(C.linen)];
  g.locations = [0, 0.4, 1];
  g.startPoint = new Point(0, 0);
  g.endPoint = new Point(1, 1);
  w.backgroundGradient = g;
  const top = txt(w, (data.empty ? "Compte à rebours" : data.title).toUpperCase(), 11, C.ink, true);
  top.lineLimit = 2;
  w.addSpacer();
  if (data.empty) {
    txt(w, data.empty, 13, C.ink);
  } else if (data.label) {
    const t = txt(w, data.label, 22, C.ink, "heavy");
    t.lineLimit = 2;
    t.minimumScaleFactor = 0.6;
  } else {
    const big = txt(w, data.days, family === "small" ? 50 : 58, C.ink, "heavy");
    big.minimumScaleFactor = 0.5;
    txt(w, data.unit + " · " + data.subtitle, 12, C.ink);
  }
} else if (type === "journee" || type === "journée") {
  w.backgroundColor = col(C.bg);
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);
  const dur = (m) => m < 60 ? m + " min" : Math.floor(m / 60) + " h" + (m % 60 ? " " + String(m % 60).padStart(2, "0") : "");
  const head = w.addStack();
  head.centerAlignContent();
  txt(head, "Journée", 13, C.text, true);
  head.addSpacer();
  txt(head, data.done + "/" + data.total, 12, "#F08A75", true);
  w.addSpacer(8);
  const barW = family === "small" ? 120 : 290;
  for (const c of data.current.slice(0, family === "large" ? 2 : 1)) {
    const card = w.addStack();
    card.layoutVertically();
    card.setPadding(8, 10, 8, 10);
    card.cornerRadius = 14;
    card.backgroundColor = col(C.card);
    txt(card, "Il reste " + dur(c.left), 11, c.color, true);
    const t = txt(card, c.title, family === "small" ? 14 : 16, C.text, true);
    t.lineLimit = family === "small" ? 2 : 1;
    card.addSpacer(6);
    const track = card.addStack();
    track.size = new Size(barW - 20, 5);
    track.cornerRadius = 2.5;
    track.backgroundColor = col("#2A2526");
    const fill = track.addStack();
    fill.size = new Size(Math.max(5, (barW - 20) * c.progress), 5);
    fill.cornerRadius = 2.5;
    fill.backgroundColor = col(c.color);
    track.addSpacer();
    w.addSpacer(6);
  }
  const rows = family === "large" ? 8 : family === "small" ? (data.current.length ? 1 : 3) : (data.current.length ? 2 : 4);
  if (!data.current.length && !data.next.length) txt(w, data.total ? "Journée terminée" : "Rien de prévu", 13, C.muted);
  for (const it of data.next.slice(0, rows)) {
    const row = w.addStack();
    row.centerAlignContent();
    row.spacing = 7;
    pill(row, it.color, 4, 18);
    const time = row.addStack();
    time.size = new Size(family === "small" ? 38 : 44, 0);
    txt(time, it.start, 11, C.muted, true);
    txt(row, it.title, 13, C.text);
    if (family !== "small") { row.addSpacer(); txt(row, "dans " + dur(it.inMin), 10, C.muted); }
    w.addSpacer(4);
  }
} else if ((type === "frise" || type === "journee-verticale") && !Array.isArray(data.all)) {
  w.backgroundColor = col(C.bg);
  txt(w, "Ratio", 12, C.pink, true);
  w.addSpacer(6);
  const t = txt(w, "La fonction « widget » de Supabase n’est pas à jour : redéploie-la avec le nouveau code (étape P du README).", 13, C.text);
  t.lineLimit = 6;
} else if (type === "frise" || type === "journee-verticale") {
  // Journée verticale : la frise des heures, chaque activité à sa place, la ligne rose de maintenant
  w.setPadding(0, 0, 0, 0);
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);
  const W = family === "small" ? 158 : 338, H = family === "large" ? 354 : 158;
  const ctx = new DrawContext();
  ctx.size = new Size(W, H);
  ctx.opaque = true;
  ctx.respectScreenScale = true;
  ctx.setFillColor(col(C.bg));
  ctx.fillRect(new Rect(0, 0, W, H));
  const pad = 12, top = 34, bottom = H - 10, left = family === "small" ? 30 : 36;
  ctx.setFont(Font.semiboldSystemFont(13));
  ctx.setTextColor(col(C.text));
  ctx.drawTextInRect("Journée", new Rect(pad, 10, 120, 18));
  ctx.setFont(Font.semiboldSystemFont(12));
  ctx.setTextColor(col(C.pink));
  ctx.setTextAlignedRight();
  ctx.drawTextInRect(data.done + "/" + data.total, new Rect(W - pad - 60, 11, 60, 16));
  ctx.setTextAlignedLeft();
  const span = (family === "large" ? 8 : 4) * 60;
  const all = data.all || [];
  // Fenêtre affichée : autour de maintenant ; s'il n'y a rien dedans (la nuit, par exemple),
  // on avance jusqu'à la prochaine activité, sinon on montre le début de la journée
  const hits = (f) => all.some((t) => t.e > f && t.s < f + span);
  let from = Math.max(0, Math.floor(data.now / 60) * 60 - 60);
  if (!hits(from)) {
    const next = all.filter((t) => t.e > data.now).sort((a, b) => a.s - b.s)[0] || all.slice().sort((a, b) => a.s - b.s)[0];
    if (next) from = Math.max(0, Math.floor((next.s - 30) / 60) * 60);
  }
  if (from + span > 24 * 60) from = 24 * 60 - span;
  const to = from + span;
  const y = (m) => top + ((m - from) / span) * (bottom - top);
  ctx.setFont(Font.mediumSystemFont(9));
  for (let h = from; h <= to; h += 60) {
    ctx.setFillColor(col("#2A2526"));
    ctx.fillRect(new Rect(left, y(h), W - left - pad, 0.6));
    ctx.setTextColor(col(C.muted));
    if (h < to) ctx.drawTextInRect(String(Math.floor(h / 60) % 24).padStart(2, "0") + "h", new Rect(pad - 2, y(h) - 5, left - pad, 12));
  }
  for (const t of all) {
    if (t.e <= from || t.s >= to) continue;
    const y0 = y(Math.max(t.s, from)) + 1, y1 = y(Math.min(t.e, to)) - 1;
    const hgt = Math.max(6, y1 - y0);
    const p = new Path();
    p.addRoundedRect(new Rect(left + 4, y0, W - left - pad - 4, hgt), 6, 6);
    ctx.addPath(p);
    ctx.setFillColor(new Color(t.color, t.done ? 0.35 : 1));
    ctx.fillPath();
    const ink = t.done ? C.text : lum(t.color) > 0.22 ? C.ink : "#FFFFFF";
    if (hgt >= 13) {
      ctx.setTextColor(col(ink));
      ctx.setFont(Font.semiboldSystemFont(hgt >= 26 ? 12 : 10));
      ctx.drawTextInRect(t.title, new Rect(left + 10, y0 + (hgt >= 26 ? 4 : 1), W - left - pad - 16, Math.min(hgt - 2, 16)));
      if (hgt >= 30) {
        ctx.setFont(Font.mediumSystemFont(9));
        ctx.drawTextInRect(t.start + " – " + t.end, new Rect(left + 10, y0 + 18, W - left - pad - 16, 12));
      }
    }
  }
  if (data.now >= from && data.now <= to) {
    ctx.setFillColor(col(C.pink));
    ctx.fillRect(new Rect(left, y(data.now) - 1, W - left - pad, 2));
    ctx.fillEllipse(new Rect(left - 4, y(data.now) - 4, 8, 8));
  }
  if (!all.length || !hits(from)) {
    ctx.setFont(Font.systemFont(13));
    ctx.setTextColor(col(C.muted));
    const jour = data.date ? new Date(data.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" }) : "aujourd’hui";
    const lines = all.length ? ["Plus rien aujourd’hui"] : ["Aucune activité avec un horaire", "le " + jour];
    if (!all.length && data.loose) lines.push(data.loose + " dans le méli-mélo, sans horaire");
    ctx.drawTextInRect(lines.join("\\n"), new Rect(left + 8, (top + bottom) / 2 - 22, W - left - pad - 8, 60));
  }
  w.backgroundImage = ctx.getImage();
} else if (type === "semaine") {
  // Agenda horizontal : une colonne par jour, comme les cases de l'agenda de Ratio
  w.backgroundColor = col(C.bg);
  w.setPadding(10, 10, 10, 10);
  const W = (family === "small" ? 158 : 338) - 20;
  const H = (family === "large" ? 354 : 158) - 20;
  if (family === "large") {
    const head = w.addStack();
    head.centerAlignContent();
    txt(head, data.title.charAt(0).toUpperCase() + data.title.slice(1), 15, C.text, "heavy");
    head.addSpacer();
    txt(head, "Agenda", 11, C.pink, true);
    w.addSpacer(8);
  }
  const colH = family === "large" ? H - 28 : H;
  const n = data.days.length, gap = 3;
  const colW = (W - gap * (n - 1)) / n;
  const row = w.addStack();
  row.spacing = gap;
  const maxItems = family === "large" ? 9 : 3;
  for (const d of data.days) {
    const c = row.addStack();
    c.layoutVertically();
    c.size = new Size(colW, colH);
    c.setPadding(5, 4, 4, 4);
    c.spacing = 3;
    c.cornerRadius = 9;
    const filled = d.longs.length > 0;
    if (d.longs.length > 1) {
      const g = new LinearGradient();
      g.colors = d.longs.slice(0, 3).map((l) => col(l.color));
      g.locations = g.colors.map((_, i) => i / Math.max(1, g.colors.length - 1));
      g.startPoint = new Point(0, 0);
      g.endPoint = new Point(0, 1);
      c.backgroundGradient = g;
    } else c.backgroundColor = filled ? col(d.longs[0].color) : col(d.today ? "#241B1E" : C.card);
    if (d.today) { c.borderWidth = 1.5; c.borderColor = col(C.pink); }
    const ink = filled ? (lum(d.longs[0].color) > 0.22 ? C.ink : "#FFFFFF") : C.text;
    const h = c.addStack();
    h.centerAlignContent();
    h.spacing = 3;
    txt(h, d.num, 12, d.today && !filled ? C.pink : ink, "heavy");
    if (colW > 40) txt(h, d.label, 9, filled ? ink : C.muted, true);
    let room = maxItems;
    for (const l of d.longs.slice(0, 1)) {
      const t = txt(c, l.text, 9, ink, true);
      t.lineLimit = 2;
      room--;
    }
    for (const it of d.items.slice(0, room)) {
      const z = c.addStack();
      z.size = new Size(colW - 8, 0);
      z.cornerRadius = 4;
      z.backgroundColor = filled ? new Color("#FFFFFF", 0.55) : new Color(it.color, 0.22);
      const stripe = z.addStack();
      stripe.size = new Size(2.5, 24);
      stripe.backgroundColor = filled ? new Color(C.ink, 0.5) : col(it.color);
      const inner = z.addStack();
      inner.layoutVertically();
      inner.setPadding(2, 3, 2, 2);
      txt(inner, it.left, 7.5, filled ? C.ink : it.color, true);
      txt(inner, it.text, 9, filled ? C.ink : C.text, true);
      z.addSpacer();
      if (it.past) z.backgroundColor = filled ? new Color("#FFFFFF", 0.3) : new Color(it.color, 0.1);
    }
    if (d.items.length > room) txt(c, "+" + (d.items.length - room), 9, filled ? ink : C.muted, true);
    c.addSpacer();
  }
} else if (type === "courses" || type === "liste") {
  w.backgroundColor = col(C.bg);
  const head = w.addStack();
  head.centerAlignContent();
  txt(head, data.title, 14, C.text, true);
  head.addSpacer();
  const badge = head.addStack();
  badge.setPadding(2, 8, 2, 8);
  badge.cornerRadius = 9;
  badge.backgroundColor = col(data.color || C.green);
  txt(badge, data.count, 11, lum(data.color || C.green) > 0.22 ? C.ink : "#FFFFFF", true);
  w.addSpacer(8);
  if (!data.items.length) txt(w, "Tout est coché", 13, C.muted);
  for (const it of data.items.slice(0, family === "large" ? 12 : family === "small" ? 4 : 5)) {
    const row = w.addStack();
    row.centerAlignContent();
    row.spacing = 7;
    const box = row.addStack();
    box.size = new Size(11, 11);
    box.cornerRadius = 3;
    box.borderWidth = 1.5;
    box.borderColor = col(data.color || C.green);
    txt(row, it.text, 13, C.text);
    if (it.detail && family !== "small") { row.addSpacer(); txt(row, it.detail, 11, C.muted); }
    w.addSpacer(4);
  }
  if (data.count > data.items.length) txt(w, "+ " + (data.count - data.items.length) + " autres", 11, C.muted);
} else {
  w.backgroundColor = col(C.bg);
  const head = w.addStack();
  head.centerAlignContent();
  head.spacing = 6;
  pill(head, data.color || C.pink, 9, 9);
  txt(head, data.title, 13, C.text, true);
  head.addSpacer();
  const now = new Date();
  const df = new DateFormatter();
  df.locale = "fr_FR";
  df.dateFormat = "EEE d";
  txt(head, df.string(now), 12, C.pink, true);
  w.addSpacer(8);
  if (!Array.isArray(data.items)) { const t = txt(w, "Paramètre inconnu : « " + param + " ». Vérifie le paramètre du widget.", 12, C.muted); t.lineLimit = 4; }
  else if (!data.items.length) txt(w, "Rien de prévu", 13, C.muted);
  let lastDay = null;
  let shown = 0;
  for (const it of data.items || []) {
    if (shown >= maxRows) break;
    if (it.dayLabel !== "Aujourd’hui" && it.day !== lastDay) {
      if (shown > 0) w.addSpacer(2);
      txt(w, it.dayLabel, 10, C.muted, true);
      w.addSpacer(2);
    }
    lastDay = it.day;
    const row = w.addStack();
    row.centerAlignContent();
    row.spacing = 7;
    pill(row, it.color, 3, 16);
    const time = row.addStack();
    time.size = new Size(family === "small" ? 38 : 50, 0);
    txt(time, it.left === "Journée" ? "Journée" : it.left, 11, C.muted, true);
    txt(row, it.text, 13, C.text);
    w.addSpacer(4);
    shown++;
  }
}

Script.setWidget(w);
if (!config.runsInWidget) {
  if (family === "small") await w.presentSmall();
  else if (family === "large") await w.presentLarge();
  else await w.presentMedium();
}
Script.complete();
`;
}
