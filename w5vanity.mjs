#!/usr/bin/env node
/**
 * TON Wallet V5R1 (W5) vanity address miner.
 *
 * Каждый воркер перебирает случайные 32-байтовые Ed25519 seed'ы,
 * вычисляет публичный ключ, строит StateInit ячейку W5 и проверяет
 * окончание адреса.
 */

import os from 'node:os';
import fs from 'node:fs';
import process from 'node:process';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import readline from 'node:readline/promises';
import { expectedAttempts, getWalletVersion } from './lib/w5.mjs';

const CODE_HASH = Buffer.from(
  '20834b7b72b112147e1b2fb457b84e74d1a30f04f737d4f62a668e9552d2b72f',
  'hex',
);
const CODE_DEPTH = 6;
const WALLET_ID = 0x7fffff11;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';

const CRC_TABLE = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let crc = i << 8;
  for (let j = 0; j < 8; j++) {
    crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
  }
  CRC_TABLE[i] = crc & 0xffff;
}

function crc16(buffer, length) {
  let crc = 0;
  for (let i = 0; i < length; i++) {
    crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 8) ^ buffer[i]) & 0xff]) & 0xffff;
  }
  return crc;
}

function validateSuffix(suffix) {
  if (suffix.length === 0) return 'суффикс не может быть пустым';
  if (suffix.length > 48) return 'суффикс длиннее адреса (48 символов)';
  for (const ch of suffix) {
    if (!ALPHABET.includes(ch)) {
      return `недопустимый символ '${ch}'. Используйте A-Z, a-z, 0-9, '-' и '_'`;
    }
  }
  return null;
}

function hex(buffer) {
  return Buffer.from(buffer).toString('hex');
}

function formatDuration(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return '?';
  if (seconds < 60) return `${Math.max(1, Math.round(seconds))} с`;
  if (seconds < 3600) return `${Math.round(seconds / 60)} мин`;
  if (seconds < 86400) {
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    return `${h} ч ${m} мин`;
  }
  const d = Math.floor(seconds / 86400);
  const h = Math.floor((seconds % 86400) / 3600);
  return `${d} д ${h} ч`;
}

/**
 * Воркер: перебирает seed'ы и при совпадении отправляет результат в main.
 * Память под все буферы выделяется один раз на поток.
 */
