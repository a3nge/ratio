/* Ratio — réglages des notifications : appareil, « Ne pas déranger » et chaque type de rappel, avec un exemple et un test. */
import { useEffect, useRef, useState } from 'react';
import { useStore, updateProfile, callFunction, toast } from '../lib/store.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { isDemo, SUPABASE_URL } from '../lib/supabase.js';
import { haptic } from '../lib/haptics.js';
import { Icon, Toggle } from './ui.jsx';

const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
const standalone = window.matchMedia?.('(display-mode: standalone)').matches || window.navigator.standalone === true;
const pushSupported = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
function b64ToBytes(b64) {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
}

/** Valeurs par défaut : les mêmes que la fonction « push » (supabase/functions/push) */
export function notifDefaults(profile) {
  return {
    events: { on: true, defaultLead: '' },
    digest: { on: !!profile?.morning_digest, time: '07:30', agenda: true, repas: true, journee: true, menage: true, soins: true },
    day: { on: false, lead: 5 },
    soins: { on: false, matin: '08:00', midi: '12:30', soir: '19:00', nuit: '22:00' },
    menage: { on: false, time: '09:00', late: true },
    swaps: { on: true },
    split: { on: true },
    remb: { on: true, time: '09:00' },
    bookings: { on: profile?.booking_alerts !== false },
    plans: { on: false, time: '19:00' },
    countdown: { on: false, time: '09:00' },
    quiet: { on: false, from: '22:00', to: '07:00', events: true },
  };
}
export function useNotif() {
  const prefs = usePrefs();
  const profile = useStore((s) => s.profile);
  const d = notifDefaults(profile);
  const n = prefs.notif || {};
  const merged = Object.fromEntries(Object.keys(d).map((k) => [k, { ...d[k], ...(n[k] || {}) }]));
  const set = (key, patch) => {
    haptic();
    setPrefs({ notif: { ...n, [key]: { ...(n[key] || {}), ...patch } } });
    // Anciennes colonnes, encore lues par une fonction « push » pas encore mise à jour
    if (!isDemo && key === 'digest' && 'on' in patch) updateProfile({ morning_digest: patch.on });
    if (!isDemo && key === 'bookings' && 'on' in patch) updateProfile({ booking_alerts: patch.on });
  };
  return [merged, set];
}

const LEADS = [[0, 'Au début'], [5, '5 min avant'], [10, '10 min avant'], [15, '15 min avant'], [30, '30 min avant']];
const EVENT_LEADS = [['', 'Aucun'], ['10', '10 min avant'], ['30', '30 min avant'], ['60', '1 h avant'], ['180', '3 h avant'], ['1440', 'La veille']];

function TimeRow({ label, value, onChange }) {
  return (
    <label className="form-row">
      <span>{label}</span>
      <input className="time-input" type="time" value={value} onChange={(e) => e.target.value && onChange(e.target.value)} aria-label={label} />
    </label>
  );
}
function Seg({ label, value, options, onChange }) {
  return (
    <div className="stack" style={{ gap: 6 }}>
      <span className="field-label">{label}</span>
      <div className="chips" role="radiogroup" aria-label={label} style={{ marginRight: 0, flexWrap: 'wrap' }}>
        {options.map(([v, l]) => <button key={String(v)} type="button" role="radio" aria-checked={String(value) === String(v)} aria-pressed={String(value) === String(v)} onClick={() => onChange(v)}>{l}</button>)}
      </div>
    </div>
  );
}

