// Script Scriptable (https://scriptable.app) généré pour l'utilisateur, avec son lien secret de widget.
export function buildWidgetScript(api, app) {
  return `// Ratio — widget pour Scriptable
// Paramètre du widget (appui long sur le widget > Modifier le widget > Parameter) :
//   agenda  ·  semaine (agenda en colonnes, widget moyen ou grand)  ·  journee  ·  frise (journée verticale, widget grand ou petit)
//   frise:haut + frise:bas (deux petits widgets l'un sous l'autre : une colonne verticale de 8 h)
//   rebours  ·  courses  ·  liste:Nom  ·  calendrier:Nom
// Ce script contient ton lien secret de widget : ne le partage pas.
const API = ${JSON.stringify(api)};
const APP = ${JSON.stringify(app)};

const C = { bg: "#141213", card: "#1F1B1C", text: "#F3EEE8", muted: "#A89F98", pink: "#FCCCDC", wine: "#702F3B", linen: "#E4DDD3", green: "#8DB051", ink: "#1A1214" };
// Lancé depuis l'app Scriptable (▶) : on choisit quel widget prévisualiser, et à quelle taille
let preview = null;
if (!config.runsInWidget && !args.widgetParameter) {
  const a = new Alert();
  a.title = "Aperçu du widget Ratio";
  const kinds = ["frise", "frise:haut", "frise:bas", "semaine", "journee", "agenda", "rebours", "courses"];
  kinds.forEach((k) => a.addAction(k));
  const k = Math.max(0, await a.presentSheet());
  const b = new Alert();
  b.title = "Taille";
  ["small", "medium", "large"].forEach((f) => b.addAction({ small: "Petit carré", medium: "Rectangle", large: "Grand carré" }[f]));
  const f = await b.presentSheet();
  preview = { param: kinds[k], family: ["small", "medium", "large"][Math.max(0, f)] };
}
const param = ((preview && preview.param) || args.widgetParameter || "agenda").trim();
const cut = param.indexOf(":");
const type = (cut < 0 ? param : param.slice(0, cut)).trim().toLowerCase();
const nom = cut < 0 ? "" : param.slice(cut + 1).trim();
const family = (preview && preview.family) || config.widgetFamily || "medium";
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
  // Journée verticale : la frise des heures, chaque activité à sa place, un trait rose pour maintenant.
  // Construite avec du texte et des blocs (pas une image de fond) : elle reste visible quand l'écran
  // d'accueil est en mode teinté ou transparent, où iOS retire les fonds des widgets.
  w.backgroundColor = col(C.bg);
  w.setPadding(12, 12, 10, 12);
  w.refreshAfterDate = new Date(Date.now() + 5 * 60 * 1000);
  const Wc = (family === "small" ? 158 : 338) - 24;
  const Hc = (family === "large" ? 354 : 158) - 22 - 24;
  // « frise:haut » et « frise:bas » : deux petits widgets l'un sous l'autre forment une colonne verticale
  // de 8 heures (iOS ne propose pas de widget plus haut que large sur iPhone)
  const part = ["haut", "bas"].includes(nom.toLowerCase()) ? nom.toLowerCase() : null;
  const head = w.addStack();
  head.centerAlignContent();
  const all = (data.all || []).slice().sort((a, b) => a.s - b.s);
  const span = (part || family === "large" ? 8 : 4) * 60;
  const hits = (f) => all.some((t) => t.e > f && t.s < f + span);
  let from = Math.max(0, Math.floor(data.now / 60) * 60 - 60);
  if (!hits(from)) {
    const next = all.find((t) => t.e > data.now) || all[0];
    if (next) from = Math.max(0, Math.floor((next.s - 30) / 60) * 60);
  }
  if (from + span > 24 * 60) from = 24 * 60 - span;
  let to = from + span;
  if (part) { if (part === "bas") from += span / 2; to = from + span / 2; }
  const hh = (m) => String(Math.floor(m / 60) % 24).padStart(2, "0") + "h";
  if (part === "bas") {
    txt(head, hh(from) + " – " + hh(to), 12, C.muted, true);
    head.addSpacer();
    txt(head, "suite", 11, C.muted);
  } else {
    txt(head, "Journée", 13, C.text, true);
    head.addSpacer();
    txt(head, data.done + "/" + data.total, 12, C.pink, true);
  }
  w.addSpacer(6);
  const px = Hc / (to - from);
  const labW = family === "small" ? 24 : 30;
  const inWin = all.filter((t) => t.e > from && t.s < to).map((t) => ({ ...t, a: Math.max(t.s, from), b: Math.min(t.e, to) }));
  if (!inWin.length) {
    // Rien à montrer : un message clair plutôt qu'une frise vide
    const jour = data.date ? new Date(data.date + "T12:00:00").toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" }) : "aujourd’hui";
    w.addSpacer();
    const m = txt(w, part && all.length ? "Rien sur ces heures-là" : all.length ? "Plus rien aujourd’hui" : "Aucune activité avec un horaire le " + jour, 14, C.muted, true);
    m.lineLimit = 3;
    if (!all.length && data.loose) { w.addSpacer(4); txt(w, data.loose + " dans le méli-mélo, sans horaire", 12, C.muted); }
    w.addSpacer();
  } else {
  const body = w.addStack();
  body.size = new Size(Wc, Hc);
  // Colonne des heures
  const hours = body.addStack();
  hours.layoutVertically();
  hours.size = new Size(labW, Hc);
  for (let h = from; h < to; h += 60) {
    const cell = hours.addStack();
    cell.size = new Size(labW, 60 * px);
    cell.layoutVertically();
    const cur = data.now >= h && data.now < h + 60;
    txt(cell, String(Math.floor(h / 60) % 24).padStart(2, "0") + "h", 9, cur ? C.pink : C.muted, true);
    cell.addSpacer();
  }
  // Colonne des activités : regroupées quand elles se chevauchent (côte à côte)
  const lane = body.addStack();
  lane.layoutVertically();
  lane.size = new Size(Wc - labW, Hc);
  const groups = [];
  for (const t of inWin) {
    const g = groups[groups.length - 1];
    if (g && t.a < g.b) { g.items.push(t); g.b = Math.max(g.b, t.b); } else groups.push({ a: t.a, b: t.b, items: [t] });
  }
  // Le rail vertical de la Journée : une ligne fine, et pour chaque activité une pastille haute
  // comme sa durée, avec son nom et ses horaires à droite (comme dans l'app)
  const PW = family === "small" ? 10 : 14;
  const rail = (stack, h, color) => {
    if (h <= 0) return;
    const r = stack.addStack();
    r.size = new Size(0, h);
    r.addSpacer((PW - 2) / 2);
    const l = r.addStack();
    l.size = new Size(2, h);
    l.backgroundColor = col(color || "#3A3335");
    r.addSpacer();
  };
  const nowMark = (stack) => {
    const r = stack.addStack();
    r.centerAlignContent();
    r.size = new Size(0, 8);
    const dot = r.addStack();
    dot.size = new Size(PW, 8);
    dot.cornerRadius = 4;
    dot.backgroundColor = col(C.pink);
    r.addSpacer(4);
    const l = r.addStack();
    l.size = new Size(0, 2);
    l.backgroundColor = col(C.pink);
    r.addSpacer();
  };
  const gap = (m0, m1) => {
    // Entre deux activités : le rail, et le repère rose de maintenant s'il tombe dedans
    if (m1 <= m0) return;
    if (data.now > m0 && data.now < m1) {
      rail(lane, Math.max(0, (data.now - m0) * px - 4));
      nowMark(lane);
      rail(lane, Math.max(0, (m1 - data.now) * px - 4));
    } else rail(lane, (m1 - m0) * px);
  };
  const block = (stack, t, width) => {
    const hgt = Math.max(6, (t.b - t.a) * px - 2);
    const row = stack.addStack();
    row.size = new Size(width, hgt);
    row.spacing = 7;
    const p = row.addStack();
    p.size = new Size(PW, hgt);
    p.cornerRadius = PW / 2;
    p.backgroundColor = new Color(t.color, t.done ? 0.35 : 1);
    const live = !t.done && data.now >= t.s && data.now < t.e;
    if (live) { p.borderWidth = 2; p.borderColor = col(C.pink); }
    const tx = row.addStack();
    tx.layoutVertically();
    if (hgt >= 30) tx.addSpacer(1);
    const big = hgt >= 26;
    const tt = txt(tx, t.title, big ? 12 : 10, t.done ? C.muted : C.text, true);
    tt.lineLimit = hgt >= 44 ? 2 : 1;
    if (hgt >= 26) txt(tx, (live ? "En cours · " : "") + t.start + " – " + t.end, 9, live ? C.pink : C.muted);
    tx.addSpacer();
    row.addSpacer();
    stack.addSpacer(2);
  };
  let cursor = from;
  for (const g of groups) {
    gap(cursor, g.a);
    if (g.items.length === 1) block(lane, g.items[0], Wc - labW);
    else {
      const row = lane.addStack();
      row.size = new Size(Wc - labW, (g.b - g.a) * px);
      row.spacing = 3;
      const cw = (Wc - labW - 3 * (g.items.length - 1)) / g.items.length;
      for (const t of g.items) {
        const c = row.addStack();
        c.layoutVertically();
        c.size = new Size(cw, (g.b - g.a) * px);
        if (t.a > g.a) c.addSpacer((t.a - g.a) * px);
        block(c, t, cw);
        c.addSpacer();
      }
    }
    cursor = g.b;
  }
  gap(cursor, to);
  }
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
