import { useState } from 'react';
import { Icon } from '../components/ui.jsx';
import { useLiveError, FieldError, checkEmail, checkCalUrl } from '../components/LiveError.jsx';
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
  const emailErr = useLiveError(email, checkEmail);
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
      <ul className="login-perks" aria-label="Ce que Ratio fait pour toi">
        <li><Icon name="calendar" size={16} />Agenda avec tes calendriers iCal</li>
        <li><Icon name="M4 12.5l5 5L20 6.5" size={16} />Journée minutée, ménage et routines</li>
        <li><Icon name="M3 4h2l2.4 11h10.6l2-8H6.2" size={16} />Listes et courses rangées par rayon</li>
        <li><Icon name="plane" size={16} />Voyages : programme, budget et valise</li>
        <li><Icon name="M3 10h18M5 10v8M19 10v8M3 20h18M12 3l9 5H3z" size={16} />Comptes, dépenses partagées et RIB</li>
      </ul>
      <p className="login-trust"><Icon name="M12 3l7 3v5c0 4.5-3 8.5-7 10-4-1.5-7-5.5-7-10V6z" size={15} />Tes données restent dans ta propre base, sans publicité. Double authentification disponible.</p>
      <div className="segmented light" role="tablist" aria-label="Connexion ou création de compte">
        <button role="tab" aria-selected={mode === 'login'} onClick={() => { setMode('login'); setError(''); }}>Se connecter</button>
        <button role="tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setError(''); }}>Créer mon compte</button>
      </div>
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span className="field-label">Adresse e-mail</span>
          <input className="input" type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!emailErr} />
          <FieldError msg={emailErr} />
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
