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

export function haptic() {
  try {
    if (reduce()) return;
    if (isIos) {
      setup();
      label.click();
    } else if (navigator.vibrate) {
      navigator.vibrate(8);
    }
  } catch { /* sans importance */ }
}

/** Branche les vibrations sur les cases à cocher et interrupteurs de toute l'app */
export function initHaptics() {
  document.addEventListener('change', (e) => {
    const t = e.target;
    if (t?.dataset?.haptic) return;
    if (t?.type === 'checkbox') {
      // Les interrupteurs natifs (attribut switch) vibrent déjà seuls sur iPhone
      if (!(isIos && t.hasAttribute('switch'))) haptic();
    }
  }, true);
}
