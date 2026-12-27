# Entekhab for Windows (64-bit)

A small, hardened window on **https://entekhab.net** for Windows 10 (1903+) and 11, 64-bit.
Users download it from [entekhab.net/app](https://entekhab.net/app/#windows).

- **Engine:** Microsoft Edge WebView2 (built into Windows 11; installed on Windows 10 with Edge). The app is
  .NET Framework 4.8, which Windows already has — so the whole download is about 1 MB.
- **Only entekhab.net** opens inside the window (HTTPS only); Telegram, YouTube, X and every other link open in the
  person's own browser or app. No JavaScript bridge into Windows, no developer tools, no camera and no
  location; the microphone only on `/chat/` and `/board/` (a voice message, a recorded class) after the app asked, until it is closed (1.4.0). Site data stays in `%LOCALAPPDATA%\Entekhab` and survives updates.
- **Tray:** the live bitcoin price in the tray icon's tooltip; Open, Home, Reload, Check for updates, Exit — in the
  language chosen on the site (Kurdish, Persian, Arabic or English).
- **Updates:** the app reads `/app/windows.json` and shows a notification when a newer installer is published.
- **Installer:** NSIS, Persian / Arabic / English, per-user (no administrator prompt), Start-menu and desktop
  shortcuts, uninstaller in "Apps & features" (it asks before deleting the site data).

## Build, test, publish

Everything runs in `.github/workflows/windows-app.yml` on a Windows runner whenever `windows/` changes:
build and installer → four machines at once: `Entekhab.exe --selftest out.png` (loads the site, checks that outside links leave the window and that a
foreign page is refused, saves a picture and a JSON report), the security window, the same as an ordinary user, and a silent install → the installed app's
self-test → a desktop screenshot → a second launch must not open a second app → silent uninstall must leave nothing
→ the installer is committed to `app/windows/` with `app/windows.json` (version, size, SHA-256). Pictures of every
run are on the `ci-windows` branch. To release a new version, raise `<Version>` in `Entekhab.csproj` and
`Program.Version` together.

The installer is not code-signed (a certificate costs money and needs a company identity), so Windows SmartScreen
asks once: "More info" → "Run anyway". The SHA-256 on the download page lets anyone check the file.

## Security window (1.3.0)

Author: Omid Dabbaghchi Mokri. Tray menu → "Computer security", the start-menu entry "Entekhab Security", or the button on
[/app/security/](https://entekhab.net/app/security/) and /safety/ (`SecurityForm.cs`, `Security.cs`, `SecRead.cs`, `SecLog.cs`, `security/`).
The app is **not an antivirus** and says so: it shows what Windows' own protection says and asks that protection to act.

| Section | Reads | May change (each one after a question, and Windows' consent window where it needs the administrator) |
|---|---|---|
| Overview | antivirus, virus lists, threats, firewall, UAC, SmartScreen, updates, hosts file, proxy, remote desktop, BitLocker, Secure Boot, Wi-Fi → a score; no score when the antivirus or the firewall could not be read | nothing, only opens Windows' settings |
| Antivirus | Microsoft Defender's state, or the other antivirus that is on; the threats Defender met | starts Defender's scans and list updates |
| Firewall | on/off per kind of network, programs other computers may reach | turns the Windows Firewall **on** (never off); cuts a program's internet with two rules named `Entekhab block: …` |
| Startup | Run keys, start-up folders, scheduled jobs | the same on/off switch as Task Manager's |
| Connections | open ports, live connections, the lock of the Wi-Fi | cuts a program's internet |
| Files and links | signature, Defender's look at one file, SHA-256 fingerprints against the site's checker (VirusTotal) | nothing; only fingerprints leave the computer |
| Changes | `%LOCALAPPDATA%\Entekhab\security-log.json` | takes one change back, asked and checked like a new one |

Rules of the code: nothing is deleted by the app; what Windows does not say is shown as "could not be read", never as fine; the page is
packed in the program, reaches no address and can only name things the window itself listed; a consent window is not raised while
`HKCU\Software\Classes\exefile` is bent; `--fwtest` and `--sectest` run only where the caller already is administrator.
Limit: a per-user program folder can be changed by malware that already runs as the same person.

CI: `--fwtest` (a copy of curl.exe loses and regains its internet) and `--sectest` (the real window, its real buttons, Defender with the
EICAR test file, the firewall, the start-up list, a rewritten log, a page gone bad), as administrator and as an ordinary user.

## Nearby chat over Bluetooth (no internet) — Omid Dabbaghchi Mokri

The same network as the Android app (`Mesh.cs`, `MeshCore.cs`, `MeshEvent.cs`, `MeshUpdate.cs`; frames byte for byte
the same, proven by `windows/meshtest` against `tests/data/mesh-frames.txt` written by the Android code). Off until the
person turns it on in the chat. Uses Windows' own Bluetooth LE (WinRT) from .NET Framework 4.8:

* the laptop always **looks** (scans and connects to phones and laptops running the app);
* it is also **seen** (a GATT server that advertises) when its Bluetooth adapter and driver can act as a peripheral
  (`BluetoothAdapter.IsPeripheralRoleSupported`; most Intel and Realtek adapters on Windows 10 2004+ and 11 can).
  A laptop that can only look still joins the network, because phones advertise.
* runs while the app is open (also minimised to the tray); a private message for you while the window is in the
  background shows one tray notice.
* The page talks to the app only through `chrome.webview` and only from `https://entekhab.net`.

CI cannot test real Bluetooth on a cloud Windows machine (it has no radio): `--meshtest` checks the page-to-app bridge
in the real window and that the app answers «no Bluetooth here» without failing.
