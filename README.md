# OpenBot v0.83.0 — Self-Hosted Local/LAN/Tailscale Docker, Electron Auto-Discovery & Unified Model Router

Self-hosted, zero-cloud-login distribution and reproducible overlay for **[OpenBot `v0.83.0`](https://github.com/nightly-labs/openbot/releases/tag/v0.83.0)** (`f11c0f1d`).

This repository runs **100% locally / on private LAN / over Tailscale** with **zero external `openbot.run` account or cloud sync**, combining:

1. **Three Isolated Docker Compose Stacks** (`local` `:4533/:4633`, `lan` `:5643/:5644`, and `jevonian` `:6743/:6744/:8787`) with instant passwordless local browser auto-sign-in (`OPENBOT_DEV_AUTO_LOGIN=true`).
2. **Plain-HTTP LAN & Tailscale Compatibility** (`http://<LAN_IP>:5644/app`, `http://<LAN_IP>:6744/app`, and `100.64.0.0/10` / `*.ts.net` Tailscale hosts) without TLS certificate setup.
3. **Electron Desktop Host Auto-Discovery & Switcher UI** (`src/main/backend-connection.ts` + `Settings -> App Behavior -> OpenBot Backend Connection`), multi-profile concurrent hosts (`--user-data-dir`), OpenCode CLI (`opencode/big-pickle`), and Google Antigravity CLI (`v1.5.x` MCP bridge + Windows remote Google OAuth code-paste fixes).
4. **Centralized Unified Model Router** (replacing legacy Jevonian UI) with:
   - Centralized **Time-Period Shift Scheduling** (target **All Agents** or **Specific Agents** per shift)
   - **6-Task Workload Routing** (`chat`, `utility`, `light`, `medium`, `heavy`, `coding`) with per-task **Effort** and per-task **Backup Failover Chains**
   - Guided **2-Step Provider → Searchable Model Picker** & full-pill **Effort Selector** matching native Agent Settings UX
   - **Read-Only Inherited Agent Settings** (`AgentModelRouterSummary`) with `xxxx********xxxx` **API Key Masking** and 1-click deep links back to Model Router tabs
   - Optional **JEV SystemOne Decision Brain** (with offline 8-signal Switchyard classifier fallback), optional **ZCode Executor** (Z.AI GLM coding worker), **AGY-Fast** & **AGY Context-Mode** toggles, and **Per-Project JSONL Telemetry Logs**.

> **Repository Layout Note**
> - **`main` branch (default)**: Complete modified OpenBot `v0.83.0` codebase ready to run, plus `reproduce/openbot-v0.83.0-custom.patch`, `reproduce/apply-custom-setup.mjs`, and `modified-files-review/CHANGE_REVIEW_REPORT.md`.
> - **`upstream-v0.83.0` branch**: Exact, unmodified upstream `nightly-labs/openbot` tag `v0.83.0` (`f11c0f1d`) used as the Pull Request diff base.
> - Original upstream documentation is preserved at [`README.upstream.md`](./README.upstream.md), and the earlier workstation setup guide is archived at [`docs/OpenBot-Docker-LAN-Electron-Guide.original.md`](./docs/OpenBot-Docker-LAN-Electron-Guide.original.md).

---

## Table of Contents

1. [System Architecture & Three-Layer Design](#1-system-architecture--three-layer-design)
2. [What Changed from Original OpenBot `v0.83.0` & Why](#2-what-changed-from-original-openbot-v0830--why)
3. [Docker Architecture & Configuration](#3-docker-architecture--configuration)
4. [Backend & Frontend Configuration](#4-backend--frontend-configuration)
5. [Ports, Networking, Localhost, LAN `IP:Port` & Tailscale Access](#5-ports-networking-localhost-lan-ipport--tailscale-access)
6. [Electron Desktop Host Integration](#6-electron-desktop-host-integration)
7. [Unified Model Router & Ecosystem Integrations](#7-unified-model-router--ecosystem-integrations)
8. [Reproducible Setup on Another PC (Two Complete Paths)](#8-reproducible-setup-on-another-pc-two-complete-paths)
9. [Build, Startup & Verification Commands](#9-build-startup--verification-commands)
10. [Troubleshooting Guide](#10-troubleshooting-guide)

---

## 1. System Architecture & Three-Layer Design

OpenBot separates responsibilities across **three backend layers**—an embedded host backend inside **Electron** (where SQLite data and CLI coding agents actually execute) and two lightweight **Docker** services (Auth/Control Plane + WebRTC Signaling fronted by Caddy), optionally paired with the `:8787` **Model Router Gateway**:

```mermaid
flowchart TB
    subgraph Clients["Web & Mobile Browsers (Zero Login Required)"]
        W1["Local Browser\nhttp://localhost:4633/app"]
        W2["LAN / Tailscale Browser\nhttp://<LAN_IP>:5644/app"]
        W3["Model Router Stack Browser\nhttp://<LAN_IP>:6744/app"]
    end

    subgraph Docker["Docker Infrastructure Stacks (Zero openbot.run Traffic)"]
        subgraph S1["Stack 1: openbot (docker-compose.local.yml)"]
            P1["Caddy Proxy (:4533 API/Signal, :4633 Web)"]
            A1["Layer B: openbot-auth-api (:3100)\nWrangler D1 + AccountLive DO\nOPENBOT_DEV_AUTO_LOGIN=true"]
            G1["Layer C: openbot-signal (:8081/:8080)\nStateless WebRTC Signal"]
            P1 --> A1
            P1 --> G1
        end

        subgraph S2["Stack 2: openbot-lan (docker-compose.lan.yml)"]
            P2["Caddy Proxy (0.0.0.0:5643 & :5644)"]
            A2["openbot-auth-api (:3100)\nPlain-HTTP LAN Cookie + Signal Rewrite"]
            G2["openbot-signal (:8081/:8080)\nTURN_HOST=${OPENBOT_LAN_IP}"]
            P2 --> A2
            P2 --> G2
        end

        subgraph S3["Stack 3: openbot-jevonian (docker-compose.jevonian.yml)"]
            P3["Caddy Proxy (0.0.0.0:6743 & :6744)"]
            A3["openbot-jevonian-auth-api (:3100)"]
            G3["openbot-jevonian-signal (:8081/:8080)"]
            R3["openbot-jevonian-router (0.0.0.0:8787)\nOptional JEV SystemOne / Policy Proxy"]
            P3 --> A3
            P3 --> G3
            P3 --> R3
        end
    end

    subgraph Host["Layer A: Embedded Host & Agent Backend (Electron Desktop from Source)"]
        E["electron.exe -> src/main + src/backend\nSQLite (<userData>/openbot.db) + Team API Server\nBackend Auto-Discovery + Unified Model Router Engine"]
        CLI["Local AI CLIs & Companions\n- OpenCode CLI (opencode/big-pickle)\n- Antigravity CLI v1.5.x (AGY-Fast + Context-Mode)\n- Optional ZCode Executor (Z.AI GLM)"]
        E --> CLI
    end

    W1 --> P1
    W2 --> P2
    W3 --> P3
    E <-->|Register Host + WS /v1/signal| Docker
    E -.->|Optional HTTP :8787 Decision Probe| R3
    Clients <==>|Direct P2P WebRTC DataChannels (rpc, events, files)| E
```

### Layer Responsibilities & Isolation Guarantees
- **Layer A — Embedded Host & Agent Runtime (`src/main/` + `src/backend/` inside `electron.exe`)**:
  - Owns the SQLite source of truth (`<userData>/openbot.db` via `src/backend/openbot-database.ts`), spawns AI provider CLIs (`opencode`, `antigravity`, `claude`, `codex`), executes the **Unified Model Router** (`src/backend/jevonian-service.ts`), and serves live RPC/events/files directly to browsers over encrypted **WebRTC P2P** (`src/main/team-api-server.ts`).
- **Layer B — Auth, Team Directory & Web UI Server (`apps/auth-api/` in Docker)**:
  - Runs Vite + `@cloudflare/vite-plugin` (`Miniflare` local D1 SQLite + `AccountLive` Durable Object) on `:3100`. Mints local dev browser sessions (`OPENBOT_DEV_AUTO_LOGIN="true"`), tracks online Electron hosts (`remote_hosts`), issues ES256 WebRTC signal tickets, and serves the SolidJS `/app` web client.
- **Layer C — Stateless WebRTC Signaling & Reverse Proxy (`remote/api/` + `caddy:2-alpine` in Docker)**:
  - Verifies ES256 tickets (`REMOTE_TICKET_PUBLIC_JWKS`) and relays SDP/ICE handshakes on `/v1/signal` without ever storing prompts, files, or conversation state.
- **Strict Offline / LAN Isolation**:
  - `HOSTED_SERVERS_ENABLED="false"` and `REMOTE_SIGNAL_HOMES=""` ensure **zero** outbound traffic or sync to `openbot.run`.
  - Each stack mounts its own named Docker volume (`openbot-auth-wrangler`, `openbot-auth-wrangler-lan`, `openbot-auth-wrangler-jevonian`), keeping sessions and team state completely isolated.

---

## 2. What Changed from Original OpenBot `v0.83.0` & Why

Compared against upstream `nightly-labs/openbot` tag **`v0.83.0`** (`f11c0f1d`), **128 project files** were modified (**62 Modified `M`**, **66 Added `A`**). The complete pre-PR audit and file manifest are available in [`modified-files-review/CHANGE_REVIEW_REPORT.md`](./modified-files-review/CHANGE_REVIEW_REPORT.md) and [`modified-files-review/manifest.json`](./modified-files-review/manifest.json).

### 2.1 Control Plane, Zero-Login & Plain-HTTP LAN/Tailscale Compatibility (`apps/auth-api/*`, `packages/contracts/*`, `src/renderer/*`)

| Modified / Added Files | What Changed | Why It Was Required |
| :--- | :--- | :--- |
| `apps/auth-api/src/server/auth-service.ts` (`M`), `runtime-env.ts` (`M`), `types.ts` (`M`), `routes/api/browser/$.ts` (`M`) | Added `OPENBOT_DEV_AUTO_LOGIN` binding and `devAutoSignIn()` creating/reusing a local account (`dev@local.openbot`) in D1 SQLite. | Upstream OpenBot requires email OTP or `openbot.run` OAuth sign-in before accessing `/app`. Local/LAN deployments need zero-login immediate workspace entry. |
| `apps/auth-api/src/server/browser-api.ts` (`M`), `request-auth.ts` (`M`) | Auto-authenticates any unauthenticated or stale `/api/browser/*` request when `OPENBOT_DEV_AUTO_LOGIN="true"` and attaches `Set-Cookie`. Uses `openbot_dev_web` (`SameSite=Lax`, no `__Host-` or `Secure`) over plain-HTTP LAN/Tailscale hosts. | Browsers treat `http://192.168.x.x` and `http://100.x.x.x` as non-secure origins and silently drop `__Host-openbot-web; Secure` cookies, causing infinite `401` sign-in loops on LAN IPs. |
| `apps/auth-api/src/server/browser-api.ts` (`M`), `account-live-object.ts` (`M`), `packages/contracts/src/mobile-connect.ts` (`M`) | Extended `isMobileConnectDevelopmentHost()` to accept Tailscale CGNAT (`100.64.0.0/10`) and `*.ts.net`. Added `rewriteDevelopmentSignalUrl()` so `ws://` signal tickets dynamically match the browser's `host:port`. | When accessing a LAN container via Tailscale (`100.x.y.z:5644`) or `localhost:5644`, a static `ws://192.168.x.x:5643/v1/signal` ticket would be unreachable. Rewriting to the browser's origin + proxying `/v1/signal*` on frontend Caddy ports makes LAN, localhost, and Tailscale work simultaneously. |
| `apps/auth-api/vite.config.ts` (`M`) | Enabled Vite `server.allowedHosts: true` when `OPENBOT_DEV_ALLOW_ALL_HOSTS="true"`. | Vite 6+ blocks HTTP requests whose `Host` header is an arbitrary LAN IP or Tailscale hostname unless `allowedHosts` permits them. |
| `src/renderer/src/features/web-client/web-appearance-boot.ts` (`M`), `web-host-lock.ts` (`M`), `WebSlowLoadNotice.tsx` (`M`) | Added `crypto.randomUUID()` fallback (via `crypto.getRandomValues`), in-memory `navigator.locks` fallback on plain-HTTP LAN hosts, and `45s` dev slow-load notice threshold. | Chromium disables `crypto.randomUUID()` and `navigator.locks` on non-HTTPS LAN IPs, crashing web client boot without these polyfills. |

### 2.2 Docker Multi-Stack Infrastructure & Portability (`docker/*`, `docker-compose.*.yml`, `.gitignore`, `.env.example`)

| Modified / Added Files | What Changed | Why It Was Required |
| :--- | :--- | :--- |
| `docker-compose.local.yml` (`A`), `docker-compose.lan.yml` (`A`), `docker-compose.jevonian.yml` (`A`) | Added 3 isolated Docker Compose stacks (`:4533/:4633`, `:5643/:5644`, `:6743/:6744/:8787`) parameterized via `${OPENBOT_LAN_IP}` and `.env`. | Upstream `docker/Dockerfile` packages a Linux-only AppImage container rather than split local/LAN control-plane stacks for pairing with native Windows/macOS/Linux Electron hosts. |
| `docker/auth-api.Dockerfile` (`A`), `docker/jevonian.Dockerfile` (`A`), `docker/Caddyfile.{local,lan,jevonian}` (`M`/`A`) | Created standalone Node 24 + Bun `1.4.2` Dockerfiles and Caddy reverse proxies routing `/v1/signal*` on both API and Web ports with `encode zstd gzip`. | Ensures any of the 3 stacks builds cleanly in **any order** on a fresh PC without pre-existing local image tags. |
| `docker/jevonian-router/**` (`A`, 40 files), `docker/jevonian-config/{config,credentials}.json` (`A`) | Embedded `:8787` Jevonian SystemOne/Switchyard gateway (`server.mjs`, `jev-router/*.mjs`, vendored `@typesafe-ai/sdk`, sanitized `{}` seed credentials). | Provides an optional containerized HTTP decision router and standalone dashboard on `:8787`. |
| `.gitignore` (`M`), `.env.example` (`A`) | Added `.env.example` and un-ignored `!docker/Caddyfile.local`, `!docker/jevonian-router/public/assets/*.css`, and `!docker/jevonian-router/vendor/@typesafe-ai/sdk/dist/**`. | Upstream `.gitignore` (`*.local`, `index-*.css`, `dist/`) otherwise prevented required Docker files from being committed, breaking clean clones on new PCs. |

### 2.3 Electron Auto-Discovery, Antigravity MCP Fix & Remote Gemini OAuth (`src/main/*`, `src/backend/*`, `src/renderer/*`)

| Modified / Added Files | What Changed | Why It Was Required |
| :--- | :--- | :--- |
| `src/main/backend-connection.ts` (`A`), `backend-connection.test.ts` (`A`), `src/main/index.ts` (`M`), `central-auth-manager.ts` (`M`), `account-service-access.ts` (`M`) | Added `resolveBackendAtStartup()` probing LAN/localhost ports (`5643`, `4533`, `3100`), `<userData>/openbot-backend-profile-v1.json` persistence, plain-HTTP LAN auth validation, and per-backend encrypted credential files (`openbot-central-auth-<hash>-v1.bin`). | Allows Electron to automatically discover local or LAN Docker backends before CSP/Auth boot and switch backends cleanly without session file collisions. |
| `src/renderer/src/features/settings/BackendConnectionSection.tsx` (`A`), `SettingsGeneralTab.tsx` (`M`), `settings-port.ts` (`M`), `src/main/ipc/app-{handlers,inputs}.ts` (`M`), `src/preload/*` (`M`) | Added **Settings -> App Behavior -> OpenBot Backend Connection** UI with live latency scanner, Auto/Manual mode toggle, custom `http://<IP>:<Port>` input, and 1-click **Connect & Restart**. | Lets users inspect and switch active Docker backends directly inside the Electron UI without editing environment variables. |
| `src/backend/local-mcp-bridge.ts` (`M`) | Added `normalizeUnsupportedProtocolVersion()` (clamping `Mcp-Protocol-Version: 2026-07-28` → `2025-11-25` in `headers` and `rawHeaders`) and `stripContentLengthForStream()` (chunked SSE framing). | `antigravity.exe` (`v1.5.x`) sends `2026-07-28` and stalls on `Content-Length` SSE responses, previously causing `error.provider.acpToolsNotLoaded` (`5s` MCP preload timeout). |
| `packages/contracts/src/agent-providers.ts` (`M`), `src/main/team-api-server.ts` (`M`), `src/renderer/src/features/provider-updates/provider-{connect-route,connection}.ts` (`M`), `provider-connect-route.test.ts` (`A`) | Added `accountCodeSignIn: "paste"` to `antigravity`, disabled `PROVIDER_ACCOUNT_RELAY_V2_CAPABILITY` on `win32`, and routed remote Web UI sign-ins to the code-paste modal. | Adding Google/Gemini accounts from a remote browser against a Windows host previously failed because OAuth opened only on the host desktop instead of showing the browser code-paste dialog. |

### 2.4 Centralized Unified Model Router & Read-Only Agent Settings (`src/backend/*`, `packages/ui/*`, `packages/contracts/*`)

| Modified / Added Files | What Changed | Why It Was Required |
| :--- | :--- | :--- |
| `packages/contracts/src/jevonian.ts` (`A`), `team-protocol/jevonian-v1.ts` (`A`), `ipc-endpoints.ts` (`M`), `src/main/ipc/agent-admin-handlers.ts` (`M`), `src/main/team-api/route-jevonian.ts` (`A`) | Defined end-to-end Effect schemas, Electron IPC channels, and WebRTC Team API `/v1/jevonian/*` endpoints for centralized routing, per-agent/all-agent shifts, 6-task models/efforts/backups, component toggles, masked key status, and project logs. | Synchronizes full Model Router configuration and live summaries identically across Electron Desktop and remote WebRTC browsers. |
| `src/backend/jevonian-service.ts` (`A`), `jevonian-service.test.ts` (`A`), `src/backend/router/{jev-policy-core,switchyard-signals,agy-plugin-controller}.ts` (`A`) | Implemented precedence-aware time-window & 6-task resolution, per-task/window/global backup failover, optional JEV HTTP consultation + local Switchyard 8-signal fallback, ZCode Executor & AGY plugin controllers, `maskKey()` (`xxxx********xxxx`), and `~/.openbot-router/logs/<project>.jsonl` telemetry. | Combines time-based shift scheduling, workload-aware routing, backup resilience, ZCode/AGY ecosystem toggles, and secret masking in one deterministic host service. |
| `src/backend/agent-service.ts` (`M`), `src/backend/agent/drain-scheduler.ts` (`M`), `src/main/application-services.ts` (`M`) | Intercepts every queued turn in `drain-scheduler.ts` to apply routed `{provider, model, effort, fast, backupModels}`, syncs active shift changes every 30s into `projection_agents`, and blocks external IPC/RPC mutations to per-agent model/effort/speed when centrally managed. | Guarantees runtime execution strictly obeys Model Router rules and prevents per-agent settings drift. |
| `packages/ui/src/features/jevonian/RouterModelPicker.tsx` (`A`), `JevonianPanel.tsx` (`A`), `jevonian.css` (`A`), `AgentModelRouterSummary.tsx` (`A`), `AgentSettingsPanel.tsx` (`M`), `ConversationHeader.tsx` (`M`) | Built step-by-step Model Router UI with 2-step Provider → Searchable Model popover, untruncated Effort pill selector, per-task backup chains, read-only `AgentModelRouterSummary` inside Agent Settings, read-only header pill, and deep-link navigation buttons. | Eliminates UI clipping, centralizes all routing/credential/plugin management in one place, and displays clear read-only inherited summaries per agent. |

---

## 3. Docker Architecture & Configuration

All three Docker Compose files share the same clean 3-service pattern (`auth-api` + `signal` + `caddy`), with Stack 3 adding the optional `openbot-jevonian-router` container:

| Compose Project | Compose File | Containers | Named Volumes | Purpose |
| :--- | :--- | :--- | :--- | :--- |
| **`openbot`** | [`docker-compose.local.yml`](./docker-compose.local.yml) | `openbot-auth-api`, `openbot-signal`, `openbot-proxy` | `openbot-auth-wrangler` | Localhost-only stack (`:4533` API/Signal, `:4633` Web UI) |
| **`openbot-lan`** | [`docker-compose.lan.yml`](./docker-compose.lan.yml) | `openbot-auth-api`, `openbot-signal`, `openbot-proxy` | `openbot-auth-wrangler-lan` | LAN & Tailscale stack (`0.0.0.0:5643` API/Signal, `0.0.0.0:5644` Web UI) |
| **`openbot-jevonian`** | [`docker-compose.jevonian.yml`](./docker-compose.jevonian.yml) | `openbot-jevonian-router`, `openbot-jevonian-auth-api`, `openbot-jevonian-signal`, `openbot-jevonian-proxy` | `jevonian-router-data`, `openbot-auth-wrangler-jevonian` | Full LAN/Tailscale + containerized `:8787` Jevonian Router Gateway stack (`0.0.0.0:6743`, `:6744`, `:8787`) |

> **Note:** You only need **one** stack for normal daily use (typically **`openbot-lan`** on `:5643/:5644` or **`openbot-jevonian`** on `:6743/:6744/:8787`), or you can run all three concurrently because their host ports and Docker volumes never overlap.

---

## 4. Backend & Frontend Configuration

### Environment Variables (`.env` / `.env.example`)

Copy [`.env.example`](./.env.example) to `.env` in the repository root (or run `node reproduce/apply-custom-setup.mjs` to auto-generate it with your PC's detected LAN IP):

```dotenv
# Primary LAN IPv4 (or Tailscale IPv4) of this host machine
OPENBOT_LAN_IP=192.168.88.173

# Optional JEV SystemOne Router API Key (can also be saved & masked inside the Model Router UI)
JEV_API_KEY=
TYPESAFE_API_KEY=

# Optional Z.AI API Key for ZCode Executor (GLM coding delegation)
ZAI_API_KEY=

# Optional path override for OpenCode CLI binary used by Electron Host
OPENBOT_OPENCODE_PATH=
```

### Key Control-Plane & Web Flags (Pre-configured in `docker-compose.*.yml`)
- `OPENBOT_DEV_AUTO_LOGIN="true"` — Automatically signs in every browser visitor on `/app` and `/api/browser/*` without asking for an email or verification code.
- `OPENBOT_DEV_ALLOW_ALL_HOSTS="true"` — Allows Vite inside `openbot-auth-api` to serve requests on any `localhost`, `192.168.x.x`, `10.x.x.x`, `172.16-31.x.x`, or `100.64.0.0/10` Tailscale address.
- `HOSTED_SERVERS_ENABLED="false"` & `REMOTE_SIGNAL_HOMES=""` — Disables all `openbot.run` cloud endpoints.
- `REMOTE_TICKET_PRIVATE_JWK` / `REMOTE_TICKET_PUBLIC_JWKS` — Local ES256 keypair used between `auth-api` and `signal` to mint and verify short-lived WebRTC signaling tickets.

---

## 5. Ports, Networking, Localhost, LAN `IP:Port` & Tailscale Access

### Complete Port Matrix

| Port | Bind Address | Stack / Process | Protocol | URL / Endpoint & Role |
| :---: | :---: | :--- | :---: | :--- |
| **`4533`** | `127.0.0.1` / `0.0.0.0` | `openbot` (Stack 1) | HTTP / WS | Local Auth API, `/health/ready`, `/v1/signal` WebSocket |
| **`4633`** | `127.0.0.1` / `0.0.0.0` | `openbot` (Stack 1) | HTTP / WS | Local Web App (`http://localhost:4633/app`) + `/v1/signal` proxy |
| **`5643`** | `0.0.0.0` | `openbot-lan` (Stack 2) | HTTP / WS | LAN/Tailscale Auth API (`http://<LAN_IP>:5643`) + `/v1/signal` |
| **`5644`** | `0.0.0.0` | `openbot-lan` (Stack 2) | HTTP / WS | LAN/Tailscale Web App (`http://<LAN_IP>:5644/app`) + `/v1/signal` |
| **`6743`** | `0.0.0.0` | `openbot-jevonian` (Stack 3) | HTTP / WS | Jevonian Stack Auth API (`http://<LAN_IP>:6743`) + `/v1/signal` + `/jevonian*` |
| **`6744`** | `0.0.0.0` | `openbot-jevonian` (Stack 3) | HTTP / WS | Jevonian Stack Web App (`http://<LAN_IP>:6744/app`) + `/v1/signal` + `/jevonian*` |
| **`8787`** | `0.0.0.0` | `openbot-jevonian` (Stack 3) | HTTP | Standalone Jevonian Router Gateway & Status API (`http://127.0.0.1:8787/health/ready`) |
| **`5173` / `5175` / `5177`** | `127.0.0.1` | Electron Vite Dev | HTTP | Local Electron renderer HMR dev servers (one per concurrent Electron host profile) |
| **`9223` / `9224` / `9225`** | `127.0.0.1` | Electron Chromium | HTTP | Optional local remote-debugging ports per Electron host profile |

### Accessing via `localhost`, LAN `IP:Port`, or Tailscale
1. **Same Machine (`localhost`)**:
   - Open `http://localhost:4633/app` (Stack 1), `http://localhost:5644/app` (Stack 2), or `http://localhost:6744/app` (Stack 3).
2. **Another PC, Laptop, Tablet, or Phone on the Same LAN**:
   - Find your host PC's LAN IP (e.g., `192.168.88.173`) and ensure Windows Defender Firewall / OS firewall allows inbound TCP on ports **`5643`**, **`5644`** (and **`6743`**, **`6744`**, **`8787`** for Stack 3), plus UDP ephemeral ports for WebRTC P2P on Private networks.
   - Open `http://<HOST_LAN_IP>:5644/app` or `http://<HOST_LAN_IP>:6744/app` directly—no login required.
3. **Over Tailscale (`100.64.0.0/10` or MagicDNS `*.ts.net`)**:
   - Open `http://<TAILSCALE_IP>:5644/app` or `http://<TAILSCALE_IP>:6744/app`.
   - `isMobileConnectDevelopmentHost()` recognizes `100.64.0.0/10` and `*.ts.net`, issuing plain-HTTP `openbot_dev_web` cookies and rewriting WebSocket signaling tickets to `ws://<TAILSCALE_IP>:5644/v1/signal` automatically.

---

## 6. Electron Desktop Host Integration

### 6.1 `electron.exe` (`v45.3.4`) Origin & How It Operates
- Pinned in [`package.json`](./package.json) as devDependency `"electron": "45.3.4"` and downloaded automatically during `bun install` (`postinstall` → `scripts/install-electron.ts`) from official Electron GitHub Releases into `node_modules/electron/dist/` (never committed to Git).
- When launched via `electron-vite dev` (or `electron out/main/start.js`), `src/main/start.ts` loads `src/main/index.ts`, runs `resolveBackendAtStartup()`, opens `<userData>/openbot.db` SQLite, registers the host with your Docker backend (`POST /v2/remote/hosts/...`), maintains a WebSocket connection to `/v1/signal`, and serves browser clients directly over P2P WebRTC (`team-webrtc.html`).

### 6.2 Automatic Backend Discovery & UI Switcher
1. **Startup Auto-Discovery (`src/main/backend-connection.ts`)**:
   - Reads `<userData>/openbot-backend-profile-v1.json`.
   - In **`auto`** mode (default when `OPENBOT_AUTH_API_URL` is not pinned in env), scans physical LAN interfaces (`Wi-Fi`, `Ethernet` first; virtual/Hyper-V/WSL/VirtualBox deprioritized), `localhost`, and `127.0.0.1` across ports `[5643, 4533, 3100]` plus any saved `customUrls`.
   - Selects the first endpoint returning `{"service":"openbot-auth-api","status":"ready"}` on `/health/ready` and sets `OPENBOT_AUTH_API_URL` and `REMOTE_SIGNAL_URL` automatically before CSP and Central Auth initialize.
2. **In-App Backend Switcher (`Settings -> App Behavior -> OpenBot Backend Connection`)**:
   - Displays the active Backend URL, Signal URL, and per-candidate health/latency (`Online (XXms)`).
   - Switch between **Auto-discover** and **Manual backend**, enter any `http://<IP>:<Port>` (e.g., `http://192.168.88.173:6743`), and click **Connect & Restart**.

### 6.3 Running Multiple Concurrent Electron Host Profiles
Each Electron process pairs with **one** Docker backend at a time. You can run 1, 2, or all 3 stacks simultaneously on one machine by passing distinct `--user-data-dir`, `OPENBOT_DEV_RENDERER_PORT`, and `OPENBOT_DEV_REMOTE_DEBUGGING_PORT` values:
- **Profile 1 (Local `:4533` → `:4633/app`)**: default `%APPDATA%\OpenBot Dev`, renderer `:5173`, debug `:9223`
- **Profile 2 (LAN `:5643` → `:5644/app`)**: `--user-data-dir=%APPDATA%\OpenBot-Dev-LAN`, renderer `:5175`, debug `:9224`
- **Profile 3 (Model Router `:6743` → `:6744/app`)**: `--user-data-dir=%APPDATA%\OpenBot-Dev-Jevonian`, renderer `:5177`, debug `:9225`

### 6.4 AI CLI Providers & Multi-Account Gemini Sign-In
- **OpenCode Free / Multi-Provider CLI**: Set `OPENBOT_OPENCODE_PATH` (or install `opencode-ai` globally) to use free/local models such as `opencode/big-pickle` immediately without API keys.
- **Google Antigravity / Gemini CLI (`v1.5.x`)**:
  - `src/backend/local-mcp-bridge.ts` automatically normalizes `Mcp-Protocol-Version: 2026-07-28` and streams chunked SSE so `openbot` and `openbot_browser` MCP tools preload in `<3s`.
  - To add multiple Google/Gemini accounts from any local or LAN browser (`Server menu -> Server settings -> Providers -> Gemini -> Add account`), OpenBot opens the **`Log in to Gemini with a code`** modal so you can sign in inside your own browser and paste the callback code/URL back into the dialog.

---

## 7. Unified Model Router & Ecosystem Integrations

Click the **Model Router** icon in the left navigation rail (available in both Electron Desktop and Browser `/app`) to manage all routing, scheduling, fallbacks, credentials, and companion plugins from **one centralized control plane**.

### 7.1 Centralized Time-Period Shift Scheduling & 6-Task Workload Routing
- **Shift Scope**: Each time window (`HH:mm` – `HH:mm` in your configured IANA timezone, e.g. `Asia/Bangkok`, filtered by active weekdays) can target **All Agents (Global Default)** or **Specific Agents** (agent-targeted shifts automatically take precedence over All-Agents shifts).
- **2-Step Provider → Searchable Model Picker (`RouterModelPicker`)**:
  - **Step 1**: Click **1. Provider** (`Gemini`, `Claude`, `Codex`, `OpenCode`, `Grok`, or custom provider) to filter models cleanly.
  - **Step 2**: Search by model name or ID and select **2. Model**—matching the native Agent Settings experience.
- **Full-Pill Effort Selector (`RouterEffortPicker`)**: Untruncated segmented pills (`Default`, `Low`, `Medium`, `High`, `Max`) for both the shift default (Section 2) and each per-task override (Section 1).
- **6 Workload / Task Categories**:
  - `chat` (conversational replies), `utility` (summaries/titles/classifications), `light` (quick lookups), `medium` (standard multi-file edits), `heavy` (deep architecture/refactors), and `coding` (code generation/debugging).
  - Each task supports its own **Primary Model**, **Effort Level**, and **Per-Task Backup Failover Chain** (`RouterBackupModelList`).

### 7.2 Optional JEV SystemOne Brain vs. Local Switchyard Classifier
- **JEV Enabled (Optional)**: Consults the `:8787` Jevonian SystemOne gateway (or configured decision endpoint) when an API key is present, automatically saving cost on light turns while escalating complex turns.
- **JEV Disabled / Offline Fallback**: Uses the built-in **8-Signal Switchyard Local Classifier** (`src/backend/router/switchyard-signals.ts` + `jev-policy-core.ts`) evaluating prompt length, code blocks, stack traces, file counts, architectural verbs, and multi-step complexity with zero external network calls.

### 7.3 Centralized Governance, Read-Only Agent Settings & Strict Key Masking
- **Single Source of Truth**: When Model Router is enabled, individual **Agent Settings** panels become **read-only** for routing fields (enforced both in UI via `AgentModelRouterSummary.tsx` and in backend `agent-service.ts`, while proactive 30-second background sync in `application-services.ts` updates `projection_agents` as time shifts change).
- **Effective Inherited Summary**: Opening any Agent's Settings displays its live effective **Model**, **Effort**, **Active Time Shift**, **Backup Chain**, **ZCode Executor status**, and **Active Plugins**, with 1-click deep-link buttons (**Configure in Model Router →**) jumping directly to the corresponding Model Router tab.
- **Strict API Key Masking (`xxxx********xxxx`)**: Once saved, JEV and Z.AI API keys are stored only on the host backend (`<userData>/openbot-jevonian-v1.json` / `~/.pi/agent/zcode-executor.json`) and masked via `maskKey()` before crossing IPC or WebRTC—never exposing full secret strings in Agent Settings or Model Router inputs.

### 7.4 Companion Ecosystem Toggles & Per-Project Logs
- **ZCode Executor (`zcode-executor`)**: Optional toggle + Z.AI GLM model config (`glm-5` / `glm-4.7`) writing `~/.pi/agent/zcode-executor.json` for delegating isolated coding tasks.
- **AGY-Fast & AGY Context-Mode**: Optional toggles managing `agy-fast` batched MCP tools and `context-mode` SQLite FTS5 output budgeting inside `~/.gemini/config/mcp_config.json` and plugin manifests for Antigravity CLI agents.
- **Per-Project Routing Logs**: Every routed turn appends a structured JSONL entry (`timestamp`, `projectName`, `agentId`, `taskKind`, `windowName`, `selectedProvider`, `selectedModel`, `effort`, `decisionSource`, `backups`) to `~/.openbot-router/logs/<projectSlug>.jsonl`, viewable live in the **Project Logs** tab.

---

## 8. Reproducible Setup on Another PC (Two Complete Paths)

### 8.1 Prerequisites on the Target PC
1. **Git** (`>= 2.40`)
2. **Node.js** (`>= 22.12` or `24.x` LTS recommended)
3. **Bun** (`1.4.2`, matching `packageManager` in `package.json`):
   - Windows (CMD/PowerShell): install Bun `1.4.2` and ensure `bun` is on `PATH`.
   - macOS / Linux: `npm install -g bun@1.4.2`
4. **Docker Desktop** (Windows/macOS) or **Docker Engine + Compose v2** (Linux) running.
5. *(Optional AI Provider CLIs)*:
   - **OpenCode CLI** (`bun install -g opencode-ai` or `npm install -g opencode-ai`) for zero-key `opencode/big-pickle`.
   - **Antigravity CLI** (`agy` / managed inside OpenBot) or **Claude Code** / **Codex CLI**.

---

### Path A (Recommended / Fastest): Clone This Private Repository Directly

This repository's default `main` branch already contains the complete OpenBot `v0.83.0` source tree with all 128 modified/added files applied.

```bash
# 1. Clone the private repository
git clone https://github.com/piratchai/OpenBot-Local-LAN-Setup.git
cd OpenBot-Local-LAN-Setup

# 2. Auto-detect this PC's LAN IP & generate .env from .env.example
node reproduce/apply-custom-setup.mjs

# 3. Install workspace dependencies & prebuilt Electron binary
bun install
```

*(Optionally edit `.env` to add your `JEV_API_KEY` or `ZAI_API_KEY`, or enter them later in the Model Router UI where they are masked automatically.)*

---

### Path B (From Official Upstream): Pull `nightly-labs/openbot` (`v0.83.0`) & Apply Overlay Patch

If you start from a brand-new clone of the official OpenBot repository (`openbot.run` / `https://github.com/nightly-labs/openbot.git`), reproduce the exact setup in 4 commands:

```bash
# 1. Clone official upstream OpenBot and checkout exact tag v0.83.0
git clone https://github.com/nightly-labs/openbot.git openbot-custom
cd openbot-custom
git checkout v0.83.0

# 2. Apply the binary-capable patch & auto-generate .env for this PC's LAN IP
#    (using reproduce/ from this repo or downloaded release artifact)
node ../OpenBot-Local-LAN-Setup/reproduce/apply-custom-setup.mjs --target .

#    --- OR apply manually with standard Git ---
#    git apply --binary --whitespace=nowarn ../OpenBot-Local-LAN-Setup/reproduce/openbot-v0.83.0-custom.patch
#    cp .env.example .env   # then set OPENBOT_LAN_IP=<YOUR_PC_LAN_IP> in .env

# 3. Install workspace dependencies & Electron v45.3.4 runtime
bun install
```

### 8.2 Optional Companion Plugins Setup (ZCode Executor, AGY-Fast, Context-Mode)
If you plan to enable the optional companion plugins inside **Model Router -> Components & Toggles** on the new PC:
- **ZCode Executor** (`https://pi.dev/packages/zcode-executor`): Install via `pi install npm:zcode-executor` (or configure your Z.AI API key directly in **Model Router -> Components & Toggles**).
- **AGY-Fast** (`https://github.com/INK-Q/agy-fast`) & **AGY Context-Mode** (`https://github.com/Domush/antigravity-plugin-context-mode`): Clone/install into `~/.gemini/config/plugins/agy-fast` and `~/.gemini/config/plugins/context-mode`, then toggle them on/off anytime from **Model Router -> Components & Toggles**.

---

## 9. Build, Startup & Verification Commands

### 9.1 Start Docker Compose Backend Stack(s)

Run from the repository root (`OpenBot-Local-LAN-Setup` or `openbot-custom`). Docker Compose automatically reads `OPENBOT_LAN_IP`, `JEV_API_KEY`, and `TYPESAFE_API_KEY` from `.env`:

```bash
# Option 1: Localhost-only stack (:4533 API/Signal, http://localhost:4633/app)
docker compose -p openbot -f docker-compose.local.yml up -d --build

# Option 2: LAN & Tailscale stack (:5643 API/Signal, http://<OPENBOT_LAN_IP>:5644/app)
docker compose -p openbot-lan -f docker-compose.lan.yml up -d --build

# Option 3: Full LAN + Jevonian :8787 Router stack (:6743 API/Signal, http://<OPENBOT_LAN_IP>:6744/app, :8787 Router)
docker compose -p openbot-jevonian -f docker-compose.jevonian.yml up -d --build

# Verify all containers report (healthy)
docker ps --format "table {{.Names}}\t{{.Status}}\t{{.Ports}}"
```

> **First-Boot Timing:** On first startup, `openbot-auth-api` runs `bun run db:migrate:local` (applying local Wrangler D1 SQLite migrations) and starts Vite on `:3100`. Wait ~15–25 seconds until `docker ps` shows `(healthy)`.

### 9.2 Start the Electron Desktop Host (Pairs with Docker & Runs Agents)

#### Windows (PowerShell / Terminal)

**A. Connect to LAN Stack (`:5643` → `http://<LAN_IP>:5644/app`) with Auto-Discovery:**
```powershell
$env:NODE_ENV = "development"
$env:OPENBOT_DEV_RENDERER_PORT = "5175"
$env:OPENBOT_DEV_REMOTE_DEBUGGING_PORT = "9224"
$env:OPENBOT_DEV_REMOTE_ROLE = "host"
$env:OPENBOT_DEV_DEFAULT_PROVIDER = "opencode"
$env:OPENBOT_DEV_DEFAULT_MODEL = "opencode/big-pickle"
node node_modules/electron-vite/bin/electron-vite.js dev -- --user-data-dir="$env:APPDATA\OpenBot-Dev-LAN"
```

**B. Connect to Full Model Router Stack (`:6743` → `http://<LAN_IP>:6744/app` + `:8787` Router):**
```powershell
$env:NODE_ENV = "development"
$env:OPENBOT_AUTH_API_URL = "http://<YOUR_LAN_IP>:6743"
$env:REMOTE_SIGNAL_URL = "ws://<YOUR_LAN_IP>:6743/v1/signal"
$env:OPENBOT_JEVONIAN_URL = "http://127.0.0.1:8787"
$env:OPENBOT_DEV_RENDERER_PORT = "5177"
$env:OPENBOT_DEV_REMOTE_DEBUGGING_PORT = "9225"
$env:OPENBOT_DEV_REMOTE_ROLE = "host"
$env:OPENBOT_DEV_DEFAULT_PROVIDER = "opencode"
$env:OPENBOT_DEV_DEFAULT_MODEL = "opencode/big-pickle"
node node_modules/electron-vite/bin/electron-vite.js dev -- --user-data-dir="$env:APPDATA\OpenBot-Dev-Jevonian"
```

**C. Connect to Localhost Stack (`:4533` → `http://localhost:4633/app`):**
```powershell
$env:NODE_ENV = "development"
$env:OPENBOT_AUTH_API_URL = "http://localhost:4533"
$env:REMOTE_SIGNAL_URL = "ws://localhost:4533/v1/signal"
$env:OPENBOT_DEV_RENDERER_PORT = "5173"
$env:OPENBOT_DEV_REMOTE_DEBUGGING_PORT = "9223"
$env:OPENBOT_DEV_REMOTE_ROLE = "host"
$env:OPENBOT_DEV_DEFAULT_PROVIDER = "opencode"
$env:OPENBOT_DEV_DEFAULT_MODEL = "opencode/big-pickle"
node node_modules/electron-vite/bin/electron-vite.js dev
```

#### macOS / Linux (Bash / Zsh)
```bash
NODE_ENV=development \
OPENBOT_AUTH_API_URL="http://<YOUR_LAN_IP>:6743" \
REMOTE_SIGNAL_URL="ws://<YOUR_LAN_IP>:6743/v1/signal" \
OPENBOT_JEVONIAN_URL="http://127.0.0.1:8787" \
OPENBOT_DEV_RENDERER_PORT=5177 \
OPENBOT_DEV_REMOTE_ROLE=host \
OPENBOT_DEV_DEFAULT_PROVIDER=opencode \
OPENBOT_DEV_DEFAULT_MODEL="opencode/big-pickle" \
node node_modules/electron-vite/bin/electron-vite.js dev -- --user-data-dir="$HOME/.config/OpenBot-Dev-Jevonian"
```

### 9.3 Build, Typecheck & Automated Test Suite

```bash
# Typecheck Node/Electron backend, SolidJS Web/Renderer, and Cloudflare Auth API
bun run typecheck:node
bun run typecheck:renderer
bun --cwd apps/auth-api run typecheck

# Run Unified Model Router, Backend Auto-Discovery & Provider Connect unit tests
bun test src/backend/jevonian-service.test.ts src/main/backend-connection.test.ts src/renderer/src/features/provider-updates/provider-connect-route.test.ts

# Build production Electron bundles (out/main, out/preload, out/renderer)
node node_modules/electron-vite/bin/electron-vite.js build
```

---

## 10. Troubleshooting Guide

### 10.1 Web UI Shows `"OpenBot Local Dev Host is offline"` or `"Model is not available"`
- **Why it happens**: Docker hosts the control plane and `/app` UI, while AI models and conversations live inside the **Electron Host** connected over WebRTC. Either no Electron Host is connected to that stack's port (`:4533`, `:5643`, or `:6743`), or Electron paused in **Start-Loop Recovery Mode**.
- **Fix 1 — Clear Start-Loop Recovery Counter**: If `electron-vite dev` hot-restarted 3 times in a row while editing `src/main/*.ts`, `<userData>/openbot-start-attempts-v1.json` reaches `"consecutiveFailures": 3` and shows a recovery dialog before starting WebRTC. Delete `openbot-start-attempts-v1.json` in your `--user-data-dir` (e.g. `%APPDATA%\OpenBot Dev\openbot-start-attempts-v1.json`) and relaunch Electron.
- **Fix 2 — Verify Backend Pairing**: Open the Electron window → **Settings -> App Behavior -> OpenBot Backend Connection** and confirm **Active Backend** matches the Docker stack port you opened in your browser (`:4533` for `:4633/app`, `:5643` for `:5644/app`, `:6743` for `:6744/app`).

### 10.2 LAN Devices Cannot Reach `http://<LAN_IP>:5644/app` or `:6744/app`
- Confirm `.env` has `OPENBOT_LAN_IP=<YOUR_PC_IPV4>` matching `ipconfig` / `ifconfig`, then recreate the proxy/auth containers (`docker compose -p openbot-lan -f docker-compose.lan.yml up -d`).
- Allow inbound TCP ports `5643, 5644, 6743, 6744, 8787` (and `node.exe` / `electron.exe` for WebRTC UDP) on your Private network firewall.

### 10.3 Agent Settings Controls Are Locked / Read-Only
- By design! When **Model Router** is enabled, Model, Effort, Speed, and Backup chains are centrally governed by Model Router to prevent per-agent configuration drift. Click any **Configure in Model Router →** button inside Agent Settings to edit the schedule, task overrides, or backups centrally.

### 10.4 Adding Multiple Gemini Accounts (`Add account` Button Disabled)
- Under **Server settings -> Providers -> Gemini**, if an earlier pending account row displays `Finish the sign-in in the browser`, click **Cancel** beside that pending row first; **Add account** re-enables immediately and opens the browser code-paste flow.
