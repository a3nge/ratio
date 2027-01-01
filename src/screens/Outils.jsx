import { isPJ } from '../lib/design.js';
/* Ratio — Outils d'autiste : verrou (code, Face ID), accueil des outils, réglages */
import { useEffect, useRef, useState } from 'react';
import { useStore, toast } from '../lib/store.js';
import { usePrefs, setPrefs } from '../lib/prefs.js';
import { href, go } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { ask } from '../lib/ask.js';
import { Icon, Toggle, BackButton, DragHandle } from '../components/ui.jsx';
import { useDragSort } from '../lib/dragSort.js';
import Sheet from '../components/Sheet.jsx';
import { Foot } from '../components/Quick.jsx';
import { useVault, useUnlocked, startAutoLock, createVault, unlockWithCode, unlockWithPasskey, addPasskey, removePasskeys, passkeySupported, faceReadyHere, lock, changeCode } from '../lib/vault.js';
import { SECTIONS, FIELD_KINDS, useFields, sectionFields, setFieldCfg, addCustomField, removeCustomField, CARD_OPTIONS, cardOf, MAX_CARD, daysToBirthday, v, syncAllBirthdays } from '../lib/people.js';
import { AVATAR_STYLES, avatarUri } from '../lib/avatars.js';
import { PersonFace, PersonCard, LockIcon, PEOPLE_ICON, FACEID_ICON, avatarStyleOf } from '../components/PeopleParts.jsx';
import { PersonWizard } from '../components/PersonWizard.jsx';

/* ---------- Verrou ---------- */
function CodeInput({ value, onChange, label, autoFocus, onEnter }) {
  return (
    <input className="input pp-code" type="password" inputMode="numeric" autoComplete="off" value={value} aria-label={label} placeholder="••••••" autoFocus={autoFocus}
      onChange={(e) => onChange(e.target.value.replace(/\D/g, '').slice(0, 12))} onKeyDown={(e) => { if (e.key === 'Enter') onEnter?.(); }} />
  );
}

function SetupVault({ area = 'outils' }) {
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
  const [busy, setBusy] = useState(false);
  const short = code.length < 6 ? `Encore ${6 - code.length} chiffre${6 - code.length > 1 ? 's' : ''} au minimum.` : null;
  const mismatch = code2 && code2 !== code.slice(0, code2.length) ? 'Les deux codes ne sont pas identiques.' : null;
  const missing = short || (!code2 ? 'Tape ton code une deuxième fois.' : code2 !== code ? 'Les deux codes ne sont pas identiques.' : null);
  async function submit(e) {
    e.preventDefault();
    if (missing) return;
    setBusy(true);
    await createVault(code);
    haptic('success');
    setBusy(false);
  }
  return (
    <main className="screen pp-gate">
      <span className="pp-gate-back"><BackButton to={area === 'rib' ? '/comptes' : '/'} /></span>
      <span className="pp-lockicon"><LockIcon size={38} /></span>
      <h1 className="pp-gate-t">{area === 'rib' ? 'Protège tes RIB et cartes' : 'Protège tes Outils d’autiste'}</h1>
      <ul className="pp-perks">
        <li><Icon name="check" size={16} stroke={2.6} />Tout est chiffré sur ton téléphone avant d’être enregistré : même le serveur ne peut pas le lire.</li>
        <li><Icon name="check" size={16} stroke={2.6} />Un seul code protège les Outils d’autiste, tes RIB, tes bénéficiaires et tes cartes.</li>
        <li><Icon name="check" size={16} stroke={2.6} />Ensuite, tu pourras ouvrir ces espaces avec Face ID.</li>
      </ul>
      <form className="stack pp-gate-form" style={{ gap: 12 }} onSubmit={submit}>
        <label className="q-lab" htmlFor="pp-c1">Choisis un code (6 chiffres ou plus)</label>
        <CodeInput value={code} onChange={setCode} label="Code" autoFocus />
        {code && short && <span className="field-err" role="status">{short}</span>}
        <label className="q-lab" htmlFor="pp-c2">Confirme le code</label>
        <CodeInput value={code2} onChange={setCode2} label="Confirmer le code" />
        {mismatch && <span className="field-err" role="alert">⚠︎ {mismatch}</span>}
        <p className="muted small" style={{ margin: 0 }}>Si tu oublies ce code et que Face ID n’est pas activé, tes fiches et tes RIB ne pourront pas être récupérés. Un code de 8 chiffres ou plus est plus sûr.</p>
        <Foot label={busy ? 'Création…' : 'Créer mon code'} missing={busy ? null : missing} />
      </form>
    </main>
  );
}

