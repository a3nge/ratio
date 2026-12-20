// Petite vibration de confirmation.
// iPhone : astuce de l'interrupteur HTML <input type="checkbox" switch> (Safari 17.4 à iOS 26.4 ;
// sans effet sur les versions qui l'ont supprimée). Android : API Vibration. Ordinateur : rien.
let label = null;

function setup() {
  if (label || typeof document === 'undefined') return;
  const input = document.createElement('input');
  input.type = 'checkbox';
  input.setAttribute('switch', '');
  input.id = 'ratio-haptic';
  input.dataset.haptic = '1';
  input.tabIndex = -1;
  input.setAttribute('aria-hidden', 'true');
  label = document.createElement('label');
  label.htmlFor = 'ratio-haptic';
  label.setAttribute('aria-hidden', 'true');
  label.style.cssText = 'position:fixed;width:1px;height:1px;overflow:hidden;opacity:0;pointer-events:none;left:-10px;top:-10px';
  label.appendChild(input);
  document.body.appendChild(label);
}

const isIos = typeof navigator !== 'undefined' && /iphone|ipad|ipod/i.test(navigator.userAgent);
const reduce = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Vibrations légères, selon le moment :
 *  'tap' (défaut) : un petit tic — choisir, cocher, changer d'onglet
 *  'success'      : deux tics rapprochés — enregistrer, ajouter, terminer
 *  'warning'      : trois tics — supprimer, échec
 *  'heavy'        : un tic plus franc (Android) — saisir un élément à déplacer
 */
const PATTERNS = { tap: [8], success: [8, 60, 12], warning: [10, 50, 10, 50, 10], heavy: [16] };
let last = 0;
export function haptic(kind = 'tap') {
  try {
    if (reduce()) return;
    const now = Date.now();
    if (now - last < 40) return;   // pas deux vibrations pour un même geste
    last = now;
    const pattern = PATTERNS[kind] || PATTERNS.tap;
    if (isIos) {
      setup();
      // Une pression sur l'interrupteur = un tic ; on les enchaîne pour les motifs
      let t = 0;
      pattern.forEach((v, i) => { if (i % 2 === 0) { setTimeout(() => label.click(), t); } else t += v; });
    } else if (navigator.vibrate) {
      navigator.vibrate(pattern);
    }
  } catch { /* sans importance */ }
}

/** Branche les vibrations sur les cases à cocher et interrupteurs de toute l'app */
export function initHaptics() {
  // Valider un formulaire : deux tics ; changer d'onglet ou de choix : un tic ; bouton « supprimer » : trois tics
  document.addEventListener('submit', () => haptic('success'), true);
  document.addEventListener('click', (e) => {
    const el = e.target?.closest?.('[role="tab"], [role="radio"], .chips button, .btn.danger, .btn.primary, .icon-btn.primary, .fab, .swatch');
    if (!el || el.disabled) return;
    if (el.matches('.btn.danger')) haptic('warning');
    else if (el.matches('.btn.primary, .icon-btn.primary, .fab') && el.type !== 'submit') haptic('tap');
    else if (!el.matches('.btn.primary')) haptic('tap');
  }, true);
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t?.dataset?.haptic) return;
    if (t?.type === 'checkbox') {
      // Les interrupteurs natifs (attribut switch) vibrent déjà seuls sur iPhone
      if (!(isIos && t.hasAttribute('switch'))) haptic();
    }
  }, true);
}
