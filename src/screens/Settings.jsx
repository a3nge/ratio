import { useEffect, useRef, useState } from 'react';
import { useStore, updateProfile, callFunction, signOut, resetDemo, toast, getState, setCollaborator } from '../lib/store.js';
import { Face, personOf } from '../components/People.jsx';
import { fileToAvatar } from '../lib/image.js';
import { supabase, isDemo, SUPABASE_URL } from '../lib/supabase.js';
import { buildWidgetScript } from '../lib/widgetScript.js';
import { href } from '../lib/router.js';
import { BackButton, Icon, Toggle } from '../components/ui.jsx';
import ColorField from '../components/ColorField.jsx';
import { usePrefs, setPrefs } from '../lib/prefs.js';

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;

function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}
async function copy(text, done) {
  try { await navigator.clipboard.writeText(text); toast(done); } catch { window.prompt('Copie ce texte :', text); }
}

function Notifications() {
  const profile = useStore((s) => s.profile);
  const [status, setStatus] = useState('…'); // 'on' | 'off' | 'blocked' | 'unsupported'
  const [busy, setBusy] = useState(false);

  async function refresh() {
    if (!pushSupported) { setStatus('unsupported'); return; }
    if (Notification.permission === 'denied') { setStatus('blocked'); return; }
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    setStatus(sub && Notification.permission === 'granted' ? 'on' : 'off');
  }
  useEffect(() => { refresh(); }, []);

  async function enable() {
    setBusy(true);
    try {
      const perm = await Notification.requestPermission();
      if (perm !== 'granted') { toast('Notifications refusées. Tu peux les autoriser dans Réglages > Notifications > Ratio.'); await refresh(); return; }
      const reg = await navigator.serviceWorker.ready;
      const res = await fetch(`${SUPABASE_URL}/functions/v1/push?action=key`);
      const { key } = await res.json();
      if (!key) throw new Error('clé indisponible');
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(key) });
      const { error } = await callFunction('push', {
        action: 'subscribe', subscription: sub.toJSON(), device: navigator.userAgent,
        timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      });
      if (error) throw error;
      toast('Notifications activées sur cet appareil.');
    } catch (e) {
      console.error(e);
      toast('Activation impossible. Vérifie que la fonction « push » est déployée (voir le guide).');
    }
    await refresh();
    setBusy(false);
  }

  async function disable() {
    setBusy(true);
    const reg = await navigator.serviceWorker.getRegistration();
    const sub = await reg?.pushManager.getSubscription();
    if (sub) {
      await callFunction('push', { action: 'unsubscribe', endpoint: sub.endpoint });
      await sub.unsubscribe();
    }
    await refresh();
    setBusy(false);
  }

  async function test() {
    setBusy(true);
    const { data, error } = await callFunction('push', { action: 'test' });
    toast(error ? 'Envoi impossible.' : data?.sent ? 'Notification envoyée : elle arrive dans quelques secondes.' : 'Aucun appareil abonné.');
    setBusy(false);
  }

  return (
    <section className="stack">
      <h2 className="caps">Notifications</h2>
      {isDemo ? (
        <p className="banner">Disponible une fois Supabase configuré.</p>
      ) : isIos && !standalone ? (
        <p className="banner">Sur iPhone, les notifications ne marchent que dans l’app installée : ouvre Ratio depuis son icône sur l’écran d’accueil (Partager → Sur l’écran d’accueil).</p>
      ) : status === 'unsupported' ? (
        <p className="banner">Ce navigateur ne gère pas les notifications web.</p>
      ) : (
        <div className="card stack" style={{ gap: 10 }}>
          <div className="between">
            <span>Sur cet appareil</span>
            <span className="pill" style={status === 'on' ? { background: 'rgba(141,176,81,0.16)', color: '#A9C878' } : { background: 'var(--surface-2)', color: 'var(--muted)' }}>
              {status === 'on' ? 'Activées' : status === 'blocked' ? 'Bloquées' : 'Désactivées'}
            </span>
          </div>
          {status === 'blocked' && <p className="muted small" style={{ margin: 0 }}>Tu les as refusées : réautorise-les dans Réglages de l’iPhone → Notifications → Ratio.</p>}
          {status === 'off' && <button className="btn primary block" onClick={enable} disabled={busy}>{busy ? 'Activation…' : 'Activer les notifications'}</button>}
          {status === 'on' && (
            <div className="row" style={{ gap: 8 }}>
              <button className="btn grow" onClick={test} disabled={busy}>Tester</button>
              <button className="btn grow" onClick={disable} disabled={busy}>Désactiver</button>
            </div>
          )}
        </div>
      )}
      {!isDemo && profile && (
        <div className="card-rows">
          <Toggle label="Résumé de la journée à 7 h 30" checked={profile.morning_digest} onChange={(v) => updateProfile({ morning_digest: v })} />
          <Toggle label="Réservations à faire (la veille de la date limite)" checked={profile.booking_alerts !== false} onChange={(v) => updateProfile({ booking_alerts: v })} />
        </div>
      )}
      <p className="muted small" style={{ margin: 0 }}>Les rappels d’événements se règlent dans chaque événement (champ « Rappel »). Pour un événement sur la journée, l’heure de référence est 9 h.</p>
    </section>
  );
}

