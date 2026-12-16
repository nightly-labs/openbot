# Per-agent Codex executors

Use this experimental mode on a dedicated Linux controller with Workspace only Codex agents.
The operator starts one executor per agent. The controller keeps the account and the shared
Codex app-server. No executor receives the controller home, a Docker socket or a published port.
OpenBot does not provision executors when you add an agent. The setting applies to the
whole Codex client on that server. It applies to requests from joined clients too.
Leave other providers and backup models unconfigured on this test server. A provider switch
leaves this mode. Other providers keep their own permissions.

## Boundary

Codex 0.174.0 uses its experimental environments API. In this mode OpenBot disables the local
environment. It checks the selected agent ID, directory and roots before a turn. On cold resume it
binds the thread again and reads back the selection. Missing bindings and other access modes fail
closed for agent commands. A turn uses `externalSandbox` with restricted network access. Docker
enforces the boundary. This does not make nested Bubblewrap work.

- Each executor can read the image, runtime, its own process information and its own files.
  It can run image tools. Its writable areas include persistent `/work` and `/data`, temporary
  `/tmp` and `/dev/shm`, and normal Docker device files. Dependencies installed in the persistent
  areas survive replacement. Only loopback is available to the shell. Stage dependencies offline.
  The controller still connects to the model provider. This setting does not block provider-hosted
  features such as web search.
- The executor workspace is separate from the controller's workspace. OpenBot does not copy,
  synchronize or migrate files. Isolated agents can attach files from their controller
  workspace, Shared and folders granted to them. Keep private files out of Shared. Do not
  grant one agent another agent's workspace. Executor files are outside the attachment roots.
- OpenBot withholds MCP servers and browser tools from isolated Codex threads. It allows only
  direct attachment requests and the two routine status tools through the controller.
  This restriction also applies to interactive turns on the isolated client. Other clients
  keep their existing permissions.
- A scheduled routine in its own thread fails if Codex reports a negative command exit code
  (for example, a disconnected executor). Ordinary shell exit codes and denied tools do not
  force failure. The agent can recover or report failure with the routine tool.
- Use a trusted, single-tenant controller. The controller can access all channels. The launcher
  has Docker administrator privileges. Do not run it from an agent-writable checkout.

## Prepare the test server

Use a local rootful Docker daemon with AppArmor, Python 3, the repository's
`docker/seccomp.json` and a locally available, trusted OpenBot Linux image with
`/usr/bin/socat`. Use an immutable digest. Use an administrator-owned directory for runtime
files only. Verify the architecture-specific Codex release archive against the SHA-256 in
[`native-runtime.lock.json`](../native-runtime.lock.json) before extraction. Put
`bin/codex-exec-server`, `codex-path/` and `codex-resources/` from that package in the runtime
directory. They must be readable and the binaries executable by the executor UIDs.

Use two existing synthetic agent IDs from the test controller. Use a different unused numeric
UID for each executor. The controller defaults to UID and GID 1000. Set `--controller` if both
use another number. Use short, dedicated paths under a trusted parent. The launcher creates
the storage and channel directories. Run each command in its own supervised process on the
Docker host as administrator. Use a separate shell for each command. Set `IMAGE_DIGEST`
to the trusted executor image ID or repository digest. Set `SAGE_ID` and `IRIS_ID` to
the agent IDs, including the `agent-` prefix. Do not use display names.

```sh
python3 docker/codex-executor.py "$SAGE_ID" 1011 "$IMAGE_DIGEST" /opt/exec-runtime /srv/exec-data /run/exec-channels
python3 docker/codex-executor.py "$IRIS_ID" 1012 "$IMAGE_DIGEST" /opt/exec-runtime /srv/exec-data /run/exec-channels
```

Each launcher prints the container ID. The launcher accepts a private Unix socket connection
and relays bytes to a fixed endpoint in that container by ID. It generates a new capability
token at startup. Only the verifier goes to the executor. The controller connects through an
authenticated loopback WebSocket. Mount only the channel directory read-only in the controller.
For a Compose override, include these settings in addition to the original security options
and data volume. Use a controller image built with this change.

```yaml
services:
  openbot:
    image: "${CONTROLLER_IMAGE:?Set CONTROLLER_IMAGE to the local build}"
    pull_policy: never
    environment:
      OPENBOT_CODEX_EXECUTORS_DIR: /run/exec-channels
    volumes:
      - /run/exec-channels:/run/exec-channels:ro
```

Start the controller after the executors. When a launcher restarts, restart the test controller
to refresh the token. If the executor stops unexpectedly, the launcher exits with an error.
Check the container and channel paths before restarting. Do not reuse an agent ID or storage
directory for a different agent.

## Verify with synthetic agents

Use a Linux source checkout on the Docker host with Bun and dependencies installed.
Run as the controller UID and group. The release image does not include the test script.
Use a disposable account with no provider credentials. The script makes a temporary Codex
home and runs a local model fixture. Both executor launchers must be running.

```sh
export OPENBOT_CODEX_PATH=/opt/codex/bin/codex
export OPENBOT_CODEX_EXECUTORS_DIR=/run/exec-channels
bun scripts/codex-executors-e2e.ts "$SAGE_ID" "$IRIS_ID" 1011 1012
```

Use the pinned controller CLI path and the two executor UIDs from the launch commands.
Check `.openbot-build/codex-executors.json`. Both shells must report `/work` and the
expected UID. A different agent ID and a different access policy must fail before a model call.

For a scheduled test, put a different random value in each executor's `work/input.txt`
as its executor UID. Create one routine per test agent in a separate thread. Ask each to
copy `input.txt` to `result.txt` and return the contents. Compare the saved reply with
the input and output in each agent's storage. Check the file owner and routine status.
Stop one launcher and verify the next routine fails without a controller write.

## Rollback

Pause the test routines and stop the controller. Send SIGTERM to each launcher. Verify its
container stopped and its socket and token are gone. Keep the per-agent storage. Remove the
override and restart the controller to restore the original sandbox. Check the original workspace
before you resume routines. Never point the original controller at executor storage.
