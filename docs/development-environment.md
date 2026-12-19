# Development environment

Fixes for problems of the local dev stack and of local probes. Read this before you report a
product bug from a dev run. The commands are in [README.md — Commands](../README.md#commands), and
the smoke test rules are in the [smoke skill](../.agents/skills/smoke/SKILL.md).

## The dev app does not start

- **The development Auth API did not become ready.** In a new worktree, wait for
  `bun run dev:bootstrap` to exit with status 0 before you run `bun run dev:test-client`.
  When setup creates the local state, it prints `Prepared local development state.` after it
  loads the local catalog. If the two commands ran at the same time, run the same test again
  after setup finishes. If the error occurs again, check the API startup time. The supervisor
  stops the stack before Electron starts if `/health/live` does not return HTTP success in
  30 seconds.
- **The CDP port accepts a connection but sends no reply, and Electron uses 0% CPU.** After an
  Electron upgrade, a macOS Keychain prompt for the new binary can block the main process. Run
  `ps -axo pid,etime,command | grep SecurityAgent`. If it started with the app, click "Always Allow".
  When nobody can click it, add `app.commandLine.appendSwitch("use-mock-keychain");` to the
  development branch of `src/main/index.ts` for the test only, and do not commit it. The saved account
  sessions then cannot be decrypted, so sign in again.
- **A Chromium switch has no effect.** `ELECTRON_CLI_ARGS` does not reach the dev app: the
  `electron-vite` CLI replaces it with the arguments after `--`, and `scripts/dev-services.ts`
  removes `ELECTRON_EXTRA_LAUNCH_ARGS`. Add a temporary switch in the main process code.
- **An Electron script never gets `ready`.** In an ESM main script, do not `await app.whenReady()`
  at the top level. Electron sends `ready` only after the entry module has loaded, so the await waits
  for itself. Use `app.whenReady().then(...)`.

## Profile and data

- **Server settings shows a 403 `remote_permission_denied` in a worktree.** `--shared` opens the
  shared `OpenBot Dev` profile, but the local D1 in `apps/auth-api/.wrangler/state/` belongs to each
  checkout, and a new worktree's D1 is empty. The profile's host then has no membership there. Use
  the default profile of the worktree.
- **localStorage values are lost after a restart.** First compare the renderer port: a new port is a
  new origin. Start with `OPENBOT_DEV_RENDERER_PORT=<old port>` to keep it. If the port is the same,
  read `Local Storage/leveldb/LOG` in the profile. `Corruption: checksum mismatch` shows a torn
  record: Chromium then drops the rest of that 32 KB block at each start, also the new writes. To
  continue with the profile, write one key of about 40 KB, wait for the flush, and remove the key.
  New records then go to the next block. Stop the app with `bun run dev:stop` so that it writes
  the pending values.
- **The disk is full.** Each worktree that ran `bun run dev` keeps the profiles
  `OpenBot Dev wt-<hash>` and `OpenBot Dev Test Client wt-<hash>` in the application data folder,
  and nothing removes them. `<hash>` is the SHA-256 of the worktree path
  (`developmentInstanceIdForWorktree` in `src/main/development-profile.ts`). A profile whose hash
  matches no worktree path and that no process has open is an orphan. These profiles free more
  space than removed worktrees, whose `node_modules` are clones. Ask the owner before you delete one.
- **The computer is slow and `kernel_task`, `fseventsd` or `mds` use much CPU.** Look at memory
  first: `sysctl vm.swapusage` and the compressor lines of `vm_stat`. A full swap makes
  `kernel_task` compress and swap all the time. Dev stacks that nobody uses keep 1 to 4 GB each:
  `bun run dev:status` lists them. Each dev service and Storybook has a guard process
  (`scripts/dev-automation/supervisor-guard.ts`) that stops its process group within about 7
  seconds after its supervisor dies, also after `SIGKILL`. A dev profile does not use the Chromium
  HTTP disk cache, because the renderer loads thousands of Vite modules and each cache write
  causes file events that `fseventsd` and Spotlight must process.

## Linux probes in Docker

The Linux E2E scripts (`scripts/linux-*-e2e.ts`) run only on Linux. On a Mac, run them in a Linux
container:

- Docker Desktop has no DRM device. GPU driver failures cannot occur there, and compositors that need
  a GPU, such as Hyprland or new KWin releases, do not start. Use Xvfb, `weston --backend=headless`
  (`--renderer=pixman` for screenshots), or headless sway. Test Hyprland on a Linux computer with a
  GPU.
- The Chromium SUID sandbox needs `--cap-add SYS_ADMIN --security-opt seccomp=unconfined
  --security-opt apparmor=unconfined`, or start Electron with `--no-sandbox`.
- On X11, a window made with `focusable: false` is override-redirect. It never takes keyboard input,
  and a later `setFocusable(true)` does not change that.
- Give each `docker run` a unique `--name`, so that an old stop timer does not stop the new container.
  Use `--tmpfs` for `/tmp` and the runtime folder: the shared Docker disk fills up. Do not prune
  images or build cache of other users.

## Native crash offsets on macOS

A crash report can show only `Electron Framework +<offset>`. To find the function, download
`electron-v<version>-darwin-arm64-symbols.zip` from the Electron release on GitHub. In
`breakpad_symbols/Electron Framework/<id>/Electron Framework.sym`, find the `FUNC` line whose range
contains the offset in hexadecimal. For frame 1 and higher, which are return addresses, look up the
offset minus 1. `partition_alloc::internal::OnNoMemoryInternal` there means that the process ran out
of memory, not a native bug.
