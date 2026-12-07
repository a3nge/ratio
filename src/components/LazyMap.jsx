import { lazy, Suspense } from 'react';

const Map = lazy(() => import('./RouteMap.jsx'));
/** Carte OpenStreetMap chargée seulement quand elle s'affiche */
export default function LazyMap(props) {
  return <Suspense fallback={<div className="map" aria-hidden="true" />}><Map {...props} /></Suspense>;
}
