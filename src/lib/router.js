// Navigation de Ratio : URL en « #/chemin » (compatible GitHub Pages), historique avec sens
// de navigation, et transitions de pages façon iPhone (API View Transitions quand elle existe).
import { useSyncExternalStore } from 'react';
import { flushSync } from 'react-dom';
import { haptic } from './haptics.js';

// Sections principales (onglets possibles) : on y va sans empiler de page
const ROOTS = ['', 'agenda', 'listes', 'menus', 'voyages', 'comptes', 'journee', 'routines', 'menage', 'partage', 'reglages'];

function parse(hash) {
  const raw = (hash || '').replace(/^#\/?/, '');
  const [p, q = ''] = raw.split('?');
  return {
    path: p,
    parts: p.split('/').filter(Boolean),
    query: Object.fromEntries(new URLSearchParams(q)),
  };
}

/** Page « racine » (onglet) : pas de retour possible, pas de geste de retour */
export const isRoot = (parts) => parts.length === 0 || (parts.length === 1 && ROOTS.includes(parts[0]));

let route = parse(window.location.hash);
let index = 0;
const scrolls = new Map();
const listeners = new Set();
let skipNext = false;

const reduceMotion = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

function emit() {
  listeners.forEach((l) => l());
}

/** Applique une nouvelle route, avec une transition selon le sens : 'forward', 'back', 'tab' ou 'none' */
function commit(next, kind, restoreScroll) {
  scrolls.set(route.__idx ?? 0, window.scrollY);
  const apply = () => {
    flushSync(() => {
      route = next;
      emit();
    });
    window.scrollTo(0, restoreScroll ?? 0);
    window.dispatchEvent(new Event('ratio:navigated'));
  };
  const html = document.documentElement;
  if (skipNext || kind === 'none' || !document.startViewTransition || reduceMotion()) {
    skipNext = false;
    apply();
    return;
  }
  html.dataset.nav = kind;
  const t = document.startViewTransition(apply);
  // Une transition interrompue par une autre (deux appuis rapides) n'est pas une erreur
  t.ready.catch(() => {});
  t.updateCallbackDone?.catch(() => {});
  t.finished.catch(() => {}).finally(() => { if (html.dataset.nav === kind) delete html.dataset.nav; });
}

function kindFor(from, to) {
  // Même page, autre vue (onglet interne, semaine, filtre) : simple fondu
  if (from.path === to.path) return 'soft';
  if (isRoot(to.parts)) return 'tab';
  return 'forward';
}

/** Démarrage : numérote l'entrée d'historique actuelle et écoute les retours/avances du navigateur */
export function initRouter() {
  if (window.history.state?.idx == null) window.history.replaceState({ idx: 0 }, '', window.location.href);
  index = window.history.state.idx;
  route.__idx = index;
  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

  window.addEventListener('popstate', (e) => {
    const nextIdx = e.state?.idx ?? 0;
    const kind = e.hasUAVisualTransition ? 'none' : nextIdx < index ? 'back' : 'forward';
    index = nextIdx;
    const next = parse(window.location.hash);
    next.__idx = index;
    commit(next, kind, kind === 'back' || kind === 'none' ? scrolls.get(index) : 0);
  });

  // URL modifiée à la main
  window.addEventListener('hashchange', () => {
    const next = parse(window.location.hash);
    if (next.path === route.path && JSON.stringify(next.query) === JSON.stringify(route.query)) return;
    next.__idx = index;
    commit(next, 'none');
  });

  // Les liens « #/… » passent par go() pour profiter des transitions
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest?.('a[href^="#/"]');
    if (!a || a.target === '_blank') return;
    e.preventDefault();
    go(a.getAttribute('href').slice(1));
  });

  // Échap = retour (sauf dans un champ de saisie)
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    // 1er Échap : quitte le champ en cours ; 2e Échap : revient à la page précédente
    if (e.target.closest?.('input, textarea, select, [contenteditable]')) { e.target.blur(); return; }
    if (!isRoot(route.parts)) back();
  });
}

export function useRoute() {
  return useSyncExternalStore((l) => { listeners.add(l); return () => listeners.delete(l); }, () => route);
}

export function go(path, { replace = false } = {}) {
  const target = path.startsWith('/') ? path : '/' + path;
  const next = parse('#' + target);
  if (next.path === route.path && JSON.stringify(next.query) === JSON.stringify(route.query)) return;
  const kind = kindFor(route, next);
  if (kind === 'tab') haptic();
  // Changer de section ou de vue ne s'ajoute pas à l'historique : rien ne s'empile derrière
  if (replace || kind === 'tab' || kind === 'soft') {
    window.history.replaceState({ idx: index }, '', '#' + target);
  } else {
    index += 1;
    window.history.pushState({ idx: index }, '', '#' + target);
  }
  next.__idx = index;
  commit(next, kind, 0);
}

export function back(fallback = '/') {
  if (index > 0) {
    window.history.back();
    return;
  }
  const next = parse('#' + (fallback.startsWith('/') ? fallback : '/' + fallback));
  window.history.replaceState({ idx: 0 }, '', '#' + next.path + (Object.keys(next.query).length ? '?' + new URLSearchParams(next.query) : ''));
  next.__idx = 0;
  commit(next, 'back', 0);
}

/** Retour déclenché par le geste de balayage : l'animation a déjà eu lieu */
export function backWithoutTransition(fallback) {
  skipNext = true;
  back(fallback);
}

export function href(path) {
  return '#' + (path.startsWith('/') ? path : '/' + path);
}
