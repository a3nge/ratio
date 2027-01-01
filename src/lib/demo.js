// Données d'exemple pour le mode démo (dates relatives à aujourd'hui).
import { ymd, addDays, startOfDay, mondayOf } from './dates.js';

export function demoData() {
  const t0 = startOfDay(new Date());
  const d = (n) => ymd(addDays(t0, n));
  const at = (n, h, m = 0) => { const x = addDays(t0, n); x.setHours(h, m, 0, 0); return x.toISOString(); };
  const id = (s) => `00000000-0000-4000-8000-${s.padStart(12, '0')}`;
  const now = new Date().toISOString();

  const categories = [
    { id: id('c2'), name: 'Perso', color: '#E4DDD3', position: 0, created_at: now },
    { id: id('c6'), name: 'Rendez-vous', color: '#FCCCDC', position: 1, created_at: now },
    { id: id('c3'), name: 'Travail', color: '#702F3B', position: 2, created_at: now },
    { id: id('c3a'), name: 'Réunions', color: '#A24A5B', parent_id: id('c3'), position: 0, created_at: now },
    { id: id('c3b'), name: 'Déplacements', color: '#4A1F28', parent_id: id('c3'), position: 1, created_at: now },
    { id: id('c2a'), name: 'Sport', color: '#C3D7A0', parent_id: id('c2'), position: 0, created_at: now },
    { id: id('c2b'), name: 'Amis', color: '#F3EEE8', parent_id: id('c2'), position: 1, created_at: now },
  ];
  const calendars = [
    { id: id('k1'), name: 'Planning boulot', color: '#5E7D35', url: 'https://exemple.com/planning.ics', visible: true, widget: true, last_synced_at: now, last_error: null, created_at: now },
  ];
  const ev = (o) => ({ id: id('e' + Math.random().toString(16).slice(2, 10)), calendar_id: null, trip_id: null, category_id: null, all_day: false, starts_at: null, ends_at: null, start_date: null, end_date: null, location: null, notes: null, reminder_minutes: null, countdown: false, transport_mode: null, from_label: null, from_lat: null, from_lon: null, to_label: null, to_lat: null, to_lon: null, external_uid: null, created_at: now, ...o });
  const events = [
    ev({ title: 'Dîner chez Léa', category_id: id('c2b'), starts_at: at(0, 19, 30), ends_at: at(0, 22), reminder_minutes: 60, location: 'Rue Oberkampf, Paris', location_lat: 48.8656, location_lon: 2.3780 }),
    ev({ title: 'Formation', category_id: id('c3'), all_day: true, start_date: d(2), end_date: d(4) }),
    ev({ title: 'Déjeuner équipe', category_id: id('c3a'), starts_at: at(3, 12, 30), ends_at: at(3, 14), location: 'Bistrot du coin' }),
    ev({ title: 'Yoga', category_id: id('c2a'), starts_at: at(1, 18), ends_at: at(1, 19), reminder_minutes: 30 }),
    ev({ title: 'Anniversaire de Maman', category_id: id('c2'), all_day: true, start_date: d(9), end_date: d(9) }),
    ev({ title: 'Vacances', category_id: id('c2'), all_day: true, start_date: d(12), end_date: d(26) }),
    ev({ title: 'Lisbonne', category_id: null, all_day: true, start_date: d(22), end_date: d(27), countdown: true, trip_id: id('t1'), external_uid: 'trip:' + id('t1') }),
    ev({ title: 'Vol pour Lisbonne', category_id: id('c2'), trip_id: id('t1'), starts_at: at(22, 5, 30), ends_at: at(22, 11), depart_at: at(22, 7, 45), arrive_at: at(22, 10, 20), reminder_minutes: 180, transport_mode: 'avion', from_label: 'Paris-Orly (ORY)', from_lat: 48.7262, from_lon: 2.3652, to_label: 'Lisbonne (LIS)', to_lat: 38.7742, to_lon: -9.1342 }),
    ev({ title: 'Week-end à Annecy', category_id: id('c2'), all_day: true, start_date: d(5), end_date: d(6), transport_mode: 'train', depart_at: at(5, 8, 12), arrive_at: at(5, 12, 5),
      from_label: 'Paris Gare de Lyon', from_lat: 48.8443, from_lon: 2.3743, to_label: 'Talloires, Annecy', to_lat: 45.8406, to_lon: 6.2125,
      legs: [
        { id: 'a1', direction: 'aller', mode: 'train', line: '', depart_at: at(5, 8, 12), arrive_at: at(5, 11, 50), from: { label: 'Paris Gare de Lyon', lat: 48.8443, lon: 2.3743 }, to: { label: 'Gare d’Annecy', lat: 45.9020, lon: 6.1220 } },
        { id: 'a2', direction: 'aller', mode: 'bus', line: 'Ligne 62', depart_at: at(5, 12, 5), arrive_at: at(5, 12, 40), from: { label: 'Gare d’Annecy', lat: 45.9020, lon: 6.1220 }, to: { label: 'Talloires, Annecy', lat: 45.8406, lon: 6.2125 } },
        { id: 'r1', direction: 'retour', mode: 'voiture', line: '', depart_at: at(6, 16), arrive_at: at(6, 16, 40), from: { label: 'Talloires, Annecy', lat: 45.8406, lon: 6.2125 }, to: { label: 'Aéroport de Genève (GVA)', lat: 46.2381, lon: 6.1090 } },
        { id: 'r2', direction: 'retour', mode: 'avion', line: '', depart_at: at(6, 18, 5), arrive_at: at(6, 19, 15), from: { label: 'Aéroport de Genève (GVA)', lat: 46.2381, lon: 6.1090 }, to: { label: 'Paris-Orly (ORY)', lat: 48.7262, lon: 2.3652 } },
      ] }),
    ev({ title: 'Check-in hôtel, Alfama', category_id: null, trip_id: id('t1'), starts_at: at(22, 14), ends_at: at(22, 15) }),
    ev({ title: 'Coucher de soleil au miradouro', category_id: null, trip_id: id('t1'), starts_at: at(22, 18), ends_at: at(22, 19, 30), location: 'Miradouro da Graça' }),
    ev({ title: 'Visite guidée de Belém', category_id: null, trip_id: id('t1'), starts_at: at(24, 10), ends_at: at(24, 12, 30) }),
    ev({ title: 'Journée', calendar_id: id('k1'), starts_at: at(1, 9), ends_at: at(1, 17), external_uid: 'demo-1' }),
    ev({ title: 'Inventaire', calendar_id: id('k1'), starts_at: at(10, 8), ends_at: at(10, 14), external_uid: 'demo-2' }),
  ];
  const lists = [
    { id: id('l1'), name: 'Semaine', kind: 'courses', color: '#8DB051', position: 0, folder_id: id('fo1'), created_at: now },
    { id: id('l2'), name: 'Maison', kind: 'todo', color: '#702F3B', position: 1, created_at: now },
    { id: id('l3'), name: 'Cadeaux de Noël', kind: 'achats', color: '#E4DDD3', position: 2, created_at: now },
    { id: id('l4'), name: 'Karaoké', kind: 'chansons', color: '#FCCCDC', position: 3, created_at: now },
    { id: id('l5'), name: 'Avant 30 ans', kind: 'autre', type_ref: 'bucket', group_by: 'field:categorie', color: '#E8C9A0', position: 4, created_at: now },
    { id: id('l6'), name: 'Recettes du dimanche', kind: 'autre', type_ref: 'recettes', color: '#E07A4F', position: 5, created_at: now },
  ];
  const list_tags = [
    { id: id('tg1'), name: 'urgent', color: '#FF8C9A', position: 0, created_at: now },
    { id: id('tg2'), name: 'week-end', color: '#7EC4EE', position: 1, created_at: now },
    { id: id('tg3'), name: 'végé', color: '#9BD46A', position: 2, created_at: now },
    { id: id('tg4'), name: 'apéro', color: '#E8C26B', position: 3, created_at: now },
  ];
  let p = 0;
  const it = (list, text, o = {}) => ({ id: id('i' + (++p)), list_id: id(list), text, detail: null, section: null, done: false, position: p, created_at: now, ...o });
  const list_items = [
    it('l1', 'Lait', { detail: '×2', section: 'Frais' }),
    it('l1', 'Œufs', { detail: '×6', section: 'Frais' }),
    it('l1', 'Potimarron', { section: 'Fruits et légumes' }),
    it('l1', 'Clémentines', { section: 'Fruits et légumes', done: true }),
    it('l1', 'Pâtes', { section: 'Épicerie' }),
    it('l2', 'Réserver l’hôtel à Lisbonne', { duration_minutes: 30, due_date: d(-1) }),
    it('l2', 'Appeler le plombier pour la fuite sous l’évier de la cuisine', { detail: 'Demander un devis avant d’accepter l’intervention, et vérifier si l’assurance habitation couvre les dégâts', duration_minutes: 15, due_date: d(0), link: 'mailto:contact@plomberie-exemple.fr' }),
    it('l2', 'Monter l’étagère du salon', { id: id('shelf'), due_date: d(5), ordered: true }),
    it('l2', 'Déballer et vérifier les pièces', { parent_id: id('shelf'), duration_minutes: 15, done: true }),
    it('l2', 'Assembler le cadre', { parent_id: id('shelf'), duration_minutes: 45 }),
    it('l2', 'Fixer au mur', { parent_id: id('shelf'), duration_minutes: 30, detail: 'Chevilles Molly, perceuse' }),
    it('l2', 'Trier les papiers', { done: true, duration_minutes: 60 }),
    it('l3', 'Livre pour Sam', { detail: '25 €', link: 'https://www.placedeslibraires.fr/' }),
    it('l3', 'Écharpe pour Maman', { detail: '40 €' }),
    it('l4', 'Chanson n° 1', { detail: 'Artiste' }),
    it('l5', 'Voir les aurores boréales', { status: 'planifie', fields: { categorie: 'voyage', lieu: 'Norvège', avec: 'Leeam' } }),
    it('l5', 'Road trip en Islande', { fields: { categorie: 'voyage', lieu: 'Islande' } }),
    it('l5', 'Kyoto en automne', { status: 'fait', done: true, fields: { categorie: 'voyage', lieu: 'Japon', note: 5, 'fait-le': d(-200) } }),
    it('l5', 'Voir 2001 au cinéma', { fields: { categorie: 'film' }, tags: ['week-end'] }),
    it('l5', 'Saut en parachute', { fields: { categorie: 'experience' } }),
    it('l6', 'Curry de lentilles', { tags: ['végé'], fields: { temps: 35, portions: 4, note: 4, ingredients: 'Lentilles corail · 250 g\nLait de coco · 40 cl\nPâte de curry · 2 c. à s.\nOignon', etapes: '1. Faire revenir l’oignon et la pâte de curry.\n2. Ajouter les lentilles, le lait de coco et 50 cl d’eau.\n3. Laisser mijoter 20 min.' } }),
    it('l6', 'Tarte tatin', { tags: ['week-end'], fields: { temps: 70, portions: 6, note: 5 } }),
  ];
  list_items.find((x) => x.text === 'Réserver l’hôtel à Lisbonne').tags = ['urgent'];
  const meal = (n, slot, title, tags, ingredients = '') => ({ id: id('m' + n + slot), date: d(n), slot, title, tags, ingredients, notes: null, created_at: now });
  const meals = [
    { ...meal(0, 'midi', 'Bowl quinoa, légumes rôtis', 'Végé · 25 min', 'Courgette'), items: [{ n: 'Quinoa' }, { n: 'Légumes rôtis' }, { n: 'Pois chiches' }] },
    { ...meal(0, 'diner', 'Spaghetti · Nuggets · Haricots verts', null), items: [{ n: 'Spaghetti', p: 'Pâtes' }, { n: 'Nuggets', p: 'Poulet' }, { n: 'Haricots verts' }] },
    meal(1, 'midi', 'Salade de lentilles et feta', 'Végé · 15 min', 'Lentilles\nFeta\nÉchalote'),
    meal(1, 'diner', 'Soupe de potimarron', 'Végé · 40 min', 'Potimarron\nCrème fraîche\nOignon'),
    meal(2, 'diner', 'Curry de pois chiches', '30 min', 'Pois chiches\nLait de coco\nCurry\nRiz'),
    meal(3, 'midi', 'Déjeuner d’équipe', 'Dehors'),
    meal(3, 'diner', 'Omelette aux champignons', '15 min', 'Œufs\nChampignons'),
    // Menus de la semaine, sans jour
    { id: id('mp1'), date: ymd(mondayOf(t0)), slot: 'semaine', title: 'Gratin dauphinois', tags: '1 h', ingredients: 'Pommes de terre\nCrème\nAil', notes: null, created_at: now },
    { id: id('mp2'), date: ymd(mondayOf(t0)), slot: 'semaine', title: 'Tacos maison', tags: 'À deux', ingredients: 'Tortillas\nAvocat\nHaricots rouges', notes: null, created_at: now },
    { id: id('mp3'), date: ymd(mondayOf(t0)), slot: 'semaine', title: 'Risotto aux champignons', tags: '35 min', ingredients: 'Riz arborio\nChampignons\nParmesan', notes: null, created_at: now },
    { id: id('mp4'), date: ymd(mondayOf(t0)), slot: 'semaine', title: 'Poke bowl', tags: 'Frais', ingredients: 'Saumon\nRiz\nMangue', notes: null, created_at: now },
    meal(4, 'diner', 'Pizza maison', '1 h', 'Pâte à pizza\nMozzarella\nTomates'),
  ];
  const t1 = id('t1');
  const trip_items = [
    { id: id('ti1'), trip_id: t1, kind: 'visite', title: 'Tour de Belém', status: 'idee', day: null, moment: null, time: null, place: 'Tour de Belém, Lisbonne', place_lat: 38.6916, place_lon: -9.216, amount: 10, category: 'activites', paid: false, note: null, position: 1, created_at: now },
    { id: id('ti2'), trip_id: t1, kind: 'activite', title: 'Coucher de soleil au Miradouro', status: 'idee', day: null, moment: 'soir', time: null, place: 'Miradouro da Senhora do Monte', place_lat: 38.7192, place_lon: -9.1326, amount: null, category: 'activites', paid: false, note: null, position: 2, created_at: now },
    { id: id('ti3'), trip_id: t1, kind: 'depense', title: 'Courses pour l’appartement', status: 'prevu', day: d(22), moment: 'apres_midi', time: null, place: 'Pingo Doce, Alfama', place_lat: 38.7125, place_lon: -9.1289, amount: 45, category: 'repas', paid: false, note: null, position: 3, created_at: now },
    { id: id('ti4'), trip_id: t1, kind: 'repas', title: 'Pastéis de Belém', status: 'idee', day: d(24), moment: 'matin', time: null, place: 'Pastéis de Belém', place_lat: 38.6975, place_lon: -9.2032, amount: 8, category: 'repas', paid: false, note: null, position: 4, created_at: now },
  ];
  const trips = [{ id: t1, name: 'Lisbonne', destination: 'Lisbonne, Portugal', destination_lat: 38.7223, destination_lon: -9.1393, start_date: d(22), end_date: d(27), budget: 1200, color: '#FCCCDC', notes: null, created_at: now }];
  const bookings = [
    { id: id('b1'), trip_id: t1, kind: 'transport', title: 'Paris → Lisbonne', date: d(22), time: '05:40', details: 'Bagage cabine', reference: 'ABC123', status: 'confirme', deadline: null, amount: 105, paid: true, created_at: now,
      legs: [
        { id: 'x1', direction: 'aller', mode: 'bus', line: 'Orlybus', depart_at: at(22, 5, 40), arrive_at: at(22, 6, 15), from: { label: 'Denfert-Rochereau, Paris', lat: 48.8338, lon: 2.3324 }, to: { label: 'Paris-Orly (ORY)', lat: 48.7262, lon: 2.3652 } },
        { id: 'x2', direction: 'aller', mode: 'avion', line: '', depart_at: at(22, 7, 45), arrive_at: at(22, 10, 20), from: { label: 'Paris-Orly (ORY)', lat: 48.7262, lon: 2.3652 }, to: { label: 'Lisbonne (LIS)', lat: 38.7742, lon: -9.1342 } },
        { id: 'x3', direction: 'aller', mode: 'bus', line: 'Aerobus 1', depart_at: at(22, 10, 50), arrive_at: at(22, 11, 30), from: { label: 'Lisbonne (LIS)', lat: 38.7742, lon: -9.1342 }, to: { label: 'Alfama, Lisbonne', lat: 38.7118, lon: -9.1301 } },
      ] },
    { id: id('b2'), trip_id: t1, kind: 'hebergement', title: 'Hôtel, Alfama', address: 'Rua de São Miguel 20, 1100-544 Lisboa', address_lat: 38.7116, address_lon: -9.1295, date: d(22), time: '14:00', details: '5 nuits · annulation gratuite 7 jours avant', reference: 'H-88412', status: 'confirme', deadline: null, amount: 380, paid: true, created_at: now },
    { id: id('b3'), trip_id: t1, kind: 'vol', title: 'Vol retour · LIS → ORY', date: d(27), time: null, details: 'Horaire à choisir', reference: null, status: 'a_reserver', deadline: d(4), amount: 105, paid: false, created_at: now },
    { id: id('b4'), trip_id: t1, kind: 'activite', title: 'Visite guidée de Belém', date: d(24), time: '10:00', details: '2 billets', reference: null, status: 'a_reserver', deadline: null, amount: 60, paid: false, created_at: now },
  ];
  const expenses = [
    { id: id('x1'), trip_id: t1, label: 'Repas (estimation)', category: 'repas', amount: 250, paid: false, created_at: now },
    { id: id('x2'), trip_id: t1, label: 'Navigo Lisboa (transports)', category: 'transport', amount: 40, paid: false, created_at: now },
    { id: id('x3'), trip_id: t1, label: 'Souvenirs', category: 'divers', amount: 60, paid: false, created_at: now },
  ];
  let q = 0;
  const pk = (text, section, done = false) => ({ id: id('p' + (++q)), trip_id: t1, text, section, done, position: q, created_at: now });
  const packing = [
    pk('Carte d’identité', 'Documents', true), pk('Billets d’avion', 'Documents', true),
    pk('Manteau léger', 'Vêtements'), pk('Chaussures de marche', 'Vêtements', true), pk('Parapluie pliable', 'Vêtements'),
    pk('Chargeur et batterie', 'Divers'), pk('Brosse à dents', 'Toilette'), pk('Dentifrice', 'Toilette'), pk('Crème solaire', 'Toilette'),
    { ...pk('T-shirt', 'Vêtements'), type_id: 'vetements.tshirt', qty: 4, volume: 1 }, { ...pk('Jean', 'Vêtements'), type_id: 'vetements.jean', qty: 2, volume: 3 },
    { ...pk('Pull épais', 'Vêtements'), type_id: 'vetements.pull-epais', qty: 1, volume: 4 }, { ...pk('Chaussettes (paire)', 'Vêtements'), type_id: 'vetements.chaussettes', qty: 5, volume: 0.2 },
  ];
  // Contenants : la valise cabine, avec la trousse de toilette dedans ; le sac à dos
  const box = (bid, text, color, icon, parent = null, luggage_id = null) => ({ id: id(bid), trip_id: t1, text, section: null, done: false, position: ++q, created_at: now, is_box: true, color, icon, parent_id: parent ? id(parent) : null, luggage_id: luggage_id ? id(luggage_id) : null });
  packing.push(box('bx1', 'Valise cabine bleue', '#7EC4EE', 'mdi:bag-suitcase', null, 'lg1'), box('bx2', 'Trousse de toilette', '#9FD3E8', 'mdi:toothbrush-paste', 'bx1'), box('bx3', 'Sac à dos', '#8DB051', 'mdi:bag-personal', null, 'lg3'));
  const inBox = { 'Brosse à dents': 'bx2', Dentifrice: 'bx2', 'T-shirt': 'bx1', Jean: 'bx1', 'Chaussettes (paire)': 'bx1', 'Billets d’avion': 'bx3', 'Chargeur et batterie': 'bx3' };
  packing.forEach((p) => { if (inBox[p.text]) p.parent_id = id(inBox[p.text]); });
  packing.find((p) => p.is_box && p.text === 'Trousse de toilette').volume = 3;
  // Outils d'autiste : quelques personnes (le coffre se crée à la première ouverture)
  const pat = d(-20);
  const pv = (v, src = 'dit', extra = {}) => ({ v, src, at: pat, ...extra });
  const person = (pid, name, avatar, data) => ({ id: id(pid), name, is_me: false, avatar, data, photo: null, use_photo: false, secret: null, position: 0, created_at: now, updated_at: now });
  const people = [
    person('pe1', 'Camille', { top: 'straight01', hairColor: '#3B2A20', skinColor: '#EDB98A', clothing: 'collarAndSweater', clothesColor: '#C9A2F0', eyes: 'default', eyebrows: 'defaultNatural', mouth: 'smile', facialHair: 'none', accessories: 'none' },
      { pronoms: pv('elle'), relation: pv('Ami·e'), naissance: pv('1997-02-12'), ville: pv('Lyon'), taille: pv('168', 'obs'), mbti: pv('INFJ', 'obs', { status: 'sure', hyp: [] }), ennea: pv({ type: 4, wing: 5, sub: 'sx' }, 'sup'), parler: pv('Écrire avant d’appeler ; aller droit au but'), aime: pv('Photo argentique, Miyazaki, randonnée', 'obs'), eviter: pv('Parler de son ex, les surprises en public'), sensoriel: pv('Le bruit fort la fatigue vite', 'sup'), politique: pv(['materialisme', 'progressisme', 'abolitionnisme_penal', 'ecologisme']), causes: pv(['patriarcat', 'patriarcat.transphobie', 'patriarcat.transphobie.trans_autodetermination', 'classisme', 'classisme.~.syndicalisme']), relation_note: pv(['confiance', 'naturel', 'ressource']), genre: pv('Femme'), orientation: pv('Bi') }),
    person('pe2', 'Noé', { top: 'shortCurly', hairColor: '#2C1B18', skinColor: '#AE5D29', clothing: 'shirtCrewNeck', clothesColor: '#7EC4EE', eyes: 'default', eyebrows: 'defaultNatural', mouth: 'smile', facialHair: 'none', accessories: 'round', accessoriesColor: '#262E33' },
      { pronoms: pv('il'), relation: pv('Collègue'), taille: pv('175', 'sup'), mbti: { v: '', status: 'hyp', hyp: ['INTP', 'INTJ'], src: 'sup', at: pat }, ennea: pv({ type: 5, wing: 6, sub: 'sp' }, 'sup'), politique: pv(['rationalisme', 'liberalisme', 'punitivisme'], 'sup'), genre: pv('Homme') }),
    person('pe3', 'Inès', { top: 'curly', hairColor: '#C93305', skinColor: '#FFDBB4', clothing: 'shirtScoopNeck', clothesColor: '#F29CB8', eyes: 'happy', eyebrows: 'defaultNatural', mouth: 'smile', facialHair: 'none', accessories: 'none' },
      { pronoms: pv('elle'), relation: pv('Famille'), naissance: pv('1999-01-20'), taille: pv('159'), mbti: pv('ENFP', 'dit', { status: 'sure', hyp: [] }) }),
    person('pe4', 'Sam', { top: 'shortFlat', hairColor: '#2C1B18', skinColor: '#614335', clothing: 'hoodie', clothesColor: '#8DB051', eyes: 'default', eyebrows: 'defaultNatural', mouth: 'smile', facialHair: 'beardMedium', facialHairColor: '#2C1B18', accessories: 'none' },
      { pronoms: pv('il'), relation: pv('Ami·e'), taille: pv('186', 'obs'), mbti: pv('ISTP', 'sup', { status: 'sure', hyp: [] }), ville: pv('Paris') }),
  ];
  const people_links = [
    { id: id('pl1'), a: id('pe1'), b: id('pe2'), kind: 'tension', intensity: 2, note: null, created_at: now },
    { id: id('pl2'), a: id('pe1'), b: id('pe3'), kind: 'ami', intensity: 3, note: null, created_at: now },
    { id: id('pl3'), a: id('pe2'), b: id('pe4'), kind: 'ami', intensity: 2, note: null, created_at: now },
  ];
  const luggage = [
    { id: id('lg1'), name: 'Valise cabine bleue', kind: 'cabine', length_cm: 55, width_cm: 40, height_cm: 20, color: '#7EC4EE', icon: 'mdi:bag-suitcase', position: 0, created_at: now },
    { id: id('lg2'), name: 'Grande valise rose', kind: 'grande', length_cm: 76, width_cm: 52, height_cm: 31, color: '#F29CB8', icon: 'mdi:bag-suitcase-outline', position: 1, created_at: now },
    { id: id('lg3'), name: 'Sac à dos', kind: 'sac-dos', length_cm: 48, width_cm: 30, height_cm: 18, color: '#8DB051', icon: 'mdi:bag-personal', position: 2, created_at: now },
  ];
  // Routines : produits (sans photo en démo) et deux routines
  const routine_products = [
    { id: id('rp1'), name: 'Gel nettoyant doux', brand: 'Marque A', kind: 'soin', opened_on: d(-40), expires_on: d(140), price: 12.9, created_at: now },
    { id: id('rp2'), name: 'Sérum vitamine C', brand: 'Marque B', kind: 'soin', opened_on: d(-75), expires_on: d(12), notes: 'À garder à l’abri de la lumière.', price: 32, created_at: now },
    { id: id('rp3'), name: 'Crème hydratante', brand: 'Marque A', kind: 'soin', price: 24.5, restock: true, created_at: now },
    { id: id('rp4'), name: 'Écran solaire SPF 50', brand: 'Marque C', kind: 'soin', expires_on: d(200), price: 18.9, created_at: now },
    { id: id('rp5'), name: 'Vitamine D', kind: 'medicament', notes: 'Prescrite jusqu’en mars.', created_at: now },
  ];
  const step = (sid, title, how, extra = {}) => ({ id: sid, product_id: null, title, how, wait: null, note: '', days: [], ...extra });
  const routines = [
    { id: id('ro1'), name: 'Soin du matin', kind: 'soin', color: '#FCCCDC', moment: 'matin', days: [1, 2, 3, 4, 5, 6, 7], position: 0, created_at: now, steps: [
      step('s1', 'Gel nettoyant doux', 'Masser 30 s sur peau humide', { product_id: id('rp1') }),
      step('s1b', 'Rinçage', 'À l’eau tiède, sécher en tamponnant', { simple: true }),
      step('s2', 'Sérum vitamine C', '3 gouttes, tapoter sur visage et cou', { product_id: id('rp2'), wait: 2 }),
      step('s3', 'Crème hydratante', 'Une noisette, du centre vers l’extérieur', { product_id: id('rp3') }),
      step('s4', 'Écran solaire SPF 50', 'Deux doigts de produit, 15 min avant de sortir', { product_id: id('rp4') }),
      step('s5', 'Gommage', 'Mouvements circulaires, éviter le contour des yeux', { days: [7], wait: 5 }),
    ] },
    { id: id('ro2'), name: 'Vitamine D', kind: 'medicament', color: '#8DB051', moment: 'midi', days: [1], position: 1, created_at: now, steps: [
      step('m1', 'Vitamine D', '1 ampoule, au milieu du repas', { product_id: id('rp5') }),
    ] },
  ];
  const routine_logs = [
    { id: id('rl1'), routine_id: id('ro1'), date: d(-1), done: ['s1', 's2', 's3', 's4', 's5'], created_at: now },
    { id: id('rl2'), routine_id: id('ro1'), date: d(-2), done: ['s1', 's2', 's3', 's4', 's5'], created_at: now },
    { id: id('rl3'), routine_id: id('ro1'), date: d(0), done: ['s1'], created_at: now },
  ];
  // Journée : une frise autour de l'heure actuelle (tâche en cours, tâches en parallèle à deux)
  const hm = (m) => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
  const nowM = new Date().getHours() * 60 + new Date().getMinutes();
  const base = Math.min(Math.max(Math.floor(nowM / 15) * 15, 9 * 60), 19 * 60);
  const day_people = [
    { id: id('dp1'), name: 'Moi', color: '#F29CB8', position: 0, created_at: now },
    { id: id('dp2'), name: 'Léa', color: '#7EC4EE', position: 1, created_at: now },
  ];
  const coursesList = lists.find((l) => l.kind === 'courses');
  const task = (o) => ({ id: id('dt' + Math.random().toString(16).slice(2, 9)), date: d(0), start: null, duration: 30, color: '#F29CB8', texture: 'uni', icon: null, notes: null, price: null, place: null, subtasks: [], people: [], list_id: null, event_id: null, done: false, done_at: null, position: 0, created_at: now, ...o });
  const day_tasks = [
    task({ start: hm(base - 150), duration: 20, title: 'Petit-déjeuner', color: '#F6B57A', texture: 'grain', icon: 'ph:coffee-fill', done: true }),
    task({ start: hm(base - 120), duration: 45, title: 'Ménage du salon', color: '#A99BE8', icon: 'ph:broom-fill' }),
    task({ start: hm(base - 30), duration: 90, title: 'Aller à la patinoire', color: '#6B94C8', texture: 'degrade', icon: 'ph:snowflake-fill', place: 'Patinoire Pailleron, Paris', price: 12.5,
      subtasks: [{ id: 's1', title: 'Prendre les gants', time: null, done: true, person: null }, { id: 's2', title: 'Louer les patins', time: hm(base - 20), done: false, person: null }, { id: 's3', title: 'Goûter', time: hm(base + 30), done: false, person: null }] }),
    task({ start: hm(base + 100), duration: 45, title: 'Cuisiner', color: '#E5605F', texture: 'grain', icon: 'ph:cooking-pot-fill', people: [id('dp2')], list_id: coursesList?.id || null,
      subtasks: [{ id: 'c1', title: 'Éplucher les légumes', time: null, done: false, person: id('dp1') }, { id: 'c2', title: 'Lancer la cuisson', time: hm(base + 115), done: false, person: id('dp2') }] }),
    task({ start: hm(base + 100), duration: 30, title: 'Mettre la table', color: '#F5C451', icon: 'ph:fork-knife-fill', people: [id('dp1')] }),
    task({ start: hm(base + 150), duration: 45, title: 'Dîner', color: '#F08A75', texture: 'grain', icon: 'ph:fork-knife-fill' }),
    task({ start: hm(base + 230), duration: 30, title: 'Lecture', color: '#C9A27E', texture: 'grain', icon: 'ph:book-open-fill' }),
    task({ title: 'Appeler la banque', duration: 15, color: '#8DB051', icon: 'ph:phone-fill', position: 0 }),
    task({ title: 'Yoga', duration: 30, color: '#7FD1B2', texture: 'degrade', icon: 'mdi:yoga', position: 1 }),
    task({ title: 'Repasser les chemises', duration: 20, color: '#A99BE8', icon: 'mdi:iron', position: 2 }),
    task({ date: d(1), start: '08:00', duration: 15, title: 'Se réveiller', color: '#F5C451', texture: 'degrade', icon: 'ph:sun-horizon-fill' }),
    task({ date: d(1), start: '10:00', duration: 60, title: 'Sport', color: '#5DB37E', texture: 'degrade', icon: 'ph:barbell-fill' }),
  ];
  // Ménage : un foyer à trois (toi, Leeam, et Maman sans compte)
  const H = id('h1');
  const households = [{ id: H, owner_id: 'demo', name: 'Appart Belleville', settings: { auto: true, tolerance: 5 }, created_at: now }];
  const M1 = id('hm1'), M2 = id('hm2'), M3 = id('hm3');
  const house_members = [
    { id: M1, household_id: H, user_id: 'demo', name: 'Toi', email: null, color: '#FCCCDC', prefs: [], position: 0, created_at: now },
    { id: M2, household_id: H, user_id: null, name: 'Leeam', email: null, color: '#A6C888', prefs: [], position: 1, created_at: now },
    { id: M3, household_id: H, user_id: null, name: 'Maman', email: null, color: '#E4DDD3', prefs: [], position: 2, created_at: now },
  ];
  const room = (k, name, icon, color, position) => ({ id: id('hr' + k), household_id: H, name, icon, color, position, created_at: now });
  const house_rooms = [
    room(1, 'Cuisine', 'ph:cooking-pot-fill', '#F5CF8B', 0), room(2, 'Salon', 'ph:couch-fill', '#F4A28C', 1),
    room(3, 'Salle de bain', 'ph:bathtub-fill', '#8BC2EC', 2), room(4, 'Chambre', 'ph:bed-fill', '#D2B6F1', 3),
    room(5, 'Entrée', 'ph:door-open-fill', '#F5B6D2', 4), room(6, 'Balcon', 'ph:plant-fill', '#A3C784', 5),
  ];
  const ht = (k, o) => ({ id: id('ht' + k), household_id: H, room_id: null, icon: null, color: '#8BC2EC', duration: 15, due: d(0), before_days: 0, after_days: 0, every: 1, unit: 'semaines', from_done: true, mode: 'membre', assignee: M1, rotation: [], turn: 0, next_assignee: null, position: 0, created_at: now, ...o });
  const house_tasks = [
    ht(1, { title: 'Laver le frigo', room_id: id('hr1'), icon: 'ph:snowflake-fill', color: '#F4A28C', duration: 25, due: d(-4), after_days: 1, every: 1, unit: 'mois' }),
    ht(2, { title: 'Nettoyer la douche', room_id: id('hr3'), icon: 'ph:shower-fill', color: '#8BC2EC', due: d(0), before_days: 2, after_days: 2, mode: 'tour', rotation: [M2, M1] }),
    ht(3, { title: 'Sortir les poubelles', room_id: id('hr1'), icon: 'ph:trash-fill', color: '#A3C784', duration: 5, due: d(0), every: 3, unit: 'jours', assignee: M2 }),
    ht(4, { title: 'Arroser les plantes', room_id: id('hr6'), icon: 'ph:plant-fill', color: '#F5CF8B', duration: 5, due: d(0), after_days: 1, every: 4, unit: 'jours' }),
    ht(5, { title: 'Vaisselle', room_id: id('hr1'), icon: 'ph:fork-knife-fill', color: '#F0B921', duration: 15, due: d(1), every: 2, unit: 'jours', assignee: M2 }),
    ht(6, { title: 'Lessive', room_id: id('hr4'), icon: 'ph:t-shirt-fill', color: '#F1E6D4', duration: 20, due: d(2), before_days: 1, after_days: 1 }),
    ht(7, { title: 'Passer l’aspirateur', room_id: null, icon: 'ph:broom-fill', color: '#E16EA4', duration: 20, due: d(3), before_days: 1, after_days: 2, mode: 'libre' }),
    ht(8, { title: 'Vitres', room_id: id('hr2'), icon: 'ph:sparkle-fill', color: '#89A6C2', duration: 30, due: d(4), before_days: 3, after_days: 3, every: 1, unit: 'mois', assignee: M2 }),
    ht(9, { title: 'Changer les serviettes', room_id: id('hr3'), icon: 'ph:drop-fill', color: '#D2B899', duration: 10, due: d(4), before_days: 1, after_days: 1 }),
    ht(10, { title: 'Changer les draps', room_id: id('hr4'), icon: 'ph:bed-fill', color: '#D2B6F1', duration: 30, due: d(14), before_days: 2, after_days: 2, every: 2, assignee: M1 }),
    ht(11, { title: 'Serpillière de l’entrée', room_id: id('hr5'), icon: 'ph:broom-fill', color: '#F5B6D2', duration: 15, due: d(5), before_days: 1, after_days: 2, assignee: M3 }),
  ];
  const house_done = [
    { id: id('hd1'), household_id: H, task_id: id('ht10'), member_id: M1, assigned: M1, due: d(0), minutes: 30, done_at: at(0, 10), created_at: now },
    { id: id('hd2'), household_id: H, task_id: id('ht2'), member_id: M1, assigned: M1, due: d(-7), minutes: 15, done_at: at(-7, 18), created_at: now },
  ];
  const house_swaps = [
    { id: id('hs1'), household_id: H, helper: M2, debtor: M1, minutes: 20, items: [{ task_id: id('ht5'), title: 'Vaisselle', due: d(1), minutes: 15 }], remaining: 5, done_id: null, created_at: at(-1, 20) },
  ];
  house_tasks.find((t) => t.id === id('ht5')).next_assignee = M1;
  const hp = (k, o) => ({ id: id('hp' + k), household_id: H, brand: null, props: [], icon: null, color: '#8BC2EC', created_at: now, ...o });
  const house_products = [
    hp(1, { brand: 'Briochin', name: 'Savon noir', scent: 'Huile de lin', props: ['Écologique', 'Bien rincer'], icon: 'ph:drop-fill', color: '#402F24' }),
    hp(2, { brand: 'La Croix', name: 'Javel', scent: 'Chlore', props: ['Toxique', 'Porter des gants', 'Ne pas mélanger avec un autre produit'], icon: 'ph:warning-fill', color: '#89A6C2' }),
    hp(3, { brand: 'Harpic', name: 'Anticalcaire', scent: 'Citron', props: ['Irritant', 'Aérer la pièce'], icon: 'ph:sparkle-fill', color: '#A3C784' }),
  ];
  house_tasks.forEach((t) => { t.products = []; });
  house_tasks.find((t) => t.id === id('ht2')).products = [id('hp3')];
  house_tasks.find((t) => t.id === id('ht11')).products = [id('hp1')];
  return { people, people_links, people_vault: [], people_inquiries: [], people_rules: [], people_notes: [], categories, calendars, events, lists, list_items, list_types: [], list_tags, list_folders: [{ id: id('fo1'), name: 'Courses', color: '#8DB051', icon: null, parent_id: null, share_emails: [], position: 0, created_at: now }], smart_lists: [], meals, trips, bookings, expenses, trip_items, packing, luggage, routine_products, routines, routine_logs, day_people, day_presets: [], day_tasks, households, house_members, house_rooms, house_tasks, house_done, house_swaps, house_products, payees: [
    { id: id('py1'), user_id: 'demo', name: 'SCI Les Tilleuls', iban: 'FR7630006000011234567890189', bic: 'AGRIFRPP', bank: 'Crédit Agricole', label: 'Loyer', reference: 'Loyer appart 3B', amount: 850, color: '#F5CF8B', icon: 'ph:house-fill', favorite: true, used_at: at(-20, 9), created_at: now },
    { id: id('py2'), user_id: 'demo', name: 'Léa Martin', iban: 'FR1420041010050500013M02606', bic: 'PSSTFRPPPAR', bank: 'La Banque Postale', label: 'Remboursements', reference: null, amount: null, color: '#F5B6D2', icon: null, favorite: false, used_at: null, created_at: now },
    { id: id('py3'), user_id: 'demo', name: 'Moi', iban: 'FR7630004000031234567890143', bic: 'BNPAFRPP', bank: 'BNP Paribas', label: 'Compte courant', reference: null, amount: null, color: '#FCCCDC', icon: null, favorite: true, used_at: null, mine: true, created_at: now },
  ],
  split_groups: [{ id: id('sg1'), owner_id: 'demo', name: 'Leeam et moi', color: '#FCCCDC', icon: null, created_at: now }],
  split_members: [
    { id: id('sm1'), group_id: id('sg1'), user_id: 'demo', name: 'Moi', email: null, color: '#FCCCDC', share: 55, position: 0, created_at: now },
    { id: id('sm2'), group_id: id('sg1'), user_id: null, name: 'Leeam', email: null, color: '#A6C888', share: 45, position: 1, created_at: now },
  ],
  split_categories: [
    { id: id('sc1'), group_id: id('sg1'), name: 'Courses', color: '#A6C888', icon: 'ph:shopping-cart-fill', shares: null, position: 0, created_at: now },
    { id: id('sc2'), group_id: id('sg1'), name: 'Loyer et charges', color: '#702F3B', icon: 'ph:house-fill', shares: { [id('sm1')]: 60, [id('sm2')]: 40 }, position: 1, created_at: now },
    { id: id('sc3'), group_id: id('sg1'), name: 'Sorties', color: '#F5CF8B', icon: 'ph:popcorn-fill', shares: { [id('sm1')]: 50, [id('sm2')]: 50 }, position: 2, created_at: now },
  ],
  split_expenses: (() => {
    const d = (k) => { const x = new Date(); x.setDate(x.getDate() - k); return x.toISOString().slice(0, 10); };
    const e = (n, title, amount, k, by, cat, shop = null) => ({ id: id('se' + n), group_id: id('sg1'), title, shop, amount, spent_on: d(k), paid_by: id(by), to_member: null, kind: 'depense', category_id: cat ? id(cat) : null, split: null, note: null, created_by: 'demo', created_at: now });
    return [
      e(1, 'Loyer', 1150, 20, 'sm1', 'sc2'), e(2, 'Électricité', 64.2, 15, 'sm2', 'sc2', 'EDF'), e(3, 'Courses de la semaine', 87.45, 9, 'sm1', 'sc1', 'Carrefour'),
      e(4, 'Fruits et légumes', 23.8, 6, 'sm2', 'sc1', 'Marché d’Aligre'), e(5, 'Cinéma', 24, 4, 'sm2', 'sc3', 'MK2'), e(6, 'Courses bio', 52.1, 2, 'sm2', 'sc1', 'Biocoop'),
      e(7, 'Resto japonais', 58, 1, 'sm1', 'sc3', 'Kodawari Ramen'),
      { id: id('se8'), group_id: id('sg1'), title: 'Remboursement', amount: 300, spent_on: d(12), paid_by: id('sm2'), to_member: id('sm1'), kind: 'remboursement', category_id: null, split: null, note: null, created_by: 'demo', created_at: now },
    ];
  })(),
  reimbursements: [
    { id: id('rb1'), user_id: 'demo', title: 'Consultation dermatologue', amount: 60, source: 'Sécu', kind: 'sante', spent_on: new Date(Date.now() - 40 * 864e5).toISOString().slice(0, 10), expense_tx: null, expected_on: null, received: [], done: false, note: null, created_at: now },
    { id: id('rb2'), user_id: 'demo', title: 'Billets de train pour Lou', amount: 86, source: 'Lou', kind: 'pret', spent_on: new Date(Date.now() - 18 * 864e5).toISOString().slice(0, 10), expense_tx: null, expected_on: new Date(Date.now() - 3 * 864e5).toISOString().slice(0, 10), received: [{ tx: null, amount: 40, date: new Date(Date.now() - 10 * 864e5).toISOString().slice(0, 10) }], done: false, note: null, created_at: now },
  ],
  bank_cards: [
    { id: id('bc1'), user_id: 'demo', label: 'Carte perso', bank: 'BNP Paribas', network: 'visa', number: '4111111111102821', last4: '4821', cvv: '123', expiry: '03/27', holder: 'Moi', color: '#702F3B', account_id: id('py3'), position: 0, created_at: now },
  ], profile: { id: 'demo', ical_token: null, widget_token: null, prefs: {} } };
}
