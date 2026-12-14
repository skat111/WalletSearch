/**
 * Address derivation and result helpers for TON Wallet V5R1 (W5).
 */

import { createHash, createPrivateKey, createPublicKey } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const MAX_SUFFIX_LENGTH = 48;
export const MAX_GPU_SUFFIX_LENGTH = 47;
export const WALLET_ID = 0x7fffff11;

const CODE_DEPTH = 6;
const CODE_HASH = Buffer.from(
  '20834b7b72b112147e1b2fb457b84e74d1a30f04f737d4f62a668e9552d2b72f',
  'hex',
);
const ROOT_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

const CRC_TABLE = new Uint16Array(256);
for (let i = 0; i < 256; i++) {
  let crc = i << 8;
  for (let j = 0; j < 8; j++) {
    crc = (crc & 0x8000) ? ((crc << 1) ^ 0x1021) : (crc << 1);
  }
  CRC_TABLE[i] = crc & 0xffff;
}

export function validateSuffix(suffix, device = 'cpu') {
  if (!suffix) return 'empty';
  if (suffix.length > MAX_SUFFIX_LENGTH) return 'too-long';
  for (const ch of suffix) {
    if (!ALPHABET.includes(ch)) return 'invalid-char';
  }
  if (device === 'gpu' && suffix.length > MAX_GPU_SUFFIX_LENGTH) return 'gpu-too-long';
  return null;
}

function crc16(buffer, length) {
  let crc = 0;
  for (let i = 0; i < length; i++) {
    crc = ((crc << 8) ^ CRC_TABLE[((crc >>> 8) ^ buffer[i]) & 0xff]) & 0xffff;
  }
  return crc;
}

function buildFriendlyAddress(hash, bounceable) {
  const address = Buffer.alloc(36);
  address[0] = bounceable ? 0x11 : 0x51;
  address[1] = 0;
  hash.copy(address, 2);
  const crc = crc16(address, 34);
  address[34] = crc >>> 8;
  address[35] = crc & 0xff;
  return address.toString('base64url');
}

export function addressForPublicKey(publicKey, bounceable) {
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
  CODE_HASH.copy(initRepr, 7);
  dataHash.copy(initRepr, 39);
  const addressHash = createHash('sha256').update(initRepr).digest();
  return buildFriendlyAddress(addressHash, bounceable);
}

export function publicKeyFromSeed(seed) {
  try {
    const prefix = Buffer.from('302e020100300506032b657004220420', 'hex');
    const privateKey = createPrivateKey({
      key: Buffer.concat([prefix, seed]),
      format: 'der',
      type: 'pkcs8',
    });
    return createPublicKey(privateKey).export({ format: 'der', type: 'spki' }).subarray(-32);
  } catch {
    return null;
  }
}

export function suffixMatches(address, config) {
  return config.ignoreCase
    ? address.toLowerCase().endsWith(config.suffix.toLowerCase())
    : address.endsWith(config.suffix);
}

export function hex(buffer) {
  return Buffer.from(buffer).toString('hex');
}

/**
 * Re-derive and verify a found candidate before it is shown or written to disk.
 * Returns the result object used by the UI and the wallet file writer.
 */
export function buildFoundResult(candidate, config, startedAt) {
  const seed = Buffer.from(candidate.seed);
  if (seed.length !== 32) throw new Error('invalid-seed');

  const publicKey = candidate.publicKey ? Buffer.from(candidate.publicKey) : publicKeyFromSeed(seed);
  if (!publicKey || publicKey.length !== 32) throw new Error('invalid-public-key');

  const chosenAddress = addressForPublicKey(publicKey, config.bounceable);
  if (candidate.address && candidate.address !== chosenAddress) {
    throw new Error('address-mismatch');
  }
  if (!suffixMatches(chosenAddress, config)) {
    throw new Error('suffix-mismatch');
  }

  const otherAddress = addressForPublicKey(publicKey, !config.bounceable);
  const elapsedSeconds = Number.isFinite(candidate.elapsedSeconds)
    ? candidate.elapsedSeconds
    : startedAt
      ? (Date.now() - startedAt) / 1000
      : 0;

  return {
    device: config.device,
    suffix: config.suffix,
    bounceable: config.bounceable,
    ignoreCase: config.ignoreCase,
    threads: config.device === 'gpu' ? null : config.threads,
    seed: hex(seed),
    publicKey: hex(publicKey),
    secretKey: hex(Buffer.concat([seed, publicKey])),
    chosenAddress,
    otherAddress,
    walletId: `0x${WALLET_ID.toString(16).padStart(8, '0')}`,
    checked: Number(candidate.checked ?? 0),
    elapsedSeconds,
    filename: null,
    filePath: null,
    saveError: null,
  };
}

export function writeWalletFile(result) {
  const timestamp = Math.floor(Date.now() / 1000);
  let filename = `w5-wallet-${timestamp}.txt`;
  let sequence = 1;
  while (fs.existsSync(path.join(ROOT_DIR, filename))) {
    filename = `w5-wallet-${timestamp}-${sequence++}.txt`;
  }

  const content = `\uFEFFTON Wallet V5R1 (W5) vanity wallet
=================================
Address (${result.bounceable ? 'EQ, bounceable' : 'UQ, non-bounceable'}): ${result.chosenAddress}
Address (other format):       ${result.otherAddress}
TON Private Key (seed, 32 bytes, hex): ${result.seed}
Ed25519 secret key (seed+public, 64 bytes, hex): ${result.secretKey}
Public key (hex):             ${result.publicKey}
Wallet ID:                    0x${WALLET_ID.toString(16).padStart(8, '0')}
Device:                       ${result.device === 'gpu' ? 'GPU' : 'CPU'}
Search time:                  ${(Number(result.elapsedSeconds) || 0).toFixed(1)} s

WARNING: the private key gives full access to this wallet.
Never share it and keep the file in a safe place.
`;
  fs.writeFileSync(path.join(ROOT_DIR, filename), content, 'utf8');
  return { filename, filePath: path.join(ROOT_DIR, filename) };
}