function Widgets() {
  const profile = useStore((s) => s.profile);
  const calendars = useStore((s) => s.calendars);
  const lists = useStore((s) => s.lists);
  if (isDemo) return (
    <section className="stack"><h2 className="caps">Widgets</h2><p className="banner">Disponible une fois Supabase configuré.</p></section>
  );
  const api = `${SUPABASE_URL}/functions/v1/widget?token=${profile?.widget_token}`;
  const app = window.location.origin + window.location.pathname;
  const params = [
    { p: 'agenda', l: 'Agenda des 3 prochains jours' },
    { p: 'rebours', l: 'Prochain compte à rebours' },
    { p: 'courses', l: 'Liste de courses' },
    { p: 'journee', l: 'Journée : tâche en cours et suivantes' },
    ...calendars.filter((c) => c.widget && c.name).map((c) => ({ p: `calendrier:${c.name}`, l: `Calendrier « ${c.name} »` })),
    ...lists.filter((l) => l.kind !== 'courses').slice(0, 4).map((l) => ({ p: `liste:${l.name}`, l: `Liste « ${l.name} »` })),
  ];

  async function newToken() {
    if (!window.confirm('Créer un nouveau lien secret ? Les widgets déjà installés cesseront de fonctionner jusqu’à ce que tu recopies le script.')) return;
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    await updateProfile({ widget_token: Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') });
    toast('Nouveau lien créé : recopie le script dans Scriptable.');
  }

  return (
    <section className="stack">
      <h2 className="caps">Widgets</h2>
      <ol className="card stack" style={{ margin: 0, paddingLeft: 32, gap: 10, lineHeight: 1.45 }}>
        <li>Installe l’app gratuite <b>Scriptable</b> depuis l’App Store.</li>
        <li>
          Copie ton script, puis dans Scriptable touche <b>+</b>, colle-le et nomme-le « Ratio ».
          <button className="btn primary block" style={{ marginTop: 8 }} onClick={() => copy(buildWidgetScript(api, app), 'Script copié. Colle-le dans Scriptable.')}>
            <Icon name="copy" size={18} />Copier le script
          </button>
        </li>
        <li>Sur l’écran d’accueil, ajoute un widget <b>Scriptable</b> (petit, moyen ou grand), touche-le longuement → <b>Modifier le widget</b> : Script = Ratio, Parameter = un des choix ci-dessous.</li>
      </ol>
      <div className="card-rows">
        {params.map((x) => (
          <div key={x.p} className="item-row" style={{ minHeight: 52 }}>
            <span className="grow"><code style={{ fontSize: 13, color: 'var(--pink-text, var(--pink))' }}>{x.p}</code><br /><span className="muted small">{x.l}</span></span>
            <button className="link" onClick={() => copy(x.p, 'Paramètre copié.')}>Copier</button>
          </div>
        ))}
      </div>
      <p className="muted small" style={{ margin: 0 }}>
        Un calendrier abonné apparaît ici quand son carré « widget » est activé (Agenda → Calendriers). Toucher un widget ouvre Ratio dans Safari : iOS ne permet pas d’ouvrir directement l’app installée.
        Le script contient un lien secret, en lecture seule.
      </p>
      <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={newToken}>Créer un nouveau lien secret (si le script a été partagé)</button>
    </section>
  );
}

/** Apparence : couleur d'accent de tout le site */
/** Profil Ratio : ce que voient les personnes avec qui tu partages */
function Profile() {
  const profile = useStore((s) => s.profile) || {};
  const ok = useStore((s) => s.collabAvailable);
  const [name, setName] = useState(profile.display_name || '');
  const [pronouns, setPronouns] = useState(profile.pronouns || '');
  const [busy, setBusy] = useState(false);
  const fileRef = useRef(null);
  useEffect(() => { setName(profile.display_name || ''); setPronouns(profile.pronouns || ''); }, [profile.id]);
  const save = (patch) => {
    updateProfile(patch);
    const me = getState().session?.user?.id;
    if (me) setCollaborator(me, patch);
  };
  const person = personOf({ ...profile, display_name: name, pronouns }, getState().session?.user?.email);
  async function pick(e) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    setBusy(true);
    try { save({ avatar: await fileToAvatar(file) }); } catch (err) { toast(err.message); }
    setBusy(false);
  }
  if (!ok && !isDemo) {
    return (
      <section className="stack">
        <h2 className="caps">Profil</h2>
        <p className="banner" style={{ margin: 0 }}>Pour personnaliser ton profil (nom, pronoms, couleur, photo), lance la migration <b>024_collaboration.sql</b> dans Supabase (étape L du README).</p>
      </section>
    );
  }
  return (
    <section className="stack">
      <h2 className="caps">Profil</h2>
      <div className="card stack" style={{ gap: 14 }}>
        <p className="muted small" style={{ margin: 0 }}>Ce que voient les personnes avec qui tu partages une liste, un voyage ou une semaine de menus.</p>
        <div className="profile-head">
          <button type="button" className="profile-photo" onClick={() => fileRef.current?.click()} aria-label={profile.avatar ? 'Changer la photo de profil' : 'Ajouter une photo de profil'} disabled={busy}>
            <Face person={person} size={76} />
            <span className="profile-photo-badge"><Icon name="plus" size={14} stroke={2.6} /></span>
          </button>
          <input ref={fileRef} type="file" accept="image/*" hidden onChange={pick} />
          <span className="grow" style={{ minWidth: 0 }}>
            <b style={{ fontSize: 18, display: 'block' }} className="ellipsis">{person.name}</b>
            <span className="muted small">{[pronouns, person.email].filter(Boolean).join(' · ')}</span>
            {profile.avatar && <button className="link" style={{ display: 'block', color: 'var(--muted)', minHeight: 30 }} onClick={() => save({ avatar: null })}>Retirer la photo</button>}
          </span>
        </div>
        <label className="field"><span className="field-label">Nom affiché</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} onBlur={() => name.trim() !== (profile.display_name || '') && save({ display_name: name.trim() || null })} placeholder="Ton prénom" /></label>
        <div className="field">
          <span className="field-label">Pronoms</span>
          <input className="input" value={pronouns} onChange={(e) => setPronouns(e.target.value)} onBlur={() => pronouns.trim() !== (profile.pronouns || '') && save({ pronouns: pronouns.trim() || null })} placeholder="elle, il, iel…" />
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0, marginTop: 6 }}>
            {['elle', 'il', 'iel', 'elle/iel', 'il/iel'].map((x) => (
              <button key={x} type="button" aria-pressed={pronouns === x} onClick={() => { setPronouns(x); save({ pronouns: x }); }}>{x}</button>
            ))}
          </div>
        </div>
        <ColorField label="Ta couleur" value={profile.color || '#E4DDD3'} onChange={(c) => save({ color: c })} />
      </div>
    </section>
  );
}

