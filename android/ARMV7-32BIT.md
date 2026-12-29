# 32-bit ARM (armeabi-v7a) build

This is the original Ultron Android app built for 32-bit ARM devices. It uses the shared
frontend and Android shell; it is not a reduced rewrite.

## Build

Requirements:

- Node.js 22 and npm
- JDK 17
- Android SDK platform 36, build-tools 36.0.0 and NDK 27.2.12479018
- Rust stable with the `armv7-linux-androideabi` target

From the repository root:

```bash
rustup target add armv7-linux-androideabi
bash android/build-armv7.sh
```

The script builds the shared frontend, asks Tauri to compile the Android Rust shell for
`armv7`, and checks that the resulting APK contains `armeabi-v7a` native libraries
and no `arm64-v8a` libraries.

## Feature compatibility

The ARMv7 APK can include the shared Ultron frontend, cloud AI integrations, and PC
linking code. However, the current LiteRT-LM Android dependency did not provide the
required `liblitertlm_jni.so` ARMv7 library in CI. Therefore **on-device Gemma is not
available in this 32-bit build** until a compatible ARMv7 runtime is integrated and
verified. The build script reports this as a warning rather than blocking creation of
the rest of the APK. This is a known feature gap, not a successful Gemma compatibility
test.

A successful CI build proves compilation and APK packaging only. It does not prove
that all Android features work on a real device.

## Device testing checklist

- Install and launch the APK on a 32-bit ARM Android device.
- Test microphone permission, speech recognition and speech output.
- Test camera and QR pairing.
- Test Pilot accessibility service, instant commands and routines.
- Pair to the PC and verify authenticated requests and shared chat history.
- Test each AI provider.
- Treat on-device Gemma as unavailable until its ARMv7 runtime is supplied.
- Inspect `adb logcat` for `UnsatisfiedLinkError`, ABI and JNI failures.
