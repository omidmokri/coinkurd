# Entekhab for Android

A small, hardened WebView shell for **https://entekhab.net** (package `net.entekhab.app`).
Users download it from [entekhab.net/app](https://entekhab.net/app/).

## Security model

- Only `https://entekhab.net` (and subdomains) loads inside the app. Every other link opens in the
  browser or in its own app (Telegram, YouTube, X…). `http://entekhab.net` is upgraded to HTTPS.
- `intent:`, `javascript:`, `file:`, `content:` and other schemes are refused at top level.
- No JavaScript bridge (`addJavascriptInterface` is never used).
- No file/content URL access, no geolocation or camera, no mixed content, no cleartext. The microphone only on `/chat/` and
  `/board/` (1.6.0), after Android asked the person.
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

## Files, links and the microphone — version 1.6.0

Author: Omid Dabbaghchi Mokri.
* **A download link of our own site goes to the phone's browser by name** (`openExternal`, `browser()`). The app owns the
  entekhab.net links (App Links), so without a named browser Android handed the link straight back to the app, over and over:
  the update button did nothing in any version up to 1.5.0. For those versions the page fetches the newer app and saves it
  with the app's own «Save as» window (`OLD` in `assets/chrome.js`). **Keep that part as long as 1.5.0 is in use, and never point a
  download inside the app at an address the app claims without naming the browser.**
* **Files a page makes** (CSV, backup, picture, calendar) are kept in the page for a moment (`HOOK`, `__ekb`): the site's
  security policy refuses `fetch('blob:…')`, so 1.5.0 could not save them. `OLD` in `assets/chrome.js` cures that too.
* **Choosing files**: real types and several at once (`chooser`, `picked`); an ending Android does not know opens all files.
* `webcal:` links open the calendar; a saved `.ics` file is offered to it.
* **Microphone** (`voicePage`, `onPermissionRequest`): the chat's voice messages and the voice of a class on the board.

Test: `.github/workflows/android-files-test.yml` (branch `check-files…`, or by hand), Android 11 and 14, the published app and
the one in the branch, on the real site with this copy's `assets/chrome.js`; and `android-update-link-test.yml` with the published app alone.

## Passkeys — version 1.5.0

Author: Omid Dabbaghchi Mokri. `WebauthnSwitch.java` turns on the WebView's own passkeys (WebAuthn "for app" mode, Android 9
and later with a recent WebView). When they are on, the user agent ends with `EntekhabPasskey/1` and the account page shows
the passkey button; otherwise everything stays as before. Three things have to agree, or Android or the account service
refuses: the APK's signing certificate, `get_login_creds` in `/.well-known/assetlinks.json`, and the app's origin
(`android:apk-key-hash:…`, the base64url SHA-256 of that certificate) in `EXTRA_ORIGINS` of `cloudflare/account`.
Test (emulator, throwaway key, stand-in account service): `.github/workflows/android-signin-test.yml`.

## Licence

GNU GPL v3 or later, with the author attribution kept as an additional term: see [LICENSE](LICENSE).

## Nearby chat over Bluetooth (no internet) — Omid Dabbaghchi Mokri

Off until the person presses «روشن کردن چت بلوتوثی» in the chat. Then the app keeps a small foreground service that is
at once **seen** (advertises one Bluetooth LE service and runs a GATT server) and **looking** (scans for that service
and connects to the phones and laptops it sees). Every device passes what it hears to its other neighbours (up to 7
steps) and keeps it for 6 hours for devices that come near later, so a message crosses people who are never in range
of each other at the same time. The Windows app speaks the same protocol, frame for frame.

* What travels: the chat's own signed events, exactly as the site sends them to its relays. Private messages, groups,
  photos, files and voice stay end-to-end encrypted; a phone in the middle cannot read or change them
  (`MeshEvent.java` checks every event's id against its content before keeping or passing it on; the page checks the
  signature before showing it).
* One device with internet nearby carries what it hears to the relays and live relay messages to the devices around
  (except the «نزدیک من» channel, which never leaves the room).
* The signed copy of the site (pages, scripts, today's prices) also goes from phone to phone (`MeshUpdate.java`), only
  when no message is waiting: a person's own messages always go first. A copy is taken only when its signature
  matches the site's update key and every file matches its SHA-256.
* The page and the app talk through one `WebMessagePort` given only to `https://entekhab.net`; there is still no
  `addJavascriptInterface`.
* Permissions: Android 12+ «Nearby devices» (`BLUETOOTH_SCAN` with `neverForLocation`, `BLUETOOTH_ADVERTISE`,
  `BLUETOOTH_CONNECT`); Android 6–11 need Location for Bluetooth scanning (the position is never used or sent).

Files: `MeshCore.java` (protocol), `MeshEvent.java` (event check), `MeshService.java` (Bluetooth), `MeshUpdate.java`
(site copy). Tests: `MeshCoreTest.java`, `MeshEventTest.java`, `MeshUpdateTest.java`, the workflow
`android-mesh-test.yml` (two emulators talking over the emulator's virtual Bluetooth).
