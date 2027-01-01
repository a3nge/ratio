// Ratio — feuille « Créer » : une phrase suffit (« Dîner chez Paul samedi 20h »), Ratio propose quoi en faire ;
// sinon, l'action de la page affichée, puis les raccourcis de création de chaque rubrique.
import { useEffect, useRef, useState } from 'react';
import Sheet from './Sheet.jsx';
import GlassIcon from './GlassIcon.jsx';
import { Icon } from './ui.jsx';
import { useStore, insert, getState, toast } from '../lib/store.js';
import { go } from '../lib/router.js';
import { ymd, addDays, MOIS_COURT } from '../lib/dates.js';
import { haptic } from '../lib/haptics.js';

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const J3 = ['dim.', 'lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.'];
const MOIS = ['janvier', 'fevrier', 'mars', 'avril', 'mai', 'juin', 'juillet', 'aout', 'septembre', 'octobre', 'novembre', 'decembre'];
const pad = (n) => String(n).padStart(2, '0');
const fold = (s) => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

/** Lit une date et une heure dans une phrase en français ; rend aussi le titre sans elles */
export function parseQuick(text, now = new Date()) {
  let rest = ` ${text} `;
  let date = null, time = null;
  const f = () => fold(rest);
  const cut = (re) => { const m = f().match(re); if (!m) return null; rest = rest.slice(0, m.index) + ' ' + rest.slice(m.index + m[0].length); return m; };
  // Heure : 20h, 20 h 30, 20:30, à midi, ce soir
  let m = cut(/\s(?:a\s|vers\s)?(\d{1,2})\s?(?:h|:)\s?(\d{2})?(?=\s)/);
  if (m && Number(m[1]) < 24) time = `${pad(Number(m[1]))}:${pad(Number(m[2] || 0))}`;
  if (!time && cut(/\s(?:a\s)?midi(?=\s)/)) time = '12:00';
  if (cut(/\sce soir(?=\s)/)) { date = ymd(now); if (!time) time = '20:00'; }
  // Jour
  if (!date && cut(/\sapres-demain(?=\s)/)) date = ymd(addDays(now, 2));
  if (!date && cut(/\sdemain(?=\s)/)) date = ymd(addDays(now, 1));
  if (!date && cut(/\saujourd'?hui(?=\s)/)) date = ymd(now);
  if (!date) {
    m = cut(/\s(?:le\s|ce\s)?(lundi|mardi|mercredi|jeudi|vendredi|samedi|dimanche)(?:\sprochain)?(?=\s)/);
    if (m) { const k = JOURS.indexOf(m[1]); let d = (k - now.getDay() + 7) % 7; if (d === 0 && /prochain/.test(m[0])) d = 7; date = ymd(addDays(now, d)); }
  }
  if (!date) {
    m = cut(/\s(?:le\s)?(\d{1,2})(?:er)?\s(janvier|fevrier|mars|avril|mai|juin|juillet|aout|septembre|octobre|novembre|decembre)(?=\s)/);
    if (m) { let y = now.getFullYear(); const d = new Date(y, MOIS.indexOf(m[2]), Number(m[1])); if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(y + 1); date = ymd(d); }
  }
  if (!date) {
    m = cut(/\s(?:le\s)?(\d{1,2})\/(\d{1,2})(?=\s)/);
    if (m) { const d = new Date(now.getFullYear(), Number(m[2]) - 1, Number(m[1])); if (d < new Date(now.getFullYear(), now.getMonth(), now.getDate())) d.setFullYear(d.getFullYear() + 1); date = ymd(d); }
  }
  if (time && !date) date = ymd(now);
  const title = rest.replace(/\s+(a|à|le|ce|vers)\s*$/i, ' ').replace(/\s+/g, ' ').trim();
  return { title: title ? title[0].toUpperCase() + title.slice(1) : '', date, time };
}
const whenText = (date, time) => {
  const d = new Date(date + 'T12:00:00'); const t = ymd(new Date());
  const day = date === t ? 'aujourd’hui' : date === ymd(addDays(new Date(), 1)) ? 'demain' : `${J3[d.getDay()]} ${d.getDate()} ${MOIS_COURT[d.getMonth()]}`;
  return time ? `${day}, ${time}` : day;
};

const CHOICES = [
  { id: 'evenement', label: 'Événement', kind: 'agenda' },
  { id: 'tache', label: 'Tâche', kind: 'taches' },
  { id: 'courses', label: 'Courses', kind: 'courses' },
  { id: 'activite', label: 'Activité', kind: 'journee' },
  { id: 'repas', label: 'Repas', kind: 'menus' },
  { id: 'voyage', label: 'Voyage', kind: 'voyages' },
];

export default function Creer() {
  const [open, setOpen] = useState(false);
  const [text, setText] = useState('');
  const [here, setHere] = useState(null);
  const inputRef = useRef(null);
  const lists = useStore((s) => s.lists);
  useEffect(() => {
    const on = () => {
      // Action principale de la page affichée (ex. « Voyage », « Activité ») : proposée en premier
      const fab = document.querySelector('.screen .q-fab, .screen .q-addbar');
      setHere(fab ? { label: (fab.classList.contains('q-addbar') ? fab.firstElementChild?.textContent || '' : fab.textContent).trim().replace(/…$/, ''), el: fab } : null);
      setText(''); setOpen(true);
    };
    window.addEventListener('ratio:creer', on);
    return () => window.removeEventListener('ratio:creer', on);
  }, []);
  if (!open) return null;
  const close = () => setOpen(false);
  const p = parseQuick(text);
  const listOf = (kind) => lists.find((l) => l.kind === kind && !l.archived);
  async function addTo(kind, label) {
    const l = listOf(kind);
    if (!l) { close(); go('/listes?type=' + kind); return; }
    const all = getState().list_items.filter((i) => i.list_id === l.id);
    await insert('list_items', { list_id: l.id, text: (p.title || text).trim(), done: false, position: Math.max(0, ...all.map((i) => i.position)) + 1, due_date: kind === 'todo' && p.date ? p.date : null });
    haptic('success'); toast(`Ajouté à « ${l.name} ».`); close();
  }
  function event() {
    const q = new URLSearchParams();
    if (p.date) q.set('jour', p.date);
    if (p.time) q.set('heure', p.time);
    if (p.title || text.trim()) q.set('titre', p.title || text.trim());
    close(); go('/evenement/nouveau' + (q.toString() ? '?' + q : ''));
  }
  function pick(id) {
    const t = text.trim();
    if (id === 'evenement') return event();
    if (id === 'tache' && t) return addTo('todo');
    if (id === 'courses' && t) return addTo('courses');
    close();
    if (id === 'tache') go('/listes?type=todo');
    else if (id === 'courses') go('/listes?type=courses');
    else if (id === 'activite') go('/journee' + (p.date ? '?jour=' + p.date : ''));
    else if (id === 'repas') go('/menus');
    else if (id === 'voyage') go('/voyages');
  }
  const t = text.trim();
  const suggest = t && (p.date || p.time)
    ? { kind: 'agenda', title: `Événement · ${whenText(p.date, p.time)}`, sub: `« ${p.title || t} »${p.time ? ' · 1 h' : ''}`, run: event }
    : t ? { kind: 'taches', title: `Tâche · « ${t} »`, sub: listOf('todo') ? `dans ${listOf('todo').name}` : 'dans une nouvelle liste', run: () => addTo('todo') } : null;
  const d = p.date ? new Date(p.date + 'T12:00:00') : new Date();
  return (
    <Sheet title="Créer" onClose={close}>
      <div className="cr">
        <div className="cr-head"><b>Créer</b><button type="button" className="icon-btn" aria-label="Fermer" onClick={close}><Icon name="close" size={18} /></button></div>
        <label className="cr-input">
          <input ref={inputRef} autoFocus value={text} onChange={(e) => setText(e.target.value)} placeholder="Écris-le comme tu le dirais…" aria-label="Ce que tu veux ajouter"
            enterKeyHint="go" onKeyDown={(e) => { if (e.key === 'Enter' && suggest) { e.preventDefault(); suggest.run(); } }} />
        </label>
        {suggest && (
          <button type="button" className="cr-suggest" onClick={suggest.run}>
            <GlassIcon kind={suggest.kind} size={44} date={d} />
            <span className="grow"><b>{suggest.title}</b><span>{suggest.sub}</span></span>
            <span className="cr-go">Ajouter</span>
          </button>
        )}
        {!t && here && (
          <button type="button" className="cr-suggest" onClick={() => { close(); setTimeout(() => here.el.click(), 50); }}>
            <span className="cr-here-ico" aria-hidden="true"><Icon name="plus" size={20} stroke={2.6} /></span>
            <span className="grow"><b>{here.label}</b><span>Sur cette page</span></span>
            <span className="cr-go">Créer</span>
          </button>
        )}
        <span className="caps">{t ? 'Ou en faire…' : 'Ou choisis'}</span>
        <div className="cr-grid">
          {CHOICES.map((c) => (
            <button key={c.id} type="button" className="cr-opt" onClick={() => pick(c.id)}>
              <GlassIcon kind={c.kind} size={44} date={d} />{c.label}
            </button>
          ))}
        </div>
      </div>
    </Sheet>
  );
}
