import { useState } from 'react';
import { useStore, insert, update, remove, toast, callFunction, loadAll, setPrefs } from '../lib/store.js';
import { usePrefs } from '../lib/prefs.js';
import { isDemo, SUPABASE_URL } from '../lib/supabase.js';
import { href } from '../lib/router.js';
import { BackButton, Swatches, Icon } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import ColorField from '../components/ColorField.jsx';

function hostOf(url) {
  try { return new URL(url.replace(/^webcal:/i, 'https:')).hostname; } catch { return url; }
}
function since(iso) {
  if (!iso) return 'jamais synchronisé';
  const min = Math.round((Date.now() - new Date(iso)) / 60000);
  if (min < 1) return 'synchro à l’instant';
  if (min < 60) return `synchro il y a ${min} min`;
  const h = Math.round(min / 60);
  return h < 24 ? `synchro il y a ${h} h` : `synchro il y a ${Math.round(h / 24)} j`;
}

async function sync(calendarId) {
  const { error } = await callFunction('ical-sync', { calendar_id: calendarId });
  if (error) {
    toast(isDemo ? 'La synchronisation iCal fonctionne une fois Supabase configuré.' : 'Synchronisation impossible : vérifie le lien.');
  }
  await loadAll();
}

export default function Calendars() {
  const calendars = useStore((s) => s.calendars);
  const events = useStore((s) => s.events);
  const profile = useStore((s) => s.profile);
  const hidden = useStore((s) => s.hiddenDuplicates) || {};
  const [url, setUrl] = useState('');
  const [color, setColor] = useState('#5E7D35');
  const [busy, setBusy] = useState(false);
  const [colorOf, setColorOf] = useState(null);
  const editing = calendars.find((c) => c.id === colorOf);

  const own = events.filter((e) => !e.calendar_id).length;
  const prefs = usePrefs();
  const share = prefs.icalShare || 'tout';
  const feed = profile?.ical_token && SUPABASE_URL
    ? `${SUPABASE_URL}/functions/v1/ical-export?token=${profile.ical_token}`
    : null;

  async function copyFeed() {
    if (!feed) { toast('Le lien iCal sera disponible une fois Supabase configuré.'); return; }
    try {
      await navigator.clipboard.writeText(feed.replace(/^https:/, 'webcal:'));
      toast('Lien copié. Envoie-le à qui tu veux : il suit tes mises à jour.');
    } catch {
      window.prompt('Copie ce lien :', feed.replace(/^https:/, 'webcal:'));
    }
  }

  async function subscribe(e) {
    e.preventDefault();
    const clean = url.trim();
    if (!/^(webcal|https?):\/\/.+/i.test(clean)) { toast('Colle une adresse qui commence par webcal:// ou https://'); return; }
    if (profile?.ical_token && clean.includes(profile.ical_token)) { toast('C’est ton propre lien Ratio : tes événements sont déjà dans ton agenda.'); return; }
    const norm = (u) => u.replace(/^webcal:/i, 'https:').replace(/\/+$/, '').toLowerCase();
    if (calendars.some((c) => norm(c.url) === norm(clean))) { toast('Ce calendrier est déjà ajouté.'); return; }
    setBusy(true);
    const cal = await insert('calendars', { url: clean, color, name: '', visible: true, widget: false });
    setUrl('');
    toast('Calendrier ajouté, synchronisation en cours…');
    await sync(cal.id);
    setBusy(false);
  }

  async function del(c) {
    if (!window.confirm(`Se désabonner de « ${c.name || 'ce calendrier'} » ? Ses événements disparaîtront de Ratio.`)) return;
    await remove('calendars', c.id);
  }

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/agenda" />
        <h1 className="grow" style={{ fontSize: 30 }}>Calendriers</h1>
        <a className="btn" href={href('/categories')} style={{ fontSize: 13 }}>Catégories</a>
      </header>

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Mon calendrier</h2>
        <div className="card row" style={{ paddingRight: 8 }}>
          <span aria-hidden="true" className="bar" style={{ height: 36, background: 'linear-gradient(180deg,#FCCCDC,#E4DDD3)' }} />
          <div className="grow">
            <div style={{ fontWeight: 600 }}>Ratio</div>
            <div className="muted small">Partageable par lien iCal · {own} événement{own > 1 ? 's' : ''}</div>
          </div>
          <button className="link" style={{ minHeight: 44, padding: '0 8px', fontWeight: 600 }} onClick={copyFeed}>Copier le lien</button>
        </div>
        <div className="card stack" style={{ gap: 8 }}>
          <span className="field-label">Ce que voient les personnes qui ont le lien</span>
          <div className="segmented light" role="radiogroup" aria-label="Ce que montre le lien iCal">
            {[['tout', 'Tout'], ['occupe', 'Occupé seulement'], ['rien', 'Rien']].map(([id, label]) => (
              <button key={id} role="radio" aria-checked={share === id} onClick={() => setPrefs({ icalShare: id })}>{label}</button>
            ))}
          </div>
          <span className="muted small">
            {share === 'tout' ? 'Titres, lieux, notes et trajets de tes événements.'
              : share === 'occupe' ? 'Seulement les créneaux, nommés « Occupé » : ni titre, ni lieu, ni notes. Pratique si tu as partagé le lien.'
                : 'Le calendrier partagé apparaît vide. Tes événements restent dans Ratio.'}
            {' '}Vaut pour tous ceux qui ont le lien, toi compris : les calendriers abonnés se mettent à jour en général dans l’heure.
          </span>
        </div>
      </section>

      <section className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Abonnements iCal</h2>
        {calendars.map((c) => (
          <div key={c.id} className="card stack" style={{ gap: 6, paddingRight: 6 }}>
            <div className="row">
              <button className="cal-color" style={{ background: c.color }} aria-label={`Couleur de ${c.name || 'ce calendrier'}`} onClick={() => setColorOf(c.id)} />
              <div className="grow">
                <label>
                  <span className="sr-only">Nom du calendrier</span>
                  <input defaultValue={c.name} placeholder="Calendrier sans nom" key={c.name}
                    onBlur={(e) => { const v = e.target.value.trim(); if (v !== c.name) update('calendars', c.id, { name: v }); }}
                    onKeyDown={(e) => { if (e.key === 'Enter') e.currentTarget.blur(); }}
                    style={{ width: '100%', border: 'none', borderBottom: '1px dashed #4A4344', background: 'transparent', fontWeight: 600, fontSize: 15, padding: '0 0 2px', outline: 'none' }} />
                </label>
                <div className="muted small ellipsis" style={{ marginTop: 3 }}>
                  {hostOf(c.url)} · {c.last_error ? <span style={{ color: '#F2A7B5' }}>{/propre calendrier/i.test(c.last_error) ? c.last_error : 'erreur de synchro'}</span> : since(c.last_synced_at)}
                  {hidden[c.id] ? <> · {hidden[c.id]} doublon{hidden[c.id] > 1 ? 's' : ''} masqué{hidden[c.id] > 1 ? 's' : ''}</> : null}
                </div>
              </div>
            </div>
            <div className="row" style={{ gap: 4, justifyContent: 'flex-end' }}>
              <button className={'icon-btn' + (c.visible ? ' on' : ' ghost')} aria-pressed={c.visible}
                aria-label={`Afficher ${c.name || 'ce calendrier'} dans l’agenda`} title="Afficher dans l’agenda"
                onClick={() => update('calendars', c.id, { visible: !c.visible })}><Icon name="eye" size={20} /></button>
              <button className={'icon-btn' + (c.widget ? ' on' : ' ghost')} aria-pressed={c.widget}
                aria-label={`Proposer ${c.name || 'ce calendrier'} en widget`} title="Disponible en widget"
                onClick={() => update('calendars', c.id, { widget: !c.widget })}><Icon name="widget" size={20} /></button>
              <button className="icon-btn ghost" aria-label="Synchroniser maintenant" title="Synchroniser" onClick={() => sync(c.id)}><Icon name="sync" size={20} /></button>
              <button className="icon-btn ghost" aria-label={`Se désabonner de ${c.name || 'ce calendrier'}`} title="Se désabonner" onClick={() => del(c)}><Icon name="trash" size={20} /></button>
            </div>
          </div>
        ))}
        {!calendars.length && <p className="empty">Aucun abonnement. Ajoute le lien iCal d’un autre calendrier (travail, école, sport…).</p>}
        {calendars.length > 0 && <p className="muted small" style={{ margin: 0 }}>L’œil affiche le calendrier dans l’agenda ; le carré le rend disponible en widget.</p>}
      </section>

      <form className="sheet" onSubmit={subscribe}>
        <h2>Ajouter un lien iCal</h2>
        <label className="field">
          <span className="field-label">Adresse du calendrier (webcal:// ou https://)</span>
          <input className="input" type="text" inputMode="url" autoCapitalize="off" autoCorrect="off" placeholder="webcal://…/calendrier.ics"
            value={url} onChange={(e) => setUrl(e.target.value)} />
        </label>
        <Swatches value={color} onChange={setColor} />
        <button className="btn primary block" disabled={busy}>{busy ? 'Synchronisation…' : 'S’abonner'}</button>
        <p className="muted small" style={{ margin: 0 }}>Le nom est repris du calendrier, tu peux le renommer ensuite. Mise à jour automatique toutes les 30 min.</p>
      </form>
      {editing && (
        <Sheet title="Couleur du calendrier" onClose={() => setColorOf(null)}>
          <div className="stack" style={{ gap: 14 }}>
            <div className="between">
              <span style={{ width: 60 }} />
              <b className="ellipsis" style={{ maxWidth: '60%' }}>{editing.name || 'Calendrier'}</b>
              <button className="link" style={{ minHeight: 44 }} onClick={() => setColorOf(null)}>OK</button>
            </div>
            <p className="muted small" style={{ margin: 0 }}>Ses événements prennent cette couleur dans ton agenda.</p>
            <ColorField label="Couleur" value={editing.color} onChange={(color) => update('calendars', editing.id, { color })} />
          </div>
        </Sheet>
      )}
    </main>
  );
}
