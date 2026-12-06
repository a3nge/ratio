import { useEffect, useState } from 'react';

function parse(hash) {
  const raw = (hash || '').replace(/^#\/?/, '');
  const [p, q = ''] = raw.split('?');
  return {
    parts: p.split('/').filter(Boolean),
    query: Object.fromEntries(new URLSearchParams(q)),
  };
}

/** Navigation par « #/chemin » : compatible GitHub Pages sans configuration serveur. */
export function useRoute() {
  const [hash, setHash] = useState(window.location.hash);
  useEffect(() => {
    const onChange = () => {
      setHash(window.location.hash);
      window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onChange);
    return () => window.removeEventListener('hashchange', onChange);
  }, []);
  return parse(hash);
}

export function go(path) {
  window.location.hash = path.startsWith('/') ? path : '/' + path;
}

export function back(fallback = '/') {
  if (window.history.length > 1) window.history.back();
  else go(fallback);
}

export function href(path) {
  return '#' + (path.startsWith('/') ? path : '/' + path);
}
