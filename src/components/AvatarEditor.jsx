/* Ratio — Outils d'autiste : éditeur d'avatar (style Classique) et photo recadrée */
import { useEffect, useRef, useState } from 'react';
import { update, toast } from '../lib/store.js';
import { usePrefs } from '../lib/prefs.js';
import { href } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { Icon } from './ui.jsx';
import ColorButton from './ColorButton.jsx';
import { avatarUri, defaultAvatar, TOPS, HATS, EYES, BROWS, MOUTHS, BEARDS, CLOTHES, GLASSES, SKINS, HAIR_COLORS } from '../lib/avatars.js';
import { avatarStyleOf } from './PeopleParts.jsx';

const TABS = [['coiffure', 'Coiffure'], ['visage', 'Visage'], ['peau', 'Peau'], ['tenue', 'Tenue'], ['accessoires', 'Accessoires']];

function Swatch({ colors, value, onChange, label }) {
  return (
    <div className="pp-swr" role="radiogroup" aria-label={label}>
      {colors.map((c) => <button key={c} type="button" role="radio" aria-checked={String(value).toLowerCase() === c.toLowerCase()} aria-label={c} style={{ background: c }} onClick={() => onChange(c)} />)}
      <ColorButton value={value} onChange={onChange} label={`${label} : couleur libre`} size={38} className="pp-more" />
    </div>
  );
}

/** Grille de vignettes : chaque option dessinée sur l'avatar lui-même */
function Options({ person, a, k, list, onPick, style }) {
  return (
    <div className="pp-opts" role="radiogroup">
      {list.map(([id, label]) => (
        <button key={id} type="button" role="radio" aria-checked={a[k] === id} aria-label={label} className={a[k] === id ? 'on' : ''} onClick={() => onPick(id)}>
          <img src={avatarUri({ ...person, avatar: { ...a, [k]: id } }, style)} alt="" width="64" height="64" loading="lazy" />
          <small>{label}</small>
        </button>
      ))}
    </div>
  );
}

