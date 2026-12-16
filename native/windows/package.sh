#!/usr/bin/env bash
# Package the offline Electron app for Windows x86-64, also from Linux/macOS.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
out="${1:-"$repo/releases"}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
version="$(node -p "require(process.argv[1]).version" "$repo/native/linux/package.json")"
electron_version=45.7.0
runtime="electron-v$electron_version-win32-x64.zip"
# Official Electron release SHASUMS256.txt, v45.7.0, win32-x64 ZIP.
runtime_sha=911cf1d9f6f0af55971f53a3e316b5c22706eaba6c54095f976446932c3cfd82
scratch="$(mktemp -d)"
trap 'rm -rf -- "$scratch"' EXIT
downloads="${STRADA_ELECTRON_CACHE:-"$scratch"}"
mkdir -p "$downloads"

check_runtime() {
  python3 - "$1" "$runtime_sha" <<'PY'
import hashlib
import sys
with open(sys.argv[1], 'rb') as binary:
    actual = hashlib.file_digest(binary, 'sha256').hexdigest()
if actual != sys.argv[2]:
    raise SystemExit(f'Electron SHA-256 mismatch: expected {sys.argv[2]}, got {actual}')
print('Official Electron win32-x64 distribution: SHA-256 verified.')
PY
}

if [[ ! -s "$downloads/$runtime" ]]; then
  curl -fsSL --retry 2 -o "$scratch/download.zip" \
    "https://github.com/electron/electron/releases/download/v$electron_version/$runtime"
  check_runtime "$scratch/download.zip"
  mv -- "$scratch/download.zip" "$downloads/$runtime"
else
  check_runtime "$downloads/$runtime"
fi

if [[ "${STRADA_USE_DIST:-0}" != 1 ]]; then
  (cd "$repo" && npm run build)
fi
test -s "$repo/dist/index.html"
test -s "$repo/dist/models/0.car"
test -s "$repo/dist/STRADA-LICENSE.txt"

python3 "$here/package.py" "$downloads/$runtime" "$repo/dist" "$repo/native/linux" \
  "$here/README.md" "$electron_version" "$out/Strada-Endless-Garage-$version-windows-x64.zip"
