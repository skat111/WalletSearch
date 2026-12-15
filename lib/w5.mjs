/**
 * Wallet version metadata, address derivation and result helpers.
 *
 * Supported TON wallet versions: V5R1 (W5), V4R2, V3R2 and V3R1.
 */

import { createHash, createPrivateKey, createPublicKey } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
export const MAX_SUFFIX_LENGTH = 48;
export const MAX_GPU_SUFFIX_LENGTH = 47;
export const DEFAULT_WALLET_VERSION = 'v5r1';
export const WALLET_ID = 0x7fffff11;

const ROOT_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));

/**
 * The order of V5R1, V4R2, V3R2, V3R1 matches the GPU generator's version order.
 * gpuVersions is how many versions the GPU must evaluate from the start of its
 * list; hits for the earlier versions are ignored by the selected-version miner.
 */
export const WALLET_VERSIONS = [
  {
    id: 'v5r1',
    name: 'V5R1',
    label: 'V5R1 (W5)',
    gpuName: 'W5',
    gpuVersions: 1,
    kind: 'v5',
    codeHash: Buffer.from('20834b7b72b112147e1b2fb457b84e74d1a30f04f737d4f62a668e9552d2b72f', 'hex'),
    codeDepth: 6,
    walletId: WALLET_ID,
  },
  {
    id: 'v4r2',
    name: 'V4R2',
    label: 'V4R2',
    gpuName: 'V4R2',
    gpuVersions: 2,
    kind: 'v4',
    codeHash: Buffer.from('feb5ff6820e2ff0d9483e7e0d62c817d846789fb4ae580c878866d959dabd5c0', 'hex'),
    codeDepth: 7,
    walletId: 698983191,
  },
  {
    id: 'v3r2',
    name: 'V3R2',
    label: 'V3R2',
    gpuName: 'V3R2',
    gpuVersions: 3,
    kind: 'v3',
    codeHash: Buffer.from('84dafa449f98a6987789ba232358072bc0f76dc4524002a5d0918b9a75d2d599', 'hex'),
    codeDepth: 0,
    walletId: 698983191,
  },
  {
    id: 'v3r1',
    name: 'V3R1',
    label: 'V3R1',
    gpuName: 'V3R1',
    gpuVersions: 4,
    kind: 'v3',
    codeHash: Buffer.from('b61041a58a7980b946e8fb9e198e3c904d24799ffa36574ea4251c41a566f581', 'hex'),
    codeDepth: 0,
    walletId: 698983191,
  },
];

const VERSION_BY_ID = new Map(WALLET_VERSIONS.map((version) => [version.id, version]));

export function getWalletVersion(id) {
  const key = typeof id === 'string' ? id.toLowerCase() : '';
  return VERSION_BY_ID.get(key) ?? VERSION_BY_ID.get(DEFAULT_WALLET_VERSION);
}

export function normalizeWalletVersion(id) {
  return getWalletVersion(id).id;
}

export function cycleWalletVersion(id, delta) {
  const index = Math.max(0, WALLET_VERSIONS.findIndex((version) => version.id === getWalletVersion(id).id));
  const next = (index + delta + WALLET_VERSIONS.length) % WALLET_VERSIONS.length;
  return WALLET_VERSIONS[next].id;
}

export function walletVersionLabel(id) {
  return getWalletVersion(id).label;
}

export function walletIdHex(versionOrId) {
  const version = typeof versionOrId === 'string' ? getWalletVersion(versionOrId) : versionOrId;
  return `0x${version.walletId.toString(16).padStart(8, '0')}`;
}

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

/**
 * Data cell representation for each contract version.
 * V5 data: signature flag + seqno + wallet id + public key + extensions bit.
 * V4 data: seqno + wallet id + public key + empty plugins bit.
 * V3 data: seqno + wallet id + public key.
 */
function buildDataRepr(publicKey, version) {
  if (version.kind === 'v5') {
    const dataRepr = Buffer.alloc(43);
    dataRepr[0] = 0;
    dataRepr[1] = 0x51;
    dataRepr[2] = 0x80;
    const walletId = version.walletId;
    dataRepr[6] = (walletId >>> 25) & 0x7f;
    dataRepr[7] = (walletId >>> 17) & 0xff;
    dataRepr[8] = (walletId >>> 9) & 0xff;
    dataRepr[9] = (walletId >>> 1) & 0xff;
    dataRepr[10] = ((walletId & 1) << 7) | (publicKey[0] >>> 1);
    for (let i = 1; i < 32; i++) {
      dataRepr[10 + i] = ((publicKey[i - 1] & 1) << 7) | (publicKey[i] >>> 1);
    }
    dataRepr[42] = 0x20 | ((publicKey[31] & 1) << 7);
    return dataRepr;
  }

  const isV4 = version.kind === 'v4';
  const dataRepr = Buffer.alloc(isV4 ? 43 : 42);
  dataRepr[0] = 0;
  dataRepr[1] = isV4 ? 0x51 : 0x50;
  const walletId = version.walletId;
  dataRepr[6] = (walletId >>> 24) & 0xff;
  dataRepr[7] = (walletId >>> 16) & 0xff;
  dataRepr[8] = (walletId >>> 8) & 0xff;
  dataRepr[9] = walletId & 0xff;
  publicKey.copy(dataRepr, 10);
  if (isV4) dataRepr[42] = 0x40; // empty plugins bit + completion tag
  return dataRepr;
}

