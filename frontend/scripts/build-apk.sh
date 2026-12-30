#!/usr/bin/env bash
# Builds the Android app into frontend/dist/MoneyTracker-<version>.apk
# Needs Node 24, a JDK 21 and the Android SDK. See "Build the Android app" in the README.
set -euo pipefail
MOBILE="$(cd "$(dirname "${BASH_SOURCE[0]}")/../mobile" && pwd)"
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Android/Sdk}"
if [ -d "$HOME/Android/jdk-21" ]; then export JAVA_HOME="$HOME/Android/jdk-21"; fi

cd "$MOBILE"
npm run build:android
cd android
./gradlew --quiet assembleRelease

VERSION="$(node -p "require('../package.json').version")"
OUT="app/build/outputs/apk/release"
APK="$MOBILE/../dist/MoneyTracker-$VERSION.apk"
if [ ! -f "$OUT/app-release.apk" ]; then
  echo "Built without a signature, so it can't be installed: ~/MoneyTracker-signing is missing." >&2
  exit 1
fi
mkdir -p "$(dirname "$APK")"
cp "$OUT/app-release.apk" "$APK"
echo "Done: $(realpath "$APK")"
