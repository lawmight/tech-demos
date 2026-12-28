# Android OTA demo

## Goal

Ship a tiny Android app that rebuilds in CI and installs over itself on a phone from a stable public URL, so a change is visible on the device minutes after a push.

## MVP scope

- Native Kotlin app showing versionName, versionCode, build time, and commit SHA.
- GitHub Actions builds a release-signed APK, auto-increments versionCode, and publishes the APK plus `version.json` to a rolling GitHub Release.
- On launch and on **Check for updates**, the app fetches `version.json`. A higher versionCode downloads the APK and opens the system installer.
- One static install page with the APK link and a QR code.
- README for Xiaomi/HyperOS first install and the measured push-to-APK time.

## Non-goals

- JS or asset hot updates (phase 2).
- Play Store, Firebase App Distribution, EAS, or any paid service.
- Other apps in this monorepo.

## Stack

Native Kotlin and Gradle. No Expo, no JS bundle, no Metro. That is the fastest CI path for a one-screen APK.

Signing reads a GitHub Actions secret. The repo is public, so the keystore is not committed.

`bun install && bun run dev` serves the install page. `bun run test` runs the version-compare unit tests.

## Done when

- Unit tests fail if newer/older detection is flipped.
- CI produces a release-signed APK whose cert SHA-256 matches across two builds.
- An emulator installs build N, sees build N+1, and reaches the system install prompt.
- The README states the measured push-to-APK-ready time.
