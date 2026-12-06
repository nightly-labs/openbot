# OpenBot — local-only fork

This fork runs fully locally. No OpenBot account, sign-in, or hosted service is
needed for agents, memory, skills, routines, chats, files, or the browser.

## What changed

- `src/main/account-service-access.ts`: local-only mode is on by default
  (`OPENBOT_LOCAL_ONLY=0` opts out for development against a local account API).
- `src/main/central-auth-manager.ts`: initialization reports a synthetic
  "Local user" account instead of querying `api.openbot.run`; all authorized
  account requests fail locally without making a network call.
- `src/renderer/src/features/account/account-context.tsx`: the renderer starts
  with the local account, so no sign-in screen blocks the workspace.
- `src/main/application-services.ts` and `src/renderer/src/analytics.ts`:
  analytics and error reporting are disabled; no OpenPanel events are sent.

Local data is unchanged: agents, conversations, memories, skills and routines
remain in `openbot.db` under the Electron user-data directory.

## Launching this fork

Use `./launch-local-only.sh` from this directory. It starts the fork's own
Electron binary with `out/main/start.js` and an isolated user-data directory
(`.local-only-user-data`), so it never touches the packaged app or its profile.
To use a backed-up copy of an existing profile instead:

```bash
OPENBOT_USER_DATA_DIR=/path/to/copied/profile ./launch-local-only.sh
```

Do not point it at the running app's user-data directory while that app is
open. No system files are changed.

## What still needs the network

- The AI model provider you choose (Codex, Claude, Grok, OpenCode, etc.) and
  its own sign-in or API key. This is a provider credential, not an OpenBot
  account. Local-only providers such as Ollama / LM Studio need no account.
- Visited web pages and MCP plugins that connect to their own services.
- Marketplace listings, remote/hosted servers, mobile connect, credits,
  publishing and multi-device sync are disabled; they are hosted features.

## Telemetry inventory and default state

Non-essential telemetry is OFF by default. It is enabled only by explicit
opt-in with `OPENBOT_TELEMETRY_OPT_IN=1`; no preference starts pre-enabled.
This aligns with GDPR data-protection-by-default and ePrivacy consent
expectations for EU users. Strictly necessary local storage is unaffected.

| Path | File | Default in this fork |
|---|---|---|
| Desktop host analytics (OpenPanel `analytics.openbot.run`) | `src/main/application-services.ts`, `src/main/analytics.ts` | Off unless explicit opt-in |
| Renderer analytics and error reports | `src/renderer/src/analytics.ts` | Off unless explicit opt-in |
| Account-activity reporter | `src/main/account-activity-reporter.ts`, wired in `application-services.ts` | Off; follows the same preference |
| Analytics preference file | `src/main/analytics-preference-store.ts` | `false` until consent is saved |
| Error-report queue (OpenPanel transport) | `src/main/application-services.ts` | Off (part of `analyticsEnabled`) |
| Install id / inventory files | `src/main/analytics-install-id.ts`, `analytics-inventory.ts` | Not created while telemetry is off |

The hosted account APIs themselves are disabled in local-only mode, so no
account activity, device pairing, hosted server or sync data leaves the machine.

## Verification

- `bun run typecheck:node` — passed
- `bun run typecheck:renderer` — passed
- `bun run build` — passed
- `bun run test:desktop -- src/preload/app-decoding.test.ts` — 154 passed
- `bun run test:backend` — 1659 passed, 1 pre-existing upstream failure in
  `agent-database-version.test.ts` (reproduced on pristine HEAD; unrelated to
  this fork)
