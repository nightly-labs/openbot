# Fix: external MCP tools never reach the model on the Pi provider

## Summary

Agents on the Pi provider can see their external MCP servers advertised in the system prompt (`<mcp_servers>`) but **zero of their tools are ever declared on the wire**, and the only discovery path the prompt offers (`tool_search`) is a bridge tool whose catalog is built-ins-only. The result is the reported failure: `openbot.tool_call` cannot run a saved-MCP-server tool, and the model is told to load tools with a `tool_search` that does not contain them.

Two minimal changes fix it:

1. `src/backend/pi-mcp.ts` — register external MCP servers with `exposure: "direct"` instead of `"deferred"` (3 sites), so their tools are declared to the model right away.
2. `src/backend/agent/tool-catalog.ts` — correct `DEFERRED_MCP_NOTE` so it no longer tells the model to load MCP tools with a bare `tool_search` that cannot reach them.

## Root cause

External MCP servers were registered with `exposure: "deferred"` (`pi-mcp.ts:126/131/146`). Per Pi's own MCP source, `deferred` tools are **not declared to the model**; they become callable only after `tool_search` runs (`/tmp/pimcp-1.10.0.ts:129`, activation requires a `tool_search` in the registry, `agent-session.ts:1687`).

But the provider's tool list is built **entirely** from `visibleDynamicTools(provider)` → `tool-catalog.ts` namespaces, and `BUILTIN_TOOL_CATALOG = [OPENBOT_DYNAMIC_TOOLS, ...BROWSER_DYNAMIC_TOOLS]` (`tool-catalog.ts:14`) is structurally closed to external MCP servers. External servers are never merged into the wire tool list.

The only `tool_search` the model can actually invoke is the bridge `mcp__openbot_5b4cb186__tool_search`, whose catalog is built-ins + browser only. So `deferred` MCP tools can never be surfaced, and the model is stuck.

## Evidence

### Wire-tool census (live session JSONL, `message.toolsAdded`)

| Tool family | Count on the wire |
|---|---|
| Built-ins (`read`, `bash`, `edit`, `write`) | 4 |
| Bare Pi `tool_search` | 1 |
| Bridge `mcp__openbot_5b4cb186__*` | 19 |
| Browser `mcp__openbot_71ec0b18__*` | 7 |
| **External MCP tools** | **0** |

Several external MCP servers were advertised in `<mcp_servers>`, yet **none** of their tools appeared in `toolsAdded`.

### Catalog-composition proof

- `tool-catalog.ts:14` — `BUILTIN_TOOL_CATALOG = [OPENBOT_DYNAMIC_TOOLS, ...BROWSER_DYNAMIC_TOOLS]`. All catalog variants derive from this; none admits external MCP servers.
- `mcpCatalogTools` / `withCatalogTools` (`:238–290`) only rewrite tools already in a namespace; they cannot add external servers.
- `visibleDynamicTools(provider)` (`:232`) is the single choke-point feeding `acp-client` → `pi-client.ts:695`.

### Strata exclusion

The Strata gateway was ruled out. Its MCP gate (`#5661 mcpToolsRefusal`) only sets one boolean `strata_mcp` and performs no tool filtering; `grep -rln "strata" src/backend/` returns zero hits. The symptom cluster also spans providers that never touch Strata (Cursor, Claude Code, Codex CLI, ChatGPT).

### Live probe receipts

- Bridge `tool_search(query="github search issues pull requests")` returned **5 `openbot.*` built-ins only**, zero MCP-server tools.
- `openbot.tool_call` on an MCP tool failed verbatim: *"tool_call found no tool with this name… The tools of the MCP servers in <mcp_servers> are not in this catalog. Load them with the separate tool named exactly tool_search…"* — but that bare `tool_search` is not invokable from the session (only the namespaced bridge one is), and it does not contain MCP tools either.
- Runtime probes (`--print` and RPC modes) confirmed `tool_search` activates, but no `mcp__…` deferred tools ever appear.

## Patch

### 1. `src/backend/pi-mcp.ts` (3 sites)

```diff
-          config: { ...server, headers: values(server.headers), exposure: "deferred", description: name },
+          config: { ...server, headers: values(server.headers), exposure: "direct", description: name },
-          config: { ...server, env: values(server.env), exposure: "deferred", description: name },
+          config: { ...server, env: values(server.env), exposure: "direct", description: name },
-          exposure: "deferred",
+          exposure: "direct",
```

`direct` means Pi declares the tools to the model right away (`/tmp/pimcp-1.10.0.ts:130`), which is what the wire tool list needs. This also removes the servers from `<mcp_servers>` (Pi's `renderServersSection` lists only codemode/deferred servers, `:203`), so the stale advertisement disappears too.

### 2. `src/backend/agent/tool-catalog.ts`

`DEFERRED_MCP_NOTE` previously instructed the model to load MCP tools with a bare `tool_search`. With `direct` exposure the tools are already declared, and the note's `<mcp_servers>` reference is no longer accurate (the servers drop out of that section). The note now states the tools are declared and must be called by their `mcp__` names, and that the openbot catalog does not reach them.

## Risks / notes

- **First-prompt latency:** Pi waits for `direct` servers at the first prompt (`/tmp/pimcp-1.10.0.ts:7/:96`). A slow or unreachable server could delay the first prompt. `isMcpInputSchemaDeclarable` still demotes non-declarable tools, so malformed servers fall back rather than breaking.
- **Scope:** the exposure change is Pi-only. The opencode / antigravity / codex notes in `#deferredMcpNote` are gated on provider-specific discovery and are untouched; they describe different mechanisms and remain accurate.
- `developer-instructions.ts:591/593/594` guidance is gated to codex/opencode/antigravity-fallback (`thread-lifecycle.ts:1428`) and is not affected by the Pi exposure change.

## Verification

- `git diff` confirms exactly 3 exposure sites changed in `pi-mcp.ts` and 1 note string in `tool-catalog.ts`.
- `bun run typecheck:node` shows only pre-existing errors (`team-relay.ts`, `provider-api-key-checks.ts`), identical with the change stashed — no new errors introduced.
- Built-in `openbot.*` tools are unaffected: the bridge catalog and `tool_call`/`tool_describe`/`tool_search` machinery are unchanged.

## Checklist

- [x] Change is minimal and targeted.
- [x] Root cause traced to source with line references.
- [x] Strata and activation hypotheses ruled out with evidence.
- [x] No new type errors introduced.
- [ ] End-to-end runtime verification of `direct` delivery (requires a live Pi session with an external MCP server).