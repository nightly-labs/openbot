# Pre-PR Change Review Report (`v0.83.0` → Unified Self-Hosted LAN & Model Router)

- **Upstream Repository**: `https://github.com/nightly-labs/openbot`
- **Compared Base Tag / Commit**: `v0.83.0` (`f11c0f1d...`)
- **Reviewed Head Commit**: `0c0535da` (`v0.83.0-unified-router`)
- **Total Files Changed**: **128** (**62 Modified `M`**, **66 Added `A`**)
- **Live Secret Scan (`JEV_API_KEY`, `ZAI_API_KEY`, `GITHUB_TOKEN`)**: **0 matches** (`secretScanHits: []`)
- **Validation Gates Passed**:
  - `bun run typecheck:node` — **PASS**
  - `bun run typecheck:renderer` — **PASS**
  - `bun --cwd apps/auth-api run typecheck` — **PASS**
  - `bun test src/backend/jevonian-service.test.ts src/main/backend-connection.test.ts src/renderer/src/features/provider-updates/provider-connect-route.test.ts` — **PASS (8/8)**
  - `docker compose config --quiet` across `docker-compose.local.yml`, `docker-compose.lan.yml`, and `docker-compose.jevonian.yml` — **PASS (3/3)**

---

## 1. Pre-PR Audit Findings & Portability Fixes Applied

During the side-by-side comparison of `files/` against `upstream-originals/`, five critical reproducibility and security adjustments were identified and applied before creating the repository and Pull Request:

1. **Credential Sanitization & `.env.example` Template**:
   - Removed all seeded/live API keys (`JEV_API_KEY`, `ZAI_API_KEY`) from `src/backend/jevonian-service.ts`, `docker/jevonian-router/server.mjs`, `docker/jevonian-config/credentials.json` (`{}`), and `docker-compose.jevonian.yml`.
   - Added `.env.example` documenting `OPENBOT_LAN_IP`, `JEV_API_KEY`, `TYPESAFE_API_KEY`, `ZAI_API_KEY`, and `OPENBOT_OPENCODE_PATH` while keeping `.env` gitignored.
2. **`.gitignore` Un-ignore Rules for Required Docker Assets**:
   - Upstream `.gitignore` contained broad rules (`*.local`, `index-*.css`, `dist/`) that previously excluded three files required to build Docker containers from a clean clone on a new PC:
     - `!docker/Caddyfile.local` (mounted by `docker-compose.local.yml`)
     - `!docker/jevonian-router/public/assets/*.css` (Jevonian `:8787` web dashboard stylesheet)
     - `!docker/jevonian-router/vendor/@typesafe-ai/sdk/dist/**` (vendored ESM runtime imported by `server.mjs`)
3. **Order-Independent Standalone Docker Builds**:
   - Updated `docker/jevonian.Dockerfile` to build directly `FROM node:24-bookworm-slim` (instead of assuming a pre-built `openbot-openbot-auth-api:latest` local image tag).
   - Updated `docker-compose.jevonian.yml` so `openbot-jevonian-auth-api` builds from `docker/auth-api.Dockerfile` and `openbot-jevonian-signal` builds from `remote/api/Dockerfile`. Any of the 3 stacks (`local`, `lan`, `jevonian`) can now be built first on a fresh machine.
4. **LAN IP Parameterization & Cross-Host/Tailscale Signal URL Rewriting**:
   - Parameterized `${OPENBOT_LAN_IP:-192.168.88.173}` in `docker-compose.lan.yml` and `docker-compose.jevonian.yml`.
   - Added `/v1/signal*` WebSocket proxying and `encode zstd gzip` to frontend Caddy listeners (`:4633`, `:5644`, `:6744`) and added `rewriteDevelopmentSignalUrl()` in `apps/auth-api/src/server/browser-api.ts` and `account-live-object.ts`, plus Tailscale CGNAT (`100.64.0.0/10` / `*.ts.net`) recognition in `packages/contracts/src/mobile-connect.ts`.
