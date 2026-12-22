# APK — Klassiq Klones

**Live wrapper**: `capacitor.config.ts` points to `https://www.webdeploy.click`. Web updates are instant.

## Install on Android (no Play Store)
1. On phone: Settings → Security → Allow “Install unknown apps” for your browser/file manager.
2. Copy `klassiq-klones-v0.1.0-debug.apk` from this folder to phone, tap to install.
3. Or via ADB: `adb install -r klassiq-klones-v0.1.0-debug.apk`

> The debug APK in this folder is updated on every `push:master` via GitHub Actions (see `.github/workflows/android.yml`). If you don’t see a fresh APK, run `BUILD_ANDROID.bat` locally.

## Build locally (Windows)
1. Install **Android Studio** + SDK 34, **JDK 21** (Temurin).
2. Set `JAVA_HOME=C:\Program Files\Eclipse Adoptium\jdk-21.x`
3. Double-click `BUILD_ANDROID.bat` in this folder.
4. Output: `android/app/build/outputs/apk/debug/app-debug.apk` → auto-copied here.

## Build signed AAB for Play Store
```bat
keytool -genkeypair -keystore android/app/keystore.jks -alias klassiq -keyalg RSA -validity 10000
set ANDROID_KEYSTORE_BASE64=<base64 of keystore.jks>
set KEYSTORE_PASSWORD=... & set KEY_ALIAS=klassiq & set KEY_PASSWORD=...
cd android && gradlew bundleRelease
```
AAB: `android/app/build/outputs/bundle/release/app-release.aab` → upload to Play Console.

## Wired native features
- **Camera** (`src/lib/native.ts:pickCameraPhoto`) — Lip Sync → Photo Avatar: “Camera” button opens native prompt (camera vs gallery), returns `File` directly to `handleImageFiles`.
- **Share** — Result video: Download + Share (`@capacitor/share`, falls back to `navigator.share`).
- **Offline** — `public/sw.js` + `offline.html` + `NativeInit` network banner.
- **Push** — `initPush()` stores token in `localStorage:push-token` (enable at `api.newportai.com` → Callback if needed).
- **Haptics** on capture/share.

On web, Camera/Share gracefully fall back to file picker / `window.open`.

## Versioning
`package.json.version` → `android/app/build.gradle` via `scripts/bump-android-version.mjs`. Bump with `npm version patch`.
