/**
 * Photos réelles des éléments de repas, trouvées sur Wikipédia, Wikimedia Commons et TheMealDB (libres, sans clé).
 * Ordre : la photo choisie pour ce repas → celle choisie une fois pour cet aliment (préférences)
 * → l'image de la page Wikipédia → la première photo de Commons.
 * Les résultats sont gardés dans le navigateur : une recherche par aliment, pas plus.
 */
import { useEffect, useState } from 'react';
import { fold } from './fuzzy.js';
import { foodOf } from './foods.js';
import { getPrefs } from './prefs.js';

const KEY = 'ratio-food-photos-v1';
let cache = null;
const load = () => { if (cache) return cache; try { cache = JSON.parse(localStorage.getItem(KEY) || '{}'); } catch { cache = {}; } return cache; };
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(load())); } catch { /* stockage plein ou refusé : tant pis */ } };
const pending = new Map();

const bigger = (u, w = 480) => (u ? u.replace(/\/(\d+)px-/, `/${w}px-`) : u);

async function wikiThumb(title, lang = 'fr') {
  try {
    const r = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`);
    if (!r.ok) return null;
    const j = await r.json();
    return j.thumbnail?.source ? bigger(j.thumbnail.source) : null;
  } catch { return null; }
}
async function commons(q, n = 12) {
  try {
    const u = `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent('filetype:bitmap ' + q)}&gsrnamespace=6&gsrlimit=${n}&prop=imageinfo&iiprop=url|mime&iiurlwidth=480&format=json&origin=*`;
    const r = await fetch(u);
    if (!r.ok) return [];
    const j = await r.json();
    return Object.values(j.query?.pages || {}).sort((a, b) => (a.index || 0) - (b.index || 0))
      .map((p) => p.imageinfo?.[0]).filter((i) => i && /jpe?g|png|webp/.test(i.mime || '')).map((i) => i.thumburl).filter(Boolean);
  } catch { return []; }
}

/** Vraies photos de plats servis (TheMealDB, base de recettes libre) : utiles pour les plats et accompagnements */
async function mealdb(q) {
  try {
    const word = String(q || '').replace(/\b(dish|cooked|plate|bowl)\b/g, '').trim();
    if (!word) return [];
    const r = await fetch(`https://www.themealdb.com/api/json/v1/1/search.php?s=${encodeURIComponent(word)}`);
    if (!r.ok) return [];
    const j = await r.json();
    return (j.meals || []).slice(0, 6).map((m) => m.strMealThumb).filter(Boolean);
  } catch { return []; }
}

/** Plusieurs photos possibles pour un aliment (pour en choisir une autre) */
export async function photoChoices(name) {
  const f = foodOf(name);
  const k = 'c:' + fold(name);
  const c = load();
  if (c[k]?.length) return c[k];
  const [w, list, served] = await Promise.all([wikiThumb(f?.wiki || name), commons(f?.q || name, 15), mealdb(f?.q || name)]);
  const out = [...new Set([w, ...served, ...list].filter(Boolean))];
  if (out.length) { c[k] = out; save(); }
  return out;
}

/** La photo d'un aliment, sans choix de l'utilisateur */
export function autoPhoto(name) {
  const k = fold(name);
  const c = load();
  if (c['a:' + k] !== undefined) return Promise.resolve(c['a:' + k]);
  if (pending.has(k)) return pending.get(k);
  const p = (async () => {
    const f = foodOf(name);
    let url = await wikiThumb(f?.wiki || name);
    if (!url) url = (await commons(f?.q || name, 4))[0] || null;
    c['a:' + k] = url;
    save();
    return url;
  })();
  pending.set(k, p);
  return p;
}

/** Photo d'un élément de repas, pour l'affichage : url, null (aucune) ou 'loading' */
export function useFoodPhoto(item) {
  const own = item?.img || getPrefs()?.foodPhotos?.[fold(item?.n || '')] || null;
  const [url, setUrl] = useState(() => own || load()['a:' + fold(item?.n || '')] || (item?.n ? 'loading' : null));
  useEffect(() => {
    if (own) { setUrl(own); return; }
    if (!item?.n) { setUrl(null); return; }
    let live = true;
    autoPhoto(item.n).then((u) => live && setUrl(u || null));
    return () => { live = false; };
  }, [own, item?.n]);
  return url;
}
