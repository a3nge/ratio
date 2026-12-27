import { ask } from '../lib/ask.js';
import { useLiveError, FieldError, checkEmail, checkCalUrl } from './LiveError.jsx';
/* Ratio — personnes avec qui on partage : visage (photo ou initiale sur sa couleur), nom, pronoms,
   et la feuille « Partager » commune aux listes, voyages et semaines de menus. */
import { useState } from 'react';
import Sheet from './Sheet.jsx';
import { Icon } from './ui.jsx';
import { useStore, toast } from '../lib/store.js';
import { isDemo } from '../lib/supabase.js';
import { inkFor } from '../lib/colors.js';
import { paint } from '../lib/day.js';
import { haptic } from '../lib/haptics.js';

/** Profil d'une personne : celui qu'elle a rempli dans Ratio, sinon son adresse */
export function usePerson(id, email) {
  const p = useStore((s) => (id ? s.collaborators[id] : null));
  return personOf(p, email);
}
export function personOf(p, email) {
  const mail = p?.email || email || '';
  return {
    name: p?.display_name?.trim() || mail.split('@')[0] || 'Quelqu’un',
    email: mail,
    pronouns: p?.pronouns || '',
    color: p?.color || '#E4DDD3',
    avatar: p?.avatar || null,
  };
}

/** Photo de profil d'un compte Ratio : la sienne, ou celle d'une personne avec qui l'on partage */
export function useUserPhoto(userId) {
  return useStore((s) => {
    if (!userId) return null;
    if (userId === (s.session?.user?.id || 'demo')) return s.profile?.avatar || null;
    return s.collaborators[userId]?.avatar || null;
  });
}

/** Visage rond : photo, sinon initiale sur la couleur de la personne */
export function Face({ person, size = 34, ring }) {
  const style = { width: size, height: size, fontSize: Math.round(size * 0.44), background: person.avatar ? undefined : paint(person.color || '#E4DDD3', 'grain', 'face'), color: inkFor(person.color), boxShadow: ring ? `0 0 0 2px ${ring}` : undefined };
  return (
    <span className="face" style={style} aria-hidden="true">
      {person.avatar ? <img src={person.avatar} alt="" /> : (person.name || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}

/** Visages superposés de plusieurs personnes ({ id, email }) */
export function Faces({ people, size = 26, ring }) {
  const all = useStore((s) => s.collaborators);
  if (!people.length) return null;
  const list = people.map((x) => personOf(all[x.id], x.email));
  return (
    <span className="faces" aria-label={'Avec ' + list.map((p) => p.name).join(', ')}>
      {list.slice(0, 3).map((p, i) => <Face key={i} person={p} size={size} ring={ring} />)}
      {list.length > 3 && <span className="face more" style={{ width: size, height: size, fontSize: size * 0.38 }}>+{list.length - 3}</span>}
    </span>
  );
}

function PersonRow({ id, email, note, onRemove }) {
  const p = usePerson(id, email);
  return (
    <div className="share-row">
      <Face person={p} size={36} />
      <span className="grow" style={{ minWidth: 0 }}>
        <span className="ellipsis" style={{ display: 'block', fontWeight: 600 }}>{p.name}{p.pronouns ? <span className="muted small" style={{ fontWeight: 400 }}> · {p.pronouns}</span> : null}</span>
        <span className="ellipsis muted small" style={{ display: 'block' }}>{p.email}</span>
      </span>
      {note && <span className="muted small">{note}</span>}
      {onRemove && <button className="icon-btn ghost" aria-label={`Retirer ${p.name}`} onClick={onRemove}><Icon name="close" size={18} /></button>}
    </div>
  );
}

/**
 * Partager quelque chose : inviter par adresse e-mail, voir et retirer les personnes, ou partir.
 *  what : « la liste « Courses » », intro : ce que l'invitée pourra faire
 *  owner : je suis la personne qui partage ; ownerRef : { id, email } de celle qui partage
 *  people : [{ id, email, key }] invitées ; available : la base sait partager ; setupHint : étape à faire sinon
 */
export function ShareSheet({ title = 'Partager', what, intro, owner, ownerRef, people, available, setupHint, onInvite, onRemove, onLeave, onClose, children }) {
  const me = useStore((s) => s.session?.user?.id);
  const [email, setEmail] = useState('');
  const emailErr = useLiveError(email, checkEmail);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const others = people.filter((m) => m.id !== me);
  async function invite(e) {
    e.preventDefault();
    const v = email.trim();
    if (!/^\S+@\S+\.\S+$/.test(v)) { setError('Écris une adresse e-mail complète.'); return; }
    setBusy(true); setError('');
    try { await onInvite(v); haptic(); setEmail(''); toast(`Invitation envoyée : ${v} a maintenant accès à ${what}.`); }
    catch (err) { setError(err.message || 'L’invitation n’a pas abouti.'); }
    setBusy(false);
  }
  return (
    <Sheet title={title} onClose={onClose}>
      <div className="stack" style={{ gap: 14 }}>
        {!available ? (
          <p className="banner" style={{ margin: 0 }}>{isDemo ? 'Le partage fonctionne avec de vrais comptes Ratio : il n’est pas disponible en mode démo.' : setupHint}</p>
        ) : owner ? (
          <>
            <p className="muted small" style={{ margin: 0 }}>{intro} La personne doit avoir un compte Ratio. Les changements s’affichent chez vous en direct.</p>
            <form className="share-invite" onSubmit={invite}>
              <input className="input" type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" placeholder="adresse@exemple.fr"
                value={email} onChange={(e) => { setEmail(e.target.value); setError(''); }} aria-label="Adresse e-mail de la personne à inviter" aria-invalid={!!error || !!emailErr} />
              <button className="btn primary" disabled={busy || !email.trim()}>{busy ? 'Invitation…' : 'Inviter'}</button>
            </form>
            {!email.trim() && !busy && <span className="q-why">Indique l’adresse e-mail de la personne pour l’inviter.</span>}
            <FieldError msg={emailErr} />
            {error && <p className="share-error" role="alert">{error}</p>}
          </>
        ) : (
          <p className="muted small" style={{ margin: 0 }}>Partagé avec toi. Tu peux tout y modifier ; seule la personne qui l’a créé peut inviter ou le supprimer.</p>
        )}
        {available && (
          <div className="stack" style={{ gap: 2 }}>
            <span className="field-label">{owner ? (others.length ? 'Personnes invitées' : 'Personne d’autre pour l’instant') : 'Avec'}</span>
            {!owner && ownerRef && <PersonRow id={ownerRef.id} email={ownerRef.email} note="a partagé" />}
            {others.map((m) => (
              <PersonRow key={m.key || m.id} id={m.id} email={m.email}
                onRemove={owner ? async () => { if (await ask(`Retirer ${m.email} ? Cette personne n’y aura plus accès.`)) onRemove(m); } : null} />
            ))}
            {!owner && onLeave && <button className="btn danger block" style={{ marginTop: 10 }} onClick={async () => { if (await ask('Quitter ce partage ? Tu n’y auras plus accès, sauf nouvelle invitation.')) onLeave(); }}><Icon name="logout" size={18} />Quitter</button>}
          </div>
        )}
        {children}
      </div>
    </Sheet>
  );
}
export const PEOPLE_ICON = 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M16 3.5a4 4 0 0 1 0 7.5M22 21a7 7 0 0 0-4.5-6.5';
