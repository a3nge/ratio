// Confirmation dans une feuille en bas de l'écran (remplace window.confirm)
// ask(message, { ok, cancel, danger }) → Promise<boolean>
let listener = null;
export function onAsk(fn) { listener = fn; return () => { if (listener === fn) listener = null; }; }

const DANGER = /^(Supprimer|Retirer|Quitter|Déconnecter|Se désabonner|Se déconnecter)\b/;
const LABELS = [
  [/^Supprimer la liste/, 'Supprimer la liste'], [/^Supprimer le voyage/, 'Supprimer le voyage'], [/^Supprimer la routine/, 'Supprimer la routine'],
  [/^Supprimer la pièce/, 'Supprimer la pièce'], [/^Supprimer toute la série/, 'Supprimer la série'], [/^Supprimer le RIB/, 'Supprimer le RIB'],
  [/^Supprimer la carte/, 'Supprimer la carte'], [/^Supprimer ce brouillon/, 'Supprimer le brouillon'], [/^Supprimer le widget/, 'Supprimer le widget'],
  [/^Supprimer/, 'Supprimer'], [/^Retirer les/, 'Retirer'], [/^Retirer/, 'Retirer'], [/^Quitter ce partage/, 'Quitter le partage'],
  [/^Déconnecter/, 'Déconnecter'], [/^Se désabonner/, 'Se désabonner'], [/^Se déconnecter/, 'Se déconnecter'],
  [/^Remettre les données/, 'Remettre à zéro'], [/^Remettre/, 'Remettre'], [/^Revenir/, 'Revenir aux couleurs d’origine'],
  [/^Créer un nouveau lien/, 'Créer un nouveau lien'], [/^Enregistrer que/, 'Enregistrer le remboursement'], [/Enregistrer quand même/, 'Enregistrer quand même'],
];
const CANCEL = [[/^Supprimer|^Retirer les|^Retirer l’élément|^Retirer l’objet/, 'Garder'], [/^Retirer|^Quitter/, 'Annuler'], [/Enregistrer quand même/, 'Corriger'], [/./, 'Annuler']];

export function ask(message, opts = {}) {
  const m = String(message);
  const cut = m.indexOf('?');
  const title = cut >= 0 && cut < m.length - 1 ? m.slice(0, cut + 1) : m;
  const text = cut >= 0 && cut < m.length - 1 ? m.slice(cut + 1).trim() : '';
  const req = {
    title, text,
    danger: opts.danger ?? DANGER.test(m),
    ok: opts.ok || (LABELS.find(([re]) => re.test(m))?.[1]) || 'Continuer',
    cancel: opts.cancel || CANCEL.find(([re]) => re.test(m))[1],
  };
  if (!listener) return Promise.resolve(window.confirm(m));
  return new Promise((resolve) => listener({ ...req, resolve }));
}
