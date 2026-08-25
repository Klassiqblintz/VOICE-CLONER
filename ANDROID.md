# Android — Klassiq Klones

Wraps **https://www.webdeploy.click** via Capacitor. Web updates are instant (live URL). Native shell versions bump when you change icons/plugins.

## Quick start (Windows/Mac with Android Studio)
```bash
npm install
npx cap sync android
npx cap open android   # opens Android Studio → Run
```
No `next export` needed — `capacitor.config.ts` uses `server.url`.

## Versioning
`package.json.version` drives `versionName`/`versionCode`:
```bash
npm version patch   # 0.1.0 → 0.1.1
node scripts/bump-android-version.mjs
```

## Offline
* `public/sw.js` caches shell + `/offline.html` (registered in `layout.tsx`).
* `NativeInit` shows “You’re offline” banner via `@capacitor/network`.
* Native downloads via `@capacitor/filesystem` still require connectivity; otherwise cached web assets show.

## Native features wired
* **Camera** — `pickCameraPhoto()` in `src/lib/native.ts` (`@capacitor/camera`) — prompt for camera vs gallery.
* **Share / Save** — `shareFile()` / `saveToGallery()` (`@capacitor/share` + `@capacitor/filesystem`).
* **Push** — `initPush()` (`@capacitor/push-notifications`) — register + store token in `localStorage:push-token`.
* **Haptics, StatusBar, SplashScreen, Network, Browser** — initialized in `src/components/native-init.tsx`.

## Permissions
Added in `android/app/src/main/AndroidManifest.xml`: INTERNET, ACCESS_NETWORK_STATE, CAMERA, READ_MEDIA_*, POST_NOTIFICATIONS, VIBRATE.

## CI → APK/AAB
`.github/workflows/android.yml` builds on every `push:master`:
* `app-debug.apk` (sideload, unsigned) + `app-release.aab` (Play Store, unsigned)
* Add secrets `ANDROID_KEYSTORE_BASE64`, `KEYSTORE_PASSWORD`, `KEY_ALIAS`, `KEY_PASSWORD` to sign AAB for Play.

## Signing locally
```bash
keytool -genkeypair -v -keystore android/app/keystore.jks -alias klassiq -keyalg RSA -keysize 2048 -validity 10000
# then set env ANDROID_KEYSTORE_BASE64 etc., or gradle.properties signingConfigs
```

## Play Store (both as requested)
* **AAB** → Play Console → Production (closed test first).
* **APK (direct)** → attach `app-debug.apk` or signed `app-release.apk` to GitHub Releases — users sideload. Both track the same `versionCode`.

## Instant updates
Because `capacitor.config.ts.server.url` points to `webdeploy.click`, a `vercel --prod` deploy updates the app content immediately — no Play review needed. Only bump `versionCode` when you change native code (icons, plugins, permissions).

## Pitfalls
* Vercel env `NEXT_PUBLIC_*` is baked at `next build` — rebuild before `cap sync`.
* Cleartext HTTP blocked (`androidScheme:https`); allowNavigation lists Supabase/Fish/DreamFace.
* If Play rejects `CAPACITOR` scheme, keep `androidScheme:https` (as set).
