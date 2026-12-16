#!/usr/bin/env bash
# Build the installable Android app from the locally built game distribution.
set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
ROOT="$(cd "$HERE/../.." && pwd)"
DIST="${STRADA_DIST:-$ROOT/dist}"
OUT="${1:-$ROOT/native/android/out/Strada-android-offline.apk}"
SDK="${ANDROID_SDK_ROOT:-${ANDROID_HOME:-$HOME/Android/Sdk}}"
BUILD_TOOLS="${ANDROID_BUILD_TOOLS:-$SDK/build-tools/35.0.1}"
ANDROID_JAR="${ANDROID_PLATFORM_JAR:-$SDK/platforms/android-35/android.jar}"
KEYSTORE="${STRADA_ANDROID_KEYSTORE:-$HOME/.android/debug.keystore}"
KEY_ALIAS="${STRADA_ANDROID_KEY_ALIAS:-androiddebugkey}"
STORE_PASS="${STRADA_ANDROID_STORE_PASS:-android}"
KEY_PASS="${STRADA_ANDROID_KEY_PASS:-android}"
export STRADA_SIGN_STORE_PASS="$STORE_PASS" STRADA_SIGN_KEY_PASS="$KEY_PASS"

test -f "$DIST/index.html" && test -d "$DIST/models" && test -d "$DIST/assets" || {
    echo 'Build the game first: npm ci && npm run build' >&2
    exit 1
}
test -f "$ANDROID_JAR" || { echo "Android API 35 SDK not found: $ANDROID_JAR" >&2; exit 1; }
for tool in aapt2 d8 zipalign apksigner; do
    test -x "$BUILD_TOOLS/$tool" || { echo "Missing Android build tool: $BUILD_TOOLS/$tool" >&2; exit 1; }
done
mkdir -p "$(dirname "$OUT")"
OUT="$(cd "$(dirname "$OUT")" && pwd)/$(basename "$OUT")"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

mkdir -p "$WORK/assets/strada" "$WORK/res/drawable-nodpi" "$WORK/classes" "$WORK/dex"
cp -R "$DIST"/. "$WORK/assets/strada/"
cp "$DIST/icons/strada-192.png" "$WORK/res/drawable-nodpi/strada.png"

"$BUILD_TOOLS/aapt2" compile --dir "$WORK/res" -o "$WORK/res.zip"
"$BUILD_TOOLS/aapt2" link -I "$ANDROID_JAR" --manifest "$HERE/AndroidManifest.xml" \
    -A "$WORK/assets" -R "$WORK/res.zip" -o "$WORK/unsigned.apk"

SOURCE="$HERE/src/com/stradaoffline/game/GameActivity.java"
if [[ -n "${ECJ_JAR:-}" ]]; then
    java -jar "$ECJ_JAR" -8 -proc:none -bootclasspath "$ANDROID_JAR" -d "$WORK/classes" "$SOURCE"
else
    javac -source 8 -target 8 -proc:none -bootclasspath "$ANDROID_JAR" -d "$WORK/classes" "$SOURCE"
fi
mapfile -d '' -t CLASSES < <(find "$WORK/classes" -name '*.class' -print0)
"$BUILD_TOOLS/d8" --min-api 26 --lib "$ANDROID_JAR" --output "$WORK/dex" "${CLASSES[@]}"
python3 - "$WORK/unsigned.apk" "$WORK/dex/classes.dex" <<'PY'
import sys
import zipfile
with zipfile.ZipFile(sys.argv[1], 'a', compression=zipfile.ZIP_DEFLATED) as apk:
    apk.write(sys.argv[2], 'classes.dex')
PY

if [[ ! -f "$KEYSTORE" ]]; then
    if [[ -n "${STRADA_ANDROID_KEY_ALIAS:-}" ]]; then
        echo 'The specified non-default signing key was not found.' >&2
        exit 1
    fi
    mkdir -p "$(dirname "$KEYSTORE")"
    keytool -genkeypair -keystore "$KEYSTORE" -storepass:env STRADA_SIGN_STORE_PASS \
        -alias "$KEY_ALIAS" -keypass:env STRADA_SIGN_KEY_PASS -keyalg RSA -keysize 2048 \
        -validity 10000 -dname 'CN=Android Debug,O=Android,C=US'
fi
"$BUILD_TOOLS/zipalign" -P 16 -f 4 "$WORK/unsigned.apk" "$WORK/aligned.apk"
"$BUILD_TOOLS/apksigner" sign --ks "$KEYSTORE" --ks-key-alias "$KEY_ALIAS" \
    --ks-pass env:STRADA_SIGN_STORE_PASS --key-pass env:STRADA_SIGN_KEY_PASS \
    --v4-signing-enabled false --out "$OUT" "$WORK/aligned.apk"
"$BUILD_TOOLS/apksigner" verify --verbose "$OUT"
"$BUILD_TOOLS/zipalign" -c -P 16 4 "$OUT"
echo "Android APK: $OUT"
