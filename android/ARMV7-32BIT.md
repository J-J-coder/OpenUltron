# 32-bit ARM (armeabi-v7a) build

This is the original Ultron Android app built for 32-bit ARM devices. It uses the same
frontend, Android shell, voice/Pilot/command plugins, and PC-linking implementation as
the regular Android app; it is not a reduced rewrite.

## Build

Requirements:

- Node.js 22 and npm
- JDK 17
- Android SDK platform 37, build-tools 37.0.0 and NDK 27.2.12479018
- Rust stable with the `armv7-linux-androideabi` target

From the repository root:

```bash
rustup target add armv7-linux-androideabi
bash android/build-armv7.sh
```

The script builds the shared frontend, asks Tauri to compile the Android Rust shell for
`armv7`, and checks that the resulting APK contains `armeabi-v7a` native libraries and
no `arm64-v8a` libraries.

A GitHub Actions workflow also builds this variant. Run it from **Actions → Android
32-bit ARM build → Run workflow** or push a change to this branch.

## Important feature-compatibility check

An APK can be 32-bit and still contain an optional Android SDK that ships native
libraries only for 64-bit devices. In particular, Ultron's on-device Gemma integration
uses Google's LiteRT-LM Android dependency. The 32-bit build must be checked for the
required ARMv7 native runtime and then tested on a real 32-bit Android device before
claiming on-device Gemma support. If that upstream dependency does not provide ARMv7
binaries, that feature needs a genuine ARMv7-compatible runtime; it must not be silently
removed or represented as working.

Cloud AI, the shared Ultron frontend, PC pairing, and Android features implemented in
the app's own Kotlin/Rust code are separate from that runtime question.

## Device testing checklist

- Install and launch the APK on a 32-bit ARM Android device.
- Test microphone permission, speech recognition and speech output.
- Test camera and QR pairing.
- Test Pilot accessibility service, instant commands and routines.
- Pair to the PC and verify authenticated requests and shared chat history.
- Test each AI provider.
- Test on-device Gemma separately, including model download, inference and cleanup.
- Inspect `adb logcat` for `UnsatisfiedLinkError`, ABI and JNI failures.

A successful CI build proves compilation and APK packaging only. It does not replace
these runtime checks.
