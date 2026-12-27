import { useMemo, useState } from 'react';
import { useStore } from '../lib/store.js';
import { usePersonalList } from '../lib/prefs.js';
import { go, href } from '../lib/router.js';
import { kindOf, formatPrice, hasPrices, hasTasks, durationLabel, dueInfo, childrenOf, taskMinutes, linkInfo } from '../lib/lists.js';
import { cap, longDay, parseYmd } from '../lib/dates.js';
import { inkFor } from '../lib/colors.js';
import { BackButton, Icon, Grain } from '../components/ui.jsx';
import { AddSheet, EditSheet, toggleDone, LINK_ICON } from './ListDetail.jsx';

const CLOCK = 'M12 7v5l3 2M12 3a9 9 0 1 1 0 18 9 9 0 0 1 0-18z';
const MAIL = 'M4 6h16v12H4zM4 7l8 6 8-6';

function Row({ icon, label, children }) {
  return (
    <div className="view-row">
      <span className="view-icon" aria-hidden="true"><Icon name={icon} size={18} /></span>
      <div className="grow" style={{ minWidth: 0 }}>
        <div className="muted small">{label}</div>
        <div className="view-value">{children}</div>
      </div>
    </div>
  );
}

/** Consultation d'un élément de liste (lecture seule), avec accès à la modification */
export default function ItemView({ id }) {
  const all = useStore((s) => s.list_items);
  const item = all.find((i) => i.id === id);
  const list = usePersonalList(useStore((s) => (item ? s.lists.find((l) => l.id === item.list_id) : null)));
  const [editing, setEditing] = useState(false);
  const [adding, setAdding] = useState(false);
  const items = useMemo(() => (item ? all.filter((i) => i.list_id === item.list_id).sort((a, b) => a.position - b.position) : []), [all, item]);
  const groups = useMemo(() => {
    const out = [];
    items.forEach((i) => { if (i.section && !out.includes(i.section)) out.push(i.section); });
    return out;
  }, [items]);

  if (!item || !list) {
    return (
      <main className="screen no-tabs">
        <header className="row"><BackButton to="/listes" /></header>
        <p className="empty">Cet élément n’existe plus.</p>
      </main>
    );
  }

  const k = kindOf(list.kind);
  const ink = inkFor(list.color);
  const parent = item.parent_id ? items.find((i) => i.id === item.parent_id) : null;
  const kids = childrenOf(items, item.id);
  const minutes = taskMinutes(item, items);
  const left = kids.length ? taskMinutes(item, items, true) : null;
  const due = dueInfo(item.due_date);
  const link = linkInfo(item.link);
  const price = hasPrices(list.kind) ? formatPrice(item) : '';
  const nextId = item.ordered ? kids.find((x) => !x.done)?.id : null;
  const accent = list.color === '#702F3B' ? '#FCCCDC' : list.color;

  return (
    <main className="screen no-tabs" style={{ gap: 16 }}>
      <header className="between">
        <BackButton to={parent ? '/element/' + parent.id : '/liste/' + list.id} />
      </header>
      <button className="q-fab" onClick={() => setEditing(true)}><Icon name="M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4" size={19} />Modifier</button>

      <section className={'pop view-hero list-hero' + (item.cover ? ' has-cover ' + (ink === '#1A1214' ? 'ink-dark' : 'ink-light') : '')}
        style={{ background: `linear-gradient(140deg, ${list.color}, ${list.color}E0)`, color: ink, '--tile': list.color }}>
        <Grain blend={ink === '#1A1214' ? 'multiply' : 'overlay'} />
        {item.cover && <span className="cover" aria-hidden="true" style={{ backgroundImage: `url(${item.cover})` }} />}
        <span className="caps" style={{ color: ink, opacity: 0.85 }}>
          {list.name}{item.section ? ` · ${item.section}` : ''}
        </span>
        <h1 style={{ fontSize: 30, marginTop: 6, overflowWrap: 'anywhere', textDecoration: item.done ? 'line-through' : 'none' }}>{item.text}</h1>
        {parent && (
          <a className="view-parent" href={href('/element/' + parent.id)} style={{ color: ink }}>
            Sous-tâche de « {parent.text} »
          </a>
        )}
        <button className={'done-toggle' + (item.done ? ' on' : '')} onClick={() => toggleDone(item, items)} aria-pressed={item.done}
          style={{ '--ink': ink, '--bg': list.color }}>
          <span className="box" aria-hidden="true">{item.done && <Icon name="M5 12l5 5L20 7" size={16} stroke={2.6} />}</span>
          {item.done ? (list.kind === 'courses' ? 'Dans le panier' : 'Fait') : (list.kind === 'courses' ? 'À acheter' : list.kind === 'chansons' ? 'À chanter' : 'À faire')}
        </button>
      </section>

      {link && (
        <a className="btn block link-open" href={link.href} target={link.mail ? undefined : '_blank'} rel="noopener noreferrer"
          style={{ background: 'var(--surface)', border: 'none' }}>
          <Icon name={link.mail ? MAIL : LINK_ICON} size={18} />
          <span className="grow" style={{ textAlign: 'left', minWidth: 0 }}>
            <b style={{ display: 'block' }}>{link.mail ? 'Écrire un e-mail' : 'Ouvrir le lien'}</b>
            <span className="muted small ellipsis" style={{ display: 'block' }}>{link.label}</span>
          </span>
          <Icon name="M7 17L17 7M9 7h8v8" size={16} />
        </a>
      )}

      {((item.detail && !hasPrices(list.kind)) || price || minutes > 0 || due || item.due_date) && (
        <section className="view-card" style={{ paddingTop: 4, paddingBottom: 4 }}>
          {item.detail && !hasPrices(list.kind) && <Row icon="M5 4h14v16H5zM8 9h8M8 13h8M8 17h5" label={k.detail}><span style={{ whiteSpace: 'pre-wrap' }}>{item.detail}</span></Row>}
          {price && <Row icon="M15 8.5a4 4 0 1 0 0 7M6 11h7M6 13.5h7" label="Prix">{price}</Row>}
          {minutes > 0 && (
            <Row icon={CLOCK} label={kids.length ? 'Temps d’exécution · somme des sous-tâches' : 'Temps d’exécution'}>
              {durationLabel(minutes)}{left != null && left !== minutes ? <span className="muted"> · {left ? `${durationLabel(left)} restantes` : 'tout est fait'}</span> : null}
            </Row>
          )}
          {item.due_date && (
            <Row icon="calendar" label="Date limite">
              {cap(longDay(parseYmd(item.due_date)))}
              {due && !item.done && <span className={'meta-chip due ' + due.tone} style={{ marginLeft: 8, verticalAlign: 'middle' }}>{due.text}</span>}
            </Row>
          )}
        </section>
      )}

      {hasTasks(list.kind) && !parent && (
        <section className="stack" style={{ gap: 8 }}>
          <div className="between">
            <h2 className="caps">{item.ordered && kids.length > 1 ? 'Étapes dans l’ordre' : 'Sous-tâches'}{kids.length ? ` · ${kids.filter((x) => x.done).length}/${kids.length}` : ''}</h2>
            <button className="link" onClick={() => setAdding(true)}>+ Ajouter</button>
          </div>
          {kids.length > 0 ? (
            <div className="group-card" style={{ padding: '2px 6px 2px 12px' }}>
              {kids.map((x, n) => {
                const d = !x.done ? dueInfo(x.due_date) : null;
                return (
                  <div key={x.id} className={'check-row item-row2 sub-row drag-row' + (x.done ? ' done' : '') + (x.id === nextId ? ' next' : '') + (x.cover ? ' has-cover' : '')}>
                    {x.cover && <span className="cover" aria-hidden="true" style={{ backgroundImage: `url(${x.cover})` }} />}
                    {item.ordered && <span className="step-num" aria-hidden="true">{n + 1}</span>}
                    <input type="checkbox" checked={x.done} aria-label={`${x.done ? 'Décocher' : 'Cocher'} ${x.text}`}
                      onChange={() => toggleDone(x, items)} style={{ accentColor: accent }} />
                    <button className="item-main" onClick={() => go('/element/' + x.id)} aria-label={`Voir ${x.text}`}>
                      <span className="txt">{x.text}</span>
                      {(x.duration_minutes > 0 || d || x.id === nextId) && (
                        <span className="item-metas">
                          {x.id === nextId && <span className="meta-chip next-chip">Étape suivante</span>}
                          {x.duration_minutes > 0 && <span className="meta-chip"><Icon name={CLOCK} size={12} />{durationLabel(x.duration_minutes)}</span>}
                          {d && <span className={'meta-chip due ' + d.tone}><Icon name="calendar" size={12} />{d.text}</span>}
                        </span>
                      )}
                    </button>
                    <Icon name="M9 6l6 6-6 6" size={16} />
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="muted small" style={{ margin: 0 }}>Découpe cette tâche en étapes : leur temps s’additionne ici.</p>
          )}
        </section>
      )}

      <a className="link" href={href('/liste/' + list.id)} style={{ alignSelf: 'flex-start' }}>Voir toute la liste « {list.name} »</a>

      {editing && (
        <EditSheet item={item} list={list} items={items} groups={groups}
          onClose={() => setEditing(false)}
          onDeleted={() => go(parent ? '/element/' + parent.id : '/liste/' + list.id)}
          onAddSub={() => { setEditing(false); setAdding(true); }} />
      )}
      {adding && <AddSheet list={list} items={kids} groups={groups} parent={item} onClose={() => setAdding(false)} />}
    </main>
  );
}
