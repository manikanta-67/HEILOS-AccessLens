#!/usr/bin/env bash
set -euo pipefail
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
OUT="${1:-$ROOT/../HEILOS-AccessLens-source.zip}"
cd "$ROOT"
# Exclude local build outputs, caches, browser data and generated binaries.
zip -qr "$OUT" . -x 'build/*' '**/__pycache__/*' '*.pyc' '.git/*' 'node_modules/*' '*.jar' 'app/public/*.map'
unzip -t "$OUT" >/dev/null
printf 'Created %s\n' "$OUT"
stat -c 'Archive size: %s bytes' "$OUT" 2>/dev/null || wc -c < "$OUT"
