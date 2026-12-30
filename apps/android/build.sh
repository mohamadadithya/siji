#!/bin/sh
# Builds the Siji Host APK without Gradle: aapt2, javac, R8, zipalign and apksigner straight
# from the Android SDK. Needs JDK 17 and the Android SDK (platform and build-tools below).
# Output: apps/android/build/siji-host.apk, signed with the debug key. With --release:
# apps/android/build/siji-host-<version>.apk, signed with the release key (release-key.sh).
set -eu

# Raise both for every APK handed out: Android installs an update only over a lower or equal code.
versionCode=5
versionName=1.4

here=$(cd "$(dirname "$0")" && pwd)
root=$(cd "$here/../.." && pwd)
sdk=${ANDROID_HOME:-$HOME/Library/Android/sdk}
tools=$sdk/build-tools/37.0.0
platform=$sdk/platforms/android-37.1/android.jar
minSdk=26
targetSdk=37
build=$here/build
libs=$here/libs

# The release key is checked first, so a missing key fails before the build, not after it.
# Its password comes from SIJI_KEY_PASS (the release workflow) or else the macOS Keychain.
release=false
if [ "${1:-}" = "--release" ]; then
  release=true
  keystore=${SIJI_KEYSTORE:-$HOME/.android/siji-release.jks}
  if [ -z "${SIJI_KEY_PASS:-}" ]; then
    SIJI_KEY_PASS=$(security find-generic-password -s siji-release -w 2>/dev/null || true)
  fi
  if [ ! -f "$keystore" ] || [ -z "$SIJI_KEY_PASS" ]; then
    echo "No release key. Create it once with: sh apps/android/release-key.sh" >&2
    exit 1
  fi
  export SIJI_KEY_PASS
fi

# Pinned libraries from Maven Central, checked by SHA-256.
fetch() {
  name=$1 checksum=$2
  file=$libs/$name-2.3.1.jar
  if [ ! -f "$file" ]; then
    mkdir -p "$libs"
    curl -fsSL "https://repo1.maven.org/maven2/org/nanohttpd/$name/2.3.1/$name-2.3.1.jar" -o "$file.part"
    mv "$file.part" "$file"
  fi
  echo "$checksum  $file" | shasum -a 256 -c - >/dev/null
}
fetch nanohttpd de864c47818157141a24c9acb36df0c47d7bf15b7ff48c90610f3eb4e5df0e58
fetch nanohttpd-websocket 8f81a852052b62dee7bb85c232e367369c3ac25fbc59fb62151e56a31aa3bb8a
classpath=$libs/nanohttpd-2.3.1.jar:$libs/nanohttpd-websocket-2.3.1.jar

rm -rf "$build"
mkdir -p "$build/res/values" "$build/res/mipmap" "$build/assets" "$build/gen" "$build/classes" "$build/dex"

# The web app, the room rules bundle, the strings and the icon.
(cd "$root" && pnpm --filter @siji/web build >/dev/null && pnpm --filter @siji/lan bundle >/dev/null)
cp -R "$root/apps/web/dist" "$build/assets/web"
cp "$root/apps/lan/dist/room-host.js" "$build/assets/room-host.js"
# The APK carries its license and the notices NanoHTTPD (BSD-3-Clause) asks for.
cp "$root/LICENSE" "$root/THIRD_PARTY_NOTICES.md" "$build/assets/"
(cd "$root" && pnpm --filter @siji/lan exec tsx ../android/resources.ts "$build/res/values")
cp "$root/apps/web/public/apple-touch-icon.png" "$build/res/mipmap/ic_launcher.png"
cp -R "$here/res/." "$build/res/"

"$tools/aapt2" compile --dir "$build/res" -o "$build/res.zip"
"$tools/aapt2" link -I "$platform" --manifest "$here/AndroidManifest.xml" \
  --min-sdk-version $minSdk --target-sdk-version $targetSdk --version-code $versionCode --version-name $versionName \
  -A "$build/assets" --java "$build/gen" --proguard "$build/aapt-rules.pro" \
  -o "$build/unsigned.apk" "$build/res.zip"

javac -nowarn -Xlint:-options -source 8 -target 8 -encoding UTF-8 \
  -bootclasspath "$platform:$tools/core-lambda-stubs.jar" -classpath "$classpath" -d "$build/classes" \
  $(find "$here/src" "$build/gen" -name '*.java')
(cd "$build/classes" && jar cf "$build/classes.jar" .)

# R8 shrinks the app and NanoHTTPD to the code that is used.
java -cp "$tools/lib/d8.jar" com.android.tools.r8.R8 --release --min-api $minSdk \
  --lib "$platform" --pg-conf "$build/aapt-rules.pro" --pg-conf "$here/rules.pro" \
  --output "$build/dex" "$build/classes.jar" "$libs/nanohttpd-2.3.1.jar" "$libs/nanohttpd-websocket-2.3.1.jar"
(cd "$build/dex" && zip -q "$build/unsigned.apk" classes.dex)

"$tools/zipalign" -f -p 4 "$build/unsigned.apk" "$build/aligned.apk"

if $release; then
  apk=$build/siji-host-$versionName.apk
  "$tools/apksigner" sign --ks "$keystore" --ks-key-alias siji --ks-pass env:SIJI_KEY_PASS \
    --out "$apk" "$build/aligned.apk"
else
  # The debug key Android tools share, for development builds.
  apk=$build/siji-host.apk
  keystore=$HOME/.android/debug.keystore
  if [ ! -f "$keystore" ]; then
    mkdir -p "$HOME/.android"
    keytool -genkeypair -keystore "$keystore" -storepass android -keypass android \
      -alias androiddebugkey -dname "CN=Android Debug,O=Android,C=US" -keyalg RSA -validity 10000 >/dev/null
  fi
  "$tools/apksigner" sign --ks "$keystore" --ks-pass pass:android --out "$apk" "$build/aligned.apk"
fi
echo "$apk ($(wc -c <"$apk" | tr -d ' ') bytes)"
