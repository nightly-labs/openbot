# OpenBot benchmarks

Run commands from the repository root. Read the selected script in `package.json`
and check its options before use. Use a unique label for each run.

## Team API broadcast example

For a request to reduce host serialization, minimize `host.stringifyCalls` for 10 chat
clients. Check one client and the status stream for regressions. Use this small replay
for each sample.

```sh
bun run bench:team-api-broadcast --clients=1,10 --scopes=chat,status --deltas=100 --snapshot-every=25
```

Use the timestamped JSON path printed after a successful run. The next invocation
replaces `latest.json`. To inspect one report, set `report` to the printed path and run

```sh
jq '{hostWarnings, budgetFailures, rows: [.results[] | {
  clients, scope, events, deltas, snapshots,
  calls: .host.stringifyCalls, bytes: .perClient.bytes.max,
  messages: .perClient.messages, types: .perClient.messagesByType
}]}' "$report"
```

- Match rows by `clients` and `scope`. Check the input counts and all four rows.
  Inspect `host.probes` to find repeated work. For a traffic goal use
  `perClient.bytes.max`. Serialized host bytes can include data that never goes on the wire.
- Keep delivery intact. Compare message counts and types, check warnings and require
  an empty `budgetFailures`. The type counts are averages. They cannot prove that each
  client received the correct content in order. Check that behavior through the affected
  Team API path. For slow browser clients, `bun run test:team-api-backpressure` checks
  order and final state after a pause and resume.
- The process CPU values include the clients. Do not report them as host CPU.
  Fewer serialization calls alone do not prove lower latency.
- For a second workload, use `--clients=3 --scopes=chat,status --deltas=400` with the
  same snapshot interval. Collect both starting reports before the first edit.
  For an existing upper limit, the benchmark accepts a flag such as
  `--budget='{"10.chat.stringifyCalls":900}'`. Use the actual agreed limit.

## Other targets

| Target | Starting point | What to check |
| --- | --- | --- |
| Host with many agents | `bun run bench:host-scale --scale=small --label=hc-base` | Match `results` by scenario name. Compare `medianMs` or `p95Ms`, iterations and errors. The default scale is full. |
| Tool output | `bun run bench:tool-result-size` | Save `.openbot-build/tool-result-size/report.json` after each run. Check `status`, `failed` and `measurements.partsJoinToValue`. Character counts do not measure tokens. |
| Joined server connection | `bun run perf:remote --clients=web --runs=5 --label=hc-base` | Use the setup below. Compare `web.ttiMs`, first conversation time, failed requests and bytes. Check that the workspace-ready mark exists. |
| Desktop startup | `env -u ELECTRON_RUN_AS_NODE bun run dev:bench --scenario=s1-cold-empty --runs=3 --label=hc-base` | This measures the built app in `out/`. Use only when a current bundle for each version is available. Compare the same `startup.*` mark. |
| Mobile agent list | `perf:mobile-agent-load` in `scripts/mobile-agent-load-perf-e2e.ts` | Follow `apps/mobile/AGENTS.md` and device permissions. Match device, build mode, agent count and workload. Check `bootToListMs` or the same storm's `blockedMs`. |

For remote connection tests, follow [remote connect measurement](../../../../docs/architecture/servers.md#remote-connect-measurement).
Use this worktree's test client with `OPENBOT_DEV_SYNC_PROFILE=1` and the reported API
address via `--api`. Keep transport and latency fixed. Inspect `waterfall.md` under
`.openbot-build/remote-sync-perf/<label>/`. Pass the baseline `report.json` to
`--compare`. Keep cold starts separate from reloads. Desktop reloads and restarts
require `--allow-mutations`.

For streamed replies, `bun run perf:joined-stream --prepare` writes fake Codex and
prints the start command. It does not change a running host. Before a measured run,
confirm that this worktree's host started with the printed environment, including
`OPENBOT_CODEX_PATH`. The log file alone proves only that preparation ran.
If you cannot confirm the host setup, skip the run to avoid a real provider call.
The run changes the model and sends a message. Specify a test agent with `--agent`
and the local API address with `--api` before using `--allow-mutations`.

For provider work, inspect the matching `bench:*-prompt-settings` script before estimating
cost. Some desktop scenarios also run real CLIs. Prefer a local replay for payload size.
A replay cannot establish the model's success rate.
