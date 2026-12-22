# Entekhab for Android

A small, hardened WebView shell for **https://entekhab.net** (package `net.entekhab.app`).
Users download it from [entekhab.net/app](https://entekhab.net/app/).

## Security model

- Only `https://entekhab.net` (and subdomains) loads inside the app. Every other link opens in the
  browser or in its own app (Telegram, YouTube, X…). `http://entekhab.net` is upgraded to HTTPS.
- `intent:`, `javascript:`, `file:`, `content:` and other schemes are refused at top level.
- No JavaScript bridge (`addJavascriptInterface` is never used).
- No file/content URL access, no geolocation, camera or microphone, no mixed content, no cleartext.
- TLS errors are never bypassed (`onReceivedSslError` is not overridden, so the load is cancelled).
- Remote debugging off, third-party cookies off, Safe Browsing on, backups off, tap-jacking filter on.
- Downloads (JSON backup, PNG/WebM exports) are saved with the system "Save as" dialog (Storage Access Framework).
- The phone guard (below) is off until the user turns it on. Its permissions: `QUERY_ALL_PACKAGES` (see the installed
  apps), `RECEIVE_BOOT_COMPLETED` (keep the 15-minute check after a restart), `POST_NOTIFICATIONS`, and file access
  (`READ_EXTERNAL_STORAGE` up to Android 12, "All files access" `MANAGE_EXTERNAL_STORAGE` from Android 11), each asked
  with an explanation in the reader's language.
- Deep links (`https://entekhab.net/…`) are App Links verified by `/.well-known/assetlinks.json`.
- In-app update notice: the site compares the app's `EntekhabApp/x.y.z` user-agent with `/app/app.json`.

## Build (no Gradle)

```bash
sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk
KEYSTORE=/secure/entekhab-release.p12 KS_PASS='…' ./build.sh
```

The signing key is **not** in this repository and must never be committed: Android only installs
an update that is signed with the same key. After a build, copy the APK to `app/` and update
`app/app.json` (`version`, `versionCode`, `file`, `size`, `sha256`).

Sources are kept flat (one folder): `res.<folder>.<file>` is copied to `res/<folder>/<file>` at build time.
`RenderProcessGoneDetail.java` is a compile-time stub for an API 26 class; it is never packaged.

## Phone guard (antivirus) — version 1.1.0

Author: Omid Dabbaghchi Mokri. `GuardJob.java` runs every 15 minutes through JobScheduler, also when the app is closed
and after a restart: it fingerprints (SHA-256) every user-installed app that is new or updated and, once a day while
the battery is not low, files of risky types in shared storage (installers, programs, scripts, office files with
macros, PDFs and archives; unchanged files are skipped). Only the fingerprints are sent to entekhab's checker
(`server/guard/guard.mjs`, `POST /guard/hashes`), which answers from MalwareBazaar's public list and VirusTotal within
VirusTotal's free limits; apps and files never leave the phone. A local hint marks apps installed outside a store that
can read the screen (accessibility), draw over other apps and read text messages. Anything harmful raises one
notification; `GuardActivity.java` lists it with Uninstall / Delete buttons. Opened in the app from
`https://entekhab.net/app/guard/`.

Test on emulators (Android 7 and 13, EICAR test file, a clean file, an app from outside a store):
`.github/workflows/android-guard-test.yml` with `guard-test.sh`.

## Licence

GNU GPL v3 or later, with the author attribution kept as an additional term: see [LICENSE](LICENSE).