async function workerMain() {
  const sodium = (await import('sodium-native')).default;
  const { suffix, ignoreCase, bounceable, counterBuffer, stopBuffer } = workerData;
  const version = getWalletVersion(workerData.walletVersion);
  const counter = new BigUint64Array(counterBuffer);
  const stop = new Int32Array(stopBuffer);
  const suffixBytes = Buffer.from(suffix, 'ascii');
  const suffixLen = suffixBytes.length;

  const seed = Buffer.alloc(32);
  const publicKey = Buffer.alloc(32);
  const secretKey = Buffer.alloc(64);
  const dataHash = Buffer.alloc(32);
  const addressHash = Buffer.alloc(32);
  const address = Buffer.alloc(36);

  // Представление data cell для выбранной версии кошелька.
  // V5: флаг подписи + seqno + wallet id + public key + бит расширений.
  // V4: seqno + wallet id + public key + пустой plugins.
  // V3: seqno + wallet id + public key.
  let dataRepr;
  let walletIdLastBit = 0;
  if (version.kind === 'v5') {
    const walletId = version.walletId;
    dataRepr = Buffer.alloc(43);
    dataRepr[0] = 0; // 0 ссылок
    dataRepr[1] = 0x51; // ceil(322/8) + floor(322/8) = 41 + 40
    dataRepr[2] = 0x80; // is_signature_allowed = 1
    dataRepr[6] = (walletId >>> 25) & 0x7f;
    dataRepr[7] = (walletId >>> 17) & 0xff;
    dataRepr[8] = (walletId >>> 9) & 0xff;
    dataRepr[9] = (walletId >>> 1) & 0xff;
    walletIdLastBit = (walletId & 1) << 7;
  } else {
    const isV4 = version.kind === 'v4';
    const walletId = version.walletId;
    dataRepr = Buffer.alloc(isV4 ? 43 : 42);
    dataRepr[0] = 0;
    dataRepr[1] = isV4 ? 0x51 : 0x50;
    dataRepr[6] = (walletId >>> 24) & 0xff;
    dataRepr[7] = (walletId >>> 16) & 0xff;
    dataRepr[8] = (walletId >>> 8) & 0xff;
    dataRepr[9] = walletId & 0xff;
    if (isV4) dataRepr[42] = 0x40; // empty plugins bit + completion tag
  }

  // 71-байтовое представление StateInit с двумя ссылками (code, data).
  const initRepr = Buffer.alloc(71);
  initRepr[0] = 2; // 2 ссылки
  initRepr[1] = 1; // ceil(5/8) + floor(5/8) = 1
  initRepr[2] = 0x34; // 00110 + completion tag 100
  initRepr[3] = 0;
  initRepr[4] = version.codeDepth;
  initRepr[5] = 0; // depth of data cell
  initRepr[6] = 0;
  version.codeHash.copy(initRepr, 7);

  const tag = bounceable ? 0x11 : 0x51;
  const compareSuffix = ignoreCase
    ? (text) => text.toLowerCase().endsWith(suffix.toLowerCase())
    : (text) => text.endsWith(suffix);

  const BATCH = 256;
  for (;;) {
    if (Atomics.load(stop, 0) !== 0) return;
    let done = 0;
    for (let n = 0; n < BATCH; n++) {
      sodium.randombytes_buf(seed);
      sodium.crypto_sign_seed_keypair(publicKey, secretKey, seed);

      if (version.kind === 'v5') {
        // Вставляем публичный ключ в data cell, начиная с бита 65.
        dataRepr[10] = walletIdLastBit | (publicKey[0] >>> 1);
        for (let i = 1; i < 32; i++) {
          dataRepr[10 + i] = ((publicKey[i - 1] & 1) << 7) | (publicKey[i] >>> 1);
        }
        dataRepr[42] = 0x20 | ((publicKey[31] & 1) << 7); // completion tag
      } else {
        publicKey.copy(dataRepr, 10);
      }

      sodium.crypto_hash_sha256(dataHash, dataRepr);
      dataHash.copy(initRepr, 39);
      sodium.crypto_hash_sha256(addressHash, initRepr);

      address[0] = tag;
      address[1] = 0;
      addressHash.copy(address, 2);
      const crc = crc16(address, 34);
      address[34] = crc >>> 8;
      address[35] = crc & 0xff;

      const text = address.toString('base64url');
      done++;
      if (compareSuffix(text)) {
        Atomics.add(counter, 0, BigInt(done));
        Atomics.store(stop, 0, 1);
        parentPort.postMessage({
          seed: Buffer.from(seed),
          publicKey: Buffer.from(publicKey),
          address: text,
        });
        return;
      }
    }
    Atomics.add(counter, 0, BigInt(done));
  }
}

if (!isMainThread) {
  await workerMain();
} else {
  await main();
}

function buildAddress(hash, bounceable) {
  const address = Buffer.alloc(36);
  address[0] = bounceable ? 0x11 : 0x51;
  address[1] = 0;
  hash.copy(address, 2);
  const crc = crc16(address, 34);
  address[34] = crc >>> 8;
  address[35] = crc & 0xff;
  return address.toString('base64url');
}

function parseArgs() {
  const args = process.argv.slice(2);
  let suffix = null;
  let threads = null;
  let bounceable = false;
  let ignoreCase = false;
  let noSave = false;
  let noProgress = false;
  let json = false;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];
    if (arg === '--suffix' || arg === '-s') {
      suffix = args[++i];
      if (suffix === undefined) {
        console.error('Ошибка: после --suffix нужно указать значение');
        process.exit(2);
      }
    } else if (arg === '--threads' || arg === '-t') {
      const raw = args[++i];
      const value = Number(raw);
      if (raw === undefined || !Number.isInteger(value) || value < 0 || value > 1024) {
        console.error('Ошибка: --threads должно быть числом от 0 до 1024');
        process.exit(2);
      }
      threads = value;
    } else if (arg === '--bounceable') {
      bounceable = true;
    } else if (arg === '--ignore-case') {
      ignoreCase = true;
    } else if (arg === '--no-save') {
      noSave = true;
    } else if (arg === '--no-progress') {
      noProgress = true;
    } else if (arg === '--json') {
      json = true;
    } else if (arg === '--help' || arg === '-h') {
      printHelp();
      process.exit(0);
    } else {
      console.error(`Ошибка: неизвестный параметр '${arg}'. Используйте --help.`);
      process.exit(2);
    }
  }
  return { suffix, threads, bounceable, ignoreCase, noSave, noProgress, json };
}

