#!/usr/bin/env bash
# Build the portable Linux archive and, when dpkg-deb is installed, an installer.
set -euo pipefail
version=0.1.0
electron_version=45.7.0
here="$(cd "$(dirname "$0")" && pwd)"
repo="$(cd "$here/../.." && pwd)"
out="${1:-"$repo/releases"}"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
arch="${STRADA_LINUX_ARCH:-x64}"
case "$arch" in x64) debarch=amd64;; arm64) debarch=arm64;; *) echo 'Use x64 or arm64' >&2; exit 64;; esac
release="https://github.com/electron/electron/releases/download/v$electron_version"
binary="electron-v$electron_version-linux-$arch.zip"
scratch="$(mktemp -d)"
trap 'rm -rf "$scratch"' EXIT
downloads="${STRADA_ELECTRON_CACHE:-"$scratch"}"
mkdir -p "$downloads"
if [[ ! -s "$downloads/$binary" ]]; then
  curl -fsSL --retry 2 -o "$scratch/$binary" "$release/$binary"
  mv "$scratch/$binary" "$downloads/$binary"
fi
if [[ ! -s "$downloads/SHASUMS256.txt" ]]; then
  curl -fsSL --retry 2 -o "$scratch/SHASUMS256.txt" "$release/SHASUMS256.txt"
  mv "$scratch/SHASUMS256.txt" "$downloads/SHASUMS256.txt"
fi
(cd "$downloads"; awk -v file="$binary" '{ name=$2; sub(/^\*/, "", name); if (name==file) print }' SHASUMS256.txt | sha256sum --check)
if [[ "${STRADA_USE_DIST:-0}" != 1 ]]; then (cd "$repo" && npm run build); fi
test -s "$repo/dist/index.html"
appdir="$scratch/Strada-Endless-Garage"
unzip -q "$downloads/$binary" -d "$appdir"
mv "$appdir/electron" "$appdir/strada"
mkdir -p "$appdir/resources/app"
cp "$here/"{main.cjs,assets.cjs,package.json} "$appdir/resources/app/"
cp -a "$repo/dist" "$appdir/resources/app/game"
cp "$here/README.md" "$appdir/START-HERE.md"
tar -C "$scratch" -czf "$out/Strada-Endless-Garage-$version-linux-$arch.tar.gz" Strada-Endless-Garage
if command -v dpkg-deb >/dev/null; then
  deb="$scratch/deb"
  mkdir -p "$deb/DEBIAN" "$deb/opt" "$deb/usr/bin" "$deb/usr/share/applications" "$deb/usr/share/icons/hicolor/512x512/apps"
  mv "$appdir" "$deb/opt/strada-endless-garage"
  chmod 4755 "$deb/opt/strada-endless-garage/chrome-sandbox"
  ln -s /opt/strada-endless-garage/strada "$deb/usr/bin/strada-endless-garage"
  cp "$repo/public/icons/strada-512.png" "$deb/usr/share/icons/hicolor/512x512/apps/strada-endless-garage.png"
  cat > "$deb/usr/share/applications/strada-endless-garage.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Strada — Endless Garage
Exec=strada-endless-garage
Icon=strada-endless-garage
Categories=Game;Simulation;
Terminal=false
DESKTOP
  cat > "$deb/DEBIAN/control" <<CONTROL
Package: strada-endless-garage
Version: $version
Architecture: $debarch
Section: games
Priority: optional
Depends: libasound2t64 | libasound2, libatk1.0-0t64 | libatk1.0-0, libatk-bridge2.0-0t64 | libatk-bridge2.0-0, libc6, libcairo2, libcups2t64 | libcups2, libdbus-1-3, libdrm2, libgbm1, libglib2.0-0t64 | libglib2.0-0, libgtk-3-0t64 | libgtk-3-0, libnspr4, libnss3, libpango-1.0-0, libx11-6, libxcb1, libxcomposite1, libxdamage1, libxext6, libxfixes3, libxkbcommon0, libxrandr2
Maintainer: Strada Endless Garage contributors
Description: Unofficial offline edition of the Strada driving game
 Includes the renderer, original route, and the complete solo game assets.
CONTROL
  dpkg-deb --root-owner-group -Zxz -z2 --build "$deb" "$out/strada-endless-garage_${version}_${debarch}.deb"
fi
