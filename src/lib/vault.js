/* Ratio — coffre des Outils d'autiste. Une clé AES-GCM aléatoire chiffre la partie Santé des fiches.
   Cette clé n'est jamais envoyée en clair : elle est « enveloppée » par une clé dérivée du code (PBKDF2)
   et, si l'appareil le permet, par une clé d'accès Face ID (extension WebAuthn PRF). Elle ne vit qu'en
   mémoire tant que l'onglet est déverrouillé. */
import { getState, insert, update, useStore } from './store.js';
import { useSyncExternalStore } from 'react';

const enc = new TextEncoder(), dec = new TextDecoder();
const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)));
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
const b64url = (buf) => b64(buf).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s) => unb64(s.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((s.length + 3) % 4));
const rand = (n) => crypto.getRandomValues(new Uint8Array(n));

/* ---------- État du verrou (en mémoire seulement) ---------- */
let key = null; // CryptoKey AES-GCM
let lastActive = Date.now();
const subs = new Set();
const emit = () => subs.forEach((f) => f());
export const isUnlocked = () => !!key;
export function useUnlocked() {
  return useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, isUnlocked);
}
export function lock() { key = null; emit(); }
/** Être prévenu quand le coffre s'ouvre ou se ferme */
export function onVaultChange(f) { subs.add(f); return () => subs.delete(f); }
export const touch = () => { lastActive = Date.now(); };
/** Verrouillage automatique : après N minutes sans activité, ou en revenant sur l'appli après N minutes */
export function startAutoLock() {
  if (typeof document === 'undefined' || startAutoLock.on) return;
  startAutoLock.on = true;
  ['pointerdown', 'keydown'].forEach((t) => window.addEventListener(t, touch, { passive: true }));
  let hiddenAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) hiddenAt = Date.now();
    else if (key && Date.now() - hiddenAt > lockDelay()) lock();
  });
  setInterval(() => { if (key && Date.now() - lastActive > lockDelay()) lock(); }, 20000);
}
const lockDelay = () => (Number(getState().profile?.prefs?.peopleLockMin) || 5) * 60000;

export const useVault = () => useStore((s) => (s.people_vault || [])[0] || null);
export const vaultOf = () => (getState().people_vault || [])[0] || null;