function LockScreen({ area = 'outils' }) {
  const vault = useVault();
  const hasFace = (vault?.passkeys || []).length > 0;
  const [withCode, setWithCode] = useState(!hasFace);
  const [code, setCode] = useState('');
  const [err, setErr] = useState(null);
  const [busy, setBusy] = useState(false);
  async function face() {
    setBusy(true); setErr(null);
    const e = await unlockWithPasskey();
    setBusy(false);
    if (e) { setErr(e); setWithCode(true); } else haptic('success');
  }
  async function submit(e) {
    e?.preventDefault();
    if (code.length < 6) { setErr('Le code fait au moins 6 chiffres.'); return; }
    setBusy(true);
    const ok = await unlockWithCode(code);
    setBusy(false);
    if (!ok) { setErr('Code incorrect.'); setCode(''); haptic('error'); } else { haptic('success'); try { sessionStorage.setItem('ratio-offer-face', '1'); } catch { /* */ } }
  }
  return (
    <main className="screen pp-gate">
      <span className="pp-gate-back"><BackButton to={area === 'rib' ? '/comptes' : '/'} /></span>
      <span className="pp-lockicon"><LockIcon size={38} /></span>
      <h1 className="pp-gate-t">{area === 'rib' ? 'RIB et cartes sont verrouillés' : 'Outils d’autiste est verrouillé'}</h1>
      <p className="muted" style={{ textAlign: 'center', margin: 0, maxWidth: 320, lineHeight: 1.45 }}>{area === 'rib' ? 'Tes RIB, bénéficiaires et cartes' : 'Tes fiches'} sont chiffrés sur ton téléphone : personne d’autre, pas même le serveur, ne peut les lire.</p>
      <div className="stack pp-gate-form" style={{ gap: 10 }}>
        {withCode && (
          <form className="stack" style={{ gap: 10 }} onSubmit={submit}>
            <label className="q-lab">Ton code</label>
            <CodeInput value={code} onChange={(c) => { setCode(c); setErr(null); }} label="Code" autoFocus onEnter={submit} />
          </form>
        )}
        {err && <span className="field-err" role="alert">⚠︎ {err}</span>}
        {hasFace && <button type="button" className={'btn ' + (withCode ? '' : 'primary') + ' pp-big'} onClick={face} disabled={busy}><Icon name={FACEID_ICON} size={20} />{busy && !withCode ? 'Vérification…' : 'Déverrouiller avec Face ID'}</button>}
        {withCode ? <button type="button" className="btn primary pp-big" onClick={submit} disabled={busy}>{busy ? 'Vérification…' : 'Déverrouiller'}</button>
          : <button type="button" className="btn ghost" onClick={() => setWithCode(true)}>Utiliser mon code</button>}
      </div>
    </main>
  );
}

/** Tout ce qui est derrière le verrou */
export function Gate({ children, area = 'outils' }) {
  const ok = useStore((s) => s.peopleAvailable);
  const vault = useVault();
  const unlocked = useUnlocked();
  useEffect(() => { startAutoLock(); }, []);
  if (!ok) return <main className="screen"><h1 className="h1">{area === 'rib' ? 'RIB et cartes' : 'Outils d’autiste'}</h1><p className="banner soft">Pour protéger cet espace par un code, lance la migration 041_outils_autiste.sql dans Supabase.</p></main>;
  if (!vault) return <SetupVault area={area} />;
  if (!unlocked) return <LockScreen area={area} />;
  return <>{children}<FaceOffer /></>;
}

