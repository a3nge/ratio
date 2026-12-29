/* Ratio — Simulations : compatibilité entre personnes d'après des règles lisibles (pile de Beebe, ennéagramme,
   instincts, liens, valeurs…), règles ajoutées par soi, et observations qui confirment ou contredisent. */
import { stackOf, ENNEA } from './typology.js';
import { v, val, linksOf, otherOf, ageOf } from './people.js';
import { VALUES, VALUE_OPPOSITES, OPPRESSIONS, SCHEMAS } from './peopleLists.js';
import { closestIdeologies, axesOf } from './ideology.js';
import { specOf, specMatches, specTyped, specEmpty } from './ruleBuilder.js';
const sv = (P, id) => P.sec?.[id]?.v ?? null;
const arr = (x) => (Array.isArray(x) ? x : []);
const lab = (list, id) => list.find((x) => x.id === id)?.label || id;
const schemasOf = (P) => { const x = sv(P, 'schemas'); return x ? [x.central, ...(x.secondary || [])].filter(Boolean) : []; };

export const MODES = [{ id: 'amitie', label: 'Amitié' }, { id: 'couple', label: 'Couple' }, { id: 'travail', label: 'Travail' }, { id: 'groupe', label: 'Groupe' }];

/** Types possibles d'une personne, avec leur poids (un type tranché compte plein, des hypothèses moins) */
function typesOf(p) {
  const m = val(p, 'mbti');
  if (m?.v) return [{ t: m.v, w: m.src === 'sup' ? 0.75 : 1 }];
  if (m?.hyp?.length) return m.hyp.map((t) => ({ t, w: 0.5 / m.hyp.length * Math.min(2, m.hyp.length) }));
  return [];
}
const POLITICS = ['Extrême gauche', 'Gauche', 'Centre gauche', 'Centre', 'Centre droit', 'Droite', 'Extrême droite'];
const words = (s) => new Set(String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').split(/[^a-z0-9]+/).filter((w) => w.length >= 5));
const GROWTH = { 1: 7, 2: 4, 3: 6, 4: 1, 5: 8, 6: 9, 7: 5, 8: 2, 9: 3 };
const HORNEVIAN = { 3: 'affirmatif', 7: 'affirmatif', 8: 'affirmatif', 4: 'retrait', 5: 'retrait', 9: 'retrait', 1: 'devoir', 2: 'devoir', 6: 'devoir' };

/* Chaque règle : id, titre, et un test (a, b, ctx) qui renvoie null ou { w: { amitie, couple, travail }, why } */
const W = (amitie, couple, travail) => ({ amitie, couple, travail });
export const BUILTIN_RULES = [
  { id: 'meme-heros', title: 'Même fonction dominante', src: 'Beebe',
    test: (A, B) => A.st[0] === B.st[0] && { w: W(8, 3, 4), why: `Même fonction dominante (${A.st[0]} dom) : ${A.n} et ${B.n} se comprennent vite, mais partagent les mêmes angles morts.` } },
  { id: 'heros-demon', title: 'La dominante de l’un tombe sur le démon de l’autre', src: 'Beebe',
    test: (A, B) => (A.st[0] === B.st[7] && { w: W(-14, -14, -10), why: `La dominante de ${A.n} (${A.st[0]}) est la fonction démon de ${B.n} : ce que ${A.n} fait le plus naturellement met ${B.n} profondément mal à l’aise.` })
      || (B.st[0] === A.st[7] && { w: W(-14, -14, -10), why: `La dominante de ${B.n} (${B.st[0]}) est la fonction démon de ${A.n} : ce que ${B.n} fait le plus naturellement met ${A.n} profondément mal à l’aise.` }) },
  { id: 'heros-inferieure', title: 'La dominante de l’un est l’inférieure de l’autre', src: 'Beebe',
    test: (A, B) => (A.st[0] === B.st[3] || B.st[0] === A.st[3]) && { w: W(4, 10, -2), why: A.st[0] === B.st[3] ? `${A.n} a en dominante (${A.st[0]}) la fonction inférieure de ${B.n} : attirance et admiration, mais aussi des incompréhensions sous stress.` : `${B.n} a en dominante (${B.st[0]}) la fonction inférieure de ${A.n} : attirance et admiration, mais aussi des incompréhensions sous stress.` } },
  { id: 'heros-opposant', title: 'Même terrain, sens contraire', src: 'Beebe',
    test: (A, B) => (A.st[0] === B.st[4] || B.st[0] === A.st[4]) && { w: W(-8, -6, -8), why: `La dominante de l’un (${A.st[0] === B.st[4] ? A.st[0] : B.st[0]}) est la fonction opposante de l’autre : ils se disputent sur le terrain même où chacun se sent fort.` } },
  { id: 'parent-enfant', title: 'L’auxiliaire de l’un rassure la tertiaire de l’autre', src: 'Beebe',
    test: (A, B) => (A.st[1] === B.st[2] || B.st[1] === A.st[2]) && { w: W(6, 6, 3), why: `La fonction auxiliaire de l’un (${A.st[1] === B.st[2] ? A.st[1] : B.st[1]}) est la tertiaire de l’autre : une relation protectrice et rassurante.` } },
  { id: 'axe-perception', title: 'Façon de percevoir', src: 'Jung',
    test: (A, B) => {
      const pa = A.st.slice(0, 2).find((f) => 'NS'.includes(f[0])), pb = B.st.slice(0, 2).find((f) => 'NS'.includes(f[0]));
      if (!pa || !pb) return null;
      const axis = (f) => (f === 'Ne' || f === 'Si' ? 'NeSi' : 'SeNi');
      return axis(pa) === axis(pb) ? { w: W(6, 5, 5), why: `Même façon de percevoir (axe ${axis(pa) === 'NeSi' ? 'Ne-Si' : 'Se-Ni'}) : ils remarquent les mêmes choses et avancent au même rythme.` }
        : { w: W(-4, -5, -5), why: `Perceptions opposées (Ne-Si contre Se-Ni) : l’un explore les possibles ou le vécu, l’autre vise un but ou l’instant. Complémentaire, mais ça frotte sur l’organisation.` };
    } },
  { id: 'axe-jugement', title: 'Façon de décider', src: 'Jung',
    test: (A, B) => {
      const ja = A.st.slice(0, 2).find((f) => 'TF'.includes(f[0])), jb = B.st.slice(0, 2).find((f) => 'TF'.includes(f[0]));
      if (!ja || !jb) return null;
      const axis = (f) => (f === 'Te' || f === 'Fi' ? 'TeFi' : 'TiFe');
      return axis(ja) === axis(jb) ? { w: W(5, 4, 6), why: `Même façon de décider (axe ${axis(ja) === 'TeFi' ? 'Te-Fi' : 'Ti-Fe'}) : ils s’accordent vite sur ce qui compte.` }
        : { w: W(-3, -4, -6), why: `Façons de décider différentes : l’un s’appuie sur ${axis(ja) === 'TeFi' ? 'l’efficacité et ses valeurs propres' : 'la logique interne et l’harmonie du groupe'}, l’autre sur ${axis(jb) === 'TeFi' ? 'l’efficacité et ses valeurs propres' : 'la logique interne et l’harmonie du groupe'}.` };
    } },
  { id: 'te-fi', title: 'Efficacité contre valeurs', src: 'Beebe',
    test: (A, B) => {
      const hi = (X, f) => X.st.slice(0, 2).includes(f);
      if (hi(A, 'Te') && hi(B, 'Fi') && !hi(B, 'Te')) return { w: W(-5, -6, -7), why: `${A.n} pousse à l’efficacité (Te), ${B.n} défend ses valeurs (Fi) : conflits fréquents quand il faut choisir entre les deux.` };
      if (hi(B, 'Te') && hi(A, 'Fi') && !hi(A, 'Te')) return { w: W(-5, -6, -7), why: `${B.n} pousse à l’efficacité (Te), ${A.n} défend ses valeurs (Fi) : conflits fréquents quand il faut choisir entre les deux.` };
      return null;
    } },
  { id: 'ti-partage', title: 'Logique partagée', src: 'Beebe',
    test: (A, B) => A.st.slice(0, 3).includes('Ti') && B.st.slice(0, 3).includes('Ti') && A.st[0] !== B.st[0] && { w: W(5, 2, 3), why: `Ti partagé : même goût pour les idées cohérentes, ils aiment débattre à deux.` } },
  { id: 'fe-partage', title: 'Harmonie partagée', src: 'Beebe',
    test: (A, B) => A.st.slice(0, 2).includes('Fe') && B.st.slice(0, 2).includes('Fe') && { w: W(6, 4, 4), why: `Fe chez les deux : attentifs à l’ambiance, ils évitent les tensions et prennent soin l’un de l’autre.` } },
  { id: 'enn-meme', title: 'Même type d’ennéagramme', src: 'Ennéagramme',
    test: (A, B, c) => c.ea && c.ea === c.eb && { w: W(4, -3, -2), why: `Même type d’ennéagramme (${c.ea}) : ils se reconnaissent, mais se renvoient aussi leurs propres travers.` } },
  { id: 'enn-croissance', title: 'Ligne de croissance', src: 'Riso-Hudson',
    test: (A, B, c) => c.ea && c.eb && (GROWTH[c.ea] === c.eb || GROWTH[c.eb] === c.ea) && { w: W(5, 6, 4), why: `Ligne de croissance de l’ennéagramme (${c.ea} et ${c.eb}) : chacun incarne ce vers quoi l’autre grandit.` } },
  { id: 'enn-affirmatifs', title: 'Deux types affirmatifs', src: 'Hornevian',
    test: (A, B, c) => c.ea && c.eb && HORNEVIAN[c.ea] === 'affirmatif' && HORNEVIAN[c.eb] === 'affirmatif' && { w: W(0, -3, -5), why: `Deux types affirmatifs (${c.ea} et ${c.eb}) : beaucoup d’énergie, mais lutte pour la place et le contrôle.` } },
  { id: 'enn-retrait', title: 'Deux types en retrait', src: 'Hornevian',
    test: (A, B, c) => c.ea && c.eb && HORNEVIAN[c.ea] === 'retrait' && HORNEVIAN[c.eb] === 'retrait' && { w: W(3, 0, -4), why: `Deux types en retrait (${c.ea} et ${c.eb}) : beaucoup de respect de l’espace de l’autre, mais personne ne lance les choses.` } },
  { id: 'enn-huit', title: 'Deux Huit', src: 'Ennéagramme',
    test: (A, B, c) => c.ea === 8 && c.eb === 8 && { w: W(-4, -6, -8), why: 'Deux types 8 : forte loyauté possible, mais affrontements pour le pouvoir.' } },
  { id: 'instinct-meme', title: 'Même instinct dominant', src: 'Naranjo',
    test: (A, B, c) => c.ia && c.ia === c.ib && { w: c.ia === 'sx' ? W(3, 8, 0) : c.ia === 'so' ? W(5, 2, 5) : W(3, 3, 4), why: `Même instinct dominant (${c.ia}) : ils recherchent la même chose (${c.ia === 'sx' ? 'l’intensité du lien' : c.ia === 'so' ? 'la place dans le groupe' : 'la sécurité et le confort'}).` } },
  { id: 'instinct-sx-sp', title: 'Intensité contre sécurité', src: 'Naranjo',
    test: (A, B, c) => c.ia && c.ib && ((c.ia === 'sx' && c.ib === 'sp') || (c.ia === 'sp' && c.ib === 'sx')) && { w: W(-2, -6, 0), why: 'L’un cherche l’intensité du lien (sx), l’autre la sécurité et le confort (sp) : attentes différentes dans l’intimité.' } },
  { id: 'lien-tension', title: 'Tension connue', src: 'Liens',
    test: (A, B, c) => c.link?.kind === 'tension' && { w: W(-16, -16, -12), why: `Tu as noté une tension entre ${A.n} et ${B.n}.`, strong: true } },
  { id: 'lien-positif', title: 'Lien existant', src: 'Liens',
    test: (A, B, c) => c.link && ['ami', 'couple', 'famille'].includes(c.link.kind) && { w: W(10, c.link.kind === 'couple' ? 12 : 4, 5), why: `Ils ont déjà un lien (${c.link.kind === 'ami' ? 'amitié' : c.link.kind}) : la réalité compte plus que la théorie.`, strong: true } },
  { id: 'lien-ex', title: 'Anciens partenaires', src: 'Liens',
    test: (A, B, c) => c.link?.kind === 'ex' && { w: W(-3, -8, -2), why: 'Ce sont d’anciens partenaires : l’histoire pèse sur la relation.' } },
  { id: 'amis-communs', title: 'Amis en commun', src: 'Liens',
    test: (A, B, c) => c.common > 0 && { w: W(Math.min(6, 2 * c.common), Math.min(4, c.common), Math.min(4, c.common)), why: `${c.common} ami${c.common > 1 ? 's' : ''} en commun : leur entourage les rapproche souvent.` } },
  { id: 'valeurs-communes', title: 'Valeurs communes', src: 'Valeurs',
    test: (A, B) => {
      const a = arr(v(A.p, 'politique')), b = arr(v(B.p, 'politique'));
      const common = a.filter((x) => b.includes(x));
      return common.length >= 2 ? { w: W(Math.min(9, 3 * common.length), Math.min(9, 3 * common.length), Math.min(4, common.length)), why: `Valeurs en commun : ${common.slice(0, 3).map((x) => lab(VALUES, x).toLowerCase()).join(', ')}.` } : null;
    } },
  { id: 'valeurs-opposees', title: 'Valeurs opposées', src: 'Valeurs',
    test: (A, B) => {
      const a = arr(v(A.p, 'politique')), b = arr(v(B.p, 'politique'));
      const opp = VALUE_OPPOSITES.filter(([x, y]) => (a.includes(x) && b.includes(y)) || (a.includes(y) && b.includes(x)));
      return opp.length ? { w: W(-5 * Math.min(2, opp.length), -6 * Math.min(2, opp.length), -2 * Math.min(2, opp.length)), why: `Valeurs opposées : ${opp.slice(0, 2).map(([x, y]) => `${lab(VALUES, x).toLowerCase()} contre ${lab(VALUES, y).toLowerCase()}`).join(', ')}.` } : null;
    } },
  { id: 'luttes-communes', title: 'Luttes communes', src: 'Engagements',
    test: (A, B) => {
      const sys = (P) => OPPRESSIONS.map((o) => o.id).filter((id) => arr(v(P.p, 'causes')).includes(id));
      const common = sys(A).filter((x) => sys(B).includes(x));
      return common.length ? { w: W(Math.min(8, 3 * common.length), Math.min(6, 2 * common.length), Math.min(4, common.length)), why: `Mêmes luttes : ${common.slice(0, 3).map((x) => lab(OPPRESSIONS, x).toLowerCase()).join(', ')}.` } : null;
    } },
  { id: 'luttes-approches', title: 'Même lutte, approches différentes', src: 'Engagements',
    test: (A, B) => {
      const a = arr(v(A.p, 'causes')).filter((k) => k.split('.').length === 3), b = arr(v(B.p, 'causes')).filter((k) => k.split('.').length === 3);
      const scope = (k) => k.split('.').slice(0, 2).join('.');
      const clash = a.filter((k) => b.some((x) => scope(x) === scope(k)) && !b.includes(k) && !b.some((x) => a.includes(x) && scope(x) === scope(k)));
      return clash.length ? { w: W(-3, -3, -2), why: 'Ils combattent les mêmes choses mais pas de la même manière : débats possibles sur les méthodes.' } : null;
    } },
  { id: 'schema-chimie', title: 'Chimie des schémas', src: 'Thérapie des schémas (Young)',
    test: (A, B) => {
      const a = schemasOf(A), b = schemasOf(B);
      const pairs = [[['abandon', 'carence'], ['inhibition', 'mefiance'], 'L’un craint d’être abandonné ou délaissé, l’autre se montre distant : une attirance qui ravive la blessure.'],
        [['assujettissement', 'abnegation'], ['droits'], 'L’un s’efface, l’autre se sent dû : un déséquilibre qui s’installe facilement.'],
        [['imperfection'], ['punition', 'exigences'], 'L’un se sent indigne, l’autre juge sévèrement : la critique blesse plus qu’elle n’aide.'],
        [['mefiance'], ['mefiance'], 'Méfiance des deux côtés : la confiance met longtemps à s’installer.']];
      for (const [x, y, why] of pairs) {
        if ((x.some((s2) => a.includes(s2)) && y.some((s2) => b.includes(s2))) || (x.some((s2) => b.includes(s2)) && y.some((s2) => a.includes(s2)))) return { w: W(-4, -8, -4), why };
      }
      return null;
    } },
  { id: 'schema-exigences', title: 'Deux exigences élevées', src: 'Thérapie des schémas (Young)',
    test: (A, B) => schemasOf(A).includes('exigences') && schemasOf(B).includes('exigences') && { w: W(-1, -3, 3), why: 'Exigences élevées des deux côtés : très efficaces ensemble, mais critiques et peu reposants.' } },
  { id: 'ma-relation', title: 'Ce que tu vis avec cette personne', src: 'Toi',
    test: (A, B) => {
      const other = A.p.is_me ? B : B.p.is_me ? A : null;
      if (!other) return null;
      const t = arr(v(other.p, 'relation_note'));
      const plus = ['confiance', 'naturel', 'ressource', 'soutien', 'complicite', 'direct', 'equilibre'].filter((x) => t.includes(x)).length;
      const minus = ['masque', 'fatigue', 'malentendus', 'conflits', 'fragile', 'en_froid'].filter((x) => t.includes(x)).length;
      if (!plus && !minus) return null;
      const n = (plus - minus) * 4;
      return { w: W(n, n, n / 2), why: `D’après ce que tu as noté de votre relation : ${plus} point${plus > 1 ? 's' : ''} positif${plus > 1 ? 's' : ''}, ${minus} point${minus > 1 ? 's' : ''} difficile${minus > 1 ? 's' : ''}.`, strong: true };
    } },
  { id: 'courant', title: 'Courants de pensée', src: 'Conscience politique',
    test: (A, B) => {
      const va = arr(v(A.p, 'politique')), vb = arr(v(B.p, 'politique')), ca = arr(v(A.p, 'causes')), cb = arr(v(B.p, 'causes'));
      const ia = closestIdeologies(va, ca)[0], ib = closestIdeologies(vb, cb)[0];
      const xa = axesOf(va, ca), xb = axesOf(vb, cb);
      if (!ia || !ib || !xa || !xb) return null;
      if (ia.ideology.id === ib.ideology.id) return { w: W(7, 7, 3), why: `Même courant de pensée le plus proche : ${ia.ideology.label.toLowerCase()}.` };
      const d = Math.hypot(xa.x - xb.x, xa.y - xb.y);
      if (d < 0.45) return { w: W(4, 4, 2), why: `Courants proches (${ia.ideology.label.toLowerCase()} et ${ib.ideology.label.toLowerCase()}) : une vision du monde voisine.` };
      if (d > 1.3) return { w: W(-8, -9, -3), why: `Courants très éloignés (${ia.ideology.label.toLowerCase()} et ${ib.ideology.label.toLowerCase()}) : visions du monde opposées.` };
      if (d > 0.9) return { w: W(-4, -5, -1), why: `Courants assez éloignés (${ia.ideology.label.toLowerCase()} et ${ib.ideology.label.toLowerCase()}).` };
      return null;
    } },
  { id: 'lutte-valeurs', title: 'Une lutte contre les valeurs de l’autre', src: 'Engagements',
    test: (A, B) => {
      const CLASH = { classisme: ['libertarianisme'], patriarcat: ['conservatisme', 'autoritarisme'], racisme: ['nationalisme'], colonialisme: ['nationalisme'], ecocide: ['libertarianisme'], sanisme: ['punitivisme', 'autoritarisme'], adultisme: ['autoritarisme'] };
      const check = (X, Y) => { const sys = arr(v(X.p, 'causes')).filter((k) => !k.includes('.')); const vals = arr(v(Y.p, 'politique')); for (const sy of sys) { const bad = (CLASH[sy] || []).find((x) => vals.includes(x)); if (bad) return [sy, bad]; } return null; };
      const r = check(A, B) || check(B, A);
      if (!r) return null;
      const who = check(A, B) ? [A, B] : [B, A];
      return { w: W(-6, -7, -2), why: `${who[0].n} lutte contre le ${lab(OPPRESSIONS, r[0]).toLowerCase()}, ${who[1].n} a des valeurs qui s’y opposent (${lab(VALUES, r[1]).toLowerCase()}).` };
    } },
  { id: 'eviter-aime', title: 'Ce que l’un évite, l’autre l’aime', src: 'Fiches',
    test: (A, B) => {
      const clash = (X, Y) => [...words(v(X.p, 'eviter'))].filter((x) => words(v(Y.p, 'aime')).has(x));
      const c = [...clash(A, B), ...clash(B, A)];
      return c.length ? { w: W(-4, -4, -2), why: `Ce que l’un préfère éviter fait partie de ce que l’autre aime : ${c.slice(0, 2).join(', ')}.` } : null;
    } },
  { id: 'ville', title: 'Lieu de vie', src: 'Fiches',
    test: (A, B) => {
      const a = String(v(A.p, 'ville') || '').trim().toLowerCase(), b = String(v(B.p, 'ville') || '').trim().toLowerCase();
      if (!a || !b) return null;
      return a === b ? { w: W(3, 3, 2), why: 'Même ville : se voir est facile.' } : { w: W(-1, -3, -1), why: 'Villes différentes : la distance complique les rencontres.' };
    } },
  { id: 'metier', title: 'Même métier', src: 'Fiches',
    test: (A, B) => {
      const a = String(v(A.p, 'metier') || '').trim().toLowerCase(), b = String(v(B.p, 'metier') || '').trim().toLowerCase();
      return a && a === b ? { w: W(2, 1, 4), why: `Même métier ou mêmes études (${v(A.p, 'metier')}) : un langage commun.` } : null;
    } },
  { id: 'interets', title: 'Goûts communs', src: 'Fiches',
    test: (A, B) => {
      const a = words(v(A.p, 'aime')), b = words(v(B.p, 'aime'));
      const common = [...a].filter((x) => b.has(x));
      return common.length ? { w: W(Math.min(8, 4 * common.length), Math.min(6, 3 * common.length), Math.min(4, 2 * common.length)), why: `Goûts en commun : ${common.slice(0, 3).join(', ')}.` } : null;
    } },
  { id: 'orientation', title: 'Orientations', src: 'Fiches', modes: ['couple'],
    test: (A, B) => {
      const ok = (X, Y) => {
        const o = v(X.p, 'orientation'), g = v(Y.p, 'genre'), gx = v(X.p, 'genre');
        if (!o || !g || !gx) return null;
        if (['Bi', 'Pan'].includes(o)) return true;
        if (o === 'Asexuel·le') return v(X.p, 'romantique') && v(X.p, 'romantique') !== 'Aromantique' ? true : false;
        if (o === 'Hétéro') return gx !== g && ['Femme', 'Homme'].includes(g);
        if (o === 'Gay' || o === 'Lesbienne') return gx === g;
        return null;
      };
      const ab = ok(A, B), ba = ok(B, A);
      if (ab === false || ba === false) return { w: W(0, -30, 0), why: 'D’après leurs orientations et leurs genres, une attirance mutuelle est peu probable.', strong: true };
      return null;
    } },
  { id: 'age', title: 'Écart d’âge', src: 'Fiches',
    test: (A, B) => {
      const a = ageOf(v(A.p, 'naissance')), b = ageOf(v(B.p, 'naissance'));
      if (a == null || b == null) return null;
      return Math.abs(a - b) >= 15 ? { w: W(-2, -4, 0), why: `${Math.abs(a - b)} ans d’écart : des rythmes de vie souvent différents.` } : null;
    } },
];

/* ---------- Règles ajoutées par soi ---------- */
export const CUSTOM_FIELDS = [
  { id: 'mbti', label: 'Type MBTI' },
  { id: 'heros', label: 'Fonction dominante' }, { id: 'parent', label: 'Fonction auxiliaire' }, { id: 'inferieure', label: 'Fonction inférieure' }, { id: 'demon', label: 'Fonction démon' },
  { id: 'ennea', label: 'Type d’ennéagramme' }, { id: 'instinct', label: 'Sous-type instinctif' },
  { id: 'relation', label: 'Ce qu’elle ou il est pour moi' }, { id: 'genre', label: 'Genre' }, { id: 'politique', label: 'Valeur (cochée)' },
  { id: 'causes', label: 'Lutte (cochée)' }, { id: 'aime', label: 'Ce qui lui plaît (contient)' }, { id: 'any', label: 'N’importe qui' },
];
function customRule(r) {
  const spec = specOf(r);
  return {
    id: r.id, title: r.name || 'Règle perso', src: 'Toi', custom: true, typed: specTyped(spec), modes: null,
    test: (A, B, c) => {
      if (specEmpty(spec) || !specMatches(spec, A, B, c)) return null;
      return { w: W(spec.w.amitie || 0, spec.w.couple || 0, spec.w.travail || 0), why: r.why ? r.why.replace(/\{A\}/g, A.n).replace(/\{B\}/g, B.n) : `${r.name} (${A.n} et ${B.n})`, strong: spec.strong };
    },
  };
}

/* ---------- Observations : confiance des règles ---------- */
export function ruleStats(notes) {
  const s = {};
  for (const n of notes) for (const r of n.rules || []) {
    const x = s[r.id] || (s[r.id] = { hit: 0, miss: 0 });
    if (Math.sign(r.sign) === Math.sign(n.verdict)) x.hit += 1; else x.miss += 1;
  }
  return s;
}
const confidence = (st) => (st ? (st.hit + 1.2) / (st.hit + st.miss + 2) : 0.6);

/* ---------- Calcul ---------- */
function prepTypes(p) {
  const list = typesOf(p);
  return list.length ? list.map((x) => ({ ...x, st: stackOf(x.t) })) : [{ t: null, w: 1, st: [] }];
}
/** Compatibilité de deux personnes dans un mode : score, raisons, règles appliquées */
export function pairScore(pa, pb, mode, ctx) {
  const m = mode === 'groupe' ? 'amitie' : mode;
  const stats = ruleStats(ctx.notes || []);
  const rules = [...BUILTIN_RULES.filter((r) => !(ctx.disabled || []).includes(r.id)), ...(ctx.custom || []).filter((r) => !(ctx.disabled || []).includes(r.id)).map(customRule)];
  const link = ctx.links.find((l) => (l.a === pa.id && l.b === pb.id) || (l.a === pb.id && l.b === pa.id));
  const nb = (id) => new Set(linksOf(ctx.links, id).filter((l) => l.kind !== 'tension').map((l) => otherOf(l, id)));
  const A0 = nb(pa.id), B0 = nb(pb.id);
  const c = {
    link, common: [...A0].filter((x) => B0.has(x)).length, links: ctx.links, people: ctx.people,
    ea: v(pa, 'ennea')?.type || null, eb: v(pb, 'ennea')?.type || null,
    ia: (v(pa, 'ennea')?.stack || v(pa, 'ennea')?.sub || '').slice(0, 2) || null, ib: (v(pb, 'ennea')?.stack || v(pb, 'ennea')?.sub || '').slice(0, 2) || null,
  };
  const reasons = new Map();
  const ta = prepTypes(pa), tb = prepTypes(pb);
  const tw = ta.reduce((s, x) => s + x.w, 0) * tb.reduce((s, x) => s + x.w, 0) || 1;
  for (const r of rules) {
    if (r.modes && !r.modes.includes(m) && !(r.modes.includes('amitie') && mode === 'groupe')) continue;
    const typed = ['Beebe', 'Jung'].includes(r.src) || !!r.typed;
    const combos = typed ? ta.flatMap((x) => tb.map((y) => [x, y])) : [[ta[0], tb[0]]];
    for (const [x, y] of combos) {
      if (typed && (!x.st.length || !y.st.length)) continue;
      const A = { p: pa, n: pa.name, t: x.t, st: x.st, sec: ctx.secrets?.[pa.id] }, B = { p: pb, n: pb.name, t: y.t, st: y.st, sec: ctx.secrets?.[pb.id] };
      const res = r.test(A, B, c);
      if (!res) continue;
      const share = typed ? (x.w * y.w) / tw : 1;
      const conf = confidence(stats[r.id]) / 0.6;
      const pts = (res.w[m] || 0) * share * conf;
      if (!pts) continue;
      const prev = reasons.get(r.id);
      reasons.set(r.id, { id: r.id, title: r.title, src: r.src, custom: r.custom, why: prev?.why || res.why, pts: (prev?.pts || 0) + pts, strong: res.strong, stat: stats[r.id] });
    }
  }
  // Ce que tu as observé de ces deux-là
  const mine = (ctx.notes || []).filter((n) => n.people?.includes(pa.id) && n.people?.includes(pb.id) && (n.mode === mode || mode === 'groupe'));
  if (mine.length) {
    const good = mine.filter((n) => n.verdict > 0).length, bad = mine.length - good;
    reasons.set('obs', { id: 'obs', title: 'Tes observations', src: 'Toi', why: `Tes observations : ${good} fois bien passé, ${bad} fois frotté.`, pts: Math.max(-20, Math.min(20, (good - bad) * 8)), strong: true });
  }
  const list = [...reasons.values()].sort((a, b) => Math.abs(b.pts) - Math.abs(a.pts));
  const total = list.reduce((s, r) => s + r.pts, 0);
  const score = Math.round(Math.max(2, Math.min(98, 55 + total)));
  const known = ta[0].t && tb[0].t;
  return { score, reasons: list, known, base: !list.length };
}
export function groupScore(people, ctx) {
  const pairs = [];
  for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) pairs.push({ a: people[i], b: people[j], r: pairScore(people[i], people[j], 'groupe', ctx) });
  const avg = pairs.reduce((s, x) => s + x.r.score, 0) / (pairs.length || 1);
  const worst = [...pairs].sort((x, y) => x.r.score - y.r.score)[0];
  const best = [...pairs].sort((x, y) => y.r.score - x.r.score)[0];
  const reasons = [];
  if (worst && worst.r.score < 45) reasons.push({ id: 'g-worst', why: `Le point sensible : ${worst.a.name} et ${worst.b.name}. ${worst.r.reasons[0]?.why || ''}`, pts: -8 });
  if (best && best.r.score >= 65) reasons.push({ id: 'g-best', why: `Le duo moteur : ${best.a.name} et ${best.b.name}. ${best.r.reasons.find((r) => r.pts > 0)?.why || ''}`, pts: 6 });
  const fe = people.filter((p) => prepTypes(p).some((x) => x.st.slice(0, 2).includes('Fe')));
  if (people.length >= 3 && fe.length) reasons.push({ id: 'g-fe', why: `${fe.map((p) => p.name).join(', ')} ${fe.length > 1 ? 'veillent' : 'veille'} à l’ambiance (Fe) : ça aide le groupe à rester soudé.`, pts: 4 });
  const te = people.filter((p) => prepTypes(p).some((x) => x.st[0] === 'Te'));
  if (te.length >= 2) reasons.push({ id: 'g-te', why: `${te.map((p) => p.name).join(' et ')} veulent tous deux mener (Te dominante) : qui décide ?`, pts: -5 });
  return { score: Math.round(Math.max(2, Math.min(98, avg + reasons.reduce((s, r) => s + r.pts, 0) / 2))), reasons: [...reasons, ...pairs.flatMap((x) => x.r.reasons.slice(0, 1).map((r) => ({ ...r, id: r.id + x.a.id + x.b.id, why: `${x.a.name} · ${x.b.name} : ${r.why}` })))].slice(0, 6), pairs };
}
export function verdict(score) {
  if (score >= 80) return { kw: 'Très bonne entente', sub: 'tout porte à croire que ça colle', color: '#9BD46A' };
  if (score >= 65) return { kw: 'Bonne entente', sub: 'avec quelques points d’attention', color: '#9BD46A' };
  if (score >= 50) return { kw: 'Ça peut marcher', sub: 'des forces et des frottements', color: '#7EC4EE' };
  if (score >= 35) return { kw: 'Ça frotte', sub: 'mais ça peut tenir', color: '#F5C451' };
  if (score >= 20) return { kw: 'Difficile', sub: 'beaucoup de points de friction', color: '#F08A75' };
  return { kw: 'Très difficile', sub: 'les raisons de friction dominent', color: '#FF6B6B' };
}

