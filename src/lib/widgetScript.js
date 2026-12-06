// Script Scriptable (https://scriptable.app) généré pour l'utilisateur, avec son lien secret de widget.
export function buildWidgetScript(api, app) {
  return `// Ratio — widget pour Scriptable
// Paramètre du widget (appui long sur le widget > Modifier le widget > Parameter) :
//   agenda  ·  rebours  ·  courses  ·  liste:Nom  ·  calendrier:Nom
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
  const r = new Request(API + "&type=" + encodeURIComponent(type) + (nom ? "&nom=" + encodeURIComponent(nom) : ""));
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
  if (!data.items.length) txt(w, "Rien de prévu", 13, C.muted);
  let lastDay = null;
  let shown = 0;
  for (const it of data.items) {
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
