/* Ratio — tables scellées : leur contenu est chiffré sur l'appareil (clé du coffre) avant de partir vers Supabase.
   Le serveur ne garde que l'identifiant, le propriétaire, les liens nécessaires et une colonne « sealed » illisible.
   Les colonnes obligatoires reçoivent une valeur neutre (« · »). Tout se déchiffre en mémoire au déverrouillage. */
import { encryptJson, decryptJson, isUnlocked, vaultOf } from './vault.js';

const DOT = '·';
export const SEALED = {
  people: { keep: ['id', 'user_id', 'is_me', 'position', 'created_at', 'updated_at', 'secret'], blank: { name: DOT, avatar: {}, photo: null, use_photo: false, data: {}, account_email: null } },
  people_links: { keep: ['id', 'user_id', 'a', 'b', 'created_at'], blank: { kind: 'ami', intensity: 2, note: null } },
  people_inquiries: { keep: ['id', 'user_id', 'person_id', 'created_at', 'updated_at'], blank: { kind: 'mbti', candidates: {}, certitudes: [], doubts: [], answers: [], status: 'open', result: null } },
  people_notes: { keep: ['id', 'user_id', 'people', 'created_at'], blank: { mode: 'amitie', verdict: 1, note: null, rules: [], at: '2000-01-01' } },
  people_rules: { keep: ['id', 'user_id', 'created_at'], blank: { name: DOT, a: {}, b: {}, sign: '+', strength: 2, modes: [], why: null } },
  payees: { keep: ['id', 'user_id', 'created_at', 'mine'], blank: { name: DOT, iban: DOT, bic: null, bank: null, label: null, reference: null, amount: null, color: '#E4DDD3', icon: null, favorite: false, used_at: null } },
  bank_cards: { keep: ['id', 'user_id', 'created_at', 'position', 'account_id'], blank: { label: DOT, bank: null, network: null, last4: null, expiry: null, holder: null, color: '#702F3B', number: null, cvv: null } },
};
export const isSealedTable = (t) => !!SEALED[t];

let available = false;
export const setSealedAvailable = (v) => { available = !!v; };
export const sealedAvailable = () => available;

/** Faut-il chiffrer les écritures de cette table ? (colonne présente et coffre créé) */
export const sealing = (table) => available && !!SEALED[table] && !!vaultOf();

/** Ce qui part vers le serveur pour une ligne complète ; null si le coffre est verrouillé (rien n'est envoyé) */
export async function sealRow(table, row) {
  if (!sealing(table)) return row;
  if (!isUnlocked()) return null;
  const spec = SEALED[table];
  const secretPart = {};
  const out = {};
  for (const [k, v] of Object.entries(row)) {
    if (k === 'sealed' || k.startsWith('__')) continue;
    if (spec.keep.includes(k)) out[k] = v;
    else secretPart[k] = v;
  }
  const blank = spec.blank || {};
  // Colonnes à neutraliser : valeur neutre du modèle, sinon vide
  for (const k of Object.keys(secretPart)) out[k] = k in blank ? blank[k] : null;
  for (const [k, v] of Object.entries(blank)) if (!(k in out)) out[k] = v;
  out.sealed = await encryptJson(secretPart);
  delete out.created_at;
  return out;
}

/** Ligne lisible à partir de ce que renvoie le serveur (ou telle quelle si elle n'est pas scellée) */
export async function openRow(row) {
  if (!row?.sealed) return row;
  try {
    const plain = await decryptJson(row.sealed);
    return { ...row, ...plain, __sealed: false };
  } catch {
    return { ...row, __sealed: true };
  }
}
