import React from 'react';
import { Box, Text } from 'ink';
import { html } from './html.mjs';
import { COLORS } from './theme.mjs';
import { formatBigNumber, formatDuration, interpolate } from '../lib/i18n.mjs';
import { expectedAttempts, getWalletVersion } from '../lib/w5.mjs';

const LABEL_WIDTH = 15;

function FieldRow({ label, selected, children }) {
  return html`
    <Box>
      <Text color=${selected ? COLORS.ton : COLORS.dim}>${selected ? '❯' : ' '}</Text>
      <Box width=${LABEL_WIDTH} marginLeft=${1}>
        <Text color=${selected ? COLORS.text : COLORS.muted} bold=${selected}>${label}</Text>
      </Box>
      <Box flexGrow=${1}>${React.Children.toArray(children)}</Box>
    </Box>
  `;
}

function SetupPanel({
  strings,
  config,
  focusField,
  availableThreads,
  gpuInfo,
  width,
  compact,
}) {
  const suffix = config.suffix;
  const suffixSelected = focusField === 'suffix';
  const version = getWalletVersion(config.version);
  const versionSelected = focusField === 'version';
  const formatSelected = focusField === 'format';
  const caseSelected = focusField === 'case';
  const deviceSelected = focusField === 'device';
  const threadsSelected = focusField === 'threads';
  const caseExact = !config.ignoreCase;
  const startReady = suffix.length > 0 && validateForUi(suffix, config.device);
  const barWidth = 12;
  const filled = Math.round((config.threads / availableThreads) * barWidth);

  // Keep glyphs in this row width-1: Ink measures some play/check symbols as
  // two columns while the terminal renders them as one, shifting the borders.
  return html`
    <Box
      flexDirection="column"
      width=${width}
      borderStyle="round"
      borderColor=${COLORS.border}
      paddingX=${1}
    >
      <Text bold color=${COLORS.sky}>${strings.setup.panelTitle}</Text>
      <Box marginTop=${compact ? 0 : 1} flexDirection="column">
        <${FieldRow} label=${strings.setup.suffixLabel} selected=${suffixSelected}>
          <Text
            color=${suffix ? COLORS.text : COLORS.dim}
            underline=${suffixSelected}
            backgroundColor=${suffixSelected ? '#0B2238' : undefined}
          >
            ${suffix || strings.setup.suffixPlaceholder}
          </Text>
          ${suffixSelected ? html`<Text color=${COLORS.ton}>█</Text>` : null}
        </${FieldRow}>
        <Text color=${COLORS.dim}>  ${strings.setup.suffixHint}</Text>

        <${FieldRow} label=${strings.setup.versionLabel} selected=${versionSelected}>
          <Text color=${COLORS.dim}>‹ </Text>
          <Text color=${COLORS.sky} bold=${versionSelected}>${version.label}</Text>
          <Text color=${COLORS.dim}> ›</Text>
        </${FieldRow}>

        <${FieldRow} label=${strings.setup.formatLabel} selected=${formatSelected}>
          <Text color=${COLORS.dim}>‹ </Text>
          <Text color=${COLORS.sky} bold=${formatSelected}>
            ${config.bounceable ? strings.setup.formatEq : strings.setup.formatUq}
          </Text>
          <Text color=${COLORS.dim}> ›</Text>
        </${FieldRow}>

        <${FieldRow} label=${strings.setup.caseLabel} selected=${caseSelected}>
          <Text color=${caseExact ? COLORS.ton : COLORS.dim}>${caseExact ? '[x]' : '[ ]'}</Text>
          <Text color=${caseExact ? COLORS.text : COLORS.muted}>
            ${' '}${caseExact ? strings.setup.caseOn : strings.setup.caseOff}
          </Text>
        </${FieldRow}>

        <${FieldRow} label=${strings.setup.deviceLabel} selected=${deviceSelected}>
          ${gpuInfo.available
            ? html`
                <Text>
                  <Text color=${COLORS.dim}>‹ </Text>
                  <Text color=${COLORS.sky} bold=${deviceSelected}>
                    ${config.device === 'gpu' ? strings.setup.deviceGpu : strings.setup.deviceCpu}
                  </Text>
                  <Text color=${COLORS.dim}> ›</Text>
                </Text>
              `
            : html`
                <Text>
                  <Text color=${COLORS.sky} bold=${deviceSelected}>${strings.setup.deviceCpu}</Text>
                  <Text color=${COLORS.dim}> (${strings.setup.deviceGpuUnavailable})</Text>
                </Text>
              `}
        </${FieldRow}>

        ${config.device === 'cpu'
          ? html`
              <${FieldRow} label=${strings.setup.threadsLabel} selected=${threadsSelected}>
                <Text color=${COLORS.dim}>‹ </Text>
                <Text color=${COLORS.ton}>
                  ${'█'.repeat(filled)}${'░'.repeat(barWidth - filled)}
                </Text>
                <Text color=${threadsSelected ? COLORS.text : COLORS.muted}>
                  ${' '}${interpolate(strings.setup.threadsValue, {
                    value: config.threads,
                    max: availableThreads,
                  })}
                </Text>
                <Text color=${COLORS.dim}> ›</Text>
              </${FieldRow}>
            `
          : null}
      </Box>

      <Box marginTop=${compact ? 0 : 1}>
        <Text
          backgroundColor=${startReady ? COLORS.ton : COLORS.border}
          color=${startReady ? COLORS.black : COLORS.dim}
          bold
        >
          ${' ▸ '}${strings.setup.startButton}${' '}
        </Text>
      </Box>
    </Box>
  `;
}

