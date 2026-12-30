# Smart Canteen Android (v0.0.301 · Issue #70)

This debug Android APK opens the existing Railway application:
https://canteen-production-54d24374.up.railway.app/

The React client, Spring Boot API and PostgreSQL database remain deployed on Railway. The APK contains no database or credentials. It enables first-party cookies and DOM storage to support the existing sign-in flow, uses HTTPS only, rejects certificate errors, and opens external HTTPS links outside the WebView. External OAuth/payment flows, Web Push and offline ordering are outside this issue's acceptance scope.

## Build and install

Prerequisites: JDK 17+, Gradle 8.9, Android SDK Platform 35, Android SDK build tools and platform-tools (adb). Set ANDROID_HOME to your SDK directory or configure the local SDK in Android Studio. Open this android directory as a Gradle project in Android Studio or run these commands from the repository root:

```sh
gradle -p android assembleDebug
adb devices
adb install -r android/build/outputs/apk/debug/app-debug.apk
adb shell am start -n in.canteen.android/.MainActivity
```

The debug APK is at `android/build/outputs/apk/debug/app-debug.apk`. Only a debug signature is intended; do not distribute as a production release. Use an Android 6.0+ device or emulator with internet access and an updated Android System WebView.

## Acceptance checklist

- [ ] Build successfully and record APK path.
- [ ] Install and launch on a named phone/emulator; record Android version.
- [ ] Verify that the Railway screen loads.
- [ ] Sign in using a test customer account; search for Misal and filter the menu.
- [ ] Confirm back navigation and retry after a temporary connectivity failure.
- [ ] Confirm no passwords, API keys, signing keys or local SDK paths were committed.

## Review evidence

APK build, installation, sign-in and menu search are pending verification. Record actual results and device details in the review/PR; do not claim success until observed. No Railway deployment or database change is required.
