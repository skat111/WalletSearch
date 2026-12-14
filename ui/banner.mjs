import CFonts from 'cfonts';
import gradient from 'gradient-string';
import { contentWidthFor } from './fields.mjs';
import { COLORS, GRADIENT } from './theme.mjs';

const ANSI_RE = /\x1B\[[0-9;]*m/g;
const bannerCache = new Map();

function getBanner(contentWidth) {
  if (contentWidth < 54) return 'WALLET SEARCH';
  const font = contentWidth >= 80 ? 'slick' : 'chrome';
  if (bannerCache.has(font)) return bannerCache.get(font);

  const raw = CFonts.render('WALLET SEARCH', {
    font,
    align: 'left',
    colors: ['system'],
    letterSpacing: 1,
    lineHeight: 1,
    space: true,
  }).string;
  const plain = raw.replace(ANSI_RE, '');
  const lines = plain.split('\n').map((line) => line.replace(/\s+$/, ''));
  while (lines.length > 0 && !lines[0].trim()) lines.shift();
  while (lines.length > 0 && !lines[lines.length - 1].trim()) lines.pop();
  const banner = lines.join('\n');
  bannerCache.set(font, banner);
  return banner;
}

function colorHex(hex, text) {
  const value = hex.replace('#', '');
  const red = Number.parseInt(value.slice(0, 2), 16);
  const green = Number.parseInt(value.slice(2, 4), 16);
  const blue = Number.parseInt(value.slice(4, 6), 16);
  return `\x1B[38;2;${red};${green};${blue}m${text}\x1B[39m`;
}

function centerPad(offset, contentWidth, lineWidth) {
  return offset + Math.max(0, Math.floor((contentWidth - lineWidth) / 2));
}

/**
 * The header is printed once, outside Ink. Ink only redraws the live area below
 * it, which keeps the large banner stable and makes the search screen calmer.
 */
export function renderBannerHeader(strings, columns = 100) {
  const safeColumns = Number.isFinite(columns) && columns > 0 ? columns : 100;
  const contentWidth = contentWidthFor({ columns: safeColumns });
  const available = Math.max(0, safeColumns - 4);
  const offset = 2 + Math.max(0, Math.floor((available - contentWidth) / 2));

  const plainBanner = getBanner(contentWidth);
  const plainLines = plainBanner.split('\n');
  const bannerWidth = Math.max(...plainLines.map((line) => line.length), 0);
  const bannerPad = centerPad(offset, contentWidth, bannerWidth);
  const coloredLines = gradient(GRADIENT).multiline(plainBanner).split('\n');
  const bannerLines = coloredLines.map((line) => `${' '.repeat(bannerPad)}${line}`);

  const subtitle = `◆ ${strings.meta.subtitle}`;
  const subtitlePad = centerPad(offset, contentWidth, subtitle.length);
  const subtitleLine = `${' '.repeat(subtitlePad)}${colorHex(COLORS.sky, '◆')} ${colorHex(COLORS.muted, strings.meta.subtitle)}`;

  const dividerLength = Math.min(contentWidth, 100);
  const dividerPad = centerPad(offset, contentWidth, dividerLength);
  const dividerLine = `${' '.repeat(dividerPad)}${colorHex(COLORS.border, '─'.repeat(dividerLength))}`;

  return `${[...bannerLines, subtitleLine, dividerLine, ''].join('\n')}\n`;
}
