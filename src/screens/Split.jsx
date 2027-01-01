import GlassIcon from '../components/GlassIcon.jsx';
import { parseGlass } from '../components/GlassPicker.jsx';
import { glassFor } from '../components/glassLib.jsx';
import { isPJ, newColor } from '../lib/design.js';
import { getPrefs } from '../lib/prefs.js';
import { saveLook } from '../lib/store.js';
import { tileVars } from '../lib/colors.js';
import { RubriqueGear } from '../components/RubriqueSettings.jsx';
import { ask } from '../lib/ask.js';
import ColorButton from '../components/ColorButton.jsx';
import { useLiveError, FieldError, checkEmail, checkCalUrl } from '../components/LiveError.jsx';
import { useMemo, useState } from 'react';
import { useStore, insert, update, remove, toast, splitInvite } from '../lib/store.js';
import { go, href } from '../lib/router.js';
import { haptic } from '../lib/haptics.js';
import { inkFor } from '../lib/colors.js';
import { money, ymdOf } from '../lib/bank.js';
import { splitSummary, sharesFor, groupShares, SPLIT_PERIODS, inPeriod } from '../lib/split.js';
import { paint } from '../lib/day.js';
import { Icon, BackButton, AutoText } from '../components/ui.jsx';
import Sheet from '../components/Sheet.jsx';
import ColorField from '../components/ColorField.jsx';
import { DayIcon, IconPicker, NameLook } from '../components/DayParts.jsx';
import { useUserPhoto } from '../components/People.jsx';
import { GrainQuick } from '../components/GrainSettings.jsx';
import { NotifLink } from '../components/NotificationSettings.jsx';

const eur = (n) => money(n, 'EUR');
const pct = (n) => `${Math.round(n)} %`;
const MOIS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const COLORS_ORIG = ['#FCCCDC', '#A6C888', '#F5CF8B', '#C9B8E8', '#89A6C2', '#E4DDD3'];
const COLORS_PJ = ['#F59BB8', '#8DBC58', '#F2B35B', '#B995F6', '#7AABFC', '#4FD8D8'];
const colorsNow = () => (isPJ(getPrefs()) ? COLORS_PJ : COLORS_ORIG);
const DEFAULT_CATS = [['Courses', '#A6C888', 'ph:shopping-cart-fill'], ['Logement et charges', '#702F3B', 'ph:house-fill'], ['Sorties', '#F5CF8B', 'ph:popcorn-fill'], ['Maison', '#C9B8E8', 'ph:couch-fill']];

/** Pastille d'une catégorie : son icône (ou son initiale) sur sa couleur grainée */
function CatIco({ cat, size = 34, fallback = '' }) {
  const color = cat?.color || '#E4DDD3';
  // Plein Jour : l'icône en verre de la catégorie, teintée de sa couleur
  const gk = isPJ(getPrefs()) && cat?.icon ? (parseGlass(cat.icon)?.kind || glassFor(cat.icon)) : null;
  if (gk) return <span className="sp-ico sp-ico-glass" style={{ width: size, height: size }} aria-hidden="true"><GlassIcon kind={gk} color={parseGlass(cat.icon)?.tint || color} size={size} /></span>;
  return (
    <span className="sp-ico" style={{ width: size, height: size, background: paint(color, 'grain'), color: inkFor(color) }} aria-hidden="true">
      {cat?.icon ? <DayIcon icon={cat.icon} color={inkFor(color)} size={size * 0.52} fallback={cat.name} /> : (cat?.name || fallback || '?').trim().charAt(0).toUpperCase()}
    </span>
  );
}
const MOIS_C = ['janv.', 'févr.', 'mars', 'avr.', 'mai', 'juin', 'juil.', 'août', 'sept.', 'oct.', 'nov.', 'déc.'];
const dayLabel = (iso) => { const d = new Date(iso + 'T12:00:00'); return `${d.getDate()} ${MOIS_C[d.getMonth()]}`; };

/** Tout ce qu'il faut pour un groupe : membres, catégories, dépenses, moi */
function useGroup(id) {
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const groups = useStore((s) => s.split_groups);
  const allMembers = useStore((s) => s.split_members);
  const allCats = useStore((s) => s.split_categories);
  const allExp = useStore((s) => s.split_expenses);
  const group = groups.find((g) => g.id === id) || null;
  const members = useMemo(() => allMembers.filter((m) => m.group_id === id).sort((a, b) => a.position - b.position), [allMembers, id]);
  const cats = useMemo(() => allCats.filter((c) => c.group_id === id).sort((a, b) => a.position - b.position), [allCats, id]);
  const expenses = useMemo(() => allExp.filter((e) => e.group_id === id).sort((a, b) => b.spent_on.localeCompare(a.spent_on) || (b.created_at || '').localeCompare(a.created_at || '')), [allExp, id]);
  const mine = members.find((m) => m.user_id === me) || null;
  const name = (mid) => (mid === mine?.id ? 'Toi' : members.find((m) => m.id === mid)?.name || '?');
  return { me, group, members, cats, expenses, mine, name };
}

function Face({ m, size = 30, mine }) {
  if (!m) return null;
  return <FaceInner m={m} size={size} mine={mine} />;
}
function FaceInner({ m, size, mine }) {
  const photo = useUserPhoto(m.user_id);
  return (
    <span className={'mn-bubble' + (photo ? ' has-photo' : '')} title={m.name} style={{ width: size, height: size, fontSize: size * 0.44, background: photo ? undefined : paint(m.color, 'grain', 'face'), color: inkFor(m.color), flex: 'none' }}>
      {photo ? <img src={photo} alt="" /> : (mine ? 'T' : m.name.trim().charAt(0)).toUpperCase()}
    </span>
  );
}

