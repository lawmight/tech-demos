# OTA Demo

Ask for a change, wait for CI, then install the new APK on the same Android phone. The phone does not need a cable after the first install.

This is the Android counterpart of an iOS ad hoc loop. Android accepts an install-over when the new APK uses the same application id and the same signing certificate.

## First install on Xiaomi / HyperOS

1. Open the install page or the APK URL in the phone browser.
2. Download `ota-demo.apk`.
3. When HyperOS asks, allow this browser to install unknown apps.
4. If the install is blocked, open **Settings > Apps > Manage apps**. Open the browser. Enable **Install unknown apps**.
5. If a later in-app update is blocked, open **OTA Demo** in the same list and enable **Install unknown apps**.
6. If HyperOS still refuses a sideload, turn on Developer options and disable **MIUI optimization**, then retry.

Stable URLs, once `main` has published a release:

- Install page: `https://github.com/lawmight/tech-demos/releases/download/android-ota/index.html`
- APK: `https://github.com/lawmight/tech-demos/releases/download/android-ota/ota-demo.apk`
- Manifest: `https://github.com/lawmight/tech-demos/releases/download/android-ota/version.json`

GitHub serves the HTML file as a download. The QR code is embedded in that file, so the downloaded page still shows it. You can also open the APK URL directly.

## How the loop works

1. A push to `main` that touches `apps/android-ota/**` starts `.github/workflows/android-ota.yml`.
2. CI builds a release APK signed with the repo secrets. `versionCode` is the workflow run number.
3. CI replaces the assets on the rolling `android-ota` GitHub Release, including `version.json`.
4. The installed app fetches `version.json` on launch and from **Check for updates**.
5. If the remote `versionCode` is higher, the app downloads the APK and opens the system installer. You tap **Install** once.

The four signing secrets are `ANDROID_OTA_KEYSTORE_BASE64`, `ANDROID_OTA_KEYSTORE_PASSWORD`, `ANDROID_OTA_KEY_ALIAS`, and `ANDROID_OTA_KEY_PASSWORD`. The keystore is not in this public repo. Pull request jobs do not receive those secrets. The signed `build` job runs on a push to `main` and on `workflow_dispatch`.

## Push to APK ready

The first PR CI run did not publish a signed APK. Pull request jobs do not sign, and the four signing secrets were missing.

From the green PR run [android-ota 52410484941](https://github.com/lawmight/tech-demos/actions/runs/52410484941):

- `test` finished in 1 minute 24 seconds.
- `emulator` finished in 3 minutes 29 seconds. That job built versionCode 1 and versionCode 2, then reached the system update prompt.
- The whole workflow finished in 5 minutes 6 seconds. `build` and `publish` were skipped on the pull request.

After the secrets exist, measure push-to-APK-ready as the `build` job plus the `publish` job on the first green `main` run. Gradle assemble is the limiter. Queue time sits outside that measurement.

## Local commands

From `apps/android-ota`:

```bash
bun install
bun run dev
bun run test
```

`bun run dev` serves the install page. `bun run test` runs the version compare tests.

A local release build needs the same four environment variables as CI, plus `ANDROID_OTA_KEYSTORE_PATH`.

## Phase 2

A later change can add a self-hosted JS or asset manifest, in the style of expo-updates, so a content-only change lands in seconds. Native code would still ship as a full APK through this loop.
