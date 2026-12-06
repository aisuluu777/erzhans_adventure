// Шифрует текст приглашения секретным кодом → src/content/invitation.enc.json.
//
//   node tools/encrypt-invitation.mjs
//
// Скрипт спросит код и текст (текст — несколько строк, закончить пустой строкой).
// Можно передать файлом: INVITE_CODE=... node tools/encrypt-invitation.mjs < invitation.txt
// Сам код и открытый текст никуда не записываются. Код — не короче 4 символов; короткий
// подбирается перебором, поэтому в приглашении не должно быть ничего по-настоящему секретного. Регистр и лишние пробелы в коде не важны.
import { webcrypto as crypto } from 'node:crypto';
import { writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';

const OUT = new URL('../src/content/invitation.enc.json', import.meta.url);
const ITERATIONS = 600000;
const normalizeCode = (code) => code.trim().toLowerCase().replace(/\s+/g, ' ');
const b64 = (buf) => Buffer.from(buf).toString('base64');

async function ask() {
  const rl = createInterface({ input: process.stdin, output: process.stdout, terminal: process.stdin.isTTY });
  const lines = rl[Symbol.asyncIterator]();
  let code = process.env.INVITE_CODE;
  if (!code) {
    process.stdout.write('Секретный код: ');
    code = (await lines.next()).value || '';
  }
  if (process.stdin.isTTY) console.log('Текст приглашения (пустая строка — конец):');
  const text = [];
  for (;;) {
    const { value, done } = await lines.next();
    if (done || (process.stdin.isTTY && value === '')) break;
    text.push(value);
  }
  rl.close();
  return { code, text: text.join('\n').trim() };
}

const { code, text } = await ask();
if (normalizeCode(code).length < 4) throw new Error('Код слишком короткий: нужно не меньше 4 символов');
if (normalizeCode(code).length < 8) console.warn('Внимание: короткий код можно подобрать перебором — не кладите в приглашение ничего секретного.');
if (!text) throw new Error('Пустой текст приглашения');

const salt = crypto.getRandomValues(new Uint8Array(16));
const iv = crypto.getRandomValues(new Uint8Array(12));
const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(normalizeCode(code)), 'PBKDF2', false, ['deriveKey']);
const key = await crypto.subtle.deriveKey(
  { name: 'PBKDF2', salt, iterations: ITERATIONS, hash: 'SHA-256' },
  material,
  { name: 'AES-GCM', length: 256 },
  false,
  ['encrypt'],
);
const data = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text));
writeFileSync(OUT, JSON.stringify({ v: 1, iterations: ITERATIONS, salt: b64(salt), iv: b64(iv), data: b64(data) }, null, 2) + '\n');
console.log(`Готово: ${OUT.pathname} (${text.length} символов текста)`);
