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

## Simulator

On a Mac, run `./native/ios/build-simulator.sh` (or add `--use-existing-dist`). It creates `native/ios/build/Strada-iOS-Simulator.zip`, which is for the iOS Simulator only. Simulator graphics performance does not establish real-device performance. Once booted, install the unzipped app using `xcrun simctl install booted StradaIOS.app`, then launch it from the Simulator home screen.

This unofficial edition of Strada is based on [Leonxlnx/Strada](https://github.com/Leonxlnx/Strada). The original license notices are bundled with the web files.
