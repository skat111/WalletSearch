import React from 'react';
import { Box, Text } from 'ink';
import { interpolate } from '../lib/i18n.mjs';
import { COLORS } from './theme.mjs';
import { html } from './html.mjs';

export function ResultScreen({ strings, result, contentWidth }) {
  const chosenFormat = result.bounceable ? 'EQ' : 'UQ';
  const otherFormat = result.bounceable ? 'UQ' : 'EQ';
  const suffixLength = Math.min(result.suffix.length, result.chosenAddress.length);
  const addressHead = result.chosenAddress.slice(0, result.chosenAddress.length - suffixLength);
  const addressTail = result.chosenAddress.slice(result.chosenAddress.length - suffixLength);
  const fileLine = result.saveError
    ? interpolate(strings.result.fileError, { error: result.saveError })
    : interpolate(strings.result.fileSaved, { file: result.filename || strings.common.none });

  return html`
    <Box flexDirection="column" width=${contentWidth}>
      <Box
        flexDirection="column"
        width=${contentWidth}
        borderStyle="round"
        borderColor=${COLORS.ton}
        paddingX=${1}
      >
        <Box>
          <Text bold color=${COLORS.sky}>✔ ${strings.result.title}</Text>
          <Text color=${COLORS.dim}>  ${result.walletVersionLabel}</Text>
        </Box>

        <Box marginTop=${1} flexDirection="column">
          <Box>
            <Box width=${3}><Text color=${COLORS.ton} bold>${chosenFormat}</Text></Box>
            <Text bold color=${COLORS.text}>${addressHead}<Text color=${COLORS.ton}>${addressTail}</Text></Text>
          </Box>
          <Box>
            <Box width=${3}><Text color=${COLORS.dim}>${otherFormat}</Text></Box>
            <Text color=${COLORS.muted}>${result.otherAddress}</Text>
          </Box>
        </Box>

        <Box marginTop=${1} flexDirection="column">
          <Text color=${COLORS.muted}>${strings.result.keyTitle}</Text>
          <Text color=${COLORS.cyan}>${result.seed}</Text>
        </Box>

        <Box marginTop=${1}>
          <Text color=${result.saveError ? COLORS.error : COLORS.dim}>${fileLine}</Text>
        </Box>
      </Box>

      <Box marginTop=${1} flexDirection="column">
        <Text color=${COLORS.dim}>${strings.result.copyAddress}   ${strings.result.copyKey}</Text>
        <Text color=${COLORS.dim}>${strings.result.newSearch}   ${strings.result.quit}</Text>
      </Box>
    </Box>
  `;
}