/* ---------- Accueil de l'outil : liste des groupes ---------- */
export default function Split({ id, query = {} }) {
  const ok = useStore((s) => s.splitAvailable);
  const groups = useStore((s) => s.split_groups);
  const allMembers = useStore((s) => s.split_members);
  const allExp = useStore((s) => s.split_expenses);
  const allCats = useStore((s) => s.split_categories);
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const [creating, setCreating] = useState(false);
  if (!ok) {
    return (
      <main className="screen" style={{ gap: 14 }}>
        <header className="row" style={{ gap: 8 }}><BackButton to="/" /><h1 style={{ fontSize: 30 }}>Dépenses partagées</h1></header>
        <p className="banner">Pour utiliser les dépenses partagées, lance la migration <b>034_partage_remboursements.sql</b> dans Supabase (étape W du README).</p>
      </main>
    );
  }
  const target = id || (groups.length === 1 && !creating ? groups[0].id : null);
  if (target && groups.some((g) => g.id === target)) return <GroupScreen key={target} id={target} query={query} single={!id && groups.length === 1} onNew={() => setCreating(true)} />;
  if (!groups.length || creating) return <Setup onCancel={groups.length ? () => setCreating(false) : null} />;
  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between">
        <div className="row" style={{ gap: 8 }}><BackButton to="/" /><h1 style={{ fontSize: 30 }}>Dépenses partagées</h1></div>
        <RubriqueGear id="partage" />
        <button className="q-fab" onClick={() => setCreating(true)}><Icon name="plus" size={20} stroke={2.4} />Groupe</button>
      </header>
      <div className="sp-groups">
        {groups.map((g) => {
          const members = allMembers.filter((m) => m.group_id === g.id);
          const sum = splitSummary(members, allCats.filter((c) => c.group_id === g.id), allExp.filter((e) => e.group_id === g.id));
          const mine = members.find((m) => m.user_id === me);
          const net = mine ? sum.by[mine.id]?.net || 0 : 0;
          return (
            <a key={g.id} className="sp-group" href={href('/partage/' + g.id)} style={{ background: paint(g.color, 'grain'), color: inkFor(g.color), ...tileVars(g.color)}}>
              <b style={{ fontSize: 18 }}>{g.name}</b>
              <span className="row" style={{ gap: 4 }}>{members.map((m) => <Face key={m.id} m={m} size={24} mine={m.id === mine?.id} />)}</span>
              <span className="small" style={{ fontWeight: 600 }}>{Math.abs(net) < 0.01 ? 'À l’équilibre' : net > 0 ? `On te doit ${eur(net)}` : `Tu dois ${eur(-net)}`}</span>
            </a>
          );
        })}
      </div>
    </main>
  );
}

/* ---------- Créer un groupe ---------- */
function Setup({ onCancel }) {
  const me = useStore((s) => s.session?.user?.id) || 'demo';
  const profile = useStore((s) => s.profile);
  const [name, setName] = useState('');
  const [other, setOther] = useState('');
  const [mineShare, setMineShare] = useState(50);
  async function create(e) {
    e.preventDefault();
    if (!name.trim()) { toast('Donne un nom au groupe.'); return; }
    haptic('success');
    const g = await insert('split_groups', { name: name.trim(), color: newColor(), owner_id: me });
    await insert('split_members', { group_id: g.id, user_id: me, name: profile?.display_name?.trim() || 'Moi', color: '#FCCCDC', share: other.trim() ? mineShare : 100, position: 0 });
    if (other.trim()) await insert('split_members', { group_id: g.id, user_id: null, name: other.trim(), color: '#A6C888', share: 100 - mineShare, position: 1 });
    for (const [i, [n, c, ic]] of DEFAULT_CATS.entries()) await insert('split_categories', { group_id: g.id, name: n, color: c, icon: ic, shares: null, position: i });
    go('/partage/' + g.id, { replace: true });
  }
  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="row" style={{ gap: 8 }}>
        <BackButton to="/" onClick={onCancel || undefined} />
        <h1 style={{ fontSize: 30 }}>Dépenses partagées</h1>
      </header>
      <p className="muted" style={{ margin: 0 }}>Note qui paie quoi, et Ratio te dit qui doit combien pour que chacun participe à la hauteur prévue : moitié-moitié, ou selon une autre répartition, catégorie par catégorie.</p>
      <form className="card stack" style={{ gap: 12 }} onSubmit={create}>
        <label className="field"><span className="field-label">Nom du groupe</span>
          <input className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="Leeam et moi, la coloc, les vacances…" autoFocus /></label>
        <label className="field"><span className="field-label">Avec qui ?</span>
          <input className="input" value={other} onChange={(e) => setOther(e.target.value)} placeholder="Prénom (tu pourras relier son compte Ratio ensuite)" /></label>
        {other.trim() && (
          <div className="stack" style={{ gap: 6 }}>
            <span className="field-label">Participation visée</span>
            <TwoWay a="Toi" b={other.trim()} value={mineShare} onChange={setMineShare} />
          </div>
        )}
        <div className="q-foot"><button className="btn primary block q-main" type="submit">Créer le groupe</button></div>
      </form>
    </main>
  );
}

