import { ask } from '../lib/ask.js';
import { useEffect, useRef, useState } from 'react';
import { useStore, updateProfile, callFunction, signOut, resetDemo, toast, getState, setCollaborator, openPasswordChange } from '../lib/store.js';
import { Face, personOf } from '../components/People.jsx';
import { fileToAvatar } from '../lib/image.js';
import { supabase, isDemo, SUPABASE_URL } from '../lib/supabase.js';
import { buildWidgetScript } from '../lib/widgetScript.js';
import { href } from '../lib/router.js';
import { BackButton, Icon, Toggle, DragHandle } from '../components/ui.jsx';
import ColorField from '../components/ColorField.jsx';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { FONTS, loadAllFonts } from '../lib/fonts.js';
import Sheet from '../components/Sheet.jsx';
import { PJ_TABS, pjOf, isPJ, colorLabel, sameHueInk } from '../lib/design.js';
import { TAB_CATALOG, chosenTabs, TabIcon } from '../components/ui.jsx';
import { IconPicker } from '../components/DayParts.jsx';
import { useDragSort } from '../lib/dragSort.js';
import GrainSettings from '../components/GrainSettings.jsx';
import GlassIcon from '../components/GlassIcon.jsx';
import PJAppearance from '../components/PJAppearance.jsx';
import RubriqueSettings, { RUBRIQUES } from '../components/RubriqueSettings.jsx';
import PaletteSettings from '../components/PaletteSettings.jsx';
import NotificationSettings from '../components/NotificationSettings.jsx';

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

function Widgets() {
  const profile = useStore((s) => s.profile);
  const calendars = useStore((s) => s.calendars);
  const lists = useStore((s) => s.lists);
  if (isDemo) return (
    <section className="stack"><p className="banner">Disponible une fois Supabase configuré.</p></section>
  );
  const api = `${SUPABASE_URL}/functions/v1/widget?token=${profile?.widget_token}`;
  const app = window.location.origin + window.location.pathname;
  const params = [
    { p: 'agenda', l: 'Agenda des 3 prochains jours' },
    { p: 'semaine', l: 'Agenda horizontal : un jour par colonne (widget moyen ou grand)' },
    { p: 'rebours', l: 'Prochain compte à rebours' },
    { p: 'courses', l: 'Liste de courses' },
    { p: 'journee', l: 'Journée : tâche en cours et suivantes' },
    { p: 'frise', l: 'Journée verticale : la frise des heures (widget grand ou petit)' },
    { p: 'frise:haut', l: 'Colonne verticale, moitié haute : un petit widget, avec « frise:bas » juste en dessous' },
    { p: 'frise:bas', l: 'Colonne verticale, moitié basse : la suite de « frise:haut »' },
    ...calendars.filter((c) => c.widget && c.name).map((c) => ({ p: `calendrier:${c.name}`, l: `Calendrier « ${c.name} »` })),
    ...lists.filter((l) => l.kind !== 'courses').slice(0, 4).map((l) => ({ p: `liste:${l.name}`, l: `Liste « ${l.name} »` })),
  ];

  async function newToken() {
    if (!await ask('Créer un nouveau lien secret ? Les widgets déjà installés cesseront de fonctionner jusqu’à ce que tu recopies le script.')) return;
    const bytes = crypto.getRandomValues(new Uint8Array(18));
    await updateProfile({ widget_token: Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('') });
    toast('Nouveau lien créé : recopie le script dans Scriptable.');
  }

  return (
    <section className="stack">
      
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
        
        <p className="banner" style={{ margin: 0 }}>Pour personnaliser ton profil (nom, pronoms, couleur, photo), lance la migration <b>024_collaboration.sql</b> dans Supabase (étape L du README).</p>
      </section>
    );
  }
  return (
    <section className="stack">
      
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

/* ---------- Apparence : deux designs, chacun avec ses réglages, gardés séparément ---------- */
function Appearance() {
  const prefs = usePrefs();
  const pj = isPJ(prefs);
  return (
    <section className="stack" style={{ gap: 18 }}>
      <div className="card stack" style={{ gap: 10 }}>
        <span className="field-label">Design</span>
        <div className="segmented light" role="radiogroup" aria-label="Design">
          {[['original', 'Original'], ['pleinjour', 'Plein Jour']].map(([id, l]) => (
            <button key={id} type="button" role="radio" aria-checked={(prefs.design || 'original') === id} onClick={() => setPrefs({ design: id === 'original' ? null : id })}>{l}</button>
          ))}
        </div>
        <span className="muted small">{pj
          ? 'Plein Jour : fond sombre, verre sur les commandes, une couleur par rubrique, icônes en verre. Tes réglages du design Original sont gardés de côté.'
          : 'Original : le design d’origine de Ratio. Tes réglages Plein Jour sont gardés de côté si tu y reviens.'}</span>
      </div>
      {pj ? <PJAppearance /> : <ClassicAppearance />}
    </section>
  );
}

function ColorRow({ label, value, auto, onPick, onReset, sub, compact }) {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button type="button" className={'pj-row' + (compact ? ' compact' : '')} onClick={() => setOpen(true)} aria-label={`${label} : ${value ? colorLabel(value) : 'Auto'}`}>
        {compact ? <span className="muted small">{compact}</span> : <span className="grow" style={{ textAlign: 'left' }}><b style={{ display: 'block', fontWeight: 600 }}>{label}</b>{sub && <span className="muted small">{sub}</span>}</span>}
        <span className={'pj-pick' + (value ? '' : ' auto')}>{value ? colorLabel(value) : 'Auto'}<i style={{ background: value || auto || 'transparent' }} /></span>
      </button>
      {open && (
        <Sheet title={label} onClose={() => setOpen(false)}>
          <ColorField label={label} value={value || auto || '#111113'} onChange={onPick} />
          <button className="btn block" onClick={() => { onReset(); setOpen(false); }}>Revenir à Auto</button>
        </Sheet>
      )}
    </>
  );
}

