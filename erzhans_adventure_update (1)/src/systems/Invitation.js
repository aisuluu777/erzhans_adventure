// Приглашение зашифровано секретным кодом (PBKDF2-SHA256 → AES-GCM). В игре и в репозитории
// лежит только шифротекст src/content/invitation.enc.json (создаёт tools/encrypt-invitation.mjs);
// код нигде не хранится — правильность проверяется тем, что расшифровка удалась.
const files = import.meta.glob('../content/invitation.enc.json', { eager: true, import: 'default' });
const enc = Object.values(files)[0] || null;

// регистр, пробелы по краям и двойные пробелы не важны
export const normalizeCode = (code) => code.trim().toLowerCase().replace(/\s+/g, ' ');

const b64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0));

export function hasInvitation() {
  return !!enc;
}

export async function decryptInvitation(code) {
  if (!enc || !crypto?.subtle) return null;
  try {
    const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
    const key = await crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: b64(enc.salt), iterations: enc.iterations, hash: 'SHA-256' },
      material,
      { name: 'AES-GCM', length: 256 },
      false,
      ['decrypt'],
    );
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64(enc.iv) }, key, b64(enc.data));
    return new TextDecoder().decode(plain);
  } catch {
    return null; // неверный код
  }
}