/** Curseur de répartition à deux : value = part de a, en % */
function TwoWay({ a, b, value, onChange }) {
  return (
    <div className="sp-twoway">
      <div className="between small"><span><b>{a}</b> {pct(value)}</span><span>{pct(100 - value)} <b>{b}</b></span></div>
      <input type="range" min="0" max="100" step="5" value={value} onChange={(e) => onChange(Number(e.target.value))} aria-label={`Part de ${a}`} />
      <div className="chips" style={{ marginRight: 0 }}>
        {[50, 60, 70].map((v) => <button key={v} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{v}/{100 - v}</button>)}
      </div>
    </div>
  );
}

/** Parts en % pour tous les membres (curseur à deux, champs au-delà) */
function SharesEditor({ members, value, onChange, nameOf }) {
  if (members.length === 2) {
    const [x, y] = members;
    const vx = Math.round(Number(value[x.id] ?? 50));
    return <TwoWay a={nameOf(x.id)} b={nameOf(y.id)} value={vx} onChange={(v) => onChange({ [x.id]: v, [y.id]: 100 - v })} />;
  }
  const sum = members.reduce((s, m) => s + (Number(value[m.id]) || 0), 0);
  return (
    <div className="card-rows">
      {members.map((m) => (
        <label key={m.id} className="form-row">
          <span className="row" style={{ gap: 10 }}><Face m={m} size={26} /><span>{nameOf(m.id)}</span></span>
          <span className="row" style={{ gap: 4 }}>
            <input className="input sp-pct" type="number" min="0" max="100" step="1" inputMode="numeric" value={value[m.id] ?? ''} onChange={(e) => onChange({ ...value, [m.id]: e.target.value === '' ? '' : Number(e.target.value) })} aria-label={`Part de ${m.name}`} />
            <span className="muted">%</span>
          </span>
        </label>
      ))}
      <div className="form-row"><span className="muted small">Total</span><b className={Math.round(sum) === 100 ? '' : 'sp-warn'}>{Math.round(sum)} %{Math.round(sum) !== 100 ? ' (ramené à 100 %)' : ''}</b></div>
    </div>
  );
}

