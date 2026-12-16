# Strada: Endless Garage for iPhone and iPad

This is an iOS app target wrapping the same WebGL game in a full-screen native WKWebView. It runs in landscape, uses the existing touch controls, and includes the game, garage, tracks, sound and route textures in the app bundle. It does not need Wi-Fi, cellular, a sign-in or a browser tab. Private online drives are unavailable in this edition.

The built files are served to WebKit from an HTTP origin on the device's loopback interface only (`127.0.0.1`), so the bundled game's modules, asset requests and workers use ordinary same-origin browser APIs. No LAN port or external server is required. The origin usually retains the same port between launches so WebKit can reopen saved settings. iOS game quality and memory usage depend on the device and graphics settings.

## Run on your own iPhone or iPad

Requirements: a Mac with Xcode 16 or newer, a device running iOS/iPadOS 17 or newer, and Node.js 22.22 or newer to prepare the web assets. If `StradaIOS/Web/index.html` is already present in an extracted release project, skip the preparation command.

1. From the repository root, run `./native/ios/prepare.sh`. With a fresh existing `dist/`, use `./native/ios/prepare.sh --use-existing-dist` instead.
2. Open `native/ios/StradaIOS.xcodeproj` and select the **StradaIOS** scheme and your connected iPhone/iPad.
3. In the target's **Signing & Capabilities** tab, enable **Automatically manage signing** and pick your Apple development team. Use a unique bundle identifier if Xcode asks for one. Enable **Developer Mode** on the device if prompted, then **Run**.
4. To check offline play, close the app, switch on Airplane Mode, and reopen it. Start a drive using the on-screen controls; check the garage, **Pause → Endless drive**, and audio after a touch.

A personal development build is not a distributable IPA. For TestFlight or an App Store build, a publisher with suitable Apple Developer Program credentials and a registered bundle identifier must archive and distribute the app in Xcode. A random unsigned IPA from GitHub cannot be installed on a standard iPhone.

## Packaging for a release

Run `./native/ios/package-project.sh --use-existing-dist` after the final web build to generate `native/ios/build/Strada-iOS-Xcode-Project.zip`. It includes the source project and its complete Web resource folder, so on a Mac with Xcode the ZIP recipient does not need to rebuild the browser game or download assets. The ZIP does not contain a signed app.

## Compile an unsigned IPA with xtool

Use [official xtool 1.24.0](https://github.com/xtool-org/xtool/releases/tag/1.24.0). On Linux or WSL, install the [Swift 6.4 Linux toolchain](https://swift.org/install/linux/) and obtain Xcode 27.1 from [Apple Developer Downloads](https://developer.apple.com/download/all/?q=Xcode). Apple requires sign-in and license acceptance to download the SDK. Then install its SDK with `xtool sdk install --slim /path/to/Xcode.xip`, or set `XCODE_XIP` when running the build script. On macOS, select an installed Xcode 27.1 and use its built-in SDK; no separate SDK installation is needed.

From the repo root, run `./native/ios/build-unsigned-ipa.sh` (or add `--use-existing-dist` after building the web assets). From the unpacked Xcode Project ZIP, use `./build-unsigned-ipa.sh --use-staged-web`. If xtool isn't in PATH, set `XTOOL` to an absolute executable path, such as the Linux AppImage or `xtool.app/Contents/MacOS/xtool` on macOS. The output is `build/Strada-iOS-Unsigned.ipa` inside the iOS project.

No Apple sign-in, USB-connected device, or provisioning profile is needed to compile and package an **unsigned** IPA after an authorized SDK has been installed. The build script does not invoke `xtool setup`, `xtool auth`, or `--sign`. The output is not installable on a standard iPhone/iPad until it is signed with valid device provisioning or distributed through Apple's supported channels. Build on a public GitHub fork with **Actions → Build unsigned iOS IPA → Run workflow** once the workflow is on the default branch; it uses the SDK built into the GitHub-hosted Xcode runner and produces only a downloadable workflow artifact.

## Simulator

On a Mac, run `./native/ios/build-simulator.sh` (or add `--use-existing-dist`). It creates `native/ios/build/Strada-iOS-Simulator.zip`, which is for the iOS Simulator only. Simulator graphics performance does not establish real-device performance. Once booted, install the unzipped app using `xcrun simctl install booted StradaIOS.app`, then launch it from the Simulator home screen.

This unofficial edition of Strada is based on [Leonxlnx/Strada](https://github.com/Leonxlnx/Strada). The original license notices are bundled with the web files.
