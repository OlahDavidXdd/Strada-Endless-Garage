#!/usr/bin/env bash
set -euo pipefail

ios="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
xtool="${XTOOL:-xtool}"
if ! command -v "$xtool" >/dev/null; then
  printf 'Install official xtool 1.24.0 or set XTOOL to its absolute executable path.\n' >&2
  exit 1
fi
# Allows official Linux AppImages to run on hosts without FUSE.
export APPIMAGE_EXTRACT_AND_RUN=1
if [[ "$(uname -s)" == Linux ]]; then
  status="$("$xtool" sdk status)"
  if grep -Fq 'Not installed' <<<"$status"; then
    if [[ -z "${XCODE_XIP:-}" || ! -f "$XCODE_XIP" ]]; then
      printf '%s\n' 'No Darwin SDK is installed. Download a matching Xcode.xip from Apple and install it with xtool sdk install, or pass its path as XCODE_XIP.' >&2
      exit 1
    fi
    "$xtool" sdk install --slim "$XCODE_XIP"
  fi
elif [[ "$(uname -s)" != Darwin ]]; then
  printf 'Use Linux/WSL with a configured Darwin SDK, or macOS with Xcode selected.\n' >&2
  exit 1
fi

if [[ "${1:-}" != --use-staged-web ]]; then
  "$ios/prepare.sh" "$@"
elif [[ $# != 1 ]]; then
  printf 'The --use-staged-web switch does not accept additional arguments.\n' >&2
  exit 64
fi
test -s "$ios/StradaIOS/Web/index.html"
test -s "$ios/StradaIOS/Web/models/0.car"
mkdir -p "$ios/build"

python3 - "$ios/StradaIOS/Info.plist" "$ios/build/xtool-Info.plist" <<'PY'
import plistlib
import sys
with open(sys.argv[1], 'rb') as original:
    data = plistlib.load(original)
# Xcode expands these placeholders, but xtool inserts its own bundle identifier,
# executable, versions and development language. Keep only the shared values.
with open(sys.argv[2], 'wb') as generated:
    plistlib.dump({key: value for key, value in data.items()
                   if not (isinstance(value, str) and '$(' in value)}, generated)
PY

cd "$ios"
rm -f -- "$ios/xtool/StradaIOS.ipa"
"$xtool" dev build --configuration release --ipa
test -s "$ios/xtool/StradaIOS.ipa"
python3 "$ios/verify-unsigned-ipa.py" "$ios/xtool/StradaIOS.ipa"
cp -- "$ios/xtool/StradaIOS.ipa" "$ios/build/Strada-iOS-Unsigned.ipa"
printf 'Unsigned iPhone/iPad IPA (requires provisioned signing before installation): %s\n' "$ios/build/Strada-iOS-Unsigned.ipa"