function printHelp() {
  console.log(`Генератор TON-кошельков W5 (Wallet V5R1) с заданным окончанием адреса.

Использование:
  node w5vanity.mjs [--suffix <символы>] [--threads <N>] [--bounceable]
                    [--ignore-case] [--no-save] [--no-progress] [--json]

Параметры:
  -s, --suffix <chars>   последние символы адреса (A-Z, a-z, 0-9, '-', '_')
  -t, --threads <N>      число потоков CPU; по умолчанию все логические ядра
      --bounceable       искать адрес формата EQ... (по умолчанию UQ...)
      --ignore-case      не учитывать регистр при сравнении
      --no-save          не сохранять найденный кошелёк в файл
      --no-progress      не показывать строку прогресса
      --json             служебный машиночитаемый вывод (для автоматизации)
  -h, --help             показать эту справку

Если --suffix не указан, программа спросит его. Если --threads не указан,
она спросит число потоков (Enter = все доступные ядра).
Регистр символов в адресе учитывается, если не включён --ignore-case.`);
}

async function makePrompt() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });
  return {
    ask: (question) => rl.question(question),
    close: () => rl.close(),
  };
}

function saveWallet({ seed, publicKey, chosenAddress, otherAddress, bounceable, elapsed }) {
  const timestamp = Math.floor(Date.now() / 1000);
  const filename = `w5-wallet-${timestamp}.txt`;
  const content = `\uFEFFTON Wallet V5R1 (W5) vanity wallet
=================================
Адрес (${bounceable ? 'EQ, bounceable' : 'UQ, non-bounceable'}): ${chosenAddress}
Адрес (другой формат):       ${otherAddress}
TON Private Key (seed, 32 байта, hex): ${hex(seed)}
Секретный ключ Ed25519 (seed+public, 64 байта, hex): ${hex(Buffer.concat([seed, publicKey]))}
Публичный ключ (hex):         ${hex(publicKey)}
Wallet ID:                    0x${WALLET_ID.toString(16).padStart(8, '0')}
Время поиска:                 ${(elapsed / 1000).toFixed(1)} с

ВНИМАНИЕ: приватный ключ даёт полный доступ к кошельку.
Никому его не показывайте и храните в надёжном месте.
`;
  fs.writeFileSync(filename, content, 'utf8');
  return filename;
}