/** Une catégorie de notifications : interrupteur, réglages, exemple et test */
function Card({ id, icon, color, title, desc, on, onToggle, example, kind, canTest, children, focus }) {
  const ref = useRef(null);
  useEffect(() => { if (focus) setTimeout(() => ref.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 150); }, [focus]);
  async function test() {
    const { data, error } = await callFunction('push', { action: 'test', kind });
    toast(error ? 'Envoi impossible.' : data?.sent ? 'Exemple envoyé : il arrive dans quelques secondes.' : 'Aucun appareil abonné : active d’abord les notifications.');
  }
  return (
    <section id={`notif-${id}`} ref={ref} className={'card notif-card' + (focus ? ' focus' : '')}>
      <div className="notif-head">
        <span className="notif-ico" style={{ background: color, color: '#1A1214' }} aria-hidden="true"><Icon name={icon} size={18} /></span>
        <span className="grow" style={{ minWidth: 0 }}><b style={{ display: 'block' }}>{title}</b><span className="muted small">{desc}</span></span>
        <label className={'mini-switch' + (on ? ' on' : '')} aria-label={title}>
          <input type="checkbox" role="switch" aria-checked={on} checked={on} onChange={(e) => onToggle(e.target.checked)} />
          <span className={'toggle' + (on ? ' on' : '')} aria-hidden="true" />
        </label>
      </div>
      {on && (
        <div className="notif-body">
          {children}
          {example && <div className="notif-example">Exemple : {example}</div>}
          {canTest && <button type="button" className="link small" style={{ justifySelf: 'start' }} onClick={test}>Envoyer un exemple</button>}
        </div>
      )}
    </section>
  );
}