function PleinJourAppearance() {
  const prefs = usePrefs();
  const pj = pjOf(prefs);
  const save = (patch) => setPrefs({ pj: { ...pjOf(prefs), ...patch } });
  const setTab = (id, patch) => {
    const tabs = { ...(pj.tabs || {}) };
    const next = { ...(tabs[id] || {}), ...patch };
    Object.keys(next).forEach((k) => next[k] == null && delete next[k]);
    if (Object.keys(next).length) tabs[id] = next; else delete tabs[id];
    save({ tabs });
  };
  const seg = (label, key, opts, sub) => (
    <div className="field">
      <span className="field-label">{label}</span>
      <div className="segmented light" role="radiogroup" aria-label={label}>
        {opts.map(([id, l]) => <button key={id} type="button" role="radio" aria-checked={pj[key] === id} onClick={() => save({ [key]: id })}>{l}</button>)}
      </div>
      {sub && <span className="muted small">{sub}</span>}
    </div>
  );
  return (
    <>
      <div className="stack" style={{ gap: 8 }}>
        <h2 className="caps">Onglets</h2>
        <span className="muted small">Par défaut, tout est en noir et blanc. Donne une couleur de fond à un onglet (son texte, son verre et son bouton principal s’accordent tout seuls), et si tu veux un halo de couleur en haut de l’écran.</span>
        <div className="card-rows">
          {PJ_TABS.map((t) => {
            const c = pj.tabs?.[t.id] || {};
            return (
              <div key={t.id} className="pj-tab">
                <b>{t.label}</b>
                <div className="pj-picks">
                  <ColorRow compact="Fond" label={`Fond · ${t.label}`} value={c.bg} onPick={(v) => setTab(t.id, { bg: v })} onReset={() => setTab(t.id, { bg: null, ink: null })} />
                  {c.bg && <ColorRow compact="Texte" label={`Texte · ${t.label}`} value={c.ink} auto={sameHueInk(c.bg)} onPick={(v) => setTab(t.id, { ink: v })} onReset={() => setTab(t.id, { ink: null })} />}
                  <ColorRow compact="Halo" label={`Halo · ${t.label}`} value={c.halo} onPick={(v) => setTab(t.id, { halo: v })} onReset={() => setTab(t.id, { halo: null })} />
                </div>
              </div>
            );
          })}
        </div>
      </div>
      <div className="card stack" style={{ gap: 14 }}>
        {seg('Couleur d’une liste, d’un voyage, d’une pièce… ouverts', 'listMode', [['aucun', 'Aucun'], ['halo', 'Halo'], ['complet', 'Complet']], 'Halo : une lueur de sa couleur en haut de la page. Complet : sa couleur devient le fond de la page.')}
        {seg('Barre d’onglets', 'tabbar', [['flottante', 'Flottante'], ['attachee', 'Attachée']])}
        <ColorRow label="Bouton principal" value={pj.button} sub="Auto : la couleur de fond de l’onglet (blanc sur le noir et blanc)" onPick={(v) => save({ button: v })} onReset={() => save({ button: null })} />
      </div>
      <a className="card row" href={href('/reglages/police')}><Icon name="M4 20l6-16h1l6 16M7 14h8" size={18} /><span className="grow">Police des titres (Plein Jour)</span><Icon name="right" size={16} /></a>
    </>
  );
}