function validateForUi(suffix, device) {
  if (!suffix) return false;
  if (suffix.length > (device === 'gpu' ? 47 : 48)) return false;
  return [...suffix].every((char) => 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_'.includes(char));
}

function InfoPanel({
  strings,
  language,
  config,
  gpuInfo,
  estimatedRate,
  width,
  compact,
}) {
  const suffix = config.suffix;
  const prefix = config.bounceable ? 'EQ' : 'UQ';
  const preview = suffix ? `${prefix}••••••••${suffix}` : strings.common.none;
  const letters = (suffix.match(/[A-Za-z]/g) ?? []).length;
  const space = suffix
    ? formatBigNumber(expectedAttempts(suffix, config.ignoreCase), language)
    : strings.common.none;
  const spaceLine = suffix
    ? interpolate(
        config.ignoreCase && letters > 0 ? strings.setup.searchSpaceValueCI : strings.setup.searchSpaceValue,
        { n: suffix.length, letters, value: space },
      )
    : strings.common.none;
  const estimateSeconds = suffix && Number.isFinite(estimatedRate) && estimatedRate > 0
    ? Number(expectedAttempts(suffix, config.ignoreCase)) / estimatedRate
    : null;
  const estimateLine = Number.isFinite(estimateSeconds)
    ? `≈ ${formatDuration(estimateSeconds, language, strings)}`
    : strings.common.none;
  const deviceInfo = config.device === 'gpu' && gpuInfo.available
    ? interpolate(strings.setup.infoGpu, { name: gpuInfo.name || strings.setup.deviceGpu })
    : interpolate(strings.setup.infoCpu, { threads: config.threads });
  const languageLine = `${strings.setup.languageLabel}: ${strings.meta.languageName}`;

  if (compact) {
    const deviceLanguageLine = `${deviceInfo} / ${languageLine}`;
    return html`
      <Box
        flexDirection="column"
        width=${width}
      >
        <Text><Text color=${COLORS.muted}>${strings.setup.targetLabel}: </Text><Text color=${COLORS.ton} bold>${preview}</Text></Text>
        <Text><Text color=${COLORS.muted}>${strings.setup.searchSpaceLabel}: </Text><Text color=${COLORS.sky}>${spaceLine}</Text></Text>
        <Text><Text color=${COLORS.muted}>${strings.setup.estimateLabel}: </Text><Text color=${COLORS.sky}>${estimateLine}</Text></Text>
        <Text color=${COLORS.dim}>${deviceLanguageLine}</Text>
      </Box>
    `;
  }

  return html`
    <Box
      flexDirection="column"
      width=${width}
      borderStyle="round"
      borderColor=${COLORS.border}
      paddingX=${1}
    >
      <Text bold color=${COLORS.sky}>${strings.setup.infoTitle}</Text>
      <Box marginTop=${1} flexDirection="column">
        <Text color=${COLORS.muted}>${strings.setup.targetLabel}</Text>
        <Text color=${COLORS.ton} bold>${preview}</Text>
        <Text>
          <Text color=${COLORS.muted}>${strings.setup.searchSpaceLabel}: </Text>
          <Text color=${COLORS.sky}>${spaceLine}</Text>
        </Text>
        <Text>
          <Text color=${COLORS.muted}>${strings.setup.estimateLabel}: </Text>
          <Text color=${COLORS.sky}>${estimateLine}</Text>
        </Text>
      </Box>
      <Box marginTop=${1} flexDirection="column">
        <Text color=${COLORS.dim}>${deviceInfo}</Text>
        <Text color=${COLORS.dim}>${languageLine}</Text>
      </Box>
    </Box>
  `;
}

export function SetupScreen({
  strings,
  language,
  config,
  focusField,
  availableThreads,
  gpuInfo,
  estimatedRate,
  contentWidth,
}) {
  const wide = contentWidth >= 96;
  const rightWidth = wide ? Math.max(46, Math.floor((contentWidth - 2) * 0.48)) : contentWidth;
  const leftWidth = wide ? contentWidth - rightWidth - 2 : contentWidth;
  const footer = [
    strings.setup.footerSelect,
    strings.setup.footerChange,
    strings.setup.footerStart,
    strings.setup.footerQuit,
  ].join('   ');

  return html`
    <Box flexDirection="column" width=${contentWidth}>
      ${wide
        ? html`
            <Box flexDirection="row" width=${contentWidth}>
              <${SetupPanel}
                strings=${strings}
                config=${config}
                focusField=${focusField}
                availableThreads=${availableThreads}
                gpuInfo=${gpuInfo}
                width=${leftWidth}
                compact=${false}
              />
              <Box marginLeft=${2} width=${rightWidth}>
                <${InfoPanel}
                  strings=${strings}
                  language=${language}
                  config=${config}
                  gpuInfo=${gpuInfo}
                  estimatedRate=${estimatedRate}
                  width=${rightWidth}
                  compact=${false}
                />
              </Box>
            </Box>
          `
        : html`
            <Box flexDirection="column" width=${contentWidth}>
              <${SetupPanel}
                strings=${strings}
                config=${config}
                focusField=${focusField}
                availableThreads=${availableThreads}
                gpuInfo=${gpuInfo}
                width=${contentWidth}
                compact=${true}
              />
              <Box marginTop=${1}>
                <${InfoPanel}
                  strings=${strings}
                  language=${language}
                  config=${config}
                  gpuInfo=${gpuInfo}
                  estimatedRate=${estimatedRate}
                  width=${contentWidth}
                  compact=${true}
                />
              </Box>
            </Box>
          `}
      <Box marginTop=${1} width=${contentWidth}>
        <Text color=${COLORS.dim}>${footer}</Text>
      </Box>
    </Box>
  `;
}
