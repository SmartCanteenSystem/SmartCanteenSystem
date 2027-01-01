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

## Install the beta without Gradle

Download [SmartCanteen.apk](https://github.com/SmartCanteenSystem/SmartCanteenSystem/releases/download/android-v1.0.0-beta/SmartCanteen.apk) directly from the [Android beta release](https://github.com/SmartCanteenSystem/SmartCanteenSystem/releases/tag/android-v1.0.0-beta). No ZIP extraction is needed. Open the downloaded APK and follow Android's installer prompts; if required, temporarily allow installation only from the trusted download source and revoke that permission afterward. This is a debug testing build, not a stable production release.

### Troubleshooting

| Symptom | Check or action |
| --- | --- |
| APK cannot be installed | Verify the download completed and the device meets Android 6.0+ requirements. If Android reports a signature mismatch with an existing debug APK, do not overwrite or uninstall until any needed local data is accounted for. Future stable updates require consistent signing. |
| App opens a blank page | Open the Railway URL in the device browser, confirm connectivity, and update Android System WebView. Do not bypass TLS or certificate warnings. |
| Sign-in fails | Confirm that the same test account can sign in on the website, then report the Android version and WebView version; never share credentials or recovery codes. |
| Download link missing | Use the GitHub Releases page, not the temporary Actions ZIP artifact. |

For a downloaded APK, compare its SHA-256 digest with the checksum published alongside it on GitHub. 

- Linux: `sha256sum SmartCanteen.apk`
- Windows PowerShell: `Get-FileHash -Algorithm SHA256 SmartCanteen.apk`

## Acceptance checklist

- [x] Build successfully and record APK path.
- [ ] Install and launch on a named phone/emulator; record Android version.
- [ ] Verify that the Railway screen loads.
- [ ] Sign in using a test customer account; search for Misal and filter the menu.
- [ ] Confirm back navigation and retry after a temporary connectivity failure.
- [ ] Confirm no passwords, API keys, signing keys or local SDK paths were committed.

## Review evidence

- [Successful debug APK build](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/52892683145): APK generated; installation and login were reported successful by the contributor on a physical Android phone. Exact device/Android version and other flows were not recorded.
- [Beta release pipeline](https://github.com/SmartCanteenSystem/SmartCanteenSystem/actions/runs/52896242150): build, APK signature verification and publish jobs passed. The standalone APK and SHA-256 checksum were present on the release page. Installation of this separately rebuilt release asset still needs physical-device confirmation.
- Menu search, filters, back navigation and connectivity recovery remain pending. Record results separately for both the website and APK.

When reporting a bug, record the APK tag/build, Android and WebView versions, device model, network type, steps to reproduce, expected/actual result, and sanitized screenshot or error. Use test accounts and avoid real payments during acceptance checks. No Railway deployment or database change is required for this Android wrapper.
