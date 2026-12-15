/**
 * Throughput estimates for the setup screen and a small local rate cache.
 *
 * Real searches update the cache after a stop or find. Until a configuration
 * has been measured, these reference values are used for the pre-search ETA.
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { getWalletVersion } from './w5.mjs';

const ROOT_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const CACHE_FILE = path.join(ROOT_DIR, '.walletsearch-rates.json');

const GPU_FALLBACK = {
  v5r1: 21900000,
  v4r2: 20700000,
  v3r2: 19700000,
  v3r1: 18800000,
};

const CPU_ANCHORS = [
  [1, 77000],
  [2, 150000],
  [4, 260000],
  [8, 425000],
  [16, 515000],
];

function fallbackCpuRate(threads) {
  const value = Math.max(1, Number(threads) || 1);
  const last = CPU_ANCHORS[CPU_ANCHORS.length - 1];
  if (value > last[0]) return last[1] * (value / last[0]) ** 0.4;
  for (let index = 1; index < CPU_ANCHORS.length; index++) {
    const [leftThreads, leftRate] = CPU_ANCHORS[index - 1];
    const [rightThreads, rightRate] = CPU_ANCHORS[index];
    if (value <= rightThreads) {
      const ratio = (value - leftThreads) / (rightThreads - leftThreads);
      return leftRate + (rightRate - leftRate) * ratio;
    }
  }
  return last[1];
}

export function rateKey(config) {
  const version = getWalletVersion(config.version);
  if (config.device === 'gpu') return `gpu:${version.id}`;
  return `cpu:${version.id}:${Math.max(1, Number(config.threads) || 1)}`;
}

export function loadRateCache() {
  try {
    const parsed = JSON.parse(fs.readFileSync(CACHE_FILE, 'utf8'));
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function saveRate(config, rate) {
  if (!Number.isFinite(rate) || rate <= 0) return loadRateCache();
  const next = {
    ...loadRateCache(),
    [rateKey(config)]: Math.round(rate),
  };
  try {
    fs.writeFileSync(CACHE_FILE, `${JSON.stringify(next, null, 2)}\n`, 'utf8');
  } catch {
    // A read-only project folder should not break the search.
  }
  return next;
}

export function fallbackRate(config) {
  const version = getWalletVersion(config.version);
  if (config.device === 'gpu') return GPU_FALLBACK[version.id] ?? 15000000;
  return fallbackCpuRate(config.threads);
}

export function estimateRate(config, cache = loadRateCache()) {
  const cached = Number(cache?.[rateKey(config)]);
  if (Number.isFinite(cached) && cached > 0) return cached;
  return fallbackRate(config);
}
