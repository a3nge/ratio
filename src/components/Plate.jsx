/**
 * L'assiette : chaque élément du repas y est posé en photo réelle, en portion ronde aux bords fondus.
 * 1 élément au centre, 2 côte à côte, 3 en triangle, 4 en quartiers, au-delà un centre et une couronne.
 */
import { useFoodPhoto } from '../lib/foodPhotos.js';

function spots(n) {
  if (n <= 1) return [{ x: 50, y: 50, s: 66 }];
  if (n === 2) return [{ x: 33, y: 50, s: 48 }, { x: 67, y: 50, s: 48 }];
  if (n === 3) return [{ x: 50, y: 31, s: 44 }, { x: 30, y: 65, s: 44 }, { x: 70, y: 65, s: 44 }];
  if (n === 4) return [{ x: 32, y: 32, s: 40 }, { x: 68, y: 32, s: 40 }, { x: 32, y: 68, s: 40 }, { x: 68, y: 68, s: 40 }];
  const ring = Math.min(n - 1, 7);
  return [{ x: 50, y: 50, s: 36 }, ...Array.from({ length: ring }, (_, i) => {
    const a = (-90 + (360 / ring) * i) * (Math.PI / 180);
    return { x: 50 + Math.cos(a) * 29, y: 50 + Math.sin(a) * 29, s: ring > 5 ? 26 : 31 };
  })];
}

function Portion({ item, spot, i }) {
  const url = useFoodPhoto(item);
  const style = { left: spot.x + '%', top: spot.y + '%', width: spot.s + '%', height: spot.s + '%', '--r': `${(i * 47) % 360}deg` };
  if (url && url !== 'loading') return <span className="plate-portion" style={{ ...style, backgroundImage: `url("${url}")` }} />;
  return <span className={'plate-portion is-empty' + (url === 'loading' ? ' is-loading' : '')} style={style}><b>{item.n}</b></span>;
}

export default function Plate({ items = [], size = 160, label }) {
  const list = items.filter((x) => x?.n);
  const at = spots(list.length);
  return (
    <span className="plate" style={{ width: size, height: size }} role="img" aria-label={label || (list.length ? 'Assiette : ' + list.map((x) => x.n).join(', ') : 'Assiette vide')}>
      <span className="plate-well">
        {list.slice(0, at.length).map((it, i) => <Portion key={it.n + i} item={it} spot={at[i]} i={i} />)}
      </span>
    </span>
  );
}
