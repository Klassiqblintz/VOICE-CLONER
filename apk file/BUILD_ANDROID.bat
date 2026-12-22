@echo off
echo === Klassiq Klones - Build APK ===
echo 1) Install Android Studio + SDK 34
echo 2) Set JAVA_HOME to JDK 21
echo 3) Building...
call npm run build
call npx cap sync android
call node scripts/bump-android-version.mjs
cd android
call gradlew assembleDebug --no-daemon
echo APK at android\app\build\outputs\apk\debug\app-debug.apk
copy /Y app\build\outputs\apk\debug\app-debug.apk "..\apk file\klassiq-klones-v0.1.0-debug.apk"
echo Done. Install on phone: adb install -r "..\apk file\klassiq-klones-v0.1.0-debug.apk"
pause
