#!/usr/bin/env node
import fs from 'node:fs';
import os from 'node:os';
import process from 'node:process';
import {
  detectLanguage,
  getStrings,
  interpolate,
  resolveLanguage,
} from './lib/i18n.mjs';
import { getGpuInfo } from './lib/miner.mjs';
import { renderBannerHeader } from './ui/banner.mjs';

function readPackage() {
  try {
    return JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf8'));
  } catch {
    return { name: 'ton-w5-vanity', version: 'unknown' };
  }
}

function parseArgs(args) {
  const result = {
    help: false,
    version: false,
    lang: null,
    error: null,
  };
  for (let index = 0; index < args.length; index++) {
    const arg = args[index];
    if (arg === '--help' || arg === '-h') {
      result.help = true;
    } else if (arg === '--version' || arg === '-v') {
      result.version = true;
    } else if (arg === '--lang' || arg === '-l') {
      const value = args[index + 1];
      if (value === undefined) {
        result.error = { type: 'missing', option: arg };
        break;
      }
      index++;
      result.lang = value;
    } else if (arg.startsWith('--lang=')) {
      result.lang = arg.slice('--lang='.length);
    } else {
      result.error = { type: 'unknown', option: arg };
      break;
    }
  }
  return result;
}

function printHelp(strings, version) {
  const lines = [
    `WALLET SEARCH — TON W5 Vanity v${version}`,
    strings.help.description,
    '',
    strings.help.usage,
    `  -l, --lang <auto|ru|en|es>   ${strings.help.langOption}`,
    `  -h, --help                   ${strings.help.helpOption}`,
    `  -v, --version                ${strings.help.versionOption}`,
    '',
    strings.help.languages,
    strings.help.cli,
  ];
  process.stdout.write(`${lines.join('\n')}\n`);
}

async function main() {
  const pkg = readPackage();
  const args = parseArgs(process.argv.slice(2));

  let language = detectLanguage();
  let invalidLanguage = null;
  if (args.lang && args.lang.toLowerCase() !== 'auto') {
    const resolved = resolveLanguage(args.lang);
    if (resolved) language = resolved;
    else invalidLanguage = args.lang;
  }
  const strings = getStrings(language);

  if (args.error) {
    const template = args.error.type === 'missing'
      ? strings.help.missingValue
      : strings.help.unknownOption;
    process.stderr.write(`${interpolate(template, { option: args.error.option })}\n${strings.help.usage}\n`);
    process.exitCode = 2;
    return;
  }

  if (invalidLanguage) {
    process.stderr.write(`${interpolate(strings.help.invalidLanguage, { lang: invalidLanguage })}\n${strings.help.usage}\n`);
    process.exitCode = 2;
    return;
  }

  if (args.help) {
    printHelp(strings, pkg.version);
    process.exitCode = 0;
    return;
  }

  if (args.version) {
    process.stdout.write(`WALLET SEARCH — TON W5 Vanity v${pkg.version}\n`);
    process.exitCode = 0;
    return;
  }

  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    process.stderr.write(`${strings.help.tty}\n${strings.help.cli}\n`);
    process.exitCode = 1;
    return;
  }

  process.stdout.write(renderBannerHeader(strings, process.stdout.columns));

  const gpuInfo = getGpuInfo();
  const availableThreads = Math.max(1, os.availableParallelism());

  process.once('exit', () => {
    if (process.stdout.isTTY) {
      try {
        process.stdout.write('\x1b[?25h');
      } catch {
        // terminal already closed
      }
    }
  });

  const [{ default: React }, { render }, { App }] = await Promise.all([
    import('react'),
    import('ink'),
    import('./ui/App.mjs'),
  ]);

  const app = render(
    React.createElement(App, {
      strings,
      language,
      gpuInfo,
      availableThreads,
    }),
    { exitOnCtrlC: false },
  );
  await app.waitUntilExit();
}

main().catch((error) => {
  process.stderr.write(`${error?.stack || error}\n`);
  process.exitCode = 1;
});
