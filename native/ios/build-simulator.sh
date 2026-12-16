#!/usr/bin/env bash
set -euo pipefail

ios="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
if ! command -v xcodebuild >/dev/null; then
  printf 'This requires macOS and Xcode.\n' >&2
  exit 1
fi
"$ios/prepare.sh" "$@"
out="$ios/build"
xcodebuild -project "$ios/StradaIOS.xcodeproj" -scheme StradaIOS \
  -configuration Release -destination 'generic/platform=iOS Simulator' \
  -derivedDataPath "$out" CODE_SIGNING_ALLOWED=NO build
app="$out/Build/Products/Release-iphonesimulator/StradaIOS.app"
test -s "$app/Web/index.html"
test -s "$app/Web/models/0.car"
ditto -c -k --keepParent "$app" "$out/Strada-iOS-Simulator.zip"
printf 'Simulator-only app: %s\n' "$out/Strada-iOS-Simulator.zip"
