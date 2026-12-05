# OpenBot Windows ARM64

This fork adds an unsigned Windows ARM64 build for OpenBot 0.83.0.

## Output

- Installer: `dist/OpenBot-0.83.0-arm64.exe`
- Unpacked app: `dist/win-arm64-unpacked/OpenBot.exe`
- Installer SHA-256: see `dist/SHA256SUMS-arm64.txt`
- The installer is not signed.
- Automatic updates are disabled because the package has no `app-update.yml`.

## Build

```powershell
bun install --frozen-lockfile
bun run voice:prepare-runtime:arm64
bun scripts/install-cua-driver.ts win32 arm64
bun run build
bunx electron-builder --win nsis --arm64 --publish never
```

## Native parts

These parts are ARM64:

- Electron 45.3.4
- `@lydell/node-pty-win32-arm64`
- `@koromix/koffi-win32-arm64`
- `@indutny/simple-windows-notifications` ARM64 prebuild
- `sherpa-onnx-win-arm64` voice runtime
- `cua-driver` Windows ARM64

## Emulated parts

The managed Codex, Claude, OpenCode, Grok and Bun runtimes download their x64 builds. Windows 11 runs them under x64 emulation. System-installed CLIs can be native or x64.

## Limitations

- Remote desktop is not packaged for Windows ARM64. The app reports it as unavailable.
- Some optional tools download only x64 builds: Bitwarden CLI, 1Password CLI, Proton Pass CLI and yt-dlp. Windows 11 emulates them.
- The installer has no signature. Windows SmartScreen can warn.
- Uninstall an existing x64 OpenBot 0.83.0 before you install this build. Both use the same app identity.

## Verified

- The installer payload `OpenBot.exe` has PE machine `0xaa64`.
- `conpty.node`, `koffi.node`, the notifications prebuild, `sherpa-onnx.node` and `cua-driver.exe` have PE machine `0xaa64`.
- The unpacked app starts on Windows 11 ARM64, creates its database at schema 73 and starts the CUA driver.
- `node-pty` runs `cmd.exe` under Bun ARM64.
- Koffi, the notifications module and the sherpa voice addon load under Bun ARM64.
- The updater reports `unsupported` because the package has no update metadata.
