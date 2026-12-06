// Données d'exemple pour le mode démo (dates relatives à aujourd'hui).
import { ymd, addDays, startOfDay } from './dates.js';

export function demoData() {
  const t0 = startOfDay(new Date());
  const d = (n) => ymd(addDays(t0, n));
  const at = (n, h, m = 0) => { const x = addDays(t0, n); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const id = (s) => `00000000-0000-4000-8000-${s.padStart(12, '0')}`;
  const now = new Date().toISOString();

  const categories = [
    { id: id('c1'), name: 'Voyage', color: '#FCCCDC', position: 0, created_at: now },
    { id: id('c2'), name: 'Perso', color: '#E4DDD3', position: 1, created_at: now },
    { id: id('c3'), name: 'Travail', color: '#702F3B', position: 2, created_at: now },
    { id: id('c4'), name: 'Santé', color: '#8DB051', position: 3, created_at: now },
    { id: id('c5'), name: 'Famille', color: '#C76B86', position: 4, created_at: now },
  ];
  const calendars = [
    { id: id('k1'), name: 'Planning boulot', color: '#5E7D35', url: 'https://exemple.com/planning.ics', visible: true, widget: true, last_synced_at: now, last_error: null, created_at: now },
  ];
  const ev = (o) => ({ id: id('e' + Math.random().toString(16).slice(2, 10)), calendar_id: null, category_id: null, all_day: false, starts_at: null, ends_at: null, start_date: null, end_date: null, location: null, notes: null, reminder_minutes: null, countdown: false, transport_mode: null, from_label: null, from_lat: null, from_lon: null, to_label: null, to_lat: null, to_lon: null, external_uid: null, created_at: now, ...o });
  const events = [
    ev({ title: 'Dîner chez Léa', category_id: id('c2'), starts_at: at(0, 19, 30), ends_at: at(0, 22), reminder_minutes: 60 }),
    ev({ title: 'Formation', category_id: id('c3'), all_day: true, start_date: d(2), end_date: d(4) }),
    ev({ title: 'Déjeuner équipe', category_id: id('c3'), starts_at: at(3, 12, 30), ends_at: at(3, 14), location: 'Bistrot du coin' }),
    ev({ title: 'Yoga', category_id: id('c4'), starts_at: at(1, 18), ends_at: at(1, 19), reminder_minutes: 30 }),
    ev({ title: 'Anniversaire de Maman', category_id: id('c5'), all_day: true, start_date: d(9), end_date: d(9) }),
    ev({ title: 'Vacances', category_id: id('c2'), all_day: true, start_date: d(12), end_date: d(26) }),
    ev({ title: 'Lisbonne', category_id: id('c1'), all_day: true, start_date: d(22), end_date: d(27), countdown: true }),
    ev({ title: 'Vol pour Lisbonne', category_id: id('c1'), starts_at: at(22, 7, 45), ends_at: at(22, 10, 20), reminder_minutes: 180, transport_mode: 'avion', from_label: 'Paris-Orly (ORY)', from_lat: 48.7262, from_lon: 2.3652, to_label: 'Lisbonne (LIS)', to_lat: 38.7742, to_lon: -9.1342 }),
    ev({ title: 'Journée', calendar_id: id('k1'), starts_at: at(1, 9), ends_at: at(1, 17), external_uid: 'demo-1' }),
    ev({ title: 'Inventaire', calendar_id: id('k1'), starts_at: at(10, 8), ends_at: at(10, 14), external_uid: 'demo-2' }),
  ];
  const lists = [
    { id: id('l1'), name: 'Semaine', kind: 'courses', color: '#8DB051', position: 0, created_at: now },
    { id: id('l2'), name: 'Maison', kind: 'todo', color: '#702F3B', position: 1, created_at: now },
    { id: id('l3'), name: 'Cadeaux de Noël', kind: 'achats', color: '#E4DDD3', position: 2, created_at: now },
    { id: id('l4'), name: 'Karaoké', kind: 'chansons', color: '#FCCCDC', position: 3, created_at: now },
  ];
  let p = 0;
  const it = (list, text, o = {}) => ({ id: id('i' + (++p)), list_id: id(list), text, detail: null, section: null, done: false, position: p, created_at: now, ...o });
  const list_items = [
    it('l1', 'Lait', { detail: '×2', section: 'Frais' }),
    it('l1', 'Œufs', { detail: '×6', section: 'Frais' }),
    it('l1', 'Potimarron', { section: 'Fruits et légumes' }),
    it('l1', 'Clémentines', { section: 'Fruits et légumes', done: true }),
    it('l1', 'Pâtes', { section: 'Épicerie' }),
    it('l2', 'Réserver l’hôtel à Lisbonne'),
    it('l2', 'Appeler le plombier'),
    it('l2', 'Trier les papiers', { done: true }),
    it('l3', 'Livre pour Sam', { detail: '25 €' }),
    it('l3', 'Écharpe pour Maman', { detail: '40 €' }),
    it('l4', 'Chanson n° 1', { detail: 'Artiste' }),
  ];
  return { categories, calendars, events, lists, list_items, profile: { id: 'demo', ical_token: null, widget_token: null } };
}
