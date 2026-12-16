#!/usr/bin/env bash
set -euo pipefail

ios="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
repo="$(cd -- "$ios/../.." && pwd)"
case "${1:-}" in
  "")
    (
      cd "$repo"
      npm ci
      npm run build
    )
    ;;
  --use-existing-dist) ;;
  *) printf 'Usage: %s [--use-existing-dist]\n' "$0" >&2; exit 64 ;;
esac
if [[ ! -s "$repo/dist/index.html" || ! -d "$repo/dist/assets" || ! -s "$repo/dist/models/0.car" ]]; then
  printf 'The built game is missing. Run npm ci && npm run build from %s.\n' "$repo" >&2
  exit 1
fi

stage="$(mktemp -d "$ios/.web-stage.XXXXXX")"
trap 'rm -rf -- "$stage"' EXIT
cp -R "$repo/dist/." "$stage/"
rm -rf -- "$ios/StradaIOS/Web"
mv -- "$stage" "$ios/StradaIOS/Web"
printf 'Staged the offline game in %s\n' "$ios/StradaIOS/Web"
