import { useState } from 'react';
import { supabase } from '../lib/supabase.js';

const logo = `${import.meta.env.BASE_URL}icons/icon-192.png`;

const MESSAGES = {
  'Invalid login credentials': 'Adresse ou mot de passe incorrect.',
  'User already registered': 'Ce compte existe déjà : connecte-toi.',
  'Signups not allowed for this instance': 'Les inscriptions sont fermées sur ce Ratio.',
  'Email not confirmed': 'Adresse non confirmée : désactive « Confirm email » dans Supabase (voir le guide).',
};
const fr = (m) => MESSAGES[m] || m;

/** Connexion par e-mail et mot de passe (aucun e-mail envoyé, donc pas de SMTP à configurer). */
export default function Login() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup'
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  async function submit(e) {
    e.preventDefault();
    setBusy(true); setError(''); setInfo('');
    const creds = { email: email.trim(), password };
    if (mode === 'login') {
      const { error: err } = await supabase.auth.signInWithPassword(creds);
      if (err) setError(fr(err.message));
    } else {
      const { data, error: err } = await supabase.auth.signUp(creds);
      if (err) setError(fr(err.message));
      else if (!data.session) setInfo('Compte créé, mais Supabase attend une confirmation par e-mail. Désactive « Confirm email » (voir le guide), puis connecte-toi.');
    }
    setBusy(false);
  }

  return (
    <main className="login">
      <img className="logo" src={logo} alt="" />
      <div>
        <h1>Ratio</h1>
        <p className="eyebrow" style={{ marginTop: 6 }}>Ton agenda, tes listes et tes projets au même endroit.</p>
      </div>
      <div className="segmented light" role="tablist" aria-label="Connexion ou création de compte">
        <button role="tab" aria-selected={mode === 'login'} onClick={() => { setMode('login'); setError(''); }}>Se connecter</button>
        <button role="tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setError(''); }}>Créer mon compte</button>
      </div>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span className="field-label">Adresse e-mail</span>
          <input className="input" type="email" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        </label>
        <label className="field">
          <span className="field-label">Mot de passe{mode === 'signup' ? ' (8 caractères minimum)' : ''}</span>
          <input className="input" type="password" required minLength={mode === 'signup' ? 8 : undefined}
            autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
        </label>
        <button className="btn primary block" disabled={busy}>
          {busy ? 'Un instant…' : mode === 'login' ? 'Se connecter' : 'Créer mon compte'}
        </button>
      </form>
      {error && <p role="alert" style={{ color: '#F2A7B5', margin: 0 }}>{error}</p>}
      {info && <p role="status" className="banner" style={{ margin: 0 }}>{info}</p>}
      {mode === 'signup' && <p className="muted small" style={{ margin: 0 }}>Une fois ton compte créé, ferme les inscriptions dans Supabase pour que Ratio reste à toi.</p>}
    </main>
  );
}
