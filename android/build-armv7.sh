#!/usr/bin/env bash
# Build the original Ultron Android app for 32-bit ARM (armeabi-v7a).
# Run from any directory; requires Node/npm, JDK 17, Android SDK/NDK and Rust.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

echo "==> Installing frontend dependencies"
npm --prefix frontend ci

echo "==> Building the shared Ultron frontend"
npm --prefix frontend run build:tauri

echo "==> Building the Android app for 32-bit ARM"
cd "$ROOT/android"
../frontend/node_modules/.bin/tauri android build --apk --debug --target armv7 --split-per-abi

APK="$(find "$ROOT/android/src-tauri/gen/android/app/build/outputs/apk" -type f -name '*.apk' -print | head -n 1)"
if [[ -z "$APK" ]]; then
  echo "ERROR: Tauri completed without producing an APK." >&2
  exit 1
fi

echo "==> Verifying the APK contains 32-bit ARM native libraries"
if ! unzip -Z1 "$APK" | grep -q '^lib/armeabi-v7a/.*\.so$'; then
  echo "ERROR: APK does not contain armeabi-v7a native libraries." >&2
  exit 1
fi
if unzip -Z1 "$APK" | grep -q '^lib/arm64-v8a/'; then
  echo "ERROR: This build was expected to be 32-bit-only, but contains arm64 libraries." >&2
  exit 1
fi

# LiteRT-LM currently does not supply the required ARMv7 JNI library in this
# dependency configuration. Keep the rest of the app buildable and downloadable;
# the on-device Gemma feature must be treated as unavailable until that runtime
# is supplied and verified for armeabi-v7a.
if unzip -Z1 "$APK" | grep -Fqx 'lib/armeabi-v7a/liblitertlm_jni.so'; then
  echo "On-device Gemma ARMv7 JNI runtime: present"
else
  echo "WARNING: LiteRT-LM ARMv7 JNI runtime is absent; on-device Gemma is unavailable in this build."
fi

echo
echo "32-bit ARM APK: $APK"
echo "NOTE: This verifies compilation and ABI packaging, not runtime compatibility of every optional native SDK."