/* ---------- Photo ---------- */
function PhotoPane({ person, onSaved }) {
  const [src, setSrc] = useState(person.photo || null);
  const [img, setImg] = useState(null);
  const [view, setView] = useState({ x: 0, y: 0, z: 1 });
  const frame = useRef(null);
  const drag = useRef(null);
  const pointers = useRef(new Map());
  const fileTake = useRef(null), filePick = useRef(null);
  useEffect(() => { if (!src) { setImg(null); return; } const i = new Image(); i.onload = () => setImg(i); i.src = src; }, [src]);
  function load(e) {
    const f = e.target.files?.[0]; e.target.value = '';
    if (!f) return;
    const r = new FileReader();
    r.onload = () => { setSrc(r.result); setView({ x: 0, y: 0, z: 1 }); };
    r.onerror = () => toast('Impossible de lire cette photo.');
    r.readAsDataURL(f);
  }
  const S = 260; // taille du cadre
  const base = img ? Math.max(S / img.width, S / img.height) : 1;
  function down(e) { e.currentTarget.setPointerCapture?.(e.pointerId); pointers.current.set(e.pointerId, [e.clientX, e.clientY]); drag.current = { ...view, px: e.clientX, py: e.clientY, d: null }; }
  function move(e) {
    if (!drag.current || !pointers.current.has(e.pointerId)) return;
    pointers.current.set(e.pointerId, [e.clientX, e.clientY]);
    const pts = [...pointers.current.values()];
    if (pts.length >= 2) {
      const d = Math.hypot(pts[0][0] - pts[1][0], pts[0][1] - pts[1][1]);
      if (!drag.current.d) drag.current.d = d / view.z;
      setView((v) => ({ ...v, z: Math.min(5, Math.max(1, d / drag.current.d)) }));
    } else setView((v) => ({ ...v, x: drag.current.x + e.clientX - drag.current.px, y: drag.current.y + e.clientY - drag.current.py }));
  }
  function up(e) { pointers.current.delete(e.pointerId); if (!pointers.current.size) drag.current = null; else drag.current = { ...view, px: [...pointers.current.values()][0][0], py: [...pointers.current.values()][0][1], d: null }; }
  function save() {
    if (!img) return;
    const out = 320, c = document.createElement('canvas');
    c.width = out; c.height = out;
    const g = c.getContext('2d');
    const sc = base * view.z * (out / S);
    g.fillStyle = '#222'; g.fillRect(0, 0, out, out);
    g.drawImage(img, out / 2 + view.x * (out / S) - (img.width * sc) / 2, out / 2 + view.y * (out / S) - (img.height * sc) / 2, img.width * sc, img.height * sc);
    update('people', person.id, { photo: c.toDataURL('image/jpeg', 0.82), use_photo: true, updated_at: new Date().toISOString() });
    haptic('success');
    onSaved();
  }
  return (
    <div className="stack" style={{ gap: 12 }}>
      <div className="pp-crop" ref={frame} style={{ width: S, height: S }} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        {img ? <img src={src} alt="" draggable="false" style={{ width: img.width * base * view.z, height: img.height * base * view.z, transform: `translate(calc(-50% + ${view.x}px), calc(-50% + ${view.y}px))` }} />
          : <span className="muted small" style={{ padding: 20, textAlign: 'center' }}>Prends ou choisis une photo</span>}
      </div>
      {img && <>
        <p className="muted small" style={{ margin: 0, textAlign: 'center' }}>Fais glisser pour cadrer le visage, pince ou utilise le curseur pour zoomer.</p>
        <input type="range" min="1" max="5" step="0.01" value={view.z} onChange={(e) => setView((v) => ({ ...v, z: Number(e.target.value) }))} aria-label="Zoom" className="pp-zoom" />
      </>}
      <div className="row" style={{ gap: 8, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button type="button" className="btn" onClick={() => fileTake.current?.click()}><Icon name="M4 7h3l2-3h6l2 3h3v12H4zM12 10a3.5 3.5 0 1 0 0 7 3.5 3.5 0 0 0 0-7z" size={17} />Prendre une photo</button>
        <button type="button" className="btn" onClick={() => filePick.current?.click()}><Icon name="M4 5h16v14H4zM4 15l5-5 4 4 3-3 4 4" size={17} />Choisir</button>
      </div>
      <input ref={fileTake} type="file" accept="image/*" capture="user" hidden onChange={load} />
      <input ref={filePick} type="file" accept="image/*" hidden onChange={load} />
      <p className="muted small" style={{ margin: 0 }}>La photo reste privée, comme toute la fiche. L’avatar est gardé : tu peux revenir dessus à tout moment.</p>
      {person.photo && <button type="button" className="link" style={{ color: 'var(--muted)', alignSelf: 'flex-start' }} onClick={() => { update('people', person.id, { photo: null, use_photo: false }); setSrc(null); }}>Supprimer la photo</button>}
      <div className="q-foot"><button type="button" className="btn primary q-main" onClick={save} aria-disabled={!img}>{img ? 'Utiliser cette photo' : 'Ajoute une photo'}</button></div>
    </div>
  );
}

export function AvatarEditor({ person, onDone }) {
  const prefs = usePrefs();
  const style = avatarStyleOf(prefs);
  const [mode, setMode] = useState(person.use_photo ? 'photo' : 'avatar');
  const [a, setA] = useState(() => ({ ...defaultAvatar(person.name, person.data?.pronoms?.v), ...(person.avatar || {}) }));
  const [tab, setTab] = useState('coiffure');
  const set = (p) => setA((x) => ({ ...x, ...p }));
  const preview = { ...person, avatar: a, use_photo: false };
  function save() {
    update('people', person.id, { avatar: a, use_photo: false, updated_at: new Date().toISOString() });
    haptic('success');
    onDone();
  }
  return (
    <main className="screen no-tabs" style={{ gap: 14 }}>
      <header className="q-head" style={{ gridTemplateColumns: '44px 1fr auto' }}>
        <button type="button" className="icon-btn ghost back-btn" aria-label="Retour" onClick={onDone}><Icon name="back" /></button>
        <b>Image de {person.name}</b>
        <a className="ag-chip" href={href('/outils/reglages')}>Style</a>
      </header>
      <div className="segmented light" role="tablist" aria-label="Avatar ou photo">
        <button type="button" role="tab" aria-selected={mode === 'avatar'} onClick={() => setMode('avatar')}>Avatar</button>
        <button type="button" role="tab" aria-selected={mode === 'photo'} onClick={() => setMode('photo')}>Photo</button>
      </div>
      {mode === 'photo' ? <PhotoPane person={person} onSaved={onDone} /> : <>
        <div className="pp-preview"><img src={avatarUri(preview, style)} alt={`Avatar de ${person.name}`} width="150" height="150" /></div>
        {style !== 'avataaars' && <p className="muted small" style={{ margin: 0 }}>Avec le style choisi, seules les couleurs (peau, cheveux, tenue) et la barbe ou les lunettes sont reprises. Le style Classique permet tout le reste.</p>}
        <div className="ag-tools" role="tablist" aria-label="Partie de l’avatar">{TABS.map(([k, l]) => <button key={k} type="button" role="tab" aria-selected={tab === k} className={'ag-chip' + (tab === k ? ' on' : '')} onClick={() => setTab(k)}>{l}</button>)}</div>
        {tab === 'coiffure' && <>
          <Options person={person} a={a} k="top" list={TOPS} onPick={(top) => set({ top })} style="avataaars" />
          <span className="q-lab">{HATS.includes(a.top) ? 'Couleur du tissu' : 'Couleur des cheveux'}</span>
          {HATS.includes(a.top) ? <Swatch colors={['#262E33', '#5199E4', '#FF5C5C', '#F5C451', '#8DB051', '#E6E6E6', '#C9A2F0']} value={a.hatColor} onChange={(hatColor) => set({ hatColor })} label="Couleur du tissu" />
            : <Swatch colors={HAIR_COLORS.slice(0, 8)} value={a.hairColor} onChange={(hairColor) => set({ hairColor, facialHairColor: hairColor })} label="Couleur des cheveux" />}
        </>}
        {tab === 'visage' && <>
          <span className="q-lab">Yeux</span><Options person={person} a={a} k="eyes" list={EYES} onPick={(eyes) => set({ eyes })} style="avataaars" />
          <span className="q-lab">Sourcils</span><Options person={person} a={a} k="eyebrows" list={BROWS} onPick={(eyebrows) => set({ eyebrows })} style="avataaars" />
          <span className="q-lab">Bouche</span><Options person={person} a={a} k="mouth" list={MOUTHS} onPick={(mouth) => set({ mouth })} style="avataaars" />
          <span className="q-lab">Barbe</span><Options person={person} a={a} k="facialHair" list={BEARDS} onPick={(facialHair) => set({ facialHair })} style="avataaars" />
        </>}
        {tab === 'peau' && <><span className="q-lab">Couleur de peau</span><Swatch colors={SKINS} value={a.skinColor} onChange={(skinColor) => set({ skinColor })} label="Couleur de peau" /></>}
        {tab === 'tenue' && <>
          <Options person={person} a={a} k="clothing" list={CLOTHES} onPick={(clothing) => set({ clothing })} style="avataaars" />
          <span className="q-lab">Couleur de la tenue</span>
          <Swatch colors={['#262E33', '#5199E4', '#65C9FF', '#FF5C5C', '#FF488E', '#C9A2F0', '#8DB051', '#F5C451', '#E6E6E6']} value={a.clothesColor} onChange={(clothesColor) => set({ clothesColor })} label="Couleur de la tenue" />
        </>}
        {tab === 'accessoires' && <>
          <span className="q-lab">Lunettes</span>
          <Options person={person} a={a} k="accessories" list={GLASSES} onPick={(accessories) => set({ accessories })} style="avataaars" />
          {a.accessories !== 'none' && <><span className="q-lab">Couleur des lunettes</span><Swatch colors={['#262E33', '#5199E4', '#FF5C5C', '#F5C451', '#E6E6E6']} value={a.accessoriesColor} onChange={(accessoriesColor) => set({ accessoriesColor })} label="Couleur des lunettes" /></>}
        </>}
        <div className="q-foot"><button type="button" className="btn primary q-main" onClick={save}>Enregistrer l’avatar</button></div>
      </>}
    </main>
  );
}
