# Provider probes

Use these recipes to check the protocol or behavior of a provider CLI before you change its adapter.
Give the probe a temporary home or config folder, so that it does not change the sign-ins of this
computer. Delete the credentials of the probe after it.

To start the CLI from the shell of a Claude agent, unset `CLAUDECODE` and `CLAUDE_CODE_ENTRYPOINT`
first (`env -u CLAUDECODE -u CLAUDE_CODE_ENTRYPOINT ...`). The agent shell sets them, and they change
how the CLI runs.

## Claude Code

- **Isolated sign-in.** Set `CLAUDE_CONFIG_DIR` to an empty temporary folder. On macOS the CLI then
  keeps its credentials in a Keychain item of its own (`Claude Code-credentials-<first 8 hex of the
  SHA-256 of the folder>`). A temporary `HOME` alone is not known to do this. To clean up, run
  `claude auth logout` with the same `CLAUDE_CONFIG_DIR`, then delete the folder.
- **Sign-in relay on one computer.** `claude auth login --claudeai` listens on a random loopback
  port. When the host and the client run on one computer, the browser gets to the host CLI directly,
  so the probe does not test the client listener. Use two computers for that.
- **Fake API.** Set `ANTHROPIC_BASE_URL` to a local server that answers `/v1/messages` with SSE. One
  `tool_use` block in the answer makes the CLI run a tool, for example a `Bash` call in its sandbox.
  This needs no account and no tokens.
- **Slow first token.** Compare the times of the `user` entry and the next `api-request` entry in
  the session `.jsonl`. When most of the time is before the request, look at the user's hooks and
  plugins before OpenBot: with "Use my Claude Code setup" on, a `UserPromptSubmit` hook runs on each
  prompt. A hook that runs `git` in an agent folder under a home folder that is a Git repository
  walks the whole home folder and waits for the hook timeout.
- **Tool search mode.** Start the CLI with `--debug=<folder>` and search the log for
  `Auto tool search` and `turn 1 start`. They show the tool search mode and the wait for MCP
  servers. `scripts/claude-mcp-cache-bench.ts` compares the request size of each mode.