/* ---------- Dérivations ---------- */
async function kekFromCode(code, salt, iter) {
  const base = await crypto.subtle.importKey('raw', enc.encode(code), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt, iterations: iter, hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function kekFromPrf(bytes) {
  const base = await crypto.subtle.importKey('raw', bytes, 'HKDF', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'HKDF', salt: enc.encode('ratio-outils'), info: enc.encode('cle-du-coffre'), hash: 'SHA-256' }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
async function wrap(kek, rawKey) {
  const iv = rand(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, kek, rawKey);
  return b64(iv) + '.' + b64(ct);
}
async function unwrap(kek, wrapped) {
  const [iv, ct] = wrapped.split('.').map(unb64);
  const raw = await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, kek, ct);
  return crypto.subtle.importKey('raw', raw, 'AES-GCM', true, ['encrypt', 'decrypt']);
}

/* ---------- Créer le coffre, déverrouiller ---------- */
export async function createVault(code) {
  const salt = rand(16), iter = 310000;
  const k = await crypto.subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
  const raw = await crypto.subtle.exportKey('raw', k);
  const wrapped_code = await wrap(await kekFromCode(code, salt, iter), raw);
  await insert('people_vault', { salt: b64(salt), iter, wrapped_code, passkeys: [] });
  key = k; touch(); emit();
}
export async function unlockWithCode(code) {
  const v = vaultOf();
  if (!v) return false;
  try {
    key = await unwrap(await kekFromCode(code, unb64(v.salt), v.iter || 310000), v.wrapped_code);
    touch(); emit();
    return true;
  } catch { return false; }
}
export async function changeCode(code) {
  const v = vaultOf();
  if (!key || !v) return false;
  const salt = rand(16), iter = 310000;
  const raw = await crypto.subtle.exportKey('raw', key);
  await update('people_vault', v.id, { salt: b64(salt), iter, wrapped_code: await wrap(await kekFromCode(code, salt, iter), raw) });
  return true;
}

/* ---------- Face ID (clé d'accès + PRF) ---------- */
/** Clés Face ID créées sur cet appareil */
export function localPasskeys() { try { return JSON.parse(localStorage.getItem('ratio-passkeys') || '[]'); } catch { return []; } }
/** Face ID est-il déjà prêt sur cet appareil ? */
export const faceReadyHere = () => { const ids = (vaultOf()?.passkeys || []).map((p) => p.id); return localPasskeys().some((id) => ids.includes(id)); };
export const passkeySupported = () => typeof window !== 'undefined' && !!window.PublicKeyCredential && !!navigator.credentials?.create;
async function prfGet(credId, salt) {
  const cred = await navigator.credentials.get({ publicKey: {
    challenge: rand(32), rpId: location.hostname, userVerification: 'required', timeout: 60000,
    allowCredentials: [{ type: 'public-key', id: unb64url(credId) }],
    extensions: { prf: { eval: { first: salt } } },
  } });
  const out = cred?.getClientExtensionResults?.().prf?.results?.first;
  if (!out) throw new Error('prf');
  return new Uint8Array(out);
}
/** Ajoute Face ID ; renvoie null si c'est fait, sinon un message d'explication */
export async function addPasskey() {
  const v = vaultOf();
  if (!key || !v) return 'Déverrouille d’abord avec ton code.';
  if (!passkeySupported()) return 'Cet appareil ne propose pas les clés d’accès.';
  try {
    const salt = rand(32);
    const email = getState().session?.user?.email || 'ratio';
    const cred = await navigator.credentials.create({ publicKey: {
      rp: { name: 'Ratio', id: location.hostname },
      user: { id: rand(16), name: email, displayName: 'Ratio · Outils d’autiste' },
      challenge: rand(32),
      pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
      authenticatorSelection: { residentKey: 'required', userVerification: 'required', authenticatorAttachment: 'platform' },
      timeout: 60000,
      extensions: { prf: { eval: { first: salt } } },
    } });
    const ext = cred.getClientExtensionResults?.() || {};
    if (ext.prf?.enabled === false) return 'Face ID ne peut pas protéger le chiffrement sur cet appareil (iOS 18 ou plus récent nécessaire). Le code reste disponible.';
    const id = b64url(cred.rawId);
    const out = ext.prf?.results?.first ? new Uint8Array(ext.prf.results.first) : await prfGet(id, salt);
    const raw = await crypto.subtle.exportKey('raw', key);
    const wrapped = await wrap(await kekFromPrf(out), raw);
    await update('people_vault', v.id, { passkeys: [...(v.passkeys || []), { id, salt: b64(salt), wrapped, at: new Date().toISOString() }] });
    try { localStorage.setItem('ratio-passkeys', JSON.stringify([...localPasskeys(), id])); } catch { /* */ }
    return null;
  } catch (e) {
    if (e?.name === 'NotAllowedError') return 'Face ID a été annulé.';
    if (e?.message === 'prf') return 'Face ID ne peut pas protéger le chiffrement sur cet appareil (iOS 18 ou plus récent nécessaire). Le code reste disponible.';
    return 'Face ID n’a pas pu être activé sur cet appareil.';
  }
}
export async function unlockWithPasskey() {
  const v = vaultOf();
  const list = v?.passkeys || [];
  if (!list.length) return 'Face ID n’est pas activé.';
  for (const pk of list.slice().reverse()) {
    try {
      const out = await prfGet(pk.id, unb64(pk.salt));
      key = await unwrap(await kekFromPrf(out), pk.wrapped);
      touch(); emit();
      return null;
    } catch (e) {
      if (e?.name === 'NotAllowedError') return 'Face ID a été annulé.';
    }
  }
  return 'Face ID n’a pas fonctionné. Utilise ton code.';
}
export async function removePasskeys() {
  const v = vaultOf();
  if (v) await update('people_vault', v.id, { passkeys: [] });
}

/* ---------- Chiffrer, déchiffrer ---------- */
export async function encryptJson(obj) {
  if (!key) throw new Error('verrouillé');
  const iv = rand(12);
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, enc.encode(JSON.stringify(obj)));
  return 'v1.' + b64(iv) + '.' + b64(ct);
}
export async function decryptJson(s) {
  if (!s) return {};
  if (!key) throw new Error('verrouillé');
  const [, iv, ct] = s.split('.');
  const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(iv) }, key, unb64(ct));
  return JSON.parse(dec.decode(pt));
}
