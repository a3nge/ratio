/* Erreurs en direct : le message apparaît pendant la saisie, dès une courte pause de frappe,
   avec des mots (jamais la couleur seule), et disparaît dès que c'est corrigé. */
import { useEffect, useState } from 'react';

export const checkEmail = (v) => {
  const s = (v || '').trim();
  if (!s) return '';
  if (!s.includes('@')) return 'Il manque le « @ », comme prenom@mail.fr.';
  if (/\s/.test(s)) return 'Une adresse e-mail ne contient pas d’espace.';
  const [, dom = ''] = s.split('@');
  if (!dom) return 'Ajoute le domaine après le « @ », comme mail.fr.';
  if (!/\.[a-z]{2,}$/i.test(dom)) return 'Ajoute la fin de l’adresse, comme .fr ou .com.';
  if (!/^[^@\s]+@[^@\s]+\.[a-z]{2,}$/i.test(s)) return 'Cette adresse e-mail n’a pas l’air complète.';
  return '';
};
export const checkCalUrl = (v) => {
  const s = (v || '').trim();
  if (!s) return '';
  if (!/^(webcals?|https?):\/\//i.test(s)) return 'L’adresse commence par webcal:// ou https://.';
  if (!/^[a-z]+:\/\/[^\s/]+\.[^\s/]+/i.test(s)) return 'Il manque le nom du site après « :// ».';
  if (/\s/.test(s)) return 'Une adresse web ne contient pas d’espace.';
  return '';
};

/** Message d'erreur à afficher pour value, après une pause de frappe (ou tout de suite s'il était déjà affiché) */
export function useLiveError(value, check, delay = 600) {
  const [msg, setMsg] = useState('');
  useEffect(() => {
    const m = check(value);
    if (!m) { setMsg(''); return undefined; }
    const t = setTimeout(() => setMsg(m), msg ? 0 : delay);
    return () => clearTimeout(t);
  }, [value]); // eslint-disable-line react-hooks/exhaustive-deps
  return msg;
}

export function FieldError({ msg, id }) {
  if (!msg) return null;
  return <span className="field-err" id={id} role="alert">⚠︎ {msg}</span>;
}
