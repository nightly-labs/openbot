# OpenBot Native

OpenBot Native is an experimental desktop shell for OpenBot. It uses Rust and Tauri v2. It loads the shared OpenBot web client from the repository and keeps the Electron app unchanged.

## Architecture

- `src-tauri`: Tauri v2 Rust shell. It opens one native window and starts a loopback HTTP server on a random `127.0.0.1` port.
- Embedded UI: `rust-embed` includes the built assets from `apps/web/dist` in the binary.
- Account proxy: the loopback server sends `/api/browser/*` requests to `https://openbot.run` with a Rust cookie jar. This keeps the account session same-origin for the web client.
- Host connections: the shared web client uses its existing Team API transport for remote and joined hosts.
- Isolation: the app uses the identifier `app.openbot.native`. It does not open `openbot.db`, claim `openbot://`, or change Electron data folders.

This is a thin-client preview. The OpenBot host runtime, provider CLIs, embedded browser, Computer Use, Remote Desktop, and voice engines stay in the existing OpenBot runtime.

## Build on Linux

```bash
bun install --frozen-lockfile
bun run --cwd apps/auth-api build:web
cd apps/desktop-native/src-tauri
cargo build --release
```

Run the E2E check from the repository root:

```bash
bun scripts/desktop-native-e2e.ts --binary apps/desktop-native/src-tauri/target/release/openbot-native
```

Package the app:

```bash
cd apps/desktop-native
bunx @tauri-apps/cli@2 build
```

## Environment variables

- `OPENBOT_NATIVE_PORT`: loopback port for the local server. The default `0` selects a free port.

## Verification status

- Linux x64, Hyprland native Wayland, Omarchy: window opens and shows the OpenBot sign-in screen.
- Account proxy: `/api/browser/v1/session` returns the expected `401 sign_in_required` response through the loopback server.
- Linux packaging: the Tauri bundle step produced `OpenBot Native_0.1.0_amd64.deb` and `OpenBot Native_0.1.0_amd64.AppImage`. The AppImage passed the E2E script with 9 of 9 checks.
- Full account sign-in, host connection, and model turn: not verified in this build because it needs an email sign-in code.
- Windows packaging: the fork workflow `Desktop Native Windows` run 49619198990 built `OpenBot Native_0.1.0_x64-setup.exe` (NSIS installer) and `openbot-native.exe` for x64.
- X11 with `GDK_BACKEND=x11` on XWayland: the window maps but the WebKitGTK surface is blank in the capture. Use native Wayland. This matches the WebKitGTK failure in issue #21609.

## Limits and security notes

- The loopback server has no authentication in this preview. Any local process that finds the random port can use the account proxy. A production release must add an origin or token guard.
- The webview has no Content Security Policy in this preview. A production release must add a restricted policy.
- The app does not include an updater or code signing. A production release must add separate signing keys and a separate update feed.
- The app bundles OpenBot assets under PolyForm Noncommercial 1.0.0. The package includes `LICENSE` and `NOTICE`.

## Contribution status

Issue #28014 tracks a Rust build for OpenBot. It did not have an `approved` label when this branch started. OpenBot contribution rules require an approved issue and a signed CLA before an external pull request can merge.