async function main() {
  const available = os.availableParallelism();
  const {
    suffix: suffixArg,
    threads: threadsArg,
    bounceable,
    ignoreCase,
    noSave,
    noProgress,
    json,
  } = parseArgs();

  try {
    await import('sodium-native');
  } catch {
    const message = 'Не найден модуль sodium-native. Установите зависимости: npm install';
    if (json) {
      process.stdout.write(`${JSON.stringify({ type: 'error', message })}\n`);
    } else {
      console.error(message);
    }
    process.exit(1);
  }

  if (!json) {
    console.log('=== TON W5 (Wallet V5R1) Vanity Generator ===');
    console.log(`Доступно логических потоков CPU: ${available}`);
  }

  let prompt = null;
  const ask = async (question) => {
    if (!prompt) prompt = await makePrompt();
    return prompt.ask(question);
  };

  let suffix = suffixArg;
  if (suffix === null) {
    if (!process.stdin.isTTY) {
      console.error('Ошибка: суффикс не указан, а ввод не интерактивный. Используйте --suffix.');
      process.exit(2);
    }
    for (;;) {
      suffix = (await ask("Введите последние символы адреса (A-Z, a-z, 0-9, '-', '_'): ")).trim();
      const error = validateSuffix(suffix);
      if (!error) break;
      console.log(`Ошибка: ${error}`);
    }
  } else {
    suffix = suffix.trim();
  }
  const suffixError = validateSuffix(suffix);
  if (suffixError) {
    console.error(`Ошибка: ${suffixError}`);
    process.exit(2);
  }

  let threads = threadsArg;
  if (threads === null) {
    if (process.stdin.isTTY) {
      for (;;) {
        const raw = (
          await ask(
            `Сколько потоков CPU использовать? (1-${available}, Enter = все ${available}): `,
          )
        ).trim();
        if (raw === '') {
          threads = available;
          break;
        }
        const value = Number(raw);
        if (Number.isInteger(value) && value >= 1 && value <= 1024) {
          threads = value;
          if (threads > available) {
            console.log(
              `Внимание: выбрано ${threads} потоков, а логических потоков CPU всего ${available}. Это может не ускорить поиск.`,
            );
          }
          break;
        }
        console.log('Введите целое число от 1 до 1024 (или нажмите Enter).');
      }
    } else {
      threads = available;
    }
  } else if (threads === 0) {
    threads = available;
  }
  prompt?.close();
  prompt = null;

  if (!Number.isInteger(threads) || threads < 1 || threads > 1024) {
    console.error('Ошибка: число потоков должно быть от 1 до 1024');
    process.exit(2);
  }

  const formatName = bounceable ? 'EQ (bounceable)' : 'UQ (non-bounceable)';
  const expected = expectedAttempts(suffix, ignoreCase);
  if (!json) {
    console.log(
      `Ищем суффикс '${suffix}' (регистр ${ignoreCase ? 'не учитывается' : 'учитывается'}, формат ${formatName}), потоков: ${threads}`,
    );
    console.log(`Вероятность: 1 из ${expected}; в среднем нужно ${expected} попыток.`);
    if (expected > 10_000_000_000n) {
      console.log('Внимание: такой суффикс может искаться очень долго.');
    }
    console.log('Для остановки нажмите Ctrl+C.\n');
  }

  // Общие буферы: счётчик попыток и флаг остановки.
  const counterBuffer = new SharedArrayBuffer(8);
  const stopBuffer = new SharedArrayBuffer(4);
  const counter = new BigUint64Array(counterBuffer);
  const stop = new Int32Array(stopBuffer);
  Atomics.store(counter, 0, 0n);
  Atomics.store(stop, 0, 0);

  const workerFile = fileURLToPath(import.meta.url);
  const workers = [];
  let found = null;
  let workerFailed = false;
  let foundResolve;
  const foundPromise = new Promise((resolve) => {
    foundResolve = resolve;
  });

  const start = Date.now();
  let lastCount = 0;
  let lastTime = start;
  let progressPrinted = false;

  const progressTimer = noProgress ? null : setInterval(() => {
    if (found) return;
    const now = Date.now();
    const count = Number(Atomics.load(counter, 0));
    const delta = count - lastCount;
    const seconds = (now - lastTime) / 1000;
    const rate = seconds > 0 ? delta / seconds : 0;
    const eta = formatDuration(Number(expected) / Math.max(rate, 1));
    if (json) {
      process.stdout.write(
        `${JSON.stringify({
          type: 'progress',
          attempts: count,
          rate,
          threads,
          elapsedSeconds: (now - start) / 1000,
          etaSeconds: rate > 0 ? Number(expected) / rate : null,
        })}\n`,
      );
    } else if (!noProgress) {
      progressPrinted = true;
      process.stdout.write(
        `\rПроверено: ${count} | скорость: ${Math.round(rate)} адр/с | потоков: ${threads} | ожидаемо ≈ ${eta}   `,
      );
    }
    lastCount = count;
    lastTime = now;
  }, 1000);

  const shutdown = () => {
    if (progressTimer) clearInterval(progressTimer);
  };

  for (let i = 0; i < threads; i++) {
    const worker = new Worker(workerFile, {
      workerData: {
        suffix,
        ignoreCase,
        bounceable,
        counterBuffer,
        stopBuffer,
      },
    });
    workers.push(worker);
    worker.on('message', (message) => {
      if (found) return;
      found = message;
      Atomics.store(stop, 0, 1);
      foundResolve(message);
    });
    worker.on('error', (error) => {
      console.error(`\nОшибка воркера: ${error.stack || error}`);
      workerFailed = true;
      Atomics.store(stop, 0, 1);
      foundResolve(null);
      for (const w of workers) w.terminate();
    });
  }

  process.on('SIGINT', () => {
    Atomics.store(stop, 0, 1);
    for (const worker of workers) worker.terminate();
    if (!json) console.log('\nОстановлено пользователем.');
    process.exit(130);
  });

  const result = await foundPromise;
  shutdown();
  Atomics.store(stop, 0, 1);
  for (const worker of workers) worker.terminate();

  if (workerFailed || !result) {
    process.exit(1);
  }

  const elapsed = Date.now() - start;
  const seed = result.seed;
  const publicKey = result.publicKey;
  const chosenAddress = result.address;

  // Пересчитываем второй формат адреса из того же публичного ключа.
  // Для этого используем готовую функцию через временный буфер: проще
  // вывести оба адреса, пересчитав данные ещё раз.
  const otherAddress = otherFormatAddress(publicKey, !bounceable);
  const checked = Number(Atomics.load(counter, 0));

  const saveResult = () => {
    if (noSave) return {};
    try {
      const filename = saveWallet({
        seed,
        publicKey,
        chosenAddress,
        otherAddress,
        bounceable,
        elapsed,
      });
      return { filename };
    } catch (error) {
      return { saveError: error.message };
    }
  };

  if (json) {
    const { filename, saveError } = saveResult();
    process.stdout.write(
      `${JSON.stringify({
        type: 'found',
        suffix,
        bounceable,
        ignoreCase,
        threads,
        seed: hex(seed),
        publicKey: hex(publicKey),
        secretKey: hex(Buffer.concat([seed, publicKey])),
        chosenAddress,
        otherAddress,
        walletId: `0x${WALLET_ID.toString(16).padStart(8, '0')}`,
        checked,
        elapsedSeconds: elapsed / 1000,
        filename: filename ?? null,
        saveError: saveError ?? null,
      })}\n`,
    );
    return;
  }

  if (progressPrinted) console.log('');
  console.log('==============================================');
  console.log('НАЙДЕНО!');
  console.log(
    `Адрес (${bounceable ? 'EQ, bounceable' : 'UQ, non-bounceable'}): ${chosenAddress}`,
  );
  console.log(`Адрес (другой формат):                ${otherAddress}`);
  console.log(`TON Private Key (seed, 32 байта, hex): ${hex(seed)}`);
  console.log(
    `Секретный ключ Ed25519 (seed+public, 64 байта, hex): ${hex(Buffer.concat([seed, publicKey]))}`,
  );
  console.log(`Публичный ключ (hex):                 ${hex(publicKey)}`);
  console.log(`Wallet ID:                            0x${WALLET_ID.toString(16).padStart(8, '0')}`);
  console.log(`Проверено адресов:                    ${checked}`);
  console.log(`Время:                                ${(elapsed / 1000).toFixed(1)} с`);
  console.log('==============================================');
  console.log(
    'Для MyTonWallet: Import from Secret Words → вставьте TON Private Key (seed hex) в поле первого слова.',
  );

  if (!noSave) {
    const { filename, saveError } = saveResult();
    if (filename) {
      console.log(`Кошелёк сохранён в файл: ${filename}`);
      console.log('Файл содержит приватный ключ — держите его в секрете.');
    } else {
      console.error(`Не удалось сохранить файл: ${saveError}`);
      console.error('Перепишите приватный ключ и адрес из этого вывода!');
    }
  }
}