5. **Antigravity (`v1.5.x`) Local MCP Bridge Compatibility**:
   - Added `normalizeUnsupportedProtocolVersion()` (`Mcp-Protocol-Version: 2026-07-28` → `2025-11-25` across both `request.headers` and `request.rawHeaders`) and `stripContentLengthForStream()` (forcing chunked SSE framing) in `src/backend/local-mcp-bridge.ts` so Gemini/Antigravity agents preload `openbot` and `openbot_browser` MCP tools without 5-second timeouts.

---

## 2. Subsystem-by-Subsystem File Review

### A. Control Plane & Zero-Login Plain-HTTP LAN/Tailscale Auth (`apps/auth-api/*` — 8 Modified)
| Status | File | Why Modified |
| :---: | :--- | :--- |
| `M` | `apps/auth-api/src/server/auth-service.ts` | Adds `devAutoSignIn()` creating/reusing a local session without external email OTP or `openbot.run` accounts when `OPENBOT_DEV_AUTO_LOGIN="true"`. |
| `M` | `apps/auth-api/src/server/browser-api.ts` | Auto-signs in unauthenticated or stale `/api/browser/*` requests when `OPENBOT_DEV_AUTO_LOGIN="true"`, switches from `__Host-openbot-web; Secure` to `openbot_dev_web` over plain-HTTP LAN/Tailscale hosts, and rewrites dev `ws://` signal URLs to match the browser origin. |
| `M` | `apps/auth-api/src/server/account-live-object.ts` | Preserves socket request origin and rewrites `AccountLive` WebSocket ticket `signalUrl` for LAN/Tailscale browsers. |
| `M` | `apps/auth-api/src/server/request-auth.ts` | Accepts `openbot_dev_web` session cookie alongside `__Host-openbot-web` on plain-HTTP LAN/Tailscale origins. |
| `M` | `apps/auth-api/src/routes/api/browser/$.ts` | Passes `devAutoLoginEmail` runtime config into `handleBrowserApi`. |
| `M` | `apps/auth-api/src/server/runtime-env.ts` | Reads `OPENBOT_DEV_AUTO_LOGIN` environment toggle. |
| `M` | `apps/auth-api/src/server/types.ts` | Adds `OPENBOT_DEV_AUTO_LOGIN` to `WorkerBindings`. |
| `M` | `apps/auth-api/vite.config.ts` | Enables `allowedHosts: true` when `OPENBOT_DEV_ALLOW_ALL_HOSTS="true"` so LAN IPs and Tailscale hostnames are accepted by Vite. |

### B. Self-Hosted Docker Stacks & Jevonian Gateway (`docker*`, `.env.example`, `.gitignore` — 2 Modified, 46 Added)
| Status | File(s) | Why Modified / Added |
| :---: | :--- | :--- |
| `A` | `.env.example`, `M` `.gitignore` | Portable environment variable template (`OPENBOT_LAN_IP`, `JEV_API_KEY`, `ZAI_API_KEY`, `OPENBOT_OPENCODE_PATH`) and gitignore exceptions for required Docker files. |
| `A` | `docker-compose.local.yml`, `M` `docker/Caddyfile.local` | Isolated Local stack (`openbot`, ports `:4533` API/Signal & `:4633` Web UI) with `HOSTED_SERVERS_ENABLED="false"` and zero `openbot.run` traffic. |
| `A` | `docker-compose.lan.yml`, `docker/Caddyfile.lan` | Isolated LAN/Tailscale stack (`openbot-lan`, `0.0.0.0:5643` & `0.0.0.0:5644`) with parameterized `OPENBOT_LAN_IP`. |
| `A` | `docker-compose.jevonian.yml`, `docker/Caddyfile.jevonian`, `docker/instances/docker-jevonian.conf` | Isolated 4-container Model Router stack (`openbot-jevonian`, `0.0.0.0:6743`, `0.0.0.0:6744`, and `0.0.0.0:8787` Jevonian Router Gateway). |
| `A` | `docker/auth-api.Dockerfile`, `docker/jevonian.Dockerfile`, `docker/jevonian-auth-api.Dockerfile` | Self-contained Node 24 + Bun 1.4.2 container builds for `apps/auth-api` and `jevonian-router`. |
| `A` | `docker/jevonian-router/**` (40 files), `docker/jevonian-config/{config,credentials}.json` | Embedded HTTP `:8787` Jevonian SystemOne/Switchyard proxy, policy explainer, OpenAI/Codex proxy helpers, vendored `@typesafe-ai/sdk`, and sanitized seed config. |

