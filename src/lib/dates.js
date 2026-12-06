export const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
export const MOIS_COURT = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
export const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
export const JOURS_COURT = ['Dim', 'Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam'];

const pad = (n) => String(n).padStart(2, '0');

/** Date locale -> 'AAAA-MM-JJ' */
export function ymd(d) {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}
/** 'AAAA-MM-JJ' -> Date locale à minuit */
export function parseYmd(s) {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, m - 1, d);
}
export function addDays(d, n) {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
export function startOfDay(d) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
}
/** Lundi de la semaine de d */
export function mondayOf(d) {
  const x = startOfDay(d);
  x.setDate(x.getDate() - ((x.getDay() + 6) % 7));
  return x;
}
export function sameDay(a, b) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}
export function hhmm(d) {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`;
}
/** Valeur pour <input type="datetime-local"> */
export function toLocalInput(d) {
  return `${ymd(d)}T${hhmm(d)}`;
}
export function cap(s) {
  return s.charAt(0).toUpperCase() + s.slice(1);
}
/** « mardi 29 décembre » */
export function longDay(d) {
  return `${JOURS[d.getDay()]} ${d.getDate()} ${MOIS[d.getMonth()]}`;
}
/** « mar. 29 déc. » */
export function shortDay(d) {
  return `${JOURS_COURT[d.getDay()].toLowerCase()}. ${d.getDate()} ${MOIS_COURT[d.getMonth()]}`;
}
/** Cases du mois, semaines commençant le lundi (null pour les cases vides) */
export function monthCells(year, month) {
  const first = new Date(year, month, 1);
  const lead = (first.getDay() + 6) % 7;
  const count = new Date(year, month + 1, 0).getDate();
  const cells = [];
  for (let i = 0; i < lead; i++) cells.push(null);
  for (let d = 1; d <= count; d++) cells.push(new Date(year, month, d));
  while (cells.length % 7) cells.push(null);
  return cells;
}
/** Nombre de jours entiers entre aujourd'hui et d */
export function daysUntil(d, now = new Date()) {
  return Math.round((startOfDay(d) - startOfDay(now)) / 86400000);
}
export function greeting(now = new Date()) {
  const h = now.getHours();
  if (h < 5 || h >= 18) return 'Bonsoir';
  if (h < 12) return 'Bonjour';
  return 'Bon après-midi';
}
