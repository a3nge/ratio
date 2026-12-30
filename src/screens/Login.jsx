import { useState } from 'react';
import { Icon } from '../components/ui.jsx';
import { useLiveError, FieldError, checkEmail, checkCalUrl } from '../components/LiveError.jsx';
import { supabase } from '../lib/supabase.js';
import { useStore, getState, sendPasswordReset, setNewPassword, closePasswordReset, signOut } from '../lib/store.js';

const logo = `${import.meta.env.BASE_URL}icons/icon-192.png`;

const MESSAGES = {
  'Invalid login credentials': 'Adresse ou mot de passe incorrect.',
  'User already registered': 'Ce compte existe déjà : connecte-toi.',
  'Signups not allowed for this instance': 'Les inscriptions sont fermées sur ce Ratio.',
  'Email not confirmed': 'Adresse non confirmée : désactive « Confirm email » dans Supabase (voir le guide).',
};
const fr = (m) => MESSAGES[m] || m;

/** Connexion par e-mail et mot de passe ; « Mot de passe oublié » envoie un lien par e-mail (via Supabase). */
export default function Login() {
  const [mode, setMode] = useState('login'); // 'login' | 'signup' | 'forgot'
  const notice = useStore((s) => s.authNotice);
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
    if (mode === 'forgot') {
      if (checkEmail(creds.email)) { setError('Vérifie l’adresse e-mail.'); setBusy(false); return; }
      const err = await sendPasswordReset(creds.email);
      if (err) setError(err);
      else setInfo('Si un compte existe avec cette adresse, un e-mail vient de partir. Ouvre le lien qu’il contient sur cet appareil ou un autre pour choisir ton nouveau mot de passe. Pense à regarder dans les indésirables.');
      setBusy(false);
      return;
    }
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
        <button role="tab" aria-selected={mode !== 'signup'} onClick={() => { setMode('login'); setError(''); setInfo(''); }}>Se connecter</button>
        <button role="tab" aria-selected={mode === 'signup'} onClick={() => { setMode('signup'); setError(''); setInfo(''); }}>Créer mon compte</button>
      </div>
      {notice && <p role="status" className="banner soft" style={{ margin: 0 }}>{notice}</p>}
      {mode === 'forgot' && (
        <div className="stack" style={{ gap: 4 }}>
          <h2 style={{ margin: 0, fontSize: 22 }}>Mot de passe oublié</h2>
          <p className="muted small" style={{ margin: 0 }}>Donne l’adresse de ton compte : tu recevras un lien pour choisir un nouveau mot de passe. Tes données ne bougent pas.</p>
        </div>
      )}
      <form className="stack" onSubmit={submit}>
        <label className="field">
          <span className="field-label">Adresse e-mail</span>
          <input className="input" type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" required autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} aria-invalid={!!emailErr} />
          <FieldError msg={emailErr} />
        </label>
        {mode !== 'forgot' && (
          <label className="field">
            <span className="field-label">Mot de passe{mode === 'signup' ? ' (8 caractères minimum)' : ''}</span>
            <input className="input" type="password" required minLength={mode === 'signup' ? 8 : undefined}
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} value={password} onChange={(e) => setPassword(e.target.value)} />
          </label>
        )}
        <button className="btn primary block" disabled={busy}>
          {busy ? (mode === 'forgot' ? 'Envoi…' : 'Un instant…') : mode === 'login' ? 'Se connecter' : mode === 'forgot' ? 'Recevoir le lien par e-mail' : 'Créer mon compte'}
        </button>
        {mode === 'login' && <button type="button" className="link" style={{ alignSelf: 'center', minHeight: 44 }} onClick={() => { setMode('forgot'); setError(''); setInfo(''); }}>Mot de passe oublié ?</button>}
        {mode === 'forgot' && <button type="button" className="btn ghost block" onClick={() => { setMode('login'); setError(''); setInfo(''); }}>Revenir à la connexion</button>}
      </form>
      {error && <p role="alert" style={{ color: '#F2A7B5', margin: 0 }}>{error}</p>}
      {info && <p role="status" className="banner" style={{ margin: 0 }}>{info}</p>}
      {mode === 'signup' && <p className="muted small" style={{ margin: 0 }}>Une fois ton compte créé, ferme les inscriptions dans Supabase pour que Ratio reste à toi.</p>}
    </main>
  );
}

/** Choisir un nouveau mot de passe : après le lien reçu par e-mail, ou depuis Réglages › Compte */
export function NewPassword({ mode = 'recovery' }) {
  const [pw, setPw] = useState('');
  const [pw2, setPw2] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const short = pw.length > 0 && pw.length < 8;
  const mismatch = pw2.length > 0 && pw2 !== pw;
  const ready = pw.length >= 8 && pw === pw2;
  async function submit(e) {
    e.preventDefault();
    if (!ready) return;
    setBusy(true); setError('');
    const err = await setNewPassword(pw);
    setBusy(false);
    if (err) setError(err);
  }
  const reason = !pw ? 'Choisis un mot de passe pour continuer' : short ? '8 caractères au moins' : !pw2 ? 'Retape-le pour confirmer' : mismatch ? 'Les deux mots de passe sont différents' : null;
  return (
    <main className="login">
      <img className="logo" src={logo} alt="" />
      <div>
        <h1 style={{ fontSize: 34 }}>{mode === 'recovery' ? 'Nouveau mot de passe' : 'Changer mon mot de passe'}</h1>
        <p className="muted" style={{ marginTop: 6 }}>{mode === 'recovery' ? 'Le lien est valide : choisis ton nouveau mot de passe. Tes données sont intactes.' : 'Ton nouveau mot de passe remplacera l’ancien sur tous tes appareils.'}</p>
      </div>
      <form className="stack" onSubmit={submit}>
        <input type="email" autoComplete="username" value={getState().session?.user?.email || ''} readOnly hidden />
        <label className="field">
          <span className="field-label">Nouveau mot de passe (8 caractères minimum)</span>
          <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" autoFocus value={pw} onChange={(e) => setPw(e.target.value)} aria-invalid={short} />
          {short && <span className="field-err" role="alert">⚠︎ Encore {8 - pw.length} caractère{8 - pw.length > 1 ? 's' : ''} au moins.</span>}
        </label>
        <label className="field">
          <span className="field-label">Retape-le</span>
          <input className="input" type={show ? 'text' : 'password'} autoComplete="new-password" value={pw2} onChange={(e) => setPw2(e.target.value)} aria-invalid={mismatch} />
          {mismatch && <span className="field-err" role="alert">⚠︎ Les deux mots de passe sont différents.</span>}
        </label>
        <label className="row" style={{ gap: 10, minHeight: 44 }}>
          <input type="checkbox" checked={show} onChange={(e) => setShow(e.target.checked)} style={{ width: 20, height: 20 }} />
          <span>Afficher les mots de passe</span>
        </label>
        <button className="btn primary block" disabled={busy || !ready}>{busy ? 'Enregistrement…' : 'Enregistrer mon nouveau mot de passe'}</button>
        {reason && !busy && <span className="muted small" style={{ textAlign: 'center' }}>{reason}</span>}
        {error && <p role="alert" style={{ color: '#F2A7B5', margin: 0 }}>{error}</p>}
        {mode === 'recovery'
          ? <button type="button" className="btn ghost block" onClick={() => signOut()}>Annuler et me déconnecter</button>
          : <button type="button" className="btn ghost block" onClick={closePasswordReset}>Annuler</button>}
      </form>
    </main>
  );
}
