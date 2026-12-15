#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"
command -v python3 >/dev/null || { echo "python3 is required" >&2; exit 2; }
command -v tsc >/dev/null || { echo "TypeScript compiler (tsc) is required to build the frontend" >&2; exit 2; }
tsc -p tsconfig.json
printf '\nFrontend compiled. Start the offline app with:\n  cd app && python3 -m http.server 8000\n  open http://127.0.0.1:8000\n'