/** Duos auxquels une règle perso (même pas encore enregistrée) s'applique, tous modes confondus */
export function ruleMatches(rule, people, links, secrets = {}) {
  const r = customRule(rule);
  const out = [];
  for (let i = 0; i < people.length; i++) for (let j = i + 1; j < people.length; j++) {
    const pa = people[i], pb = people[j];
    const link = links.find((l) => (l.a === pa.id && l.b === pb.id) || (l.a === pb.id && l.b === pa.id));
    const nb = (id) => new Set(linksOf(links, id).filter((l) => l.kind !== 'tension').map((l) => otherOf(l, id)));
    const A0 = nb(pa.id), B0 = nb(pb.id);
    const c = { link, common: [...A0].filter((x) => B0.has(x)).length, links, people };
    const ta = prepTypes(pa), tb = prepTypes(pb);
    const combos = r.typed ? ta.flatMap((x) => tb.map((y) => [x, y])).filter(([x, y]) => x.st.length && y.st.length) : [[ta[0], tb[0]]];
    if (combos.some(([x, y]) => r.test({ p: pa, n: pa.name, t: x.t, st: x.st, sec: secrets[pa.id] }, { p: pb, n: pb.name, t: y.t, st: y.st, sec: secrets[pb.id] }, c))) out.push([pa, pb]);
  }
  return out;
}
