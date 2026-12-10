import { Component } from 'react';

/** Un écran qui ne se charge pas après une mise à jour du site (ancien fichier introuvable) */
const isChunkError = (e) => /dynamically imported module|Importing a module script failed|Failed to fetch dynamically|error loading dynamically|Loading chunk/i.test(String(e?.message || e));

/** Recharge une seule fois vers la nouvelle version (évite une boucle si le problème persiste) */
export function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem('ratio-reload') || 0);
    if (Date.now() - last < 30000) return false;
    sessionStorage.setItem('ratio-reload', String(Date.now()));
  } catch { /* stockage indisponible */ }
  window.location.reload();
  return true;
}

/**
 * Filet de sécurité : au lieu d'un écran vide, recharge la nouvelle version de Ratio si besoin,
 * ou affiche un message clair avec un bouton pour réessayer.
 */
export default class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { error: null };
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    console.error('Ratio', error);
    if (isChunkError(error)) reloadOnce();
  }
  componentDidUpdate(prev) {
    if (prev.resetKey !== this.props.resetKey && this.state.error) this.setState({ error: null });
  }
  render() {
    if (!this.state.error) return this.props.children;
    const chunk = isChunkError(this.state.error);
    return (
      <main className="screen" style={{ gap: 14 }}>
        <h1 style={{ fontSize: 26 }}>{chunk ? 'Mise à jour de Ratio' : 'Cet écran n’a pas pu s’afficher'}</h1>
        <p className="muted" style={{ margin: 0 }}>
          {chunk ? 'Une nouvelle version est en ligne : recharge pour l’ouvrir.' : 'Une erreur s’est produite. Recharge la page ; si ça recommence, envoie-moi le message ci-dessous.'}
        </p>
        {!chunk && <code className="raw-label" style={{ display: 'block', padding: 12, borderRadius: 12, background: 'var(--surface)' }}>{String(this.state.error?.message || this.state.error)}</code>}
        <button className="btn primary block" onClick={() => { try { sessionStorage.removeItem('ratio-reload'); } catch { /* */ } window.location.reload(); }}>Recharger</button>
        <button className="btn block" onClick={() => { this.setState({ error: null }); window.location.hash = '#/'; }}>Retour à l’accueil</button>
      </main>
    );
  }
}
