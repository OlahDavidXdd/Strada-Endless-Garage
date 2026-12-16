# Strada Offline for Android

This is an installable Android app with a native Activity and a hardware-accelerated Android WebView hosting the bundled Strada game. It does not open a browser, use the public website or need an internet connection to launch or play. BMW models and Endless Drive work in solo mode; Private Drive is unavailable offline.

Requires Android 8 (API 26) or newer, an up-to-date Android System WebView (the same system component other apps use) and GPU/driver support for WebGL 2. The Android version alone does not guarantee WebGL 2 compatibility. Play with the onscreen touch controls. The app keeps settings in its own local storage.

## Install

Open the APK on an Android device and follow the system’s sideload prompt. If you have enabled USB debugging, you can instead run `adb install Strada-android-offline.apk`. This is not a Play Store build. APK updates require the same signing key as the previously installed build; removing an old build also clears its local game data.

## Rebuild

Install a JDK (17 or later), Python 3, Android SDK Platform 35 and Android SDK Build Tools 35.0.1 using Android Studio or the official command line SDK. From the repository root:

```sh
npm ci
npm run build
ANDROID_SDK_ROOT="$HOME/Android/Sdk" ./native/android/build.sh
```

By default, the script builds `native/android/out/Strada-android-offline.apk`. It can take an alternate output path as its argument. With a standalone Eclipse Java compiler instead of a JDK, provide `ECJ_JAR`. Provide `ANDROID_BUILD_TOOLS` and `ANDROID_PLATFORM_JAR` to override SDK paths. To reuse an existing signer, set `STRADA_ANDROID_KEYSTORE`, `STRADA_ANDROID_KEY_ALIAS`, `STRADA_ANDROID_STORE_PASS` and `STRADA_ANDROID_KEY_PASS`; otherwise it uses the usual Android debug key. Do not commit any signing keys.

The app uses a reserved HTTPS origin, intercepts it inside WebView and resolves every asset directly from the APK. The manifest declares Android’s normal INTERNET permission because WebView otherwise may block those HTTPS URLs before interception; the app only serves bundled assets, denies outside navigations, and applies an offline content policy. No runtime server is started.
