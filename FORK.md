# KovaForge fork rules

The developer (McoreD) asked on 2026-12-04: Claude does the updates of this fork.

- Branch: `feat/linux-unified-daemon`. Merge upstream release tags. Do not rebase. Do not force-push.
- Update with `scripts/hosting/openbot-fork-update [vX.Y.Z]`. It merges, builds, deploys and pushes.
  It stops running agents.
- `openbot-fork-update.timer` (user unit, every 2 days at 04:30 on odd days of the month) runs the script.
- If the script fails, find the cause with `journalctl --user -u openbot-fork-update`. Correct it, then
  run the script again. Resolve merge conflicts so that the fork behaviour stays.
- Keep `publish: null` in `electron-builder.yml`. Never install a stock OpenBot build on this host.
- Keep `--ozone-platform=x11` in `scripts/hosting/openbot-user-daemon`.
- Update at least each 60 days (Team API support window).
- After an update, check: the daemon is active; no OpenBot window shows when the app is closed; the
  desktop app connects as a client.
- Push without a per-agent wrapper as McoreD over HTTPS.
