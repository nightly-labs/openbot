# OpenBot as an MCP server

Design proposal, 2026-12-15. The [setup guide](../openbot-mcp.md) and
[remote access guide](../openbot-mcp-remote.md) describe the implementation and its limits.
The design below also covers future work.

The main process owns the listener, OAuth exchange, grant management, task tools and scoped
actions in `src/main/openbot-mcp-*.ts`. The owner and admins manage grants through the optional
`openbot-mcp-v1` Team API capability on protocol 10. Clients send jobs directly to the host.
The owner or an admin selects the scopes once. The server checks the key, allowed transport,
tools and targets on each call. API keys and peer credentials stay valid until revoked.
OAuth access, invitations and authorization codes have separate time limits.
A permitted write runs on its first submission.
The grant digest identifies the sender in the existing mailbox. Queued work checks the grant
again before the turn starts. Incoming task sessions omit the host's configured MCP servers.
The tool router can send a request to one selected specialist through the outgoing gateway.
A channel remains on one host. Its peers use scoped tools to participate.

## Decision

Give each OpenBot host one catalog of actions that a person can delegate. Let an external app
or another OpenBot host call those actions through the Model Context Protocol (MCP). Each
connection starts with no access. The host that owns the data makes the final decision.

For example, a developer connects an editor to the Review agent on the team's server. The editor
sends a patch as text. The developer can close the editor, see the task in OpenBot, stop it there,
or read the review when the editor reconnects. An agent on a second server can use the same flow.
Neither caller needs access to the Review agent's previous conversations.

MCP fits discovery, typed requests and results. OpenBot still owns identity, permissions,
delivery, storage and recovery. Keep the Team API for interactive clients, live events, sync,
large file transfers and remote screens. Use a webhook when the only need is to trigger a
known routine. Use MCP when the caller must discover actions, ask for work or follow up.

The first product decision is what it means to connect two servers. Start with a request
and a reply. A shared channel also needs rules for who can join, where the history lives,
and how each server handles edits, deletes and members who leave. A two-way connection
alone does not answer those questions.

## What exists

At `961b461855`, the [desktop manifest](../../packages/contracts/src/ipc-endpoints.ts) has
994 requests and 74 events in 69 groups. Of the requests, 542 have a scope field.
The [agent catalog](../../src/backend/agent/tool-catalog.ts) has 140 OpenBot tools and 35 browser
tools. These counts describe different interfaces. Neither measures user action coverage.

- The [MCP gateway](../../src/backend/agent/mcp-gateway.ts) calls installed servers. The
  [Team API MCP routes](../../src/main/team-api/route-mcp.ts) manage those connections.
  Keep incoming access separate from the apps that agents can use.
- The [local MCP bridge](../../src/backend/local-mcp-bridge.ts) binds a provider call to an
  agent thread and turn. Keep its temporary credentials private. Reuse schema definitions where
  the meaning matches. An agent's [send_message](../../src/backend/openbot-tools.ts) accepts
  paths on its computer. A remote caller must never supply a path on the receiving computer.
- The [Local scripts API](../automation.md) already supports a queued receipt, a later answer
  and rate limits. Preserve its opt-in and credentials. A grant for Local scripts conveys no
  MCP rights.