export default function NotificationSettings({ query = {} }) {
  const [n, set] = useNotif();
  const [status, setStatus] = useState('…'); // 'on' | 'off' | 'blocked' | 'unsupported'
  const [busy, setBusy] = useState(false);
  const focus = query.section || '';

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
      const { error } = await callFunction('push', { action: 'subscribe', subscription: sub.toJSON(), device: navigator.userAgent, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone });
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
    if (sub) { await callFunction('push', { action: 'unsubscribe', endpoint: sub.endpoint }); await sub.unsubscribe(); }
    await refresh();
    setBusy(false);
  }
  async function test() {
    setBusy(true);
    const { data, error } = await callFunction('push', { action: 'test' });
    toast(error ? 'Envoi impossible.' : data?.sent ? 'Notification envoyée : elle arrive dans quelques secondes.' : 'Aucun appareil abonné.');
    setBusy(false);
  }
  const canTest = !isDemo && status === 'on';
  const onCount = Object.entries(n).filter(([k, v]) => k !== 'quiet' && v.on).length;

  return (
    <section className="stack" style={{ gap: 12 }}>
      {isDemo ? (
        <p className="banner">En mode démo, tu peux tout régler, mais rien n’est envoyé : il faut Supabase.</p>
      ) : isIos && !standalone ? (
        <p className="banner">Sur iPhone, les notifications ne marchent que dans l’app installée : ouvre Ratio depuis son icône sur l’écran d’accueil (Partager → Sur l’écran d’accueil).</p>
      ) : status === 'unsupported' ? (
        <p className="banner">Ce navigateur ne gère pas les notifications web.</p>
      ) : (
        <div className="card stack" style={{ gap: 10 }}>
          <div className="between">
            <span><b>Sur cet appareil</b><span className="muted small" style={{ display: 'block' }}>{onCount} type{onCount > 1 ? 's' : ''} de rappel activé{onCount > 1 ? 's' : ''}</span></span>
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

      <Card id="calme" focus={focus === 'calme'} icon="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z" color="#C9B8E8" title="Ne pas déranger" desc="Aucune notification sur une plage horaire"
        on={n.quiet.on} onToggle={(on) => set('quiet', { on })}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          <TimeRow label="De" value={n.quiet.from} onChange={(v) => set('quiet', { from: v })} />
          <TimeRow label="À" value={n.quiet.to} onChange={(v) => set('quiet', { to: v })} />
        </div>
        <Toggle label="Laisser passer les rappels d’événements" checked={n.quiet.events} onChange={(v) => set('quiet', { events: v })} />
      </Card>

      <span className="caps">Ta journée</span>
      <Card id="resume" focus={focus === 'resume'} icon="M12 3v2M5.6 5.6l1.4 1.4M3 12h2M18.4 5.6 17 7M21 12h-2M7 16a5 5 0 0 1 10 0M3 20h18" color="#F5CF8B" title="Résumé du matin" desc="Ce qui t’attend aujourd’hui, en une notification"
        on={n.digest.on} onToggle={(on) => set('digest', { on })} kind="digest" canTest={canTest}
        example={<><b>Ta journée · mer. 24</b> · {[n.digest.agenda && '09:00 Dentiste', n.digest.repas && 'Midi : Salade niçoise', n.digest.journee && '3 activités', n.digest.menage && 'Ménage : Aspirateur', n.digest.soins && '2 soins'].filter(Boolean).join(' · ') || 'Rien de choisi'}</>}>
        <TimeRow label="Heure" value={n.digest.time} onChange={(v) => set('digest', { time: v })} />
        <div className="chips" role="group" aria-label="Contenu du résumé" style={{ marginRight: 0, flexWrap: 'wrap' }}>
          {[['agenda', 'Agenda'], ['repas', 'Repas'], ['journee', 'Journée'], ['menage', 'Ménage'], ['soins', 'Soins']].map(([k, l]) => (
            <button key={k} type="button" aria-pressed={!!n.digest[k]} onClick={() => set('digest', { [k]: !n.digest[k] })}>{l}</button>
          ))}
        </div>
      </Card>
      <Card id="agenda" focus={focus === 'agenda'} icon="calendar" color="#9CCFEA" title="Rappels d’événements" desc="Réglés dans chaque événement (champ « Rappel »)"
        on={n.events.on} onToggle={(on) => set('events', { on })} kind="events" canTest={canTest}
        example={<><b>Dîner chez Léa</b> · Dans 30 min · 19:30</>}>
        <Seg label="Rappel proposé pour un nouvel événement" value={n.events.defaultLead ?? ''} options={EVENT_LEADS} onChange={(v) => set('events', { defaultLead: v })} />
        <span className="muted small">Pour un événement sur toute la journée, l’heure de référence est 9 h.</span>
      </Card>
      <Card id="journee" focus={focus === 'journee'} icon="M4 6h16M4 12h10M4 18h6" color="#F29CB8" title="Activités de la Journée" desc="Au début de chaque activité avec un horaire"
        on={n.day.on} onToggle={(on) => set('day', { on })} kind="day" canTest={canTest}
        example={<><b>Yoga</b> · {n.day.lead ? `Dans ${n.day.lead} min` : 'Maintenant'} · 18:30 – 19:15</>}>
        <Seg label="Quand" value={n.day.lead} options={LEADS} onChange={(v) => set('day', { lead: v })} />
        <span className="muted small">Les activités déjà cochées ne sont pas rappelées. Les activités partagées avec toi comptent aussi.</span>
      </Card>
      <Card id="soins" focus={focus === 'soins'} icon="M12 21s-7-4.5-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 5.5-7 10-7 10z" color="#A6C888" title="Soins" desc="Les routines du jour, à chaque moment"
        on={n.soins.on} onToggle={(on) => set('soins', { on })} kind="soins" canTest={canTest}
        example={<><b>Soins du soir</b> · Visage · Dents</>}>
        <div className="row" style={{ gap: 10, flexWrap: 'wrap' }}>
          {[['matin', 'Matin'], ['midi', 'Midi'], ['soir', 'Soir'], ['nuit', 'Nuit']].map(([k, l]) => <TimeRow key={k} label={l} value={n.soins[k]} onChange={(v) => set('soins', { [k]: v })} />)}
        </div>
        <span className="muted small">Une routine déjà commencée ce jour-là n’est pas rappelée.</span>
      </Card>

      <span className="caps">À plusieurs</span>
      <Card id="menage" focus={focus === 'menage'} icon="M19 3 9.5 12.5M14 3h7v7M5 13c2 0 4 1 4 4v4H3v-4c0-2 1-4 2-4z" color="#C9B8E8" title="Ménage du jour" desc="Tes tâches à faire aujourd’hui"
        on={n.menage.on} onToggle={(on) => set('menage', { on })} kind="menage" canTest={canTest}
        example={<><b>Ménage du jour</b> · Aspirateur · Poubelles{n.menage.late ? ' · en retard : Salle de bain' : ''}</>}>
        <TimeRow label="Heure" value={n.menage.time} onChange={(v) => set('menage', { time: v })} />
        <Toggle label="Ajouter les tâches en retard" checked={n.menage.late} onChange={(v) => set('menage', { late: v })} />
      </Card>
      <Card id="echanges" focus={focus === 'echanges'} icon="M7 7h11l-3-3M17 17H6l3 3" color="#A6C888" title="Échanges de tâches" desc="Quand quelqu’un fait une tâche à ta place"
        on={n.swaps.on} onToggle={(on) => set('swaps', { on })} kind="swaps" canTest={canTest}
        example={<><b>Échange de tâche</b> · Leeam a fait « Vaisselle » à ta place : 15 min à rendre.</>} />
      <Card id="partage" focus={focus === 'partage'} icon="M9 6a6 6 0 1 0 0 12 6 6 0 0 0 0-12zM15 6a6 6 0 1 1 0 12" color="#FCCCDC" title="Dépenses partagées" desc="Quand un membre du groupe ajoute une dépense ou te rembourse"
        on={n.split.on} onToggle={(on) => set('split', { on })} kind="split" canTest={canTest}
        example={<><b>Dépense partagée</b> · Leeam a ajouté « Courses » · 87,45 € (Carrefour)</>} />
      <Card id="voyages" focus={focus === 'voyages'} icon="M2 16l20-8-8 14-2-6z" color="#9CCFEA" title="Réservations de voyage" desc="La veille de la date limite"
        on={n.bookings.on} onToggle={(on) => set('bookings', { on })} kind="bookings" canTest={canTest}
        example={<><b>Réservation à faire</b> · « Hôtel à Lisbonne » est à réserver avant demain.</>} />

      <span className="caps">Argent et dates</span>
      <Card id="remboursements" focus={focus === 'remboursements'} icon="M9 14L4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3" color="#F5CF8B" title="Remboursements en retard" desc="Le lendemain de la date limite"
        on={n.remb.on} onToggle={(on) => set('remb', { on })} kind="remb" canTest={canTest}
        example={<><b>Remboursement en retard</b> · Sécu : 60 € attendus pour « Consultation ».</>}>
        <TimeRow label="Heure" value={n.remb.time} onChange={(v) => set('remb', { time: v })} />
      </Card>
      <Card id="prevues" focus={focus === 'prevues'} icon="M3 6h18v13H3zM3 10h18" color="#E4DDD3" title="Dépenses prévues" desc="La veille d’une dépense ou d’un revenu prévu dans Comptes"
        on={n.plans.on} onToggle={(on) => set('plans', { on })} kind="plans" canTest={canTest}
        example={<><b>Demain</b> · Loyer · −750 €</>}>
        <TimeRow label="Heure" value={n.plans.time} onChange={(v) => set('plans', { time: v })} />
      </Card>
      <Card id="rebours" focus={focus === 'rebours'} icon="M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z" color="#F29CB8" title="Comptes à rebours" desc="J-7, J-1 et le jour J des événements suivis sur l’accueil"
        on={n.countdown.on} onToggle={(on) => set('countdown', { on })} kind="countdown" canTest={canTest}
        example={<><b>J-7 · Vacances à Lisbonne</b> · Plus qu’une semaine !</>}>
        <TimeRow label="Heure" value={n.countdown.time} onChange={(v) => set('countdown', { time: v })} />
      </Card>
      <p className="muted small" style={{ margin: 0 }}>Les réglages valent pour tous tes appareils où les notifications sont activées.</p>
    </section>
  );
}

/** Raccourci vers les notifications d'une rubrique, à placer dans ses réglages */
export function NotifLink({ section, label = 'Notifications de cette rubrique' }) {
  return (
    <a className="card row" href={`#/reglages/notifications?section=${section}`}>
      <Icon name="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0" size={18} />
      <span className="grow">{label}</span>
      <Icon name="right" size={16} />
    </a>
  );
}
