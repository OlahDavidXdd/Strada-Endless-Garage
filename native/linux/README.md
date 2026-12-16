# Linux offline app

On Debian or Ubuntu, install the matching .deb with `sudo apt install ./strada-endless-garage_0.1.0_amd64.deb` and launch **Strada — Endless Garage** from your app menu. Packages may require system libraries that aren't installed yet. Alternatively, extract the portable archive and run `./Strada-Endless-Garage/strada` from your desktop session. The portable app needs the standard Electron desktop libraries and a distribution that allows the Chromium sandbox to run. The game itself makes no internet requests. Hardware-accelerated WebGL 2 is recommended.

The standalone app bundles an Electron runtime with a sandboxed renderer and the original game engine. It is not a native rewrite of the 3D engine. W/A/S/D drive and Esc opens the menu. Choose **Change car** or **Endless drive** from there. Private online multiplayer is not included in the offline edition.

From a source checkout, use Node 22.22 or a compatible newer version, then run `npm ci` and `bash native/linux/package.sh`. Building downloads a pinned Electron release and verifies its SHA-256 digest. The resulting app is self-contained with respect to the game and its assets. The output folder defaults to `releases/` (or pass an alternate output folder as the first argument). To build for arm64, set `STRADA_LINUX_ARCH=arm64`.
