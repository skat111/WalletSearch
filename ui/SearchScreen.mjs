import React from 'react';
import { Box, Text } from 'ink';
import {
  formatDuration,
  formatElapsed,
  formatNumber,
  interpolate,
} from '../lib/i18n.mjs';
import { COLORS } from './theme.mjs';
import { useTick } from './hooks.mjs';
import { html } from './html.mjs';
import { getWalletVersion } from '../lib/w5.mjs';

function StatLine({ label, value, valueColor = COLORS.text }) {
  return html`
    <Box>
      <Box width=${12} marginRight=${1}>
        <Text color=${COLORS.muted}>${label}</Text>
      </Box>
      <Box flexGrow=${1}>
        <Text color=${valueColor} bold>${value}</Text>
      </Box>
    </Box>
  `;
}

function StatusPanel({
  strings,
  config,
  progress,
  gpuInfo,
  availableThreads,
  width,
  bare,
}) {
  const title = interpolate(strings.search.titleWithSuffix, {
    suffix: config.suffix,
  });
  const formatLabel = config.bounceable ? strings.setup.formatEq : strings.setup.formatUq;
  const versionLabel = getWalletVersion(config.version).label;
  const deviceName = config.device === 'gpu'
    ? (gpuInfo.name || strings.search.gpuMode)
    : strings.search.cpuMode;
  const deviceLine = config.device === 'gpu'
    ? deviceName
    : `${deviceName} (${config.threads} / ${availableThreads})`;
  const temp = progress?.device === 'gpu' ? progress.gpuTempC : null;
  const cooling = Boolean(progress?.gpuCooling);
  const duty = progress?.device === 'gpu' ? progress.gpuDuty : null;
  const gpuStatus = config.device === 'gpu'
    ? [
        Number.isFinite(temp) ? `${temp} °C` : strings.common.warmingUp,
        cooling ? strings.search.cooling : null,
        Number.isFinite(duty) && duty < 0.97
          ? interpolate(strings.search.duty, { value: Math.round(duty * 100) })
          : null,
      ].filter(Boolean).join(', ')
    : interpolate(strings.setup.threadsValue, {
        value: config.threads,
        max: availableThreads,
      });
  const tempColor = Number.isFinite(temp) && temp >= 80 ? COLORS.warning : COLORS.text;

  return html`
    <Box
      flexDirection="column"
      width=${width}
      borderStyle=${bare ? undefined : 'round'}
      borderColor=${bare ? undefined : COLORS.border}
      paddingX=${bare ? 0 : 1}
    >
      <Box>
        <Text color=${COLORS.ton}>◆</Text>
        <Text bold color=${COLORS.sky}> ${title}</Text>
      </Box>
      <Box marginTop=${bare ? 0 : 1} flexDirection="column">
        <Text>
          <Text color=${COLORS.muted}>${strings.search.targetLabel}: </Text>
          <Text color=${COLORS.ton} bold>…${config.suffix}</Text>
        </Text>
        <Text>
          <Text color=${COLORS.muted}>${strings.search.formatLabel}: </Text>
          <Text color=${COLORS.text}>${formatLabel}</Text>
        </Text>
        <Text>
          <Text color=${COLORS.muted}>${strings.search.versionLabel}: </Text>
          <Text color=${COLORS.text}>${versionLabel}</Text>
        </Text>
        <Text>
          <Text color=${COLORS.muted}>${strings.search.deviceLabel}: </Text>
          <Text color=${COLORS.text}>${deviceLine}</Text>
        </Text>
        <Text>
          <Text color=${COLORS.muted}>${config.device === 'gpu' ? strings.search.gpuTemp : strings.search.threadsLabel}: </Text>
          <Text color=${config.device === 'gpu' ? tempColor : COLORS.text}>${gpuStatus}</Text>
        </Text>
      </Box>
    </Box>
  `;
}

function StatsPanel({ strings, language, progress, width, bare }) {
  const attempts = progress?.attempts ?? 0;
  const rate = progress?.rate ?? 0;
  const etaSeconds = progress?.etaSeconds;
  const elapsedSeconds = progress?.elapsedSeconds ?? 0;
  const speed = rate > 0
    ? `${formatNumber(Math.round(rate), language)} ${strings.common.perSecond}`
    : strings.common.warmingUp;
  const eta = Number.isFinite(etaSeconds)
    ? `≈ ${formatDuration(etaSeconds, language, strings)}`
    : strings.common.none;

  return html`
    <Box
      flexDirection="column"
      width=${width}
      borderStyle=${bare ? undefined : 'round'}
      borderColor=${bare ? undefined : COLORS.border}
      paddingX=${bare ? 0 : 1}
    >
      <${StatLine}
        label=${strings.search.attempts}
        value=${formatNumber(attempts, language)}
        valueColor=${COLORS.text}
      />
      <${StatLine}
        label=${strings.search.speed}
        value=${speed}
        valueColor=${rate > 0 ? COLORS.ton : COLORS.dim}
      />
      <${StatLine}
        label=${strings.search.eta}
        value=${eta}
        valueColor=${COLORS.sky}
      />
      <${StatLine}
        label=${strings.search.elapsed}
        value=${formatElapsed(elapsedSeconds, language, strings)}
        valueColor=${COLORS.text}
      />
    </Box>
  `;
}

function ScanBar({ contentWidth }) {
  const tick = useTick(300);
  const width = Math.min(Math.max(contentWidth - 4, 20), 72);
  const pos = (tick % (width + 12)) - 6;
  let bar = '';
  for (let i = 0; i < width; i++) {
    const distance = Math.abs(i - pos);
    bar += distance <= 1 ? '█' : distance <= 3 ? '▓' : distance <= 5 ? '▒' : '░';
  }
  return html`
    <Text color=${COLORS.ton}>◆ <Text color=${COLORS.cyan}>${bar}</Text></Text>
  `;
}

export function SearchScreen({
  strings,
  language,
  config,
  progress,
  gpuInfo,
  availableThreads,
  contentWidth,
}) {
  const wide = contentWidth >= 96;
  const leftWidth = wide ? Math.floor((contentWidth - 2) * 0.5) : contentWidth - 4;
  const rightWidth = wide ? contentWidth - leftWidth - 2 : contentWidth - 4;
  const status = html`
    <${StatusPanel}
      strings=${strings}
      config=${config}
      progress=${progress}
      gpuInfo=${gpuInfo}
      availableThreads=${availableThreads}
      width=${leftWidth}
      bare=${!wide}
    />
  `;
  const stats = html`
    <${StatsPanel}
      strings=${strings}
      language=${language}
      progress=${progress}
      width=${rightWidth}
      bare=${!wide}
    />
  `;

  return html`
    <Box flexDirection="column" width=${contentWidth}>
      ${wide
        ? html`
            <Box flexDirection="row" width=${contentWidth}>
              ${status}
              <Box marginLeft=${2} width=${rightWidth}>${stats}</Box>
            </Box>
          `
        : html`
            <Box
              flexDirection="column"
              width=${contentWidth}
              borderStyle="round"
              borderColor=${COLORS.border}
              paddingX=${1}
            >
              ${status}
              ${stats}
            </Box>
          `}
      <Box marginTop=${1}>
        <${ScanBar} contentWidth=${contentWidth} />
      </Box>
      <Box marginTop=${1}>
        <Text color=${COLORS.dim}>${strings.search.stopHint}   ${strings.search.quitHint}</Text>
      </Box>
    </Box>
  `;
}
