#!/usr/bin/env sh
set -eu

cd "$(dirname "$0")"

if ! command -v node >/dev/null 2>&1; then
  echo "Node.js 20+ is required: https://nodejs.org/" >&2
  exit 1
fi

if [ ! -f node_modules/ink/package.json ] || [ ! -f node_modules/sodium-native/package.json ]; then
  echo "Installing dependencies..."
  npm install --no-audit --no-fund
fi

exec node tui.mjs "$@"
