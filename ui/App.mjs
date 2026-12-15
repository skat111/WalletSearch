import React, { useEffect, useRef, useState } from 'react';
import { Box, Text, useApp, useInput } from 'ink';
import { MinerSession } from '../lib/miner.mjs';
import {
  ALPHABET,
  buildFoundResult,
  cycleWalletVersion,
  normalizeWalletVersion,
  validateSuffix,
  writeWalletFile,
} from '../lib/w5.mjs';
import { estimateRate, loadRateCache, saveRate } from '../lib/rates.mjs';
import { interpolate } from '../lib/i18n.mjs';
import { SetupScreen } from './SetupScreen.mjs';
import { SearchScreen } from './SearchScreen.mjs';
import { ResultScreen } from './ResultScreen.mjs';
import { contentWidthFor, getSetupFields } from './fields.mjs';
import { useTerminalSize } from './hooks.mjs';
import { COLORS } from './theme.mjs';
import { html } from './html.mjs';

const MIN_COLUMNS = 72;

export function App({
  strings,
  language,
  gpuInfo,
  availableThreads = 1,
  terminalSize,
  initialConfig,
  sessionFactory,
  walletWriter = writeWalletFile,
}) {
  const gpu = gpuInfo ?? { available: false, name: null };
  const maxThreads = Math.max(1, availableThreads);
  const { exit } = useApp();
  const size = useTerminalSize(terminalSize);

  const [screen, setScreen] = useState('setup');
  const [config, setConfig] = useState(() => {
    const base = {
      suffix: '',
      version: normalizeWalletVersion(initialConfig?.version),
      bounceable: false,
      ignoreCase: false,
      device: gpu.available ? 'gpu' : 'cpu',
      threads: maxThreads,
      ...initialConfig,
    };
    if (!gpu.available) base.device = 'cpu';
    base.threads = Math.min(maxThreads, Math.max(1, Number(base.threads) || maxThreads));
    base.version = normalizeWalletVersion(base.version);
    return base;
  });
  const [focusField, setFocusField] = useState('suffix');
  const [progress, setProgress] = useState(null);
  const [result, setResult] = useState(null);
  const [notice, setNotice] = useState(null);
  const [rateCache, setRateCache] = useState(() => loadRateCache());
  const sessionRef = useRef(null);
  const lastProgressRef = useRef(null);

  const contentWidth = contentWidthFor(size);

  useEffect(() => {
    if (!getSetupFields(config).includes(focusField)) {
      setFocusField('device');
    }
  }, [config.device, focusField]);

  useEffect(() => () => {
    const session = sessionRef.current;
    if (session) {
      sessionRef.current = null;
      session.removeAllListeners();
      session.stop();
    }
  }, []);

  function rememberRate(session, value) {
    if (!session?.config) return;
    const rate = Number(value?.rate);
    if (!Number.isFinite(rate) || rate <= 0) return;
    setRateCache(saveRate(session.config, rate));
  }

  function describeError(error) {
    if (!error) return strings.errors.unknown;
    switch (error.code) {
      case 'GPU_UNAVAILABLE':
        return strings.errors.gpuUnavailable;
      case 'GPU_START':
        return interpolate(strings.errors.gpuStart, { message: error.message });
      case 'CPU_WORKER':
        return interpolate(strings.errors.workerFailed, { message: error.message });
      case 'GPU_EXITED':
        return strings.errors.gpuExited;
      case 'GPU_SUFFIX_TOO_LONG':
        return strings.setup.errorGpuTooLong;
      default:
        return interpolate(strings.errors.generic, {
          message: error.message || strings.errors.unknown,
        });
    }
  }

  function suffixErrorText(code) {
    switch (code) {
      case 'empty':
        return strings.setup.errorEmpty;
      case 'too-long':
        return strings.setup.errorTooLong;
      case 'invalid-char':
        return strings.setup.errorInvalid;
      case 'gpu-too-long':
        return strings.setup.errorGpuTooLong;
      default:
        return strings.errors.unknown;
    }
  }

  function startSearch() {
    if (size.columns < MIN_COLUMNS) {
      setNotice({ type: 'error', text: strings.common.tooSmall });
      return;
    }
    if (sessionRef.current) return;

    const cfg = { ...config, suffix: config.suffix.trim() };
    if (cfg.device === 'gpu' && !gpu.available) {
      setConfig((current) => ({ ...current, device: 'cpu' }));
      setFocusField('device');
      setNotice({ type: 'error', text: strings.errors.gpuUnavailable });
      return;
    }

    const suffixError = validateSuffix(cfg.suffix, cfg.device);
    if (suffixError) {
      setScreen('setup');
      setFocusField('suffix');
      setNotice({ type: 'error', text: suffixErrorText(suffixError) });
      return;
    }

    lastProgressRef.current = null;
    const session = sessionFactory
      ? sessionFactory(cfg, { gpuInfo: gpu })
      : new MinerSession(cfg, { gpuInfo: gpu });
    sessionRef.current = session;
    setNotice(null);
    setResult(null);
    setProgress(null);
    setScreen('search');

    session.on('progress', (value) => {
      if (sessionRef.current !== session) return;
      lastProgressRef.current = value;
      setProgress(value);
    });

    session.on('found', (candidate) => {
      if (sessionRef.current !== session) return;
      const lastProgress = lastProgressRef.current;
      if (lastProgress?.rate > 0) {
        rememberRate(session, lastProgress);
      } else if (Number(candidate.elapsedSeconds) > 0 && Number(candidate.checked) > 0) {
        rememberRate(session, { rate: Number(candidate.checked) / Number(candidate.elapsedSeconds) });
      }
      lastProgressRef.current = null;
      sessionRef.current = null;
      session.removeAllListeners();
      try {
        const built = buildFoundResult(candidate, cfg);
        try {
          const file = walletWriter(built);
          built.filename = file.filename;
          built.filePath = file.filePath;
        } catch (error) {
          built.saveError = error.message;
        }
        setResult(built);
        setProgress(null);
        setScreen('result');
      } catch {
        setProgress(null);
        setScreen('setup');
        setFocusField('suffix');
        setNotice({ type: 'error', text: strings.result.verificationFailed });
      }
    });

    session.on('error', (error) => {
      if (sessionRef.current !== session) return;
      lastProgressRef.current = null;
      sessionRef.current = null;
      session.removeAllListeners();
      setProgress(null);
      setScreen('setup');
      setFocusField('suffix');
      setNotice({ type: 'error', text: describeError(error) });
    });

    try {
      session.start();
    } catch (error) {
      if (sessionRef.current === session) sessionRef.current = null;
      lastProgressRef.current = null;
      session.removeAllListeners();
      try {
        session.stop();
      } catch {
        // startup failed and the session is already cleaned up
      }
      setProgress(null);
      setScreen('setup');
      setFocusField('suffix');
      setNotice({ type: 'error', text: describeError(error) });
    }
  }

  function stopSearch() {
    const session = sessionRef.current;
    if (!session) return;
    rememberRate(session, lastProgressRef.current);
    lastProgressRef.current = null;
    sessionRef.current = null;
    session.removeAllListeners();
    session.stop();
    setProgress(null);
    setScreen('setup');
    setFocusField('suffix');
    setNotice({ type: 'info', text: strings.setup.stopped });
  }

  function quitApp() {
    const session = sessionRef.current;
    if (session) {
      rememberRate(session, lastProgressRef.current);
      lastProgressRef.current = null;
      sessionRef.current = null;
      session.removeAllListeners();
      session.stop();
    }
    exit();
  }

  function moveFocus(delta) {
    const fields = getSetupFields(config);
    const current = Math.max(0, fields.indexOf(focusField));
    setFocusField(fields[(current + delta + fields.length) % fields.length]);
  }

  function adjustThreads(delta) {
    setConfig((current) => ({
      ...current,
      threads: Math.min(maxThreads, Math.max(1, current.threads + delta)),
    }));
  }

  async function copyToClipboard(value, successKey, failKey) {
    try {
      const clipboardModule = await import('clipboardy');
      await clipboardModule.default.write(value);
      setNotice({ type: 'success', text: strings.result[successKey] });
    } catch {
      setNotice({ type: 'error', text: strings.result[failKey] });
    }
  }

  function newSearch() {
    lastProgressRef.current = null;
    setResult(null);
    setProgress(null);
    setNotice(null);
    setScreen('setup');
    setFocusField('suffix');
  }

  useInput((input, key) => {
    const lower = (input ?? '').toLowerCase();

    if ((key.ctrl && lower === 'c') || input === '\u0003') {
      quitApp();
      return;
    }

    if (size.columns < MIN_COLUMNS) {
      if (key.escape) quitApp();
      return;
    }

    if (screen === 'setup' && key.escape) {
      quitApp();
      return;
    }
    if (screen === 'search' && key.escape) {
      stopSearch();
      return;
    }
    if (screen === 'result' && key.escape) {
      newSearch();
      return;
    }

    if (key.ctrl || (key.meta && !key.escape)) return;

    if (screen === 'setup') {
      if (notice) setNotice(null);

      if (key.upArrow || key.downArrow) {
        moveFocus(key.upArrow ? -1 : 1);
        return;
      }
      if (key.tab) {
        moveFocus(key.shift ? -1 : 1);
        return;
      }
      if (key.return) {
        startSearch();
        return;
      }

      if (focusField === 'suffix') {
        if (key.backspace || key.delete) {
          if (config.suffix) {
            setConfig((current) => ({ ...current, suffix: current.suffix.slice(0, -1) }));
          }
          return;
        }
        if (key.leftArrow || key.rightArrow || !input) return;
        const allowed = [...input].filter((char) => ALPHABET.includes(char));
        if (allowed.length === 0) return;
        setConfig((current) => ({
          ...current,
          suffix: `${current.suffix}${allowed.join('')}`.slice(0, 48),
        }));
        return;
      }

      if (focusField === 'version') {
        if (key.leftArrow || key.rightArrow || input === ' ') {
          const delta = key.leftArrow ? -1 : 1;
          setConfig((current) => ({
            ...current,
            version: cycleWalletVersion(current.version, delta),
          }));
        }
        return;
      }

      if (focusField === 'threads') {
        if (key.leftArrow) {
          adjustThreads(-1);
          return;
        }
        if (key.rightArrow) {
          adjustThreads(1);
          return;
        }
        return;
      }

      if (key.leftArrow || key.rightArrow || input === ' ') {
        if (focusField === 'format') {
          setConfig((current) => ({ ...current, bounceable: !current.bounceable }));
          return;
        }
        if (focusField === 'case') {
          setConfig((current) => ({ ...current, ignoreCase: !current.ignoreCase }));
          return;
        }
        if (focusField === 'device' && gpu.available) {
          setConfig((current) => ({
            ...current,
            device: current.device === 'gpu' ? 'cpu' : 'gpu',
          }));
          return;
        }
      }
      return;
    }

    if (screen === 'search') {
      if (lower === 's') {
        stopSearch();
        return;
      }
      if (lower === 'q') {
        quitApp();
        return;
      }
      return;
    }

    if (screen === 'result') {
      if (lower === 'n') {
        newSearch();
        return;
      }
      if (lower === 'q') {
        quitApp();
        return;
      }
      if (lower === 'c' && result) {
        copyToClipboard(result.chosenAddress, 'copied', 'copyFailed');
        return;
      }
      if (lower === 'p' && result) {
        copyToClipboard(result.seed, 'copied', 'copyFailed');
      }
    }
  });

  if (size.columns < MIN_COLUMNS) {
    return html`
      <Box paddingX=${1} paddingY=${1}>
        <Text color=${COLORS.error}>${strings.common.tooSmall}</Text>
      </Box>
    `;
  }

  const noticeColor = notice?.type === 'error'
    ? COLORS.error
    : notice?.type === 'success'
      ? COLORS.sky
      : COLORS.sky;
  // Width-1 status glyphs keep the notice row aligned in the terminal.
  const noticeIcon = notice?.type === 'error' ? '×' : notice?.type === 'success' ? '✓' : '◆';
  const estimatedRate = estimateRate(config, rateCache);

  return html`
    <Box flexDirection="column" alignItems="center" width=${size.columns} paddingX=${2}>
      ${notice
        ? html`
            <Box width=${contentWidth} marginBottom=${1}>
              <Text color=${noticeColor}>${noticeIcon} ${notice.text}</Text>
            </Box>
          `
        : null}
      ${screen === 'setup'
        ? html`
            <${SetupScreen}
              strings=${strings}
              language=${language}
              config=${config}
              focusField=${focusField}
              availableThreads=${maxThreads}
              gpuInfo=${gpu}
              estimatedRate=${estimatedRate}
              contentWidth=${contentWidth}
            />
          `
        : null}
      ${screen === 'search'
        ? html`
            <${SearchScreen}
              strings=${strings}
              language=${language}
              config=${config}
              progress=${progress}
              gpuInfo=${gpu}
              availableThreads=${maxThreads}
              contentWidth=${contentWidth}
            />
          `
        : null}
      ${screen === 'result' && result
        ? html`
            <${ResultScreen}
              strings=${strings}
              result=${result}
              contentWidth=${contentWidth}
            />
          `
        : null}
    </Box>
  `;
}
