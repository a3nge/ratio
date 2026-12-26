import { useEffect, useState } from 'react';
import { supabase } from '../lib/supabase.js';
import { useStore, recheckMfa, signOut } from '../lib/store.js';

const logo = `${import.meta.env.BASE_URL}icons/icon-192.png`;

function CodeForm({ onSubmit, busy, label = 'Valider' }) {
  const [code, setCode] = useState('');
  return (
    <form className="stack" onSubmit={(e) => { e.preventDefault(); onSubmit(code, () => setCode('')); }}>
      <label className="field">
        <span className="field-label">Code à 6 chiffres affiché dans Google Authenticator</span>
        <input className="input" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} required autoFocus
          value={code} onChange={(e) => setCode(e.target.value.replace(/\D/g, ''))}
          style={{ letterSpacing: '0.35em', fontSize: 22, textAlign: 'center', height: 56 }} />
      </label>
      <button className="btn primary block" disabled={busy || code.length !== 6}>{busy ? 'Vérification…' : label}</button>
      {!busy && code.length !== 6 && <span className="q-why">Tape les 6 chiffres du code pour continuer.</span>}
    </form>
  );
}

/** Première configuration de Google Authenticator */
function Enroll() {
  const [factor, setFactor] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    (async () => {
      // Nettoie une configuration commencée mais jamais validée
      const { data: list } = await supabase.auth.mfa.listFactors();
      for (const f of list?.all || []) {
        if (f.status !== 'verified') await supabase.auth.mfa.unenroll({ factorId: f.id });
      }
      const { data, error: err } = await supabase.auth.mfa.enroll({ factorType: 'totp', friendlyName: 'Ratio', issuer: 'Ratio' });
      if (!alive) return;
      if (err) setError('Impossible de préparer la double authentification : ' + err.message);
      else setFactor(data);
    })();
    return () => { alive = false; };
  }, []);

  async function verify(code, reset) {
    setBusy(true); setError('');
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId: factor.id, code });
    setBusy(false);
    if (err) { setError('Code incorrect. Attends le code suivant et réessaie.'); reset(); return; }
    await recheckMfa();
  }

  const secret = factor?.totp?.secret || '';
  async function copy() {
    try { await navigator.clipboard.writeText(secret); setCopied(true); } catch { /* copie manuelle */ }
  }

  return (
    <>
      <div>
        <h1 style={{ fontSize: 28 }}>Sécurise ton compte</h1>
        <p className="eyebrow" style={{ marginTop: 6 }}>Ratio demandera un code Google Authenticator à chaque connexion.</p>
      </div>
      {!factor && !error && <p className="muted">Préparation…</p>}
      {factor && (
        <>
          <ol className="stack" style={{ margin: 0, paddingLeft: 20, gap: 14, lineHeight: 1.45 }}>
            <li>Installe <b>Google Authenticator</b> depuis l’App Store, si ce n’est pas déjà fait.</li>
            <li>
              Ajoute Ratio dans l’application :
              <div className="stack" style={{ gap: 8, marginTop: 8 }}>
                <a className="btn primary" href={factor.totp.uri}>Ouvrir dans Google Authenticator</a>
                <span className="muted small">Si le bouton ne fait rien : dans Google Authenticator, touche <b>+</b> puis <b>Saisir une clé de configuration</b>, nomme le compte « Ratio » et colle cette clé :</span>
                <div className="card row" style={{ gap: 8 }}>
                  <code className="grow" style={{ fontSize: 14, letterSpacing: '0.08em', wordBreak: 'break-all' }}>{secret.match(/.{1,4}/g)?.join(' ')}</code>
                  <button type="button" className="link" onClick={copy}>{copied ? 'Copiée' : 'Copier'}</button>
                </div>
                <details>
                  <summary className="muted small" style={{ cursor: 'pointer', minHeight: 32 }}>Scanner un QR code depuis un autre appareil</summary>
                  <img src={factor.totp.qr_code} alt="QR code de configuration Google Authenticator"
                    style={{ width: 180, height: 180, background: '#fff', borderRadius: 12, padding: 8, marginTop: 8 }} />
                </details>
              </div>
            </li>
            <li>Saisis ci-dessous le code à 6 chiffres que l’application affiche pour Ratio.</li>
          </ol>
          <CodeForm onSubmit={verify} busy={busy} label="Activer et entrer" />
        </>
      )}
      {error && <p role="alert" style={{ color: '#F2A7B5', margin: 0 }}>{error}</p>}
    </>
  );
}

/** Connexion : saisie du code */
function Challenge({ factorId }) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  async function verify(code, reset) {
    setBusy(true); setError('');
    const { error: err } = await supabase.auth.mfa.challengeAndVerify({ factorId, code });
    setBusy(false);
    if (err) { setError('Code incorrect ou expiré. Utilise le code affiché en ce moment.'); reset(); return; }
    await recheckMfa();
  }
  return (
    <>
      <div>
        <h1 style={{ fontSize: 28 }}>Code de sécurité</h1>
        <p className="eyebrow" style={{ marginTop: 6 }}>Ouvre Google Authenticator et saisis le code de Ratio.</p>
      </div>
      <CodeForm onSubmit={verify} busy={busy} label="Se connecter" />
      {error && <p role="alert" style={{ color: '#F2A7B5', margin: 0 }}>{error}</p>}
    </>
  );
}

export default function TwoFactor() {
  const mfa = useStore((s) => s.mfa);
  return (
    <main className="login">
      <img className="logo" src={logo} alt="" />
      {mfa?.step === 'enroll' && <Enroll />}
      {mfa?.step === 'challenge' && <Challenge factorId={mfa.factorId} />}
      {mfa?.step === 'error' && (
        <p role="alert" style={{ color: '#F2A7B5', margin: 0 }}>Vérification impossible : {mfa.message}</p>
      )}
      <button type="button" className="link" style={{ color: 'var(--muted)', alignSelf: 'flex-start' }} onClick={signOut}>
        Changer de compte
      </button>
    </main>
  );
}
