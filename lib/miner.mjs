/**
 * CPU/GPU mining session. Emits:
 *   progress -> {device, attempts, rate, elapsedSeconds, etaSeconds, ...}
 *   found    -> {seed, publicKey, address, checked, elapsedSeconds}
 *   error    -> Error
 *   stopped  -> ()
 */

import { EventEmitter } from 'node:events';
import { Worker } from 'node:worker_threads';
import { spawn, execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  MAX_GPU_SUFFIX_LENGTH,
  expectedAttempts,
  getWalletVersion,
  publicKeyFromSeed,
} from './w5.mjs';

const ROOT_DIR = path.dirname(path.dirname(fileURLToPath(import.meta.url)));
const WORKER_FILE = path.join(ROOT_DIR, 'w5vanity.mjs');
const GPU_BINARY = path.join(ROOT_DIR, 'gpu', process.platform === 'win32' ? 'vanity.exe' : 'vanity');
const GPU_TABLE = path.join(ROOT_DIR, 'gpu', 'tbl16.bin');

export function getGpuInfo() {
  if (!fs.existsSync(GPU_BINARY) || !fs.existsSync(GPU_TABLE)) {
    return { available: false, name: null, path: GPU_BINARY };
  }
  let name = null;
  try {
    const output = execFileSync(
      'nvidia-smi',
      ['--query-gpu=name', '--format=csv,noheader'],
      { encoding: 'utf8', timeout: 3000, windowsHide: true },
    );
    name = output.trim().split(/\r?\n/)[0]?.trim() || null;
  } catch {
    // The binary may still work without nvidia-smi; the UI will show a generic GPU label.
  }
  return { available: true, name, path: GPU_BINARY };
}

function makeError(code, message, cause) {
  const error = new Error(message);
  error.code = code;
  if (cause) error.cause = cause;
  return error;
}

export class MinerSession extends EventEmitter {
  constructor(config, { gpuInfo = getGpuInfo() } = {}) {
    super();
    this.version = getWalletVersion(config.version);
    this.config = { ...config, version: this.version.id };
    this.gpuInfo = gpuInfo;
    this.workers = [];
    this.child = null;
    this.timer = null;
    this.counter = null;
    this.stopSignal = null;
    this.finished = false;
    this.stopping = false;
    this.started = false;
    this.startTime = 0;
    this.lastCount = 0;
    this.lastSample = 0;
    this.attempts = 0;
    this.lastRate = 0;
    this.lastEtaSeconds = null;
    this.gpuTempC = undefined;
    this.gpuDuty = undefined;
    this.gpuCooling = false;
    this.stdoutBuffer = '';
    this.stderrTail = '';
    this.exitHandler = () => this._cleanup();
  }

  start() {
    if (this.started) return;
    if (this.config.device === 'gpu') {
      if (!this.gpuInfo.available) {
        throw makeError('GPU_UNAVAILABLE', 'GPU generator was not found');
      }
      if (this.config.suffix.length > MAX_GPU_SUFFIX_LENGTH) {
        throw makeError('GPU_SUFFIX_TOO_LONG', 'Suffix is too long for the GPU generator');
      }
    }

    this.started = true;
    this.startTime = Date.now();
    this.lastSample = this.startTime;
    process.once('exit', this.exitHandler);

    try {
      if (this.config.device === 'gpu') this._startGpu();
      else this._startCpu();
    } catch (error) {
      this.finished = true;
      this._cleanup();
      throw error;
    }
  }

  stop() {
    if (this.finished) return;
    this.stopping = true;
    this.finished = true;
    this._cleanup();
    this.emit('stopped');
  }