/* ---------- Un groupe ---------- */
const VIEWS = [['depenses', 'Dépenses'], ['equilibre', 'Équilibre'], ['reglages', 'Réglages']];
function GroupScreen({ id, query, single, onNew }) {
  const G = useGroup(id);
  const view = VIEWS.some(([v]) => v === query.vue) ? query.vue : 'depenses';
  const [sheet, setSheet] = useState(null);
  const [catFilter, setCatFilter] = useState('');
  const sum = useMemo(() => splitSummary(G.members, G.cats, G.expenses), [G.members, G.cats, G.expenses]);
  const setView = (v) => { haptic(); go(`/partage/${id}${v === 'depenses' ? '' : '?vue=' + v}`, { replace: true }); };
  if (!G.group) return null;
  const myMoves = sum.moves.filter((m) => !G.mine || m.from === G.mine.id || m.to === G.mine.id);
  async function settle(m) {
    if (!await ask(`Enregistrer que ${G.name(m.from) === 'Toi' ? 'tu as versé' : G.name(m.from) + ' a versé'} ${eur(m.amount)} à ${G.name(m.to) === 'Toi' ? 'toi' : G.name(m.to)} ?`)) return;
    haptic('success');
    insert('split_expenses', { group_id: id, title: 'Remboursement', amount: m.amount, spent_on: ymdOf(new Date()), paid_by: m.from, to_member: m.to, kind: 'remboursement', category_id: null, split: null });
    toast('Remboursement enregistré : vous êtes à l’équilibre.');
  }
  const list = G.expenses.filter((e) => !catFilter || (catFilter === 'remb' ? e.kind === 'remboursement' : e.category_id === catFilter));
  const byMonth = [];
  for (const e of list) {
    const k = e.spent_on.slice(0, 7);
    const last = byMonth[byMonth.length - 1];
    if (last?.k === k) last.items.push(e); else byMonth.push({ k, items: [e] });
  }
  return (
    <main className="screen" style={{ gap: 14 }}>
      <header className="between">
        <div className="row" style={{ gap: 8, minWidth: 0 }}><BackButton to={single ? '/' : '/partage'} /><h1 className="ellipsis" style={{ fontSize: 28 }}>{G.group.name}</h1></div>
        <div className="row" style={{ gap: 8 }}>
          {single && <button className="ag-chip" onClick={onNew}><Icon name="plus" size={16} stroke={2.2} />Groupe</button>}
          <button className="q-fab" onClick={() => setSheet({ type: 'expense' })}><Icon name="plus" size={20} stroke={2.4} />Dépense</button>
        </div>
      </header>

      <section className="sp-hero" style={{ background: paint(G.group.color, 'grain'), color: inkFor(G.group.color), ...tileVars(G.group.color)}}>
        {myMoves.length === 0
          ? <><b className="sp-hero-big">À l’équilibre</b><span className="small">{!sum.total.amount ? 'Aucune dépense pour l’instant.' : sum.total.reached ? `Chacun a payé sa part sur ${eur(sum.total.amount)} de dépenses.` : 'Les remboursements entre vous compensent l’écart de participation.'}</span></>
          : myMoves.map((m, i) => (
            <div key={i} className="stack" style={{ gap: 6 }}>
              <span className="sp-hero-big">{m.to === G.mine?.id ? <>{G.name(m.from)} te doit <b>{eur(m.amount)}</b></> : m.from === G.mine?.id ? <>Tu dois <b>{eur(m.amount)}</b> à {G.name(m.to)}</> : <>{G.name(m.from)} doit <b>{eur(m.amount)}</b> à {G.name(m.to)}</>}</span>
              <button className="btn sm sp-settle" onClick={() => settle(m)}>Enregistrer le remboursement</button>
            </div>
          ))}
        {sum.total.amount > 0 && (
          <span className="sp-hero-goal small">
            Dépenses payées : {sum.total.rows.map((r) => `${G.name(r.id)} ${pct(r.real)}`).join(' · ')}
            {' '}(visé : {sum.total.rows.map((r) => pct(r.target)).join(' / ')})
          </span>
        )}
      </section>

      <div className="segmented light" role="tablist" aria-label="Vues du groupe">
        {VIEWS.map(([v, l]) => <button key={v} role="tab" aria-selected={view === v} onClick={() => setView(v)}>{l}</button>)}
      </div>

      {view === 'depenses' && (
        <>
          {G.cats.length > 0 && G.expenses.length > 0 && (
            <div className="chips" role="group" aria-label="Filtrer par catégorie">
              <button aria-pressed={!catFilter} onClick={() => setCatFilter('')}>Toutes</button>
              {G.cats.filter((c) => G.expenses.some((e) => e.category_id === c.id)).map((c) => (
                <button key={c.id} aria-pressed={catFilter === c.id} onClick={() => setCatFilter(catFilter === c.id ? '' : c.id)}><CatIco cat={c} size={20} />{c.name}</button>
              ))}
              {G.expenses.some((e) => e.kind === 'remboursement') && <button aria-pressed={catFilter === 'remb'} onClick={() => setCatFilter(catFilter === 'remb' ? '' : 'remb')}>Remboursements</button>}
            </div>
          )}
          {byMonth.map(({ k, items }) => (
            <section key={k} className="stack" style={{ gap: 8 }}>
              <h2 className="caps">{MOIS[Number(k.slice(5)) - 1]} {k.slice(0, 4)} · {eur(items.filter((e) => e.kind !== 'remboursement').reduce((s, e) => s + Number(e.amount), 0))}</h2>
              <div className="card-rows">
                {items.map((e) => <ExpenseRow key={e.id} e={e} G={G} onClick={() => setSheet({ type: 'expense', item: e })} />)}
              </div>
            </section>
          ))}
          {!G.expenses.length && (
            <button className="empty list-empty" onClick={() => setSheet({ type: 'expense' })}>
              <Icon name="plus" size={22} />
              <b>Aucune dépense pour l’instant</b>
              <span className="muted small">Ajoute une dépense : qui a payé, combien, dans quelle catégorie.</span>
            </button>
          )}
        </>
      )}
      {view === 'equilibre' && <Balance G={G} />}
      {view === 'reglages' && <GroupSettings key={G.members.map((m) => m.id + ':' + m.share).join()} G={G} onCat={(c) => setSheet({ type: 'cat', item: c })} />}

      {sheet?.type === 'expense' && <ExpenseSheet G={G} item={sheet.item} onClose={() => setSheet(null)} />}
      {sheet?.type === 'cat' && <CategorySheet G={G} item={sheet.item} onClose={() => setSheet(null)} />}
    </main>
  );
}

function ExpenseRow({ e, G, onClick }) {
  const cat = G.cats.find((c) => c.id === e.category_id);
  const payer = G.members.find((m) => m.id === e.paid_by);
  if (e.kind === 'remboursement') {
    return (
      <button className="form-row sp-row" onClick={onClick}>
        <span className="sp-ico" style={{ background: 'var(--surface-2, #2E2829)' }} aria-hidden="true"><Icon name="M7 7h11l-3-3M17 17H6l3 3" size={16} /></span>
        <span className="grow" style={{ minWidth: 0 }}><b className="ellipsis" style={{ display: 'block' }}>{G.name(e.paid_by)} → {G.name(e.to_member)}</b><span className="muted small">Remboursement · {dayLabel(e.spent_on)}</span></span>
        <b className="muted">{eur(Number(e.amount))}</b>
      </button>
    );
  }
  return (
    <button className="form-row sp-row" onClick={onClick}>
      <CatIco cat={cat} fallback={e.title} />
      <span className="grow" style={{ minWidth: 0 }}>
        <b className="ellipsis" style={{ display: 'block' }}>{e.title}{e.shop ? <span className="sp-shop"> · {e.shop}</span> : null}</b>
        <span className="muted small">{dayLabel(e.spent_on)} · payé par {G.name(e.paid_by)}{e.split ? ' · répartition à part' : ''}</span>
      </span>
      <span className="row" style={{ gap: 8 }}><b>{eur(Number(e.amount))}</b><Face m={payer} size={22} mine={payer?.id === G.mine?.id} /></span>
    </button>
  );
}

/* ---------- Équilibre : objectifs de participation, par catégorie ---------- */
function GoalBar({ rows, G }) {
  let x = 0;
  return (
    <div className="sp-bar" role="img" aria-label={rows.map((r) => `${G.name(r.id)} a payé ${pct(r.real)}, visé ${pct(r.target)}`).join(' ; ')}>
      {rows.map((r) => {
        const m = G.members.find((mm) => mm.id === r.id);
        const el = <i key={r.id} style={{ left: `${x}%`, width: `${r.real}%`, background: m?.color }} />;
        x += r.real;
        return el;
      })}
      {(() => { let t = 0; return rows.slice(0, -1).map((r) => { t += r.target; return <em key={r.id} style={{ left: `${t}%` }} />; }); })()}
    </div>
  );
}