/** Après un déverrouillage par code : proposer Face ID sur cet appareil, s'il le permet */
function FaceOffer() {
  const [show, setShow] = useState(() => {
    try {
      return sessionStorage.getItem('ratio-offer-face') === '1' && passkeySupported() && !faceReadyHere() && localStorage.getItem('ratio-faceid-later') !== '1';
    } catch { return false; }
  });
  const [busy, setBusy] = useState(false);
  if (!show) return null;
  const close = (forever) => {
    try { sessionStorage.removeItem('ratio-offer-face'); if (forever) localStorage.setItem('ratio-faceid-later', '1'); } catch { /* */ }
    setShow(false);
  };
  async function on() {
    setBusy(true);
    const err = await addPasskey();
    setBusy(false);
    if (err) toast(err); else { haptic('success'); toast('Face ID est activé sur cet appareil.'); close(false); }
  }
  return (
    <div className="face-offer" role="dialog" aria-label="Activer Face ID">
      <span className="face-offer-ico"><Icon name={FACEID_ICON} size={22} /></span>
      <div className="grow" style={{ minWidth: 0 }}>
        <b style={{ display: 'block' }}>Ouvrir avec Face ID ?</b>
        <span className="muted small">Plus besoin de taper ton code sur cet appareil. Le code reste valable.</span>
        <div className="row" style={{ gap: 8, marginTop: 10, flexWrap: 'wrap' }}>
          <button type="button" className="btn primary sm" onClick={on} disabled={busy}>{busy ? 'Activation…' : 'Activer Face ID'}</button>
          <button type="button" className="btn sm" onClick={() => close(false)}>Plus tard</button>
          <button type="button" className="link small" style={{ minHeight: 44 }} onClick={() => close(true)}>Ne plus proposer</button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Accueil des outils ---------- */
export function OutilsHome() {
  const pjO = isPJ(usePrefs());
  const people = useStore((s) => s.people);
  const inquiries = useStore((s) => s.people_inquiries || []);
  const [wizard, setWizard] = useState(false);
  const me = people.find((p) => p.is_me);
  const others = people.filter((p) => !p.is_me);
  const soon = others.filter((p) => { const n = daysToBirthday(v(p, 'naissance')); return n != null && n <= 31; }).length;
  const recent = [...people].sort((a, b) => String(b.updated_at || b.created_at).localeCompare(String(a.updated_at || a.created_at))).slice(0, 6);
  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between" style={{ alignItems: 'flex-start' }}>
        <h1 style={{ fontSize: 32, lineHeight: 1.05 }}>Outils d’autiste</h1>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="ag-chip" onClick={() => { lock(); haptic(); }}><LockIcon size={15} />Verrouiller</button>
          {pjO && <a className="icon-btn settings-btn" href={href('/outils/reglages')} aria-label="Réglages des outils" title="Réglages des outils"><Icon name="gear" size={20} /></a>}
        </div>
      </header>
      <p className="muted small" style={{ margin: '-6px 0 0' }}>Privé : visible par toi seul. Se verrouille tout seul après quelques minutes.</p>
      <a className="pp-tool" href={href('/outils/personnes')} style={{ '--c': '#C9A2F0' }}>
        <span className="pp-tool-ic"><Icon name={PEOPLE_ICON} size={24} /></span>
        <span className="grow"><b>Personnes</b><small>{others.length} personne{others.length > 1 ? 's' : ''}{soon ? ` · ${soon} anniversaire${soon > 1 ? 's' : ''} dans le mois` : ''}</small></span>
        <Icon name="right" size={16} />
      </a>
      {me ? (
        <a className="pp-tool" href={href('/personne/' + me.id)} style={{ '--c': '#7EC4EE' }}>
          <PersonFace person={me} size={48} />
          <span className="grow"><b>Ma fiche</b><small>Ta taille, ton type, tes besoins</small></span>
          <Icon name="right" size={16} />
        </a>
      ) : (
        <button type="button" className="pp-tool" onClick={() => setWizard('me')} style={{ '--c': '#7EC4EE' }}>
          <span className="pp-tool-ic"><Icon name="M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21a8 8 0 0 1 16 0" size={24} /></span>
          <span className="grow"><b>Créer ma fiche</b><small>Pour te comparer aux autres et trancher ton propre type</small></span>
          <Icon name="right" size={16} />
        </button>
      )}
      <a className="pp-tool" href={href('/outils/trancher')} style={{ '--c': '#F5C451' }}>
        <span className="pp-tool-ic"><Icon name="M12 3v18M5 8l7-5 7 5M5 8l-2 6a4 4 0 0 0 6 0zM19 8l-2 6a4 4 0 0 0 6 0z" size={24} /></span>
        <span className="grow"><b>Trancher un type</b><small>{inquiries.length ? `${inquiries.filter((x) => x.status !== 'done').length} enquête${inquiries.filter((x) => x.status !== 'done').length > 1 ? 's' : ''} en cours` : 'Hypothèses, doutes, observations précises'}</small></span>
        <Icon name="right" size={16} />
      </a>
      <a className="pp-tool" href={href('/outils/simulations')} style={{ '--c': '#9BD46A' }}>
        <span className="pp-tool-ic"><Icon name="M4 19l5-6 4 4 7-9" size={24} /></span>
        <span className="grow"><b>Simulations</b><small>Compatibilité à deux ou en groupe, expliquée</small></span>
        <Icon name="right" size={16} />
      </a>
      <a className="pp-tool" href={href('/outils/personnes?vue=carte')} style={{ '--c': '#7EC4EE' }}>
        <span className="pp-tool-ic"><Icon name="M6 6a2 2 0 1 0 0 .01M18 6a2 2 0 1 0 0 .01M12 18a2 2 0 1 0 0 .01M7.5 7.5l3.5 9M16.5 7.5l-3.5 9M8 6h8" size={24} /></span>
        <span className="grow"><b>Carte relationnelle</b><small>Groupes, ponts et tensions</small></span>
        <Icon name="right" size={16} />
      </a>
      {recent.length > 0 && <>
        <span className="q-lab" style={{ marginTop: 4 }}>Récemment</span>
        <div className="row pp-recent">{recent.map((p) => <a key={p.id} href={href('/personne/' + p.id)} aria-label={p.name}><PersonFace person={p} size={52} /><small>{p.name}</small></a>)}</div>
      </>}
      {!pjO && <a className="ag-chip" style={{ alignSelf: 'flex-start' }} href={href('/outils/reglages')}><Icon name="gear" size={15} />Réglages des outils</a>}
      {wizard && <PersonWizard me={wizard === 'me'} onClose={() => setWizard(false)} onCreated={(p) => go('/personne/' + p.id)} />}
    </main>
  );
}

/* ---------- Réglages ---------- */
function CardSettings() {
  const prefs = usePrefs();
  const people = useStore((s) => s.people);
  const ids = cardOf(prefs);
  const box = useRef(null);
  const dnd = useDragSort((order) => setPrefs({ peopleCard: order }));
  const sample = people.find((p) => !p.is_me) || { name: 'Camille', data: { pronoms: { v: 'elle' }, relation: { v: 'Ami·e' }, mbti: { v: 'INFJ' }, ennea: { v: { type: 4, wing: 5, sub: 'sx' } }, naissance: { v: '1997-02-12' } }, avatar: {} };
  const toggle = (id) => {
    if (ids.includes(id)) setPrefs({ peopleCard: ids.filter((x) => x !== id) });
    else if (ids.length >= MAX_CARD) toast(`${MAX_CARD} informations au maximum : masque-en une d’abord.`);
    else setPrefs({ peopleCard: [...ids, id] });
  };
  const hidden = CARD_OPTIONS.filter((o) => !ids.includes(o.id));
  return (
    <section className="stack" style={{ gap: 10 }}>
      <h2 className="pp-h2">Cartes des personnes</h2>
      <p className="muted small" style={{ margin: 0 }}>Ce qui s’affiche sur chaque personne dans la bibliothèque. L’aperçu change en direct.</p>
      <div style={{ alignSelf: 'center', width: 190 }}><PersonCard person={sample} onClick={() => {}} /></div>
      <span className="q-lab">Affichées · {ids.length} sur {MAX_CARD} au maximum</span>
      <div className="card-rows" ref={box}>
        {ids.map((id) => { const o = CARD_OPTIONS.find((x) => x.id === id); return (
          <div key={id} data-id={id} className="drag-row item-row">
            <span className="grow">{o.label}</span>
            <button type="button" className="icon-btn ghost" aria-label={`Masquer ${o.label}`} onClick={() => toggle(id)}><Icon name="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z" size={18} /></button>
            <DragHandle dnd={dnd} id={id} box={() => box.current} label={o.label} />
          </div>
        ); })}
      </div>
      {hidden.length > 0 && <>
        <span className="q-lab">Masquées</span>
        <div className="card-rows">
          {hidden.map((o) => (
            <button key={o.id} type="button" className="item-row pp-row-btn" onClick={() => toggle(o.id)}>
              <span className="grow muted">{o.label}</span><span className="small" style={{ fontWeight: 700 }}>Afficher</span>
            </button>
          ))}
        </div>
      </>}
    </section>
  );
}

function FieldSheet({ field, section, onClose }) {
  const [label, setLabel] = useState(field?.label || '');
  const [kind, setKind] = useState(field?.kind || 'text');
  const [options, setOptions] = useState((field?.options || []).join(', '));
  function save(e) {
    e.preventDefault();
    if (!label.trim()) return;
    const opts = options.split(',').map((x) => x.trim()).filter(Boolean);
    if (!field) addCustomField({ section, label: label.trim(), kind, ...(kind === 'choice' || kind === 'multi' ? { options: opts } : {}) });
    else setFieldCfg(field.id, { label: label.trim(), ...(field.custom ? { kind, ...(kind === 'choice' || kind === 'multi' ? { options: opts } : {}) } : {}) });
    haptic();
    onClose();
  }
  return (
    <Sheet title={field ? 'Modifier le champ' : 'Nouveau champ'} onClose={onClose}>
      <form className="stack" style={{ gap: 14 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>{field ? 'Modifier le champ' : 'Nouveau champ'}</b><span /></div>
        <label className="q-lab" htmlFor="pp-fl">Nom du champ</label>
        <input id="pp-fl" className="input" value={label} onChange={(e) => setLabel(e.target.value)} autoFocus />
        {field?.base && field.label !== label && <span className="muted small">Nom d’origine : {field.label}</span>}
        {(!field || field.custom) && <>
          <span className="q-lab">Genre de champ</span>
          <div className="q-chips">{FIELD_KINDS.map(([k, l]) => <button key={k} type="button" className={kind === k ? 'on' : ''} aria-pressed={kind === k} onClick={() => setKind(k)}>{l}</button>)}</div>
          {(kind === 'choice' || kind === 'multi') && <><label className="q-lab" htmlFor="pp-fo">Choix proposés, séparés par des virgules</label><input id="pp-fo" className="input" value={options} onChange={(e) => setOptions(e.target.value)} placeholder="Oui, Non, Parfois" /></>}
        </>}
        {field?.custom && <button type="button" className="q-danger" onClick={async () => { if (await ask(`Supprimer le champ « ${field.label} » ? Les valeurs déjà saisies ne s’afficheront plus.`)) { removeCustomField(field.id); onClose(); } }}><Icon name="trash" size={17} />Supprimer le champ</button>}
        <Foot label={field ? 'Enregistrer' : 'Ajouter le champ'} missing={!label.trim() ? 'Donne un nom au champ.' : null} />
      </form>
    </Sheet>
  );
}

function FieldsSettings() {
  const fields = useFields();
  const [sec, setSec] = useState('essentiel');
  const [sheet, setSheet] = useState(null); // { field } | { new: true }
  const list = sectionFields(fields, sec, true).filter((f) => !['mbti', 'ennea'].includes(f.kind));
  return (
    <section className="stack" style={{ gap: 10 }}>
      <h2 className="pp-h2">Champs des fiches</h2>
      <p className="muted small" style={{ margin: 0 }}>Renomme, masque ou ajoute des champs. Ça vaut pour toutes les personnes.</p>
      <div className="ag-tools" role="tablist" aria-label="Section">{SECTIONS.map((s) => <button key={s.id} type="button" role="tab" aria-selected={sec === s.id} className={'ag-chip' + (sec === s.id ? ' on' : '')} onClick={() => setSec(s.id)}>{s.secret && <LockIcon size={13} />}{s.label}</button>)}</div>
      <div className="card-rows">
        {list.map((f) => (
          <div key={f.id} className="item-row">
            <button type="button" className="grow pp-row-btn" style={{ textAlign: 'left', minHeight: 46 }} onClick={() => setSheet({ field: f })}>
              <span style={{ display: 'block', fontWeight: 600, opacity: f.hidden ? 0.5 : 1 }}>{f.label}</span>
              <small className="muted">{FIELD_KINDS.find(([k]) => k === f.kind)?.[1]}{f.custom ? ' · ajouté par toi' : ''}{f.hidden ? ' · masqué' : ''}</small>
            </button>
            <button type="button" className="ag-chip" onClick={() => setFieldCfg(f.id, { hidden: !f.hidden })}>{f.hidden ? 'Afficher' : 'Masquer'}</button>
          </div>
        ))}
      </div>
      <button type="button" className="btn" style={{ alignSelf: 'flex-start' }} onClick={() => setSheet({ new: true })}><Icon name="plus" size={17} stroke={2.4} />Ajouter un champ</button>
      {sheet && <FieldSheet field={sheet.field} section={sec} onClose={() => setSheet(null)} />}
    </section>
  );
}

function StyleSettings() {
  const prefs = usePrefs();
  const style = avatarStyleOf(prefs);
  const people = useStore((s) => s.people);
  const sample = people[0] || { name: 'Camille', data: { pronoms: { v: 'elle' } }, avatar: {} };
  return (
    <section className="stack" style={{ gap: 10 }}>
      <h2 className="pp-h2">Style des avatars</h2>
      <p className="muted small" style={{ margin: 0 }}>Le même style pour toute la bibliothèque. Les choix faits (cheveux, peau, tenue) sont repris au mieux.</p>
      <div className="pp-styles" role="radiogroup" aria-label="Style des avatars">
        {AVATAR_STYLES.map((s) => (
          <button key={s.id} type="button" role="radio" aria-checked={style === s.id} className="pp-style" onClick={() => { haptic(); setPrefs({ peopleAvatarStyle: s.id }); }}>
            <img src={avatarUri(sample, s.id)} alt="" width="88" height="88" />
            <b>{s.label}</b><small>{s.sub}</small>
          </button>
        ))}
      </div>
    </section>
  );
}

function LockSettings() {
  const prefs = usePrefs();
  const vault = useVault();
  const [codeSheet, setCodeSheet] = useState(false);
  const has = (vault?.passkeys || []).length > 0;
  const delay = Number(prefs.peopleLockMin) || 5;
  async function face() {
    const err = await addPasskey();
    if (err) toast(err); else { haptic('success'); toast('Face ID est activé.'); }
  }
  return (
    <section className="stack" style={{ gap: 10 }}>
      <h2 className="pp-h2">Verrou</h2>
      <div className="card-rows">
        <div className="item-row" style={{ minHeight: 56 }}>
          <span className="grow"><b style={{ display: 'block' }}>Face ID</b><small className="muted">{!passkeySupported() ? 'Non disponible sur cet appareil' : faceReadyHere() ? 'Activé sur cet appareil' : has ? 'Activé sur un autre appareil : active-le aussi ici' : 'Ouvrir sans taper le code'}</small></span>
          {passkeySupported() && !faceReadyHere() && <button type="button" className="ag-chip" onClick={face}>{has ? 'Activer ici' : 'Activer'}</button>}
          {has && <button type="button" className="ag-chip" onClick={async () => { if (await ask('Désactiver Face ID sur tous tes appareils ? Il faudra taper ton code.')) { removePasskeys(); try { localStorage.removeItem('ratio-passkeys'); } catch { /* */ } } }}>Désactiver</button>}
        </div>
        <button type="button" className="item-row pp-row-btn" style={{ minHeight: 52 }} onClick={() => setCodeSheet(true)}><span className="grow" style={{ textAlign: 'left' }}>Changer le code</span><Icon name="right" size={16} /></button>
      </div>
      <span className="q-lab">Se verrouille tout seul après</span>
      <div className="q-chips" role="radiogroup" aria-label="Délai de verrouillage">{[1, 5, 15, 30].map((m) => <button key={m} type="button" role="radio" aria-checked={delay === m} className={delay === m ? 'on' : ''} onClick={() => setPrefs({ peopleLockMin: m })}>{m} min</button>)}</div>
      {codeSheet && <ChangeCodeSheet onClose={() => setCodeSheet(false)} />}
    </section>
  );
}
function ChangeCodeSheet({ onClose }) {
  const [code, setCode] = useState('');
  const [code2, setCode2] = useState('');
  const missing = code.length < 6 ? 'Le code fait au moins 6 chiffres.' : code2 !== code ? 'Les deux codes ne sont pas identiques.' : null;
  async function save(e) {
    e.preventDefault();
    if (missing) return;
    await changeCode(code);
    haptic('success'); toast('Code changé.');
    onClose();
  }
  return (
    <Sheet title="Changer le code" onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={save}>
        <div className="q-head"><button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button><b>Changer le code</b><span /></div>
        <label className="q-lab">Nouveau code</label><CodeInput value={code} onChange={setCode} label="Nouveau code" autoFocus />
        <label className="q-lab">Confirme le nouveau code</label><CodeInput value={code2} onChange={setCode2} label="Confirmer" />
        <Foot label="Changer le code" missing={missing} />
      </form>
    </Sheet>
  );
}

export function OutilsSettings() {
  const prefs = usePrefs();
  return (
    <main className="screen no-tabs" style={{ gap: 22 }}>
      <header className="row" style={{ gap: 8 }}><BackButton to="/outils" /><h1 style={{ fontSize: 28 }}>Réglages des outils</h1></header>
      <CardSettings />
      <FieldsSettings />
      <StyleSettings />
      <section className="stack" style={{ gap: 10 }}>
        <h2 className="pp-h2">Anniversaires</h2>
        <Toggle checked={prefs.peopleBirthdays !== false} onChange={(on) => { setPrefs({ peopleBirthdays: on }); setTimeout(syncAllBirthdays, 50); }} label="Ajouter les anniversaires à l’Agenda" />
      </section>
      <LockSettings />
      <section className="stack" style={{ gap: 6 }}>
        <h2 className="pp-h2">Crédits</h2>
        <p className="muted small" style={{ margin: 0 }}>Avatars dessinés avec DiceBear : {AVATAR_STYLES.map((s) => s.credit).join(' ; ')}. Descriptions des fonctions et de l’ennéagramme rédigées pour Ratio d’après C. G. Jung, J. Beebe, la socionique, C. Naranjo, B. Chestnut, D. Riso et R. Hudson.</p>
      </section>
    </main>
  );
}
