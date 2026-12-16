# Strada: Endless Garage for Windows

Use this portable ZIP on a Windows 10 or 11 **x64** PC. Right-click the ZIP, choose **Extract All**, open the extracted **Strada-Endless-Garage** folder and double-click **Strada.exe**. Keep the executable, `resources`, `locales` and the other files together. No installer, account, internet connection or separate browser is required to play. The game uses WebGL 2, so up-to-date accelerated graphics drivers are recommended.

Press **W/A/S/D** to drive and **Esc** for **Change car** or **Endless drive**. The app includes the BMW-inspired cars, the 24 km looping route and the original solo races. Private online multiplayer is not included. Saved settings are stored in the Windows user profile.

This unofficial preview embeds Electron and the locally bundled game, not a rewrite of the game engine. Windows may show a reputation prompt for an unfamiliar download. Only run copies you trust and verify the ZIP against the published SHA-256. Do not change sandbox settings to get the game to launch.

## Build from source

On Linux, macOS or Windows with WSL, install Node.js 22.22 or newer and Python 3.11 or newer. From the repository root:

```bash
npm ci
bash native/windows/package.sh
```

The script verifies the official Electron 45.7.0 Windows runtime against its pinned SHA-256, bundles the production web build, and writes the portable ZIP to `releases/` (or the first argument's directory). Use `STRADA_USE_DIST=1` to reuse a fresh `dist/`. For a cached official Electron ZIP, point `STRADA_ELECTRON_CACHE` at its containing folder. The wrapper is shared with the Linux app: it loads only the packaged game using its local custom protocol, blocks remote web requests, runs the renderer sandboxed and leaves Node integration disabled.

The packaging check confirms a Windows x64 PE executable and the bundled files. A successful package check is not a Windows launch test.
