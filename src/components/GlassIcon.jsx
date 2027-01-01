// Ratio — icône en verre, selon deux recettes :
//  « pile »   (calendrier) : forme du fond en dégradé avec ombre intérieure claire, verre dépoli devant qui blanchit vers le bas ;
//  « decale » (maison)     : forme du fond décalée en dégradé, verre teinté à 60 % devant, contour en dégradé blanc → transparent, flou.
// Couleurs : celles d'origine de la rubrique, ou une couleur choisie et sa partenaire (automatique ou choisie, voir duoOf).
import { GLYPH, GLASS } from '../lib/glyphs.js';
import { duoOf, contrastOf, mix } from '../lib/colors.js';

const JOURS = ['DIM.', 'LUN.', 'MAR.', 'MER.', 'JEU.', 'VEN.', 'SAM.'];
const light = (a, b) => (contrastOf(a, '#FFFFFF') < contrastOf(b, '#FFFFFF') ? [a, b] : [b, a]);
/** Pictogramme lisible sur du blanc : la plus soutenue des deux couleurs, assombrie si besoin */
function deepInk(c) {
  let x = c;
  for (let t = 0.15; t <= 0.75 && contrastOf(x, '#FFFFFF') < 3; t += 0.15) x = mix(c, '#1A1214', t);
  return x;
}

export default function GlassIcon({ kind, d, color, variant, size = 44, date, className = '' }) {
  const base = GLASS[kind] || {};
  const v = variant || base.v || 'pile';
  const [c1, c2] = color ? light(color, duoOf(color)) : base.c || ['#E4E4EA', '#55556A'];
  const glyph = d || GLYPH[kind] || GLYPH.listes;
  const front = mix(c1, c2, 0.5);
  const onFront = contrastOf(front, '#FFFFFF') >= 2.2 ? '#FFFFFF' : deepInk(c2);
  const day = date || new Date();
  const style = { '--s': `${size}px`, '--g1': c1, '--g2': c2, '--gf': front, '--gi': v === 'pile' ? deepInk(c2) : onFront };
  const cls = `gi gi-${v}${base.shape === 'maison' ? ' gi-maison' : ''} ${className}`;
  if (v === 'decale') {
    return (
      <span className={cls} style={style} aria-hidden="true">
        <span className="gi-back" />
        <span className="gi-front">
          {base.dome
            ? <span className="gi-dome" />
            : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={glyph} /></svg>}
        </span>
      </span>
    );
  }
  return (
    <span className={cls} style={style} aria-hidden="true">
      <span className="gi-back" />
      {base.cal && <><span className="gi-ring" /><span className="gi-ring gi-ring-r" /></>}
      <span className="gi-front">
        {base.cal
          ? <><b className="gi-day">{JOURS[day.getDay()]}</b><b className="gi-date">{day.getDate()}</b></>
          : <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={glyph} /></svg>}
      </span>
    </span>
  );
}