  _cleanup() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
    if (this.exitHandler) {
      process.off('exit', this.exitHandler);
      this.exitHandler = null;
    }
    if (this.stopSignal) {
      Atomics.store(this.stopSignal, 0, 1);
    }
    for (const worker of this.workers) {
      try {
        worker.terminate();
      } catch {
        // already terminated
      }
    }
    this.workers = [];
    if (this.child) {
      try {
        this.child.kill();
      } catch {
        // already exited
      }
      this.child = null;
    }
  }

  _fail(error) {
    if (this.finished) return;
    this.finished = true;
    this._cleanup();
    this.emit('error', error);
  }

  _finishFound(candidate) {
    if (this.finished) return;
    this.finished = true;
    this._cleanup();
    const elapsedSeconds = (Date.now() - this.startTime) / 1000;
    this.emit('found', {
      ...candidate,
      elapsedSeconds: Number.isFinite(candidate.elapsedSeconds)
        ? candidate.elapsedSeconds
        : elapsedSeconds,
    });
  }

  _startCpu() {
    const counterBuffer = new SharedArrayBuffer(8);
    const stopBuffer = new SharedArrayBuffer(4);
    this.counter = new BigUint64Array(counterBuffer);
    this.stopSignal = new Int32Array(stopBuffer);
    Atomics.store(this.counter, 0, 0n);
    Atomics.store(this.stopSignal, 0, 0);

    for (let i = 0; i < this.config.threads; i++) {
      const worker = new Worker(WORKER_FILE, {
        workerData: {
          suffix: this.config.suffix,
          ignoreCase: this.config.ignoreCase,
          bounceable: this.config.bounceable,
          walletVersion: this.version.id,
          counterBuffer,
          stopBuffer,
        },
      });
      this.workers.push(worker);
      worker.on('message', (message) => {
        this._finishFound({
          seed: Buffer.from(message.seed),
          publicKey: Buffer.from(message.publicKey),
          address: message.address,
          checked: Number(Atomics.load(this.counter, 0)),
        });
      });
      worker.on('error', (error) => {
        this._fail(makeError('CPU_WORKER', error.message, error));
      });
    }

    this.timer = setInterval(() => this._sampleCpu(), 1000);
  }

  _sampleCpu() {
    if (this.finished || !this.counter) return;
    const now = Date.now();
    const attempts = Number(Atomics.load(this.counter, 0));
    const seconds = (now - this.lastSample) / 1000;
    const rate = seconds > 0 ? (attempts - this.lastCount) / seconds : 0;
    this.lastCount = attempts;
    this.lastSample = now;
    this.attempts = attempts;
    this.lastRate = rate;
    const expected = expectedAttempts(this.config.suffix, this.config.ignoreCase);
    const elapsedSeconds = (now - this.startTime) / 1000;
    const etaSeconds = rate > 0 ? Number(expected) / rate : null;
    this.lastEtaSeconds = etaSeconds;
    this.emit('progress', {
      device: 'cpu',
      attempts,
      rate,
      elapsedSeconds,
      etaSeconds,
      threads: this.config.threads,
    });
  }

  _startGpu() {
    const args = [
      '--suffix',
      this.config.suffix,
      '--max-temp',
      '80',
      '--versions',
      String(this.version.gpuVersions),
    ];
    if (!this.config.ignoreCase) args.push('--case-sensitive');
    if (this.config.bounceable) args.push('--eq');

    const child = spawn(this.gpuInfo.path, args, {
      cwd: path.dirname(this.gpuInfo.path),
      windowsHide: true,
      stdio: ['ignore', 'pipe', 'pipe'],
    });
    this.child = child;

    child.stdout.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      this.stdoutBuffer += chunk;
      let newline = this.stdoutBuffer.indexOf('\n');
      while (newline >= 0) {
        const line = this.stdoutBuffer.slice(0, newline);
        this.stdoutBuffer = this.stdoutBuffer.slice(newline + 1);
        this._handleGpuLine(line);
        newline = this.stdoutBuffer.indexOf('\n');
      }
    });

    child.stderr.setEncoding('utf8');
    child.stderr.on('data', (chunk) => {
      this.stderrTail = `${this.stderrTail}${chunk}`.slice(-2048);
    });

    child.on('error', (error) => {
      this._fail(makeError('GPU_START', error.message, error));
    });

    child.on('close', () => {
      this.child = null;
      if (this.finished || this.stopping) return;
      const detail = this.stderrTail.trim();
      this._fail(makeError('GPU_EXITED', detail || 'GPU generator exited without a result'));
    });
  }

  _handleGpuLine(line) {
    if (this.finished) return;
    const text = line.trim();
    if (!text) return;

    if (text.startsWith('HIT ')) {
      const parts = text.split(/\s+/);
      if (parts.length < 4) return;
      const seedHex = parts[1];
      const address = parts[2];
      const version = parts[3];
      if (version !== this.version.gpuName || !/^[0-9a-fA-F]{64}$/.test(seedHex)) return;
      const seed = Buffer.from(seedHex, 'hex');
      if (seed.length !== 32) return;
      const publicKey = publicKeyFromSeed(seed);
      if (!publicKey) return;
      const hitCount = Number(parts[4]);
      this._finishFound({
        seed,
        publicKey,
        address,
        walletVersion: this.version.id,
        checked: Number.isFinite(hitCount) ? Math.max(this.attempts, hitCount) : this.attempts,
      });
      return;
    }

    if (text.startsWith('RATE ')) {
      const parts = text.split(/\s+/);
      const addressAttempts = Number(parts[1]);
      const addressRate = Number(parts[2]);
      if (!Number.isFinite(addressAttempts) || !Number.isFinite(addressRate)) return;
      // The GPU evaluates several contract versions per key. Keep the target
      // version's rate; the earlier versions are discarded by the wrapper.
      const attempts = Math.floor(addressAttempts / this.version.gpuVersions);
      const rate = addressRate / this.version.gpuVersions;
      this.attempts = attempts;
      this.lastRate = rate;
      const expected = expectedAttempts(this.config.suffix, this.config.ignoreCase);
      const etaSeconds = rate > 0 ? Number(expected) / rate : null;
      this.lastEtaSeconds = etaSeconds;
      this.emit('progress', {
        device: 'gpu',
        attempts,
        rate,
        elapsedSeconds: (Date.now() - this.startTime) / 1000,
        etaSeconds,
        threads: null,
        gpuTempC: this.gpuTempC,
        gpuDuty: this.gpuDuty,
        gpuCooling: this.gpuCooling,
      });
      return;
    }

    if (text.startsWith('TEMP ')) {
      const parts = text.split(/\s+/);
      const temp = Number(parts[1]);
      const duty = Number(parts[3]);
      if (!Number.isFinite(temp)) return;
      this.gpuTempC = temp;
      this.gpuDuty = Number.isFinite(duty) ? duty : 1;
      this.gpuCooling = false;
      // The next RATE event carries this temperature, so progress is emitted
      // once per second instead of twice.
      return;
    }

    if (text.startsWith('COOLDOWN ') || text.startsWith('RESUME ')) {
      const cooling = text.startsWith('COOLDOWN ');
      if (cooling) {
        const temp = Number(text.split(/\s+/)[1]);
        if (Number.isFinite(temp)) this.gpuTempC = temp;
      }
      this.gpuCooling = cooling;
      this.emit('progress', {
        device: 'gpu',
        attempts: this.attempts,
        rate: this.lastRate,
        elapsedSeconds: (Date.now() - this.startTime) / 1000,
        etaSeconds: this.lastEtaSeconds,
        threads: null,
        gpuTempC: this.gpuTempC,
        gpuDuty: this.gpuDuty,
        gpuCooling: this.gpuCooling,
      });
    }
  }
}