- **Deferred tools.** Count the `ToolSearch` `tool_use` entries in the bench transcripts. A tool
  that the model finds through `ToolSearch` costs one more request (see
  [Built-in tool discovery](architecture/providers.md#built-in-tool-discovery)).
- **Background subagents.** The CLI starts a turn by itself for each `<task-notification>`. The
  history that OpenBot reads at start shows these replies, so only a live reply shows that the chat
  gets them. Tell the subagent to run one short foreground command. A background command wakes the
  subagent and the main agent each time and uses the plan limit fast. The idle release of a Claude
  thread takes 10 minutes and has no override.

## Codex

- **Schema.** Do not guess the app-server protocol. Run
  `codex app-server generate-json-schema --out <folder>` and read the `v2/*.json` files, for example
  `LoginAccountParams.json` and `LoginAccountResponse.json`.
- **Device code sign-in.** Start `codex app-server` with `CODEX_HOME` set to a temporary folder. Send
  `initialize`, the `initialized` notification, then `account/login/start` with
  `{ "type": "chatgptDeviceCode" }`. The params take only `type`. The reply has `loginId`,
  `userCode` and `verificationUrl`, and no complete verification URL, so OpenBot cannot show a QR
  code with the code in it. Stop with `account/login/cancel`.
- **Developer instructions.** `thread/resume` ignores `developerInstructions`, and
  `thread/inject_items` only adds items. `scripts/codex-turn-context-e2e.ts` tests the turn context
  with a fake model (see [Built-in tool discovery](architecture/providers.md#built-in-tool-discovery)).

## Grok

- **Releases.** The source repository of the Grok CLI has no tags and can be older than the binary.
  To find a version, request `https://x.ai/cli/grok-<version>-<target>`: a real binary gives 200
  with `application/octet-stream`, and an unknown version gives a 404 XML body. `grok.sourceCommit`
  in `native-runtime.lock.json` names the newest source sync, not the exact binary.
- **Sign-in methods.** `grok agent stdio` advertises only `cached_token` and `grok.com`, also with
  `XAI_API_KEY` set. `grokAuthenticate` then uses `cached_token`. This is the expected behavior: do
  not raise the minimum version for it. To probe, start `grok --no-auto-update agent stdio` and send
  the same `initialize` as the client (`protocolVersion: 1`).

## Gemini (Antigravity)

- **Tools sent to the model.** Start `antigravity acp --gemini-dir=<temporary folder>
  --app-data-dir=antigravity-acp` with `AGY_LLM_GATEWAY_URL` at a local server and any
  `AGY_LLM_GATEWAY_API_KEY`. The server answers `GET /v1beta/models?pageSize=1000` and
  `POST /v1beta/models/<model>:streamGenerateContent?alt=sse` with SSE `data:` chunks of a
  `candidates` object. Each request has `tools[].functionDeclarations` and a `systemInstruction` with
  an `<mcp_servers>` block that puts each tool under `Eager:` or `Lazy:`. The CLI adds a required
  `toolSummary` string to each MCP tool schema. This needs no sign-in.
- **Sign-in.** The CLI keeps the Google sign-in in the macOS Keychain. A copy of the token file in a
  temporary home is not signed in.
- **Limits of a clean probe.** A probe on a clean CI runner with the fake gateway does not show
  faults that come from a signed-in account, the user's `~/.gemini` settings or other software on
  the computer. For such a fault, get the bridge request log or the CLI log from the user's computer.
- **"User location is not supported".** First search the CLI log for the country that Google
  detected: `Detected location: <country>` in `~/.gemini/antigravity-acp/log/acp-server-*.log`.
  The `"GL"` value on `https://www.youtube.com/` is not sufficient: on a Leaseweb server in the US,
  it was `US` for IPv4 and IPv6, but Gemini detected `IR` for the IPv6 address and refused each
  turn. To find the address family that causes the refusal, run the CLI in print mode once over
  IPv4 only and once over IPv6 only, with the same token. For IPv6 only, permit DNS on port 53: the
  resolvers of a server can have IPv4 addresses. On Linux, a copy of `antigravity-oauth-token` and
  `installation_id` in `$HOME/.gemini/antigravity-cli/` of a temporary home is signed in. When a
  hosted server is refused only over IPv6, make sure that its egress rules give the service user
  IPv4 only (see `docs/hosted-servers.md`). When they do not, run `leaseweb-bootstrap.sh` again.
  When both address families are refused, the refusal comes from Google or from the account. Do not
  block a CLI version in `provider-runtime-blocklist.json` without an A/B test of two versions with
  the same token and address. A block sends all clients back to the pinned version.

## Pi and Inception

- **Custom provider keys.** In Pi's `models.json`, write `apiKey` as `"$NAME"` to read the
  environment value. Pi sends a bare name as the key.
- **Parallel tool calls.** Mercury can send two dependent tool calls in one turn, such as a write and
  a read. Pi runs them at the same time, so the read can fail. The model then tries again.

## OpenCode

`scripts/opencode-agent-harness.ts` shows the isolation: a temporary `HOME` and XDG folders,
`opencode service set port <free port>` before the start (the running OpenBot holds the default
port), and a fake `mock/m` model through `@ai-sdk/openai-compatible`. The free OpenCode models share
one limit; over ACP, a turn past it fails with `data.errorName: "provider.free-limit"`.

## Devin

Run `devin acp` with a temporary `HOME` and XDG folders, and a low-cost model (`DEVIN_MODEL`). The
`devin-browser` sign-in opens the default browser of the computer, also with a fake `open` on
`PATH`. When that browser is signed in to Devin, the sign-in completes with no click. The credential
goes to `$XDG_DATA_HOME/devin/credentials.toml` of the probe. Delete it after the probe.
`static.devin.ai/cli/current/manifest.json` gives the newest version. Other channels refuse access.

## Hermes

A `HERMES_HOME` outside `~/.hermes` installs its own runtime at the first ACP start and changes the
user's `hermes` launchers to it. When you then delete that folder, the user's `hermes` stops. Use a
profile: `HERMES_HOME=~/.hermes HERMES_DISABLE_LAZY_INSTALLS=1 hermes profile create <name>
--no-alias`, run with `HERMES_HOME=~/.hermes/profiles/<name>`, then `hermes profile delete -y <name>`.
`scripts/hermes-prompt-settings-bench.ts` does this and stops when the launchers change. If the
launchers are broken, run Hermes's `ensure_install_launchers` with the Python of the user's Hermes
store and `HERMES_HOME` unset.

## CLIs from npm only

OpenBot has no Node runtime of its own, and the packaged app has the `runAsNode: false` fuse. A
built-in provider that ships only as an npm package must run under the managed Bun. Before you add
one, start its ACP mode under Bun with a fake model server. A native addon that needs V8 symbols
does not load under Bun.

## MCP sign-in

A server that supports Client ID Metadata Documents can still allow only some clients. Before you
add a `link` listing, open its `/oauth/authorize` with the OpenBot client ID
(`https://openbot.run/oauth/mcp-client.json`). An `unauthorized_client` error means that the server
does not allow OpenBot yet. The catalog smoke reads only the metadata, so it does not find this. A
server can also answer `initialize` with no sign-in and ask for it only on some tools, so check that
Connect starts the OAuth flow for such a server.
