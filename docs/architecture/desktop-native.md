# OpenBot Native

OpenBot Native is an experimental Rust desktop shell for the public OpenBot web client. It targets Windows and Linux and does not replace the Electron desktop app.

## Process model

The Tauri v2 process starts a loopback HTTP server on `127.0.0.1` and then opens one window at `http://127.0.0.1:<port>/app/`. The server uses `rust-embed` to serve the built assets of `apps/web/dist`. It sends `/api/browser/*` requests to `https://openbot.run` with a Rust cookie jar and fixed upstream `Origin` and `Referer` headers.

The webview keeps the existing browser Team API transport. Remote hosts use the same account sign-in, host directory, Signal, WebRTC, and relay paths as `openbot.run/app`.

## Boundaries

- App identifier: `app.openbot.native`.
- No access to `openbot.db`, Electron user data, the `openbot://` scheme, or Electron update feeds.
- The account session stays in the Rust process cookie jar. The webview does not get upstream account cookies.
- The preview loopback server has no token or origin guard. A production version must add one.
- The preview has no CSP, updater, or package signing.

## Build inputs

The shell embeds `apps/web/dist`. Run `bun run --cwd apps/auth-api build:web` before `cargo build`. The `apps/web/dist` folder is generated output and stays out of Git.