- The [task route](../../src/main/team-api/route-agent-tasks.ts) supports start, read, send,
  stop, close and reopen. A read returns a conversation. A delegated request needs a narrower
  result. [Member roles](servers.md#roles) also give a member with chat access the right to
  answer approvals. A member session would give an app too much access.

## What the user controls

Add **Connected apps and servers** in Server Settings. Show incoming access separately from
outgoing connections. Let an owner or admin enable incoming access and choose eligible targets.
A member can grant an app only the subset the host permits and the member can use.

1. Show the app or verified server, destination host, selected agents or workflows, permitted
   actions, data returned and usage limit. Start with one target. Show who pays for runs.
2. Offer presets for reading selected data, requesting work and managing selected objects.
   Show the exact permissions before the user connects. New tools require a new grant.
3. Label each incoming task with the source app or server and the authorizing person. Show
   the same activity, stop and revoke controls on desktop, joined desktop, web and
   native mobile. List the last use, outcome and cost when available.
4. Let the user suspend, resume, revoke or reconnect. Revocation blocks new calls,
   queued starts and later reads. Request a stop for active work. Explain which
   effects have already happened and which data has already left the host.

Add an optional Team API capability for these controls. Hide them on older hosts. Keep
[released protocol meanings](../../packages/contracts/AGENTS.md) intact.

## How to cover the UI

Inventory **user outcomes** across desktop, web and mobile. Track each outcome with its UI
entry points, service operation, input and output schemas, required role, grant,
reverse action, host capability and end-to-end check. Map every desktop request to an outcome
or record why it is internal. Include flows outside desktop IPC. A new action needs a recorded
decision. Report exposed, device-only and deferred outcomes separately.

| UI area                                       | Example outcomes                                                     | Proposed treatment                                                                                       |
| --------------------------------------------- | -------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------- |
| Agents, chats and tasks                       | Find an agent, start work, reply, read a result, stop, close, reopen | Start with work created by the caller. Grant history and existing chats separately.                      |
| Channels, search and memory                   | Search, read, post, pin, unpin, remember, forget                     | Limit search, counts, snippets and replies to permitted sources. Confirm sharing with a new audience.    |
| Routines and workflows                        | Inspect, run, inspect output, pause, resume, edit, restore           | Separate execution from editing. Check the saved version and inputs.                          |
| Library, tables and dashboards                | List, read, upload, update, export, publish, withdraw                | Use scoped file references and size limits. Separate private changes from publication.                   |
| Email, connectors, skills and installed tools | Draft, send, enable, disable, install, remove                        | Authorize each integration and destination. Require review for new code and outward sends.               |
| Server, members, providers and usage          | Read usage, change settings, invite, revoke, restart                 | Separate admin permissions. Require a person for changes to access or credentials.                       |
| Browser, device, wallet and secrets           | Request a takeover, payment or sign-in, choose a local file          | Hand control to the person in OpenBot. Never return credentials or let a caller approve its own request. |
| Window and device preferences                 | Open a panel, arrange tabs, change the local theme                   | Keep on the device. Offer a link to the relevant screen when useful.                                     |

For example, [workflow export](../../src/main/ipc/workflow-handlers.ts) combines a host read
and a local save dialog. Expose the authorized export as a file reference. Let the caller choose
where to save it. A combined action can need several permissions.

Publish named tools with stable schemas, filtered and paginated by grant. Enforce the same
checks on direct calls and result reads. Provide small tool sets by use case for clients with
limited context. Avoid arbitrary IPC dispatch, SQL, shell commands and automatic access to
all installed MCP servers. The [MCP tools specification](https://modelcontextprotocol.io/specification/2026-07-28/server/tools)
allows discovery to depend on authorization.

## Connection paths

Run the MCP endpoint on the host. Keep transport and credential checks in `src/main`.
Put public schemas in `packages/contracts`. Use the existing host services for authorization
and execution. Share each operation with UI callers, including its access checks, before
publishing it. Keep the grant and receipt records on the receiving host.

- **Local app.** Offer a client-launched stdio adapter. Pair it with one host and one app
  grant through OpenBot. Store the credential in protected local storage. Keep it out of
  command arguments, configuration examples and logs.
- **Network app.** For a reachable host, offer Streamable HTTP on an opt-in HTTPS endpoint
  at `/mcp`. Use OAuth with protected resource metadata, PKCE for interactive authorization,
  short-lived tokens for that endpoint and origin validation. Never forward a client token to
  another service. See [MCP transports](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports),
  [authorization](https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization)
  and [HTTP requirements](https://modelcontextprotocol.io/specification/2026-07-28/basic/transports/streamable-http).
- **OpenBot A calls B.** A acts as the MCP client. B approves a one-way grant tied to A's
  verified host key and the permitted targets on B. A controls which local users and agents
  may use it and which data they can send. B issues its own short-lived credential after
  proof of key possession. A can collect its answer on the same grant. B needs a separate
  grant to start new work on A. Block onward delegation initially, including a return to A.
- **Server links.** Two hosts of the same owner link without a public address. Host A asks the
  account service for a `peer` ticket (`POST /v2/remote/hosts/<A>/peer-ticket`, host credential).
  The account service checks that one owner has both hosts and returns a ticket for host B with
  `peerHostId: A`, plus B's public key, which A pins. Signal sends a peer only to a host that said
  `peerClients: true`. B opens no member session for it. It answers only the compatibility read and
  `POST /v1/openbot-mcp/link`, and only while it has a link grant for A. The grant covers all
  agents that are not hidden, also with Full access or Computer Use, and all actions except
  delegation. A exposes B to its agents as an MCP server at `http://127.0.0.1:<port>/link/<B>/mcp`
  with a local bearer token. A response is limited to 1.5 MiB.
- **Private hosts.** A local adapter or peer needs an encrypted path to a joined host.
  Evaluate [Team transport](team-api.md) for this path. Its [current ticket](../../src/main/team-webrtc-host-peer.ts)
  opens a member session. A restricted ticket and routing for MCP calls are new work. Never
  fall back to a member session if a host lacks this support. A
  cloud app cannot reach a private host with a URL alone. Keep chats, files and commands
  out of the account service. Do not open a public port automatically.

Test both the installed SDK's `2025-11-25` handshake and the `2026-07-28` per-request protocol.
The private bridge returns method-not-found for `server/discover`. Verify SDK support before
claiming both versions. See [MCP compatibility](https://modelcontextprotocol.io/specification/2026-07-28/basic/versioning).

## First working flow

Expose five tools for a single task. Names and fields below are proposed. Use an opaque
task reference for the conversation and a separate receipt for each request in it.

1. `list_agents()` returns the granted targets with an ID, name and short description.
2. `start_task(agentId, text, requestId)` creates a separate task and returns
   `{taskRef, receipt, state: "queued"}` after the host records it.
3. `get_task_result(receipt)` returns the state and, when ready, the answer for that request.
   Return no main chat, unrelated messages, tool traces or private reasoning.
4. `send_task_message(taskRef, text, requestId)` adds a follow-up with a new receipt.
5. `stop_task(taskRef, requestId)` requests a stop. Report the actual outcome if completion
   wins the race. Closing the client only ends its wait.

Use structured results with a short text summary. Support queued, running, waiting for a person,
completed, failed and stopped states. An agent can ask a person for input during a task.
The caller can poll for a result but cannot answer the agent's permission requests.
Optional MCP task support can use the same receipts. No callback or reverse connection is necessary.

For example, after a network failure A repeats the start with the same request ID. B returns
the original receipt. If A lost the connection before B accepted the request, A shows the
outcome as unknown until it can reconcile. Never report delivery merely because A queued it.

## Rules the receiving host must enforce

- Validate input once at the boundary. Call the same domain operations as the UI. Recheck
  the grant, sponsor's current rights, target, host policy and limits before execution,
  after a wait and before returning data. Bind references to the grant and host. Treat an
  inaccessible object as absent. Keep credentials, authorization and sender identity out
  of tool arguments.
- A separate task does not isolate a powerful agent. A full-access agent can read other
  files and use its own accounts. Start with a dedicated restricted agent, clean context,
  explicit data sources and an enforced tool allowlist. Disable shell, browser, inherited
  memory, external sends and delegation for this trial. If the runtime cannot enforce the
  limits, refuse the run. Treat remote text and results as untrusted input.
- Persist the grant, request ID, operation, target, input digest and receipt on the host.
  Reject a changed payload for the same key. Scope the [existing retry key](../../src/backend/agent-service.ts)
  to the grant, action and target. Define a retry window and test restart recovery. Do not
  automatically retry [routine starts](../automation.md) until they also have durable keys.
- Set per-grant request, concurrency, time and spend limits. Keep an audit record of caller,
  sponsor, target, operation, decision, time, receipt and outcome. Exclude message bodies
  and tokens. Redact secrets on all output paths. Update the privacy notice before release.

## Validation and release order

1. Test the five tools with an independent local MCP client and a restricted agent.
   Confirm that the UI shows the same task and that either side can stop it.
2. Connect a network app and a second OpenBot host to the same target over HTTPS. Drop the
   reply after acceptance, restart B and retry. Expect one task and the original receipt.
   Verify that neither caller can list, read or stop the other's work.
3. Revoke during a wait, remove the sponsor's access and retry a request ID with different inputs. Each
   case must block execution. Check that the agent cannot reach private data indirectly.
   Test private routing without public ingress and verify older hosts keep working.
4. Expand by UI area. Test each action and its reverse through the real host, including
   hidden targets, permission changes and errors. Add shared channels or autonomous
   forwarding only after defining ownership, retention, cost and loop limits.

Validate the idea with two people who already ask an agent to review work. Give one an
editor and the other a second OpenBot server. Each should connect, predict exactly what the
other side can read, submit a review, recover the answer after disconnecting and revoke
access without copying a token. If both only need to start a fixed routine, compare that
flow with the existing webhook before expanding the catalog.

The existing checks for [agent access](../../scripts/agent-message-access-e2e.ts),
[local automation](../../scripts/automation-cli-e2e.ts) and
[MCP cancellation](../../scripts/mcp-question-cancel-e2e.ts) passed on this checkout.
The [MCP task check](../../scripts/openbot-mcp-e2e.ts) runs in the agent access check. It uses
the OpenBot MCP client, a real task service and a simulated provider. A public OAuth endpoint,
the management screens and native host pairing are future work. A live two-host exchange and
other clients remain unverified.