### C. Shared Contracts & Team Protocol (`packages/contracts/*`, `packages/i18n/*` — 12 Modified, 2 Added)
| Status | File(s) | Why Modified / Added |
| :---: | :--- | :--- |
| `A` | `packages/contracts/src/jevonian.ts`, `packages/contracts/src/team-protocol/jevonian-v1.ts` | Effect Schemas for Unified Model Router config, time-period windows (`agentIds`, `taskModels`, `taskEfforts`, `taskBackupModels`, `backupModels`), components (`jevEnabled`, `zcodeExecutor`, `agyFast`, `agyContextMode`), masked credential summaries, per-project logs, and `EffectiveAgentRouterSummary`. |
| `M` | `packages/contracts/src/ipc-app-behavior.ts`, `ipc-endpoints.ts`, `ipc.ts`, `package.json`, `setting-links.ts`, `team-protocol/{current,optional-routes}.ts` | Typed Electron IPC and WebRTC Team API routes (`/v1/jevonian/*` and Backend Auto-Discovery/Switcher endpoints). |
| `M` | `packages/contracts/src/mobile-connect.ts` | Permits RFC1918 LAN IPs plus Tailscale CGNAT (`100.64.0.0/10`) and `*.ts.net` as valid development hosts. |
| `M` | `packages/contracts/src/agent-providers.ts` | Adds `accountCodeSignIn: "paste"` to `antigravity` so multi-account Google OAuth works remotely from Web UI on Windows hosts. |
| `M` | `packages/i18n/src/messages/en/{app,agentSettings}.ts` | Adds English UI labels for Model Router navigation and read-only inherited Agent Settings. |

### D. Unified Model Router UI & Read-Only Agent Settings (`packages/ui/*` — 4 Modified, 4 Added)
| Status | File(s) | Why Modified / Added |
| :---: | :--- | :--- |
| `A` | `packages/ui/src/features/jevonian/RouterModelPicker.tsx` | 2-step Provider → Searchable Model selector popover (`RouterModelPicker`), full-pill `RouterEffortPicker` (eliminating `110px` `<select>` clipping), and `RouterBackupModelList` matching native Agent Settings UX. |
| `A` | `packages/ui/src/features/jevonian/JevonianPanel.tsx`, `jevonian.css` | Centralized step-by-step Model Router control plane: Time-Period Shift Scheduling (All Agents or specific Agents), 6-task routing + per-task Effort + per-task Backup Models, Optional JEV / ZCode Executor / AGY-Fast / Context-Mode toggles, masked API key vault (`xxxx********xxxx`), Prompt Tester, and Per-Project Logs. |
| `A` | `packages/ui/src/features/jevonian/AgentModelRouterSummary.tsx` | Read-only Effective Configuration card inside each Agent's Settings displaying inherited Model, Effort, Active Time Window, Fallback Chain, ZCode Executor, Plugins, masked key badges, and deep-link buttons back to Model Router tabs. |
| `M` | `packages/ui/src/features/conversation/AgentSettingsPanel.tsx`, `agent-setting-links.ts`, `packages/ui/src/features/window/PageRail.tsx`, `packages/ui/package.json` | Replaces per-agent mutable Model/Backup/Speed controls with `AgentModelRouterSummary` when centrally managed and adds the Model Router icon to the left navigation rail. |