function Appearance() {
  const prefs = usePrefs();
  const accent = prefs.accent || '#FCCCDC';
  return (
    <section className="stack">
      <h2 className="caps">Apparence</h2>
      <div className="card stack" style={{ gap: 12 }}>
        <div className="accent-preview" aria-hidden="true">
          <span className="btn primary sm">Bouton</span>
          <span className="accent-preview-link">Lien et accents</span>
        </div>
        <ColorField label="Couleur d’accent" value={accent} onChange={(c) => setPrefs({ accent: c })} />
        <div className="field">
          <span className="field-label">Texte sur la couleur d’accent</span>
          <div className="segmented light" role="radiogroup" aria-label="Texte sur la couleur d’accent">
            {[['auto', 'Auto'], ['blanc', 'Blanc'], ['noir', 'Noir']].map(([id, l]) => (
              <button key={id} type="button" role="radio" aria-checked={(prefs.accentInk || 'auto') === id}
                onClick={() => setPrefs({ accentInk: id === 'auto' ? null : id })}>
                <span className="ink-dot" style={{ background: id === 'blanc' ? '#fff' : id === 'noir' ? '#1A1214' : 'linear-gradient(90deg,#fff 50%,#1A1214 50%)' }} aria-hidden="true" />{l}
              </button>
            ))}
          </div>
          <span className="muted small">Pour les boutons, la date du jour et le compte à rebours de l’accueil.</span>
        </div>
        {prefs.accent && <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={() => setPrefs({ accent: null })}>Revenir au rose Ratio</button>}
      </div>
    </section>
  );
}

export default function Settings() {
  const [email, setEmail] = useState('');
  useEffect(() => { if (supabase) supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email || '')); }, []);
  return (
    <main className="screen no-tabs" style={{ gap: 22 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/" />
        <h1 style={{ fontSize: 30 }}>Réglages</h1>
      </header>
      <Profile />
      <Appearance />
      <Notifications />
      <section className="stack">
        <h2 className="caps">Journée</h2>
        <a className="card row" href={href('/journee/reglages')}><Icon name="M4 6h16M4 12h10M4 18h6" size={18} /><span className="grow">Actions par défaut et personnes</span><Icon name="right" size={16} /></a>
      </section>
      <Widgets />
      <section className="stack">
        <h2 className="caps">Compte</h2>
        {isDemo ? (
          <button className="btn block" onClick={() => { if (window.confirm('Remettre les données de démonstration à zéro ?')) resetDemo(); }}>
            <Icon name="sync" size={18} />Réinitialiser la démo
          </button>
        ) : (
          <div className="card row">
            <span className="grow ellipsis">{email}</span>
            <button className="btn" onClick={() => { if (window.confirm('Se déconnecter de Ratio ?')) signOut(); }}><Icon name="logout" size={18} />Se déconnecter</button>
          </div>
        )}
      </section>
    </main>
  );
}