function GoalText({ g, G }) {
  if (g.reached) return <span className="sp-ok small"><Icon name="M5 12l5 5L20 7" size={14} stroke={2.6} /> Objectif atteint</span>;
  const over = g.rows.filter((r) => r.gap > 0).sort((a, b) => b.gap - a.gap)[0];
  const under = g.rows.filter((r) => r.gap < 0).sort((a, b) => a.gap - b.gap)[0];
  return (
    <span className="small sp-off">
      {over && (over.id === G.mine?.id ? <>Tu as payé {eur(over.gap)} de plus que ta part</> : <>{G.name(over.id)} a payé {eur(over.gap)} de plus que sa part</>)}
      {over && under && ' · '}
      {under && (under.id === G.mine?.id ? <>toi, {eur(-under.gap)} de moins</> : <>{G.name(under.id)}, {eur(-under.gap)} de moins</>)}
    </span>
  );
}

function Balance({ G }) {
  const [period, setPeriod] = useState('tout');
  const exp = G.expenses.filter((e) => inPeriod(e, period));
  const sum = splitSummary(G.members, G.cats, exp);
  return (
    <>
      <div className="chips" role="group" aria-label="Période">
        {SPLIT_PERIODS.map((p) => <button key={p.id} aria-pressed={period === p.id} onClick={() => setPeriod(p.id)}>{p.label}</button>)}
      </div>
      <section className="card stack" style={{ gap: 10 }}>
        <div className="between"><b>Toutes les dépenses</b><b>{eur(sum.total.amount)}</b></div>
        {sum.total.amount > 0 ? <><GoalBar rows={sum.total.rows} G={G} /><GoalText g={sum.total} G={G} /></> : <span className="muted small">Aucune dépense sur cette période.</span>}
        <div className="sp-legend">
          {G.members.map((m) => {
            const r = sum.total.rows.find((x) => x.id === m.id);
            return (
              <div key={m.id} className="row" style={{ gap: 8 }}>
                <Face m={m} size={24} mine={m.id === G.mine?.id} />
                <span className="grow small">{m.id === G.mine?.id ? <><b>Tu</b> as payé {eur(r?.paid || 0)} <span className="muted">· ta part {eur(r?.due || 0)}</span></> : <><b>{G.name(m.id)}</b> a payé {eur(r?.paid || 0)} <span className="muted">· sa part {eur(r?.due || 0)}</span></>}</span>
                <span className="small">{pct(r?.real || 0)} <span className="muted">/ {pct(r?.target || 0)}</span></span>
              </div>
            );
          })}
        </div>
      </section>
      {sum.byCat.length > 0 && <h2 className="caps">Par catégorie</h2>}
      <div className="sp-cats">
        {sum.byCat.map((c) => (
          <section key={c.id || 'none'} className="card stack" style={{ gap: 8 }}>
            <div className="between">
              <span className="row" style={{ gap: 8, minWidth: 0 }}><CatIco cat={c.cat} size={26} fallback="?" /><b className="ellipsis">{c.cat?.name || 'Sans catégorie'}</b></span>
              <b>{eur(c.amount)}</b>
            </div>
            <GoalBar rows={c.rows} G={G} />
            <div className="between" style={{ gap: 8, alignItems: 'flex-start' }}>
              <GoalText g={c} G={G} />
              <span className="muted small" style={{ textAlign: 'right', flex: 'none' }}>visé {c.rows.map((r) => pct(r.target)).join('/')}</span>
            </div>
          </section>
        ))}
      </div>
      <p className="muted small" style={{ margin: 0 }}>La barre montre qui a payé quoi ; les traits, la répartition visée. Les remboursements entre vous comptent dans le solde, pas dans les objectifs.</p>
    </>
  );
}