function ClassicAppearance() {
  const prefs = usePrefs();
  const accent = prefs.accent || '#FCCCDC';
  return (
    <section className="stack">
      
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
      <a className="card row" href={href('/reglages/grain')}><Icon name="M4 4h.01M9 4h.01M14 4h.01M19 4h.01M6.5 8h.01M11.5 8h.01M16.5 8h.01M4 12h.01M9 12h.01M14 12h.01M19 12h.01M6.5 16h.01M11.5 16h.01M16.5 16h.01M4 20h.01M9 20h.01M14 20h.01M19 20h.01" size={18} /><span className="grow">Grain et textures</span><Icon name="right" size={16} /></a>
    </section>
  );
}

/** Police des titres : aperçu de chaque police dans sa propre écriture */
function FontPicker() {
  const prefs = usePrefs();
  const pjOn = isPJ(prefs);
  const cur = (pjOn ? pjOf(prefs).font : prefs.font) || 'Bricolage Grotesque';
  const choose = (id) => { const v = id === 'Bricolage Grotesque' ? null : id; if (pjOn) setPrefs({ pj: { ...pjOf(prefs), font: v } }); else setPrefs({ font: v }); };
  useEffect(() => { loadAllFonts(); }, []);
  return (
    <section className="stack">
      <p className="muted small" style={{ margin: 0 }}>Pour les titres, les grands chiffres et les noms de listes. Le texte courant reste en Inter, très lisible.</p>
      {[['Classiques', FONTS.filter((f) => !f.extra)], ['Extravagantes', FONTS.filter((f) => f.extra)]].map(([label, group]) => (
        <div key={label} className="stack" style={{ gap: 8 }}>
          <h2 className="caps" style={{ margin: '6px 0 0' }}>{label}</h2>
          {label === 'Extravagantes' && <p className="muted small" style={{ margin: 0 }}>Très marquées, comme les polices des stories Instagram : idéales pour de grands titres.</p>}
          <div className="font-grid" role="radiogroup" aria-label={`Police des titres : ${label.toLowerCase()}`}>
            {group.map((f) => (
              <button key={f.id} type="button" role="radio" aria-checked={cur === f.id} className="font-card" onClick={() => choose(f.id)}>
                <span className="font-sample" style={{ fontFamily: `'${f.id}', system-ui` }}>Ratio · Été 26</span>
                <span className="small"><b>{f.id}</b><span className="muted"> · {f.style}</span></span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </section>
  );
}

/** Barre d'onglets : 2 à 5 onglets, dans l'ordre voulu, avec leur icône */
function TabsSettings() {
  const prefs = usePrefs();
  const banked = useStore((s) => s.bank_accounts?.length > 0);
  const tabs = chosenTabs(prefs, banked);
  const listRef = useRef(null);
  const [iconFor, setIconFor] = useState(null);
  const save = (next) => setPrefs({ tabs: next.map((t) => ({ id: t.id, ...(t.customIcon ? { icon: t.icon } : {}) })) });
  const dnd = useDragSort((ids) => save(ids.map((id) => tabs.find((t) => t.id === id))));
  const others = TAB_CATALOG.filter((c) => !tabs.some((t) => t.id === c.id));
  const editing = tabs.find((t) => t.id === iconFor);
  return (
    <section className="stack">
      <p className="muted small" style={{ margin: 0 }}>{isPJ(prefs) ? 'Sur téléphone, les 4 premiers s’affichent dans la barre, avec « Plus » et le bouton « + ». Sur ordinateur, tous sont dans la barre latérale. Glisse ≡ pour l’ordre.' : 'De 2 à 5 onglets en bas de l’écran. Glisse ≡ pour l’ordre, touche une icône pour la changer.'}</p>
      <div className="tabs-preview" aria-hidden="true">
        {tabs.map((t) => <span key={t.id}>{isPJ(prefs) && !t.customIcon ? <GlassIcon kind={t.id} size={26} /> : <TabIcon icon={t.icon} size={22} />}{t.label}</span>)}
      </div>
      <div className="card-rows" ref={listRef}>
        {tabs.map((t) => (
          <div key={t.id} data-id={t.id} className="drag-row item-row">
            <button className="tab-icon-btn" onClick={() => setIconFor(t.id)} aria-label={`Changer l’icône de ${t.label}`}>{isPJ(prefs) && !t.customIcon ? <GlassIcon kind={t.id} size={32} /> : <TabIcon icon={t.icon} size={22} />}</button>
            <span className="grow">{t.label}{t.customIcon ? <span className="muted small"> · icône perso</span> : null}</span>
            <button className="icon-btn sm ghost" disabled={tabs.length <= 2} aria-label={`Retirer ${t.label} de la barre`} onClick={() => save(tabs.filter((x) => x.id !== t.id))}><Icon name="M5 12h14" size={18} stroke={2.4} /></button>
            <DragHandle dnd={dnd} id={t.id} box={() => listRef.current} label={`${t.label}`} />
          </div>
        ))}
      </div>
      {others.length > 0 && (
        <>
          <span className="field-label">À ajouter{tabs.length >= 5 ? ' (retire d’abord un onglet : 5 au plus)' : ''}</span>
          <div className="card-rows">
            {others.map((c) => (
              <div key={c.id} className="item-row">
                <span className="tab-icon-btn" style={{ opacity: 0.6 }}>{isPJ(prefs) ? <GlassIcon kind={c.id} size={32} /> : <TabIcon icon={c.icon} size={22} />}</span>
                <span className="grow">{c.label}</span>
                <button className="icon-btn sm" disabled={tabs.length >= 5} aria-label={`Ajouter ${c.label} à la barre`} onClick={() => save([...tabs, { ...c, customIcon: false }])}><Icon name="plus" size={18} stroke={2.4} /></button>
              </div>
            ))}
          </div>
        </>
      )}
      {prefs.tabs && <button className="link" style={{ alignSelf: 'flex-start', color: 'var(--muted)' }} onClick={() => setPrefs({ tabs: null })}>Rétablir la barre d’origine</button>}
      {editing && (
        <IconPicker value={editing.customIcon ? editing.icon : null} color="#FCCCDC"
          onPick={(icon) => save(tabs.map((t) => (t.id === editing.id ? { ...t, icon, customIcon: true } : t)))}
          onClose={() => setIconFor(null)} />
      )}
      {editing?.customIcon && <button className="link" onClick={() => { save(tabs.map((t) => (t.id === editing.id ? { ...t, customIcon: false } : t))); setIconFor(null); }}>Icône d’origine pour « {editing.label} »</button>}
    </section>
  );
}

/* ---------- Réglages : une page d'accueil rangée par thèmes, puis une page par thème ---------- */
const GROUPS = [
  { title: 'Toi', items: [
    { id: 'profil', label: 'Profil', desc: 'Nom, pronoms, couleur, photo', icon: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM5 21a7 7 0 0 1 14 0' },
    { id: 'compte', label: 'Compte', desc: 'Adresse, mot de passe, déconnexion', icon: 'logout' },
  ] },
  { title: 'Personnalisation', items: [
    { id: 'grain', label: 'Grain', desc: 'Intensité, par type d’élément et par rubrique', icon: 'M4 4h.01M9 4h.01M14 4h.01M19 4h.01M6.5 8h.01M11.5 8h.01M16.5 8h.01M4 12h.01M9 12h.01M14 12h.01M19 12h.01M6.5 16h.01M11.5 16h.01M16.5 16h.01M4 20h.01M9 20h.01M14 20h.01M19 20h.01' },
    { id: 'apparence', label: 'Apparence', desc: 'Couleur d’accent, texte sur l’accent', icon: 'M12 3a9 9 0 1 0 0 18c1 0 1.5-.7 1.5-1.5 0-1.2-1-1.5-1-2.5 0-.8.7-1.5 1.5-1.5H16a5 5 0 0 0 5-5c0-4-4-7.5-9-7.5zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01' },
    { id: 'police', label: 'Police des titres', desc: '17 styles au choix', icon: 'M4 20l6-16h1l6 16M7 14h8' },
    { id: 'palettes', label: 'Palettes', desc: 'Tes combos fond + texte, à retrouver partout', icon: 'M12 3a9 9 0 1 0 0 18c1.2 0 1.7-1 1.2-2-.6-1.2.2-2.5 1.6-2.5H17a4 4 0 0 0 4-4C21 6.6 17 3 12 3zM7.5 11.5h.01M10 7.5h.01M15 7.5h.01' },
    { id: 'onglets', label: 'Barre de rubriques', desc: 'Rubriques en bas de l’écran, ordre, icônes', icon: 'M3 17h18M6 20h.01M12 20h.01M18 20h.01M5 4h14v10H5z' },
    { id: 'accueil', label: 'Écran d’accueil', desc: 'Modules, tuiles, compte à rebours', icon: 'home', to: '/?modifier=1' },
  ] },
  { title: 'Rubriques', items: RUBRIQUES.map((r) => ({ id: 'r-' + r.id, label: r.label, desc: rubDesc(r), icon: TAB_CATALOG.find((t) => t.id === r.id)?.icon || 'gear' })) },
  { title: 'Connexions', items: [
    { id: 'notifications', label: 'Notifications', desc: 'Rappels, résumé, Journée, Ménage, Partage…', icon: 'M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9M10.3 21a1.9 1.9 0 0 0 3.4 0' },
    { id: 'widgets', label: 'Widgets iPhone', desc: 'Scriptable, écran d’accueil du téléphone', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  ] },
];
function rubDesc(r) {
  const own = r.links[0]?.[1].split(/[,;]| et /)[0];
  return own ? `${own}, barre, accueil, grain` : 'Barre, accueil, grain';
}
const TITLES = { ...Object.fromEntries(GROUPS.flatMap((g) => g.items.map((i) => [i.id, i.label]))), agenda: 'Agenda' };

export default function Settings({ sub = '', query = {} }) {
  const prefsAll = usePrefs();
  const [email, setEmail] = useState('');
  useEffect(() => { if (supabase) supabase.auth.getUser().then(({ data }) => setEmail(data.user?.email || '')); }, []);
  if (sub && TITLES[sub]) {
    return (
      <main className="screen no-tabs" style={{ gap: 22 }}>
        <header className="row" style={{ gap: 8 }}>
          <BackButton to="/reglages" />
          <h1 style={{ fontSize: 28 }}>{TITLES[sub]}</h1>
        </header>
        {sub === 'profil' && <Profile />}
        {sub === 'apparence' && <Appearance />}
        {sub === 'grain' && <GrainSettings />}
        {sub === 'police' && <FontPicker />}
        {sub === 'onglets' && <TabsSettings />}
        {sub === 'notifications' && <NotificationSettings query={query} />}
        {sub === 'widgets' && <Widgets />}
        {sub.startsWith('r-') && <RubriqueSettings id={sub.slice(2)} />}
        {sub === 'palettes' && <PaletteSettings />}
        {sub === 'agenda' && (
          <section className="stack">
            <a className="card row" href={href('/categories')}><Icon name="M4 6h16M4 12h16M4 18h10" size={18} /><span className="grow">Catégories et sous-catégories</span><Icon name="right" size={16} /></a>
            <a className="card row" href={href('/calendriers')}><Icon name="calendar" size={18} /><span className="grow">Calendriers abonnés et lien de ton agenda</span><Icon name="right" size={16} /></a>
          </section>
        )}
        {sub === 'compte' && (
          <section className="stack">
            {isDemo ? (
              <button className="btn block" onClick={async () => { if (await ask('Remettre les données de démonstration à zéro ?')) resetDemo(); }}>
                <Icon name="sync" size={18} />Réinitialiser la démo
              </button>
            ) : (
              <div className="card row">
                <span className="grow ellipsis">{email}</span>
                <button className="btn" onClick={async () => { if (await ask('Se déconnecter de Ratio ?')) signOut(); }}><Icon name="logout" size={18} />Se déconnecter</button>
              </div>
            )}
            {!isDemo && <button className="item-row card" style={{ minHeight: 56, width: '100%', font: 'inherit', color: 'inherit', textAlign: 'left' }} onClick={openPasswordChange}><Icon name="M7 11V8a5 5 0 0 1 10 0v3M6 11h12v9H6z" size={18} /><span className="grow">Changer mon mot de passe</span><Icon name="right" size={16} /></button>}
          </section>
        )}
      </main>
    );
  }
  const pjOn = isPJ(prefsAll);
  return (
    <main className="screen no-tabs" style={{ gap: 20 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/" />
        <h1 style={{ fontSize: 30 }}>Réglages</h1>
      </header>
      {GROUPS.map((g) => (
        <section key={g.title} className="stack" style={{ gap: 8 }}>
          <h2 className="caps">{g.title}</h2>
          <div className="card-rows settings-rows">
            {g.items.filter((i) => !(pjOn && i.id === 'grain')).map((i) => (
              <a key={i.id} className="item-row" href={href(i.to || '/reglages/' + i.id)}>
                {pjOn && i.id.startsWith('r-') ? <GlassIcon kind={i.id.slice(2)} size={34} /> : <span className="settings-ico"><Icon name={i.icon} size={18} /></span>}
                <span className="grow"><b style={{ display: 'block', fontWeight: 600 }}>{i.label}</b><span className="muted small">{i.id === 'compte' && email ? email : i.id === 'apparence' ? (pjOn ? 'Design Plein Jour · couleurs des onglets' : 'Design Original · couleur d’accent') : (pjOn ? String(i.desc).replace(/, grain$/, '').replace(/, grain,/, ',') : i.desc)}</span></span>
                <Icon name="right" size={16} />
              </a>
            ))}
          </div>
        </section>
      ))}
    </main>
  );
}