### E. Host Backend, Scheduler & Electron Main/Preload (`src/backend/*`, `src/main/*`, `src/preload/*` — 18 Modified, 8 Added)
| Status | File(s) | Why Modified / Added |
| :---: | :--- | :--- |
| `A` | `src/backend/jevonian-service.ts`, `jevonian-service.test.ts`, `src/backend/router/{jev-policy-core,switchyard-signals,agy-plugin-controller}.ts` | Core Unified Model Router engine: time-window & task resolution, window/task/global backup failover, optional JEV SystemOne HTTP consultation with local Switchyard 8-signal heuristic fallback, ZCode Executor (`~/.pi/agent/zcode-executor.json` + Z.AI GLM) config sync, AGY-Fast & Context-Mode toggles, strict `maskKey()` (`xxxx********xxxx`), per-project JSONL logs, and unit tests. |
| `M` | `src/backend/agent-service.ts`, `src/backend/agent/drain-scheduler.ts`, `setting-links.ts` | Applies resolved `{provider, model, effort, fast, backupModels}` per turn before spawning CLI agents, records per-project routing telemetry, and blocks external IPC/RPC mutations to per-agent model/effort/speed while Model Router central management is active (`internalRouterSync` bypasses lock for live schedule transitions). |
| `M` | `src/backend/local-mcp-bridge.ts` | Fixes `antigravity.exe` (`v1.5.x`) MCP server preloading (`Mcp-Protocol-Version` clamp + chunked SSE). |
| `A` | `src/main/backend-connection.ts`, `backend-connection.test.ts` | Startup LAN/localhost backend auto-discovery (`:5643`, `:4533`, `:3100`) and persistent `<userData>/openbot-backend-profile-v1.json` switching. |
| `M` | `src/main/application-services.ts`, `index.ts`, `central-auth-manager.ts`, `account-service-access.ts`, `development-remote-bootstrap.ts`, `host-service.ts`, `team-api-server.ts`, `ipc/*`, `team-api/*`, `src/preload/*` | Wires `JevonianService`, proactive 30-second schedule sync into `projection_agents`, per-backend isolated credential files, Windows Gemini OAuth code-paste routing, IPC handlers, preload decoders, and WebRTC Team API `/v1/jevonian/*` routes. |

### F. Desktop & Web Renderer Integration (`src/renderer/*` — 18 Modified, 3 Added)
| Status | File(s) | Why Modified / Added |
| :---: | :--- | :--- |
| `A` | `src/renderer/src/features/settings/BackendConnectionSection.tsx`, `M` `SettingsGeneralTab.tsx`, `settings-port.ts` | Electron Settings UI (`Settings -> App Behavior -> OpenBot Backend Connection`) for scanning, selecting, and restarting onto Local/LAN/Jevonian backends. |
| `A` | `src/renderer/src/features/jevonian/desktop-jevonian.ts`, `M` `WebWorkspace.tsx`, `web-conversation-runtime.ts`, `WindowPageView.tsx`, `WorkspacePageRail.tsx`, `window-page-context.tsx`, `window.css`, `preview/mock-openbot.ts` | Connects Model Router state, actions, and deep-link tab navigation (`schedule`, `components`, `backups`, `decision`) across both Electron Desktop IPC and Browser WebRTC clients. |
| `M` | `ConversationHeader.tsx`, `ConversationPanels.tsx`, `ConversationView.tsx`, `WorkspaceConversation.tsx`, `conversation-runtime.ts`, `conversation-types.ts`, `usage-context.tsx` | Makes the conversation header model pill read-only when Model Router governs routing and wires `onOpenModelRouter` from Agent Settings into the active Model Router tab. |
| `M` | `web-appearance-boot.ts`, `web-host-lock.ts`, `WebSlowLoadNotice.tsx`, `provider-connect-route.ts`, `provider-connection.ts`, `A` `provider-connect-route.test.ts` | Plain-HTTP LAN/Tailscale polyfills (`crypto.randomUUID`, in-memory `navigator.locks` fallback), 45s dev slow-load notice threshold, and remote Gemini code-paste login test coverage. |