export function addressForPublicKey(publicKey, bounceable, versionId = DEFAULT_WALLET_VERSION) {
  const version = getWalletVersion(versionId);
  const dataRepr = buildDataRepr(publicKey, version);
  const dataHash = createHash('sha256').update(dataRepr).digest();

  const initRepr = Buffer.alloc(71);
  initRepr[0] = 2;
  initRepr[1] = 1;
  initRepr[2] = 0x34;
  initRepr[3] = 0;
  initRepr[4] = version.codeDepth;
  version.codeHash.copy(initRepr, 7);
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
 * Raw address space for a suffix.
 */
export function searchSpace(suffix) {
  return 64n ** BigInt(suffix.length);
}

/**
 * Expected number of random addresses to check before a match.
 * In ignore-case mode each letter doubles its match probability.
 */
export function expectedAttempts(suffix, ignoreCase = false) {
  const raw = searchSpace(suffix);
  if (!ignoreCase) return raw;
  const letters = (suffix.match(/[A-Za-z]/g) ?? []).length;
  return letters > 0 ? raw / (2n ** BigInt(letters)) : raw;
}

/**
 * Re-derive and verify a found candidate before it is shown or written to disk.
 * Returns the result object used by the UI and the wallet file writer.
 */
export function buildFoundResult(candidate, config, startedAt) {
  const seed = Buffer.from(candidate.seed);
  if (seed.length !== 32) throw new Error('invalid-seed');

  const version = getWalletVersion(config.version);
  if (candidate.walletVersion && candidate.walletVersion !== version.id) {
    throw new Error('version-mismatch');
  }

  const publicKey = candidate.publicKey ? Buffer.from(candidate.publicKey) : publicKeyFromSeed(seed);
  if (!publicKey || publicKey.length !== 32) throw new Error('invalid-public-key');

  const chosenAddress = addressForPublicKey(publicKey, config.bounceable, version.id);
  if (candidate.address && candidate.address !== chosenAddress) {
    throw new Error('address-mismatch');
  }
  if (!suffixMatches(chosenAddress, config)) {
    throw new Error('suffix-mismatch');
  }

  const otherAddress = addressForPublicKey(publicKey, !config.bounceable, version.id);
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
    walletVersion: version.id,
    walletVersionLabel: version.label,
    seed: hex(seed),
    publicKey: hex(publicKey),
    secretKey: hex(Buffer.concat([seed, publicKey])),
    chosenAddress,
    otherAddress,
    walletId: walletIdHex(version),
    checked: Number(candidate.checked ?? 0),
    elapsedSeconds,
    filename: null,
    filePath: null,
    saveError: null,
  };
}

export function writeWalletFile(result) {
  const version = getWalletVersion(result.walletVersion);
  const timestamp = Math.floor(Date.now() / 1000);
  let filename = `ton-wallet-${version.id}-${timestamp}.txt`;
  let sequence = 1;
  while (fs.existsSync(path.join(ROOT_DIR, filename))) {
    filename = `ton-wallet-${version.id}-${timestamp}-${sequence++}.txt`;
  }

  const content = `\uFEFFTON Wallet vanity wallet
=================================
Address (${result.bounceable ? 'EQ, bounceable' : 'UQ, non-bounceable'}): ${result.chosenAddress}
Address (other format):       ${result.otherAddress}
TON Private Key (seed, 32 bytes, hex): ${result.seed}
Ed25519 secret key (seed+public, 64 bytes, hex): ${result.secretKey}
Public key (hex):             ${result.publicKey}
Wallet version:               ${version.label}
Wallet ID:                    ${walletIdHex(version)}
Device:                       ${result.device === 'gpu' ? 'GPU' : 'CPU'}
Search time:                  ${(Number(result.elapsedSeconds) || 0).toFixed(1)} s

WARNING: the private key gives full access to this wallet.
Never share it and keep the file in a safe place.
`;
  fs.writeFileSync(path.join(ROOT_DIR, filename), content, 'utf8');
  return { filename, filePath: path.join(ROOT_DIR, filename) };
}