/**
 * Пересчитывает адрес в другом формате (UQ <-> EQ) для уже найденного ключа.
 * Использует те же формулы, что и воркер.
 */
function otherFormatAddress(publicKey, bounceable) {
  const dataRepr = Buffer.alloc(43);
  dataRepr[0] = 0;
  dataRepr[1] = 0x51;
  dataRepr[2] = 0x80;
  dataRepr[6] = (WALLET_ID >>> 25) & 0x7f;
  dataRepr[7] = (WALLET_ID >>> 17) & 0xff;
  dataRepr[8] = (WALLET_ID >>> 9) & 0xff;
  dataRepr[9] = (WALLET_ID >>> 1) & 0xff;
  dataRepr[10] = ((WALLET_ID & 1) << 7) | (publicKey[0] >>> 1);
  for (let i = 1; i < 32; i++) {
    dataRepr[10 + i] = ((publicKey[i - 1] & 1) << 7) | (publicKey[i] >>> 1);
  }
  dataRepr[42] = 0x20 | ((publicKey[31] & 1) << 7);
  const dataHash = createHash('sha256').update(dataRepr).digest();

  const initRepr = Buffer.alloc(71);
  initRepr[0] = 2;
  initRepr[1] = 1;
  initRepr[2] = 0x34;
  initRepr[3] = 0;
  initRepr[4] = CODE_DEPTH;
  // initRepr[5..6] = 0
  CODE_HASH.copy(initRepr, 7);
  dataHash.copy(initRepr, 39);
  const addressHash = createHash('sha256').update(initRepr).digest();
  return buildAddress(addressHash, bounceable);
}
