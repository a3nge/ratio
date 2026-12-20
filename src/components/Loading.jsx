/* Ratio — attentes :
 *   moins d'1 s : rien (l'écran ne clignote pas) ;
 *   de 1 à 10 s : un squelette de la page qui va s'afficher ;
 *   plus de 10 s : en plus, une barre d'avancement et le temps restant estimé.
 * Les modifications, elles, s'affichent tout de suite : l'enregistrement part ensuite vers le serveur. */
import { useEffect, useState } from 'react';
import { useStore } from '../lib/store.js';

/** Temps écoulé depuis que « active » est vrai (en ms, rafraîchi 4 fois par seconde) */
export function useElapsed(active) {
  const [start, setStart] = useState(null);
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (!active) { setStart(null); return undefined; }
    const s = Date.now();
    setStart(s); setNow(s);
    const id = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(id);
  }, [active]);
  return active && start ? now - start : 0;
}
/** 'none' (< 1 s), 'skeleton' (1 à 10 s), 'long' (> 10 s) */
export const phaseOf = (ms) => (ms < 1000 ? 'none' : ms < 10000 ? 'skeleton' : 'long');

export function remainingLabel(sec) {
  if (!Number.isFinite(sec) || sec <= 0) return 'presque fini';
  if (sec < 60) return `environ ${Math.max(1, Math.round(sec))} s restantes`;
  return `environ ${Math.round(sec / 60)} min restantes`;
}

/** Barre d'avancement avec estimation du temps restant */
export function Progress({ label, ratio, elapsed }) {
  const r = Math.max(0.03, Math.min(0.99, ratio || 0));
  const left = ratio > 0.02 ? (elapsed / 1000) * (1 - r) / r : NaN;
  return (
    <div className="progress-card" role="status" aria-live="polite">
      <div className="between small"><b>{label}</b><span className="muted">{Math.round(r * 100)} %</span></div>
      <span className="progress-track"><i style={{ width: `${r * 100}%` }} /></span>
      <span className="muted small">{remainingLabel(left)}</span>
    </div>
  );
}

const Bone = ({ w = '100%', h = 16, r = 10, style }) => <span className="bone" style={{ width: w, height: h, borderRadius: r, ...style }} />;

/** Squelette de la page demandée (forme approximative de ce qui va s'afficher) */
export function PageSkeleton({ route = '' }) {
  const head = (
    <div className="between" style={{ marginBottom: 6 }}>
      <Bone w={150} h={34} r={12} />
      <Bone w={44} h={44} r={22} />
    </div>
  );
  let body;
  if (route === '' || route === 'accueil') {
    body = (
      <>
        <Bone h={136} r={26} />
        <Bone h={74} r={20} />
        <div className="sk-grid">{Array.from({ length: 6 }, (_, i) => <Bone key={i} h={92} r={22} />)}</div>
      </>
    );
  } else if (route === 'agenda') {
    body = (
      <>
        <Bone w="60%" h={24} />
        <div className="sk-month">{Array.from({ length: 35 }, (_, i) => <Bone key={i} h={64} r={10} />)}</div>
      </>
    );
  } else if (route === 'listes' || route === 'voyages') {
    body = <div className="sk-grid">{Array.from({ length: 6 }, (_, i) => <Bone key={i} h={route === 'voyages' ? 120 : 150} r={24} />)}</div>;
  } else {
    body = (
      <>
        <Bone h={120} r={24} />
        {Array.from({ length: 5 }, (_, i) => <Bone key={i} h={58} r={18} />)}
      </>
    );
  }
  return <div className="skeleton" aria-hidden="true">{head}{body}</div>;
}

/** Écran d'attente du chargement des données (ou d'un écran chargé à la demande) */
export function LoadScreen({ route }) {
  const elapsed = useElapsed(true);
  const prog = useStore((s) => s.loadProgress);
  const ready = useStore((s) => s.ready);
  const phase = phaseOf(elapsed);
  // Données déjà là : c'est l'écran lui-même qui se télécharge (connexion lente) ; estimation au temps écoulé
  const ratio = ready || !prog ? elapsed / (elapsed + 6000) : prog.done / prog.total;
  return (
    <main className="screen" aria-busy="true" aria-label="Chargement">
      {phase !== 'none' && <PageSkeleton route={route} />}
      {phase === 'long' && <Progress label={ready ? 'Ouverture de l’écran' : 'Chargement de tes données'} ratio={ratio} elapsed={elapsed} />}
    </main>
  );
}

/** Opération longue (synchronisation…) : rien avant 1 s, puis rien de plus que l'indicateur de l'écran ; après 10 s, une carte d'avancement */
export function LongTask({ active, label, expectedMs = 20000 }) {
  const elapsed = useElapsed(active);
  if (phaseOf(elapsed) !== 'long') return null;
  // Sans mesure précise, l'avancement suit le temps habituel de l'opération (et ralentit s'il le dépasse)
  const ratio = elapsed < expectedMs ? elapsed / expectedMs : 1 - (expectedMs / elapsed) * 0.1;
  return <div className="long-task"><Progress label={label} ratio={ratio} elapsed={elapsed} /></div>;
}

/** « Enregistrement… » discret si des modifications mettent plus d'une seconde à partir vers le serveur */
export function SavingBadge() {
  const pending = useStore((s) => s.pendingWrites || 0);
  const elapsed = useElapsed(pending > 0);
  if (phaseOf(elapsed) === 'none') return null;
  return <div className="saving-badge" role="status"><span className="saving-dot" />{phaseOf(elapsed) === 'long' ? 'Connexion lente : enregistrement en cours…' : 'Enregistrement…'}</div>;
}