/* ---------- Nouvelle dépense, ou modifier ---------- */
function ExpenseSheet({ G, item, onClose }) {
  const isNew = !item;
  const isRemb = item?.kind === 'remboursement';
  const [f, setF] = useState(() => item ? { ...item, amount: String(item.amount).replace('.', ',') }
    : { title: '', shop: '', amount: '', spent_on: ymdOf(new Date()), paid_by: G.mine?.id || G.members[0]?.id, category_id: G.cats[0]?.id || null, split: null, note: '' });
  const shopOk = useStore((s) => s.splitShopAvailable);
  // Magasins déjà utilisés dans le groupe (les plus fréquents d'abord), et la catégorie qui va avec
  const shops = useMemo(() => {
    const n = new Map();
    for (const e of G.expenses) if (e.shop) { const k = e.shop.trim(); const x = n.get(k) || { name: k, count: 0, cat: e.category_id }; x.count += 1; n.set(k, x); }
    return [...n.values()].sort((a, b) => b.count - a.count);
  }, [G.expenses]);
  const [newCat, setNewCat] = useState('');
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const cat = G.cats.find((c) => c.id === f.category_id);
  const custom = !!f.split;
  const amount = Number(String(f.amount).replace(',', '.')) || 0;
  const shares = sharesFor(G.members, cat, f);
  function addCat(e) {
    e?.preventDefault();
    if (!newCat.trim()) return;
    insert('split_categories', { group_id: G.group.id, name: newCat.trim(), color: colorsNow()[G.cats.length % colorsNow().length], shares: null, position: G.cats.length }).then((c) => set({ category_id: c.id }));
    setNewCat('');
  }
  function save(e) {
    e?.preventDefault();
    if (!isRemb && !f.title.trim() && f.shop?.trim()) f.title = f.shop.trim();
    if (!isRemb && !f.title.trim()) { toast('Donne un nom à la dépense.'); return; }
    if (!(amount > 0)) { toast('Indique un montant.'); return; }
    haptic('success');
    const row = isRemb
      ? { amount, spent_on: f.spent_on, paid_by: f.paid_by, to_member: f.to_member, note: f.note?.trim() || null }
      : { title: f.title.trim(), ...(shopOk ? { shop: f.shop?.trim() || null } : {}), amount, spent_on: f.spent_on, paid_by: f.paid_by, category_id: f.category_id || null, split: f.split || null, note: f.note?.trim() || null };
    if (isNew) insert('split_expenses', { group_id: G.group.id, kind: 'depense', to_member: null, ...row });
    else update('split_expenses', item.id, row);
    onClose();
  }
  async function del() {
    if (!await ask(`Supprimer « ${item.title} » ?`)) return;
    remove('split_expenses', item.id);
    onClose();
  }
  return (
    <Sheet title={isNew ? 'Nouvelle dépense' : 'Modifier'} onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouvelle dépense' : isRemb ? 'Remboursement' : 'Modifier'}</b><span />
        </div>
        {!isRemb && <div className="row" style={{ gap: 10 }}>
          <label className="field grow" style={{ flex: 3 }}><span className="field-label">Quoi ?</span>
            <AutoText className="input" value={f.title} onChange={(e) => set({ title: e.target.value })} placeholder="Courses, loyer, resto…" autoFocus={isNew} /></label>
          {shopOk && <label className="field grow" style={{ flex: 2 }}><span className="field-label">Où ?</span>
            <input className="input" list="sp-shops" value={f.shop || ''} placeholder="Magasin"
              onChange={(e) => { const v = e.target.value; const known = shops.find((x) => x.name.toLowerCase() === v.trim().toLowerCase()); set({ shop: v, ...(isNew && known?.cat ? { category_id: known.cat } : {}) }); }} />
            <datalist id="sp-shops">{shops.map((x) => <option key={x.name} value={x.name} />)}</datalist></label>}
        </div>}
        <div className="row" style={{ gap: 10 }}>
          <label className="field grow"><span className="field-label">Montant</span>
            <input className="input sp-amount" value={f.amount} onChange={(e) => set({ amount: e.target.value.replace(/[^0-9.,]/g, '') })} placeholder="0,00" inputMode="decimal" /></label>
          <label className="field grow"><span className="field-label">Date</span>
            <input className="input" type="date" value={f.spent_on} onChange={(e) => set({ spent_on: e.target.value })} /></label>
        </div>
        <span className="field-label">{isRemb ? 'Versé par' : 'Payé par'}</span>
        <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
          {G.members.map((m) => <button key={m.id} type="button" aria-pressed={f.paid_by === m.id} onClick={() => set({ paid_by: m.id, ...(isRemb && f.to_member === m.id ? { to_member: f.paid_by } : {}) })}><Face m={m} size={20} mine={m.id === G.mine?.id} />{G.name(m.id)}</button>)}
        </div>
        {isRemb && <>
          <span className="field-label">À</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {G.members.filter((m) => m.id !== f.paid_by).map((m) => <button key={m.id} type="button" aria-pressed={f.to_member === m.id} onClick={() => set({ to_member: m.id })}>{G.name(m.id)}</button>)}
          </div>
        </>}
        {!isRemb && <>
          <span className="field-label">Catégorie</span>
          <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
            {G.cats.map((c) => <button key={c.id} type="button" aria-pressed={f.category_id === c.id} onClick={() => set({ category_id: c.id })}><CatIco cat={c} size={20} />{c.name}</button>)}
            <button type="button" aria-pressed={!f.category_id} onClick={() => set({ category_id: null })}>Aucune</button>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <input className="input" value={newCat} onChange={(e) => setNewCat(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') addCat(e); }} placeholder="Nouvelle catégorie" aria-label="Nouvelle catégorie" />
            <button type="button" className="btn sm" onClick={addCat} disabled={!newCat.trim()}>Ajouter</button>
          </div>
          <span className="field-label">Répartition</span>
          <div className="segmented light" role="radiogroup" aria-label="Répartition">
            <button type="button" role="radio" aria-checked={!custom} onClick={() => set({ split: null })}>{cat ? 'Selon la catégorie' : 'Selon le groupe'}</button>
            <button type="button" role="radio" aria-checked={custom} onClick={() => set({ split: { ...shares } })}>Pour cette dépense</button>
          </div>
          {custom && (
            <>
              <SharesEditor members={G.members} value={f.split} onChange={(v) => set({ split: v })} nameOf={G.name} />
              <div className="chips" style={{ flexWrap: 'wrap', marginRight: 0 }}>
                {G.members.map((m) => <button key={m.id} type="button" onClick={() => set({ split: Object.fromEntries(G.members.map((x) => [x.id, x.id === m.id ? 100 : 0])) })}>Tout pour {G.name(m.id) === 'Toi' ? 'toi' : G.name(m.id)}</button>)}
              </div>
            </>
          )}
          {amount > 0 && (
            <p className="muted small" style={{ margin: 0 }}>
              {G.members.map((m) => `${G.name(m.id)} : ${eur((amount * (shares[m.id] || 0)) / 100)} (${pct(shares[m.id] || 0)})`).join(' · ')}
            </p>
          )}
        </>}
        <label className="field"><span className="field-label">Note</span>
          <input className="input" value={f.note || ''} onChange={(e) => set({ note: e.target.value })} placeholder="Facultatif" /></label>
        {!isNew && <button type="button" className="btn danger block" onClick={del}>Supprimer</button>}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">{isNew ? 'Ajouter la dépense' : 'Enregistrer'}</button></div>
      </form>
    </Sheet>
  );
}

/* ---------- Catégorie : nom, couleur, répartition propre ---------- */
function CategorySheet({ G, item, onClose }) {
  const isNew = !item;
  const [f, setF] = useState(() => item ? { ...item } : { name: '', color: colorsNow()[G.cats.length % colorsNow().length], icon: null, shares: null });
  const [picker, setPicker] = useState(false);
  const set = (p) => setF((x) => ({ ...x, ...p }));
  const used = item ? G.expenses.filter((e) => e.category_id === item.id).length : 0;
  function save(e) {
    e?.preventDefault();
    if (!f.name.trim()) { toast('Donne un nom à la catégorie.'); return; }
    haptic('success');
    const row = { name: f.name.trim(), color: f.color, icon: f.icon || null, shares: f.shares || null };
    if (isNew) insert('split_categories', { group_id: G.group.id, position: G.cats.length, ...row });
    else update('split_categories', item.id, row);
    onClose();
  }
  async function del() {
    if (!await ask(used ? `Supprimer « ${item.name} » ? Ses ${used} dépense${used > 1 ? 's' : ''} passeront sans catégorie.` : `Supprimer « ${item.name} » ?`)) return;
    remove('split_categories', item.id);
    onClose();
  }
  return (
    <Sheet title={isNew ? 'Nouvelle catégorie' : 'Catégorie'} onClose={onClose}>
      <form className="stack" style={{ gap: 12 }} onSubmit={save}>
        <div className="q-head">
          <button type="button" className="q-x" aria-label="Fermer" onClick={onClose}><Icon name="close" size={18} /></button>
          <b>{isNew ? 'Nouvelle catégorie' : 'Catégorie'}</b><span />
        </div>
        <NameLook label="Nom" value={f.name} onName={(v) => set({ name: v })} placeholder="Courses, loyer, vacances…" autoFocus={isNew}
          icon={f.icon} color={f.color} onLook={(p) => set(p)} />
        <span className="field-label">Participation visée</span>
        <div className="segmented light" role="radiogroup" aria-label="Participation visée">
          <button type="button" role="radio" aria-checked={!f.shares} onClick={() => set({ shares: null })}>Comme le groupe</button>
          <button type="button" role="radio" aria-checked={!!f.shares} onClick={() => set({ shares: { ...groupShares(G.members) } })}>Propre à la catégorie</button>
        </div>
        {f.shares
          ? <SharesEditor members={G.members} value={f.shares} onChange={(v) => set({ shares: v })} nameOf={G.name} />
          : <p className="muted small" style={{ margin: 0 }}>{G.members.map((m) => `${G.name(m.id)} ${pct(groupShares(G.members)[m.id])}`).join(' · ')}</p>}
        {!isNew && <button type="button" className="btn danger block" onClick={del}>Supprimer la catégorie</button>}
      
        <div className="q-foot"><button type="submit" className="btn primary q-main">{isNew ? 'Ajouter la catégorie' : 'Enregistrer'}</button></div>
      </form>
      {picker && <IconPicker value={f.icon} color={f.color} onPick={(icon) => set({ icon })} onClose={() => setPicker(false)} />}
    </Sheet>
  );
}

/* ---------- Réglages du groupe ---------- */
function GroupSettings({ G, onCat }) {
  const [email, setEmail] = useState('');
  const emailErr = useLiveError(email, checkEmail);
  const [link, setLink] = useState('');      // membre « nom seul » à relier
  const [guest, setGuest] = useState('');
  const [busy, setBusy] = useState(false);
  const shares = groupShares(G.members);
  const [draft, setDraft] = useState(() => Object.fromEntries(G.members.map((m) => [m.id, Math.round(shares[m.id])])));
  const dirty = G.members.some((m) => Math.round(Number(draft[m.id]) || 0) !== Math.round(shares[m.id]));
  function saveShares() {
    const vals = G.members.map((m) => Math.max(0, Number(draft[m.id]) || 0));
    const total = vals.reduce((a, b) => a + b, 0) || 1;
    haptic('success');
    G.members.forEach((m, i) => update('split_members', m.id, { share: Math.round((vals[i] * 10000) / total) / 100 }));
    toast('Participation enregistrée.');
  }
  async function invite(e) {
    e.preventDefault();
    if (!email.trim()) return;
    setBusy(true);
    try { await splitInvite(G.group.id, email.trim(), link || null); toast('C’est fait : cette personne voit maintenant le groupe.'); setEmail(''); setLink(''); }
    catch (err) { toast(err.message); }
    setBusy(false);
  }
  function addGuest(e) {
    e.preventDefault();
    if (!guest.trim()) return;
    haptic('success');
    insert('split_members', { group_id: G.group.id, user_id: null, name: guest.trim(), color: colorsNow()[(G.members.length + 1) % colorsNow().length], share: 0, position: G.members.length });
    setDraft((d) => ({ ...d }));
    setGuest('');
  }
  async function removeMember(m) {
    const n = G.expenses.filter((e) => e.paid_by === m.id || e.to_member === m.id).length;
    if (!await ask(n ? `Retirer ${m.name} ? Ses ${n} dépense${n > 1 ? 's' : ''} seront supprimées aussi.` : `Retirer ${m.name} du groupe ?`)) return;
    remove('split_members', m.id);
  }
  async function delGroup() {
    if (!await ask(`Supprimer « ${G.group.name} » et toutes ses dépenses ?`)) return;
    remove('split_groups', G.group.id);
    go('/partage', { replace: true });
  }
  const guests = G.members.filter((m) => !m.user_id);
  const isOwner = G.group.owner_id === G.me;
  return (
    <>
      <section className="card stack" style={{ gap: 10 }}>
        <label className="field"><span className="field-label">Nom du groupe</span>
          <input className="input" value={G.group.name} onChange={(e) => update('split_groups', G.group.id, { name: e.target.value })} /></label>
        <ColorField label="Couleur" value={G.group.color} onChange={(c) => saveLook('split_groups', G.group, { color: c })} />
      </section>

      <span className="caps">Participation visée par défaut</span>
      <section className="card stack" style={{ gap: 10 }}>
        <SharesEditor members={G.members} value={draft} onChange={setDraft} nameOf={G.name} />
        <p className="muted small" style={{ margin: 0 }}>Utilisée pour toutes les dépenses, sauf les catégories qui ont leur propre répartition.</p>
        {dirty && <button className="btn primary block" onClick={saveShares}>Enregistrer la participation</button>}
      </section>

      <span className="caps">Membres</span>
      <div className="card-rows">
        {G.members.map((m) => (
          <div key={m.id} className="form-row">
            <span className="row" style={{ gap: 12, minWidth: 0 }}><Face m={m} size={32} mine={m.id === G.mine?.id} />
              <span style={{ minWidth: 0 }}>
                <input className="sp-name" value={m.name} onChange={(e) => update('split_members', m.id, { name: e.target.value })} aria-label="Nom" />
                <span className="muted small" style={{ display: 'block' }}>{m.id === G.mine?.id ? 'Toi' : m.user_id ? 'Compte Ratio' : 'Sans compte · tu notes pour elle ou lui'}</span>
              </span>
            </span>
            <span className="row" style={{ gap: 6 }}>
              <ColorButton size={32} label={`Couleur de ${m.name}`} value={m.color} onChange={(c) => update('split_members', m.id, { color: c })} />
              {m.id !== G.mine?.id && <button className="icon-btn sm ghost" aria-label={`Retirer ${m.name}`} onClick={() => removeMember(m)}><Icon name="close" size={16} /></button>}
            </span>
          </div>
        ))}
        <form className="form-row" onSubmit={invite} style={{ flexWrap: 'wrap', gap: 8 }}>
          <input className="input" style={{ flex: '1 1 100%' }} type="email" inputMode="email" autoCapitalize="off" autoCorrect="off" spellCheck="false" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="E-mail d’un compte Ratio" aria-label="Adresse e-mail à inviter" aria-invalid={!!emailErr} />
          {emailErr && <span style={{ flex: '1 1 100%' }}><FieldError msg={emailErr} /></span>}
          {guests.length > 0 && (
            <select className="input" value={link} onChange={(e) => setLink(e.target.value)} aria-label="Relier à" style={{ flex: 1 }}>
              <option value="">Nouveau membre</option>
              {guests.map((m) => <option key={m.id} value={m.id}>À la place de {m.name}</option>)}
            </select>
          )}
          <button className="btn sm" type="submit" disabled={busy}>Inviter</button>
        </form>
        <form className="form-row" onSubmit={addGuest}>
          <input className="input" value={guest} onChange={(e) => setGuest(e.target.value)} placeholder="Personne sans compte" aria-label="Nom de la personne sans compte" />
          <button className="btn sm" type="submit">Ajouter</button>
        </form>
      </div>

      <div className="between"><span className="caps">Catégories</span><button className="link" onClick={() => onCat(null)}>Ajouter</button></div>
      <div className="card-rows">
        {G.cats.map((c) => (
          <button key={c.id} className="form-row sp-row" onClick={() => onCat(c)}>
            <span className="row" style={{ gap: 10 }}><CatIco cat={c} size={28} /><span>{c.name}</span></span>
            <span className="row muted small" style={{ gap: 6 }}>{c.shares ? G.members.map((m) => pct(sharesFor(G.members, c, null)[m.id])).join('/') : 'comme le groupe'}<Icon name="right" size={14} /></span>
          </button>
        ))}
        {!G.cats.length && <p className="muted small" style={{ margin: 0, padding: 12 }}>Aucune catégorie : ajoutes-en pour suivre la participation par poste.</p>}
      </div>

      <span className="caps">Apparence et rappels</span>
      <GrainQuick section="partage" title="Grain dans le Partage" />
      <NotifLink section="partage" label="Notifications des dépenses partagées" />

      {isOwner && <button className="btn danger block" onClick={delGroup}>Supprimer le groupe</button>}
    </>
  );
}
