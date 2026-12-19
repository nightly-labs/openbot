# Providers

To add a provider, or to see how a provider signs in on a joined server, read
[Integrations and sign-in](integrations.md#add-a-provider).

## Built-in tool discovery

`agent/tool-catalog.ts` exposes eleven direct tools and three discovery tools to every adapter.
Claude uses its native question tool instead of `ask_user`. The direct tools are `ask_user`,
`attach_files_to_response`, `list_agents`, `send_message`, `search_memories`, `remember`,
`forget_memory`, `react_to_user_message`, `request_api_key`, `routine_no_update`, and
`routine_report_failure`. `generate_image` and `generate_video` are direct tools too: as a
deferred tool behind `tool_call`, Claude did not find `generate_video` and made a video with ffmpeg.
`list_media_models` stays behind `tool_call`. The guidance tells an agent with its own image or video tool,
such as Codex `image_gen`, to use that tool. It uses the credits tools only when the user asks for
OpenBot credits, or names a model that its own tool cannot make. External plugin registration stays with each provider adapter.

A Claude session of a channel thread also gets `channel_result` and `channel_reply` as direct tools,
and names them in `CLAUDE_CODE_TERMINAL_MCP_TOOLS`. Their accepted call tells the agent to end the
turn with no more text. Without the variable, Claude Code asked the model for a visible answer, and
the agent wrote its result again (#6923). The CLI reads only direct tool names, not a `tool_call`.
The two tools are always loaded (`alwaysLoad`): behind the CLI's tool search the model did not see
them, and it used `tool_call`, as the channel instructions say for a tool that is not in its list.
Claude gets a refused call of these tools (`accepted: false`) as a failed call, so the CLI still asks
for an answer after it. The other providers keep the refusal as a result. Other threads do not get
these tools, so their requests do not grow.

Every Claude session also names `routine_no_update` in `CLAUDE_CODE_TERMINAL_MCP_TOOLS`. Its `quiet`
result tells the agent to end the turn with no text. Without it, the CLI asked again, and after a
teammate's request the agent wrote its result once more in the user's chat (#7465). Each other result
of the tool (`shown`, or a refusal) reaches Claude as a failed call, so the CLI still asks for the
answer that someone waits for.

`tool_search` uses local keyword matching. Exact names come first, then word matches, with stable
catalog order for ties. It returns five results by default and at most ten. It accepts `queries`, or
one `query` string, because models often send one string. Up to three strong results, an exact name or
queries that contain each word of the tool name without its namespace, include the original schema and guidance, so the agent can call them
without a describe step. Each model step sends the full context again, so one step less saves more
input than the added schema costs. A query word that is only in the namespace, or one shared verb
such as "read", does not make a result strong. The other results have a short description only. When a
strong result is an `openbot_browser` tool, the results also include `openbot_browser.run_script` with its
schema. Agents search for the single actions that they know, such as click, and otherwise do not find the
multi-step tool (see [Browser](browser.md)). The instructions tell the agent to reuse schemas it has.
The agent can request up to ten missing schemas in one `tool_describe` call. It can group independent
file reads in one command or model response. Each approval stays separate. A search with ready schemas, and each
`tool_describe` result, starts with a `call` note: the tools are not direct tools, so run them with `tool_call`.
Claude loads its own deferred tools with a search and then calls them directly, and it called a found
`openbot.list_workflows` as `mcp__openbot__list_workflows`. A search that names a workflow does not get the
browser note. `tool_describe` accepts `names`, or
one `name` string, and returns the original schemas for up to ten qualified names, plus guidance from
`agent/tool-guidance.ts`. Identical guidance appears once per response. The initial catalog lists
names without schemas.

`tool_call` accepts `{ name: "namespace.tool", arguments: { ... } }`, and `tool` as an alias of `name`, because
a refused call costs a model step. The router resolves only
original built-in names. It preserves the request, thread, turn, and call identifiers and the abort
signal, then enters the same dispatch as a direct call. Existing decoders, secure browser input,
approval cards, image results, cancellation, and message idempotency remain at their existing owners.
A discovery tool cannot call another discovery tool. Old direct calls still reach their handlers.

The visible definitions are part of the existing tool configuration fingerprint. A catalog change
uses the existing session replacement or resume path; it does not reset the agent or its visible
conversation. Claude builds its SDK MCP server from the same visible definitions. ACP, Pi, and Muse
receive them through the local MCP bridge.

`agent/developer-instructions.ts` puts stable rules first, profile and workspace settings next,
and memories last. Detailed browser, administration, routine, hosting, data, and visual guidance
loads through `tool_search` or `tool_describe`. Essential secret handling and untrusted-content rules stay in the
permanent instructions. Each rule has one place: the Vault, wait, and memory-selection details are in
their tool guidance or descriptions, and the teammate reply format and the rule against
acknowledgement loops come with each teammate message (`agent/delivery-content.ts`). ACP and Muse still insert these shorter instructions on each normal turn.
Retention after compaction is not assumed. Compaction thresholds are unchanged.

`bun run check:agent-context` measures the instruction text, the visible tool definitions, the
catalog, and the guidance in bytes, and fails when one of them grows. See
[Agent context budget](../development-checks.md#agent-context-budget). Schemas and guidance loaded
later add context and can add model steps. Provider prompts, external plugins, caching, billing, and
native model serialization are outside this measurement.

Claude Code adds its own system prompt, tools, and skill listing to each Claude request.
`claude-client.ts` turns off the bundled skills that cannot work in an OpenBot agent, lists the
bundled coding skills by name only, and turns off Remote Control, commit attribution, and the tools and
agent types made for a Claude Code host (`CLAUDE_HOST_TOOLS`). These flag settings come before the
user, project and local settings, so the client leaves out a skill override for a user or project skill
of the same name, and each key that a settings file that the query loads sets. Git instructions and the built-in
`general-purpose`, `Explore`, `Plan` and `web-fetch` agents stay. `bun run bench:claude-prompt-settings`
runs real Haiku turns and reports the prompt tokens, tools, and skills of each settings variant in
`.openbot-build/claude-prompt-settings-bench/report.json`. `bun run smoke:claude-agent` runs one agent
session through the core tools, a subagent, a skill, a deferred tool, and a commit, and writes
`.openbot-build/claude-agent-smoke/report-setup-<on|off>.json`.

"Use my Claude Code setup" (`settingSources` in `claude-client.ts`) is off by default, also after an
upgrade. The user's agents, skills and plugins make each request of each agent larger, and a user
with many agents pays for that on each turn. Do not turn the default on again.
`scripts/home-agent-skills-e2e.ts` tests the setup on.

When the user sets `ENABLE_TOOL_SEARCH=auto` and Claude uses the first-party API, OpenBot sends
`true`. Below its token threshold, `auto` turns tool search off, and each request then carries all
tool schemas. Claude Code can also defer the tools of an SDK MCP server, the direct OpenBot tools
included, behind its own `ToolSearch`. Then the model needs one more request to find a tool, or it
does not find it. When a feature depends on an agent that calls an OpenBot tool, make the tool direct
(`DIRECT_NAMES` in `agent/tool-catalog.ts`), set `alwaysLoad` on it for Claude, and give the exact
argument names in the instructions, because the model guesses them. Agents seldom search for a tool
that is only behind `tool_call`. To check, count the `ToolSearch` calls in the bench transcripts.

A toolless Claude call (`generateTextWithoutTools`) sends a plain system prompt and no tools in place
of the `claude_code` preset. It also works with a subscription sign-in. Background calls use the
lowest effort of the model above `none` (`withBackgroundEffort`). `scripts/background-call-bench.ts` measures the toolless
calls of Claude and Codex.

Pi adds its own system prompt, tools, and skill listing to each request of the Pi-based providers
(`pi`, `inception`, `deepseek`, `openrouter`). The MCP extension of `pi-mcp.ts` removes Pi's `<docs>`
section, which gives the paths of Pi's own documentation, from the copy of the messages that each
request gets (`context_with_system`). A prompt returned from `before_agent_start` would also drop the
`<mcp_servers>` section that names the user's deferred servers. The OpenBot bridge hides
`request_api_key` and `suggest_marketplace_app` from Pi (`PI_SEARCH_ONLY_OPENBOT_TOOLS`). The agent
finds and runs these two tools through OpenBot's `tool_search` and `tool_call`. They are `hidden`, not
`deferred`: a deferred tool adds Pi's own `tool_search` and an `<mcp_servers>` line. `ask_ui` stays
declared for its confirm card. The user's Pi settings, extensions, and skills stay, and a user extension
can still change the prompt. `bun run bench:pi-prompt-settings`
runs real Mercury turns and reports the system prompt sections, tools, and prompt tokens of each
variant in `.openbot-build/pi-prompt-settings-bench/report.json`. `bun run smoke:pi-agent` runs one
agent session through the core tools, a commit, and a hidden tool, checks each request, and writes
`.openbot-build/pi-agent-smoke/report.json`.

Codex adds its own base prompt, tools, and skill listing to each Codex request.
`agent/codex-prompt-settings.ts` turns off `features.tool_suggest` and `features.recommended_plugins`,
also when the user's `config.toml` turns them on: their `list_available_plugins_to_install` and
`request_plugin_install` offer Codex plugins and ChatGPT apps that OpenBot cannot install, and the agent
then tells the user about a prompt that never shows (#8515). It also turns off the skills about the Codex
app (`CODEX_UNFIT_SKILLS`). This includes `visualize:visualize` of the `visualize` plugin: its chart
reference (`visualize{"path":…}`) shows only in the Codex apps, so an OpenBot agent shows a chart in
the ways that OpenBot draws, such as `html_render` (#17594). The thread value of `skills.config`
replaces the whole list, so the user's own entries go first and OpenBot adds only the skills that no
entry names. On Codex 0.166 and GPT-6 Luna these settings remove about 1,050 input tokens from each
request: `request_plugin_install` about 430
and the five skills about 620. Skill descriptions (about 2,950 tokens) and image generation (about 600)
stay, as agent capabilities. `bun run bench:codex-prompt-settings` runs real turns and writes
`.openbot-build/codex-prompt-settings-bench/report.json`. `bun run smoke:codex-agent` runs one thread
through `update_plan`, the shell, `apply_patch`, a subagent, a skill, a deferred OpenBot tool, Codex's
own web search, and a commit, and writes `.openbot-build/codex-agent-smoke/report.json`.

Codex `thread/resume` ignores `developerInstructions`, and `thread/inject_items` only adds items. So
the context that can change during a session, such as memories and section teammates, goes with each
turn (`turnContext` in `app-server-client.ts`). A resume also sends `CODEX_FEATURES_CONFIG`: without
it, the goal tools come back and the cached prompt prefix changes. `scripts/codex-turn-context-e2e.ts`
tests this with a fake model.

Codex keeps its own inline web search (`web__run`, about 2,450 tokens in each request). Agents on a
provider with no web search of its own (the Pi-based providers and custom ACP agents) get the deferred
`openbot.web_search` instead (`AgentService.searchWeb`; `OWN_WEB_SEARCH_PROVIDERS` in
`agent/tool-catalog.ts` lists the providers whose CLI searches). It
runs one side Codex thread that can only search the web (`generateTextWithoutTools` in `webSearch` mode)
on the Codex sign-in of this computer, and returns a short answer with source URLs. A search has two
requests, about 13,500 input tokens on GPT-6 Luna. The side thread turns off the permissions,
environment, collaboration and skill texts (about 2,060 tokens in each request), and all toolless
threads set `agents.enabled = false`: the model catalog turns on the multi-agent tools for each GPT-6
model, and only this key turns them off (about 1,560 tokens). `bun run bench:codex-web-search` (writes
`.openbot-build/codex-web-search-bench/report.json`) compares both on a Codex agent, in a chat of seven
turns with three searches: `openbot.web_search` used 7% fewer input tokens but 8% more uncached tokens,
because the first request of each side thread misses the prompt cache, and each search turn took 9.5 to
12 seconds against 4 to 6 seconds inline. Both gave the same answers. For that reason a Codex agent does
not get `openbot.web_search`.

For version-specific API or library code, OpenBot asks agents to check the local types or
documentation that matches the version. If these sources do not confirm the fields and values,
the agent should use its existing web search to find the official documentation or source.
The agent should use only public search terms, follow offline requests and identify details
that it could not verify. This instruction does not change the provider's search settings.

### Automatic API references

For every provider, the host checks a single coding request in the agent's main chat for
a supported package and an exact version. It skips offline requests, slash commands, batches,
resumed work, channels and routines. For Codex, the host also checks that web search is set
to live. For other providers, the host makes the request directly without a Codex account
or a provider search tool. It does not read their native search settings.

The host passes the excerpts as context for that turn. It keeps the original user message
in OpenBot chat history. `openbot.web_search` does not use the lookup. It always runs the
usual search process, so an agent can find details that the excerpts do not contain.

[The lookup](../../src/backend/agent/api-reference.ts) reads TypeScript declarations from
the public npm archive for the requested version. It reads `.d.ts`, `.d.mts` and `.d.cts`
files and skips duplicate declarations. It supports `openai`, `@anthropic-ai/sdk`,
`stripe`, `@slack/web-api`, `@octokit/rest`, `@supabase/supabase-js`, `discord.js`, `zod`,
`viem` and `ethers`. A request to disable semantic search in API parameters can still
use this lookup. An instruction to avoid web search or work offline takes precedence.

The host removes the package name, version and common coding terms from the search text.
It checks for a match outside documentation comment lines. At least one candidate must
match two terms, or one term of six or more characters for a short query of up to four terms.
The host gives priority to identifiers and field names that match the request. It selects
one module format per file and can include short string choices from a type alias in the
same file. These checks use text matches. They cannot establish that the excerpts contain
every field or that a value is valid. When there is no relevant match, automatic lookup
adds no context.

For `@octokit/rest`, the host reads public npm metadata for that release and follows
`@octokit/plugin-rest-endpoint-methods` and `@octokit/types` to `@octokit/openapi-types`.
It selects the latest compatible stable version for exact, caret and tilde dependencies
with a positive major version. The host checks only those four package names. It does
not follow URLs in the metadata or read a project lockfile. A local installation can
have an older compatible version. The host selects the request parameters and JSON
body for the named operation when it finds a matching declaration.

For Telegram Bot API requests it uses the public reference page only
when the current version matches. The source receives only the public URL. The host ranks
excerpts locally and sends them to the model as untrusted context for the turn.
It does not install or run the package. The lookup has a 4.5 second limit.
If there is no match or the lookup fails, the turn continues with the usual search tools.

### API coding benchmark

Run `bun scripts/codex-api-bench.ts` to check the task fixtures offline. Add `--live` to run
the 20 tasks through the OpenBot agent service. Each task uses a new agent and database.
The default provider is Codex with GPT-6 Luna, low reasoning effort and live web search.
The benchmark disables the shell and browser for Codex. By default the agent service
automatically gets API references. The agent can still search for missing details.
Use `--live --native` to let the agent choose when to search without the automatic lookup.

Use `--provider=claude`, `--provider=grok` or `--provider=antigravity` with a local sign-in
to run the same checks with Claude Haiku 5.5, Grok 4.7 Build Fast or Gemini 4 Neon.
For example, run `bun scripts/codex-api-bench.ts --live --holdout --provider=grok`.
These runs use the model's default reasoning effort. The benchmark declines requests for
interactive approval. It limits Grok's built-in tools to web search and fetch. It permits
Grok to read the public npm registry, unpkg, jsDelivr and raw GitHub files. If a declined
request interrupts the turn, the task counts as a failure. A connection or sign-in error
stops the run. Resume from the last saved report after the provider is available.
Tool availability and reasoning effort can differ between providers. The summary omits
cost and native search counts when the provider does not give comparable usage data.
Compare the scores for tasks with and without a reference separately. The two groups
contain different tasks. To measure the effect of the lookup, run the same provider
and task set again with `--native`.

The [20 tasks](../../scripts/codex-api-tasks.ts) use the published types for
[`openai@7.74.1`](https://www.npmjs.com/package/openai/v/7.74.1),
[`@anthropic-ai/sdk@1.21.0`](https://www.npmjs.com/package/@anthropic-ai/sdk/v/1.21.0),
[`stripe@23.3.0`](https://www.npmjs.com/package/stripe/v/23.3.0) and
[Telegram Bot API 10.5](https://core.telegram.org/bots/api-changelog#november-22-2026).
Use `--unseen` to select 16 tasks from eight other SDKs. To compare the two search modes,
run `bun scripts/codex-api-bench.ts --live --unseen` and then
`bun scripts/codex-api-bench.ts --live --unseen --native`. The two runs use the same
prompts, model, input pairs and checks. Each task starts with a new agent. No task installs a
package or calls the target API. The first run uses automatic retrieval where available.
Both runs allow the agent to search. A task counts in the total even if no excerpt was available.

The [second set](../../scripts/codex-api-tasks.ts) has two tasks per package. It covers
[`@slack/web-api@8.8.0`](https://www.npmjs.com/package/@slack/web-api/v/8.8.0),
[`discord.js@14.28.1`](https://www.npmjs.com/package/discord.js/v/14.28.1),
[`@supabase/supabase-js@2.120.0`](https://www.npmjs.com/package/@supabase/supabase-js/v/2.120.0),
[`viem@2.58.13`](https://www.npmjs.com/package/viem/v/2.58.13),
[`@octokit/rest@22.0.1`](https://www.npmjs.com/package/@octokit/rest/v/22.0.1),
[`zod@4.6.7`](https://www.npmjs.com/package/zod/v/4.6.7),
[`ethers@6.17.0`](https://www.npmjs.com/package/ethers/v/6.17.0) and
[`resend@6.45.0`](https://www.npmjs.com/package/resend/v/6.45.0).
The two Resend tasks check behavior outside the automatic lookup list.
The Octokit checks use the request fields from
[`@octokit/openapi-types@30.0.0`](https://www.npmjs.com/package/@octokit/openapi-types/v/30.0.0).
The pinned REST SDK resolves to [27.0.0](https://www.npmjs.com/package/@octokit/openapi-types/v/27.0.0).
That declaration lacks the `return_run_details` field that the `workflow-run` check expects.
Keep this task in historical comparisons and report the score without it separately.
The `assistant-search` check requires an explicit `content_types` field even though
[Slack defaults to messages](https://docs.slack.dev/reference/methods/assistant.search.context/).
The checks compare the returned objects exactly. They do not measure equivalent server behavior.
In a direct run, a retrieval status of `failed` means the agent received no excerpt.
This includes skipped requests. A status of `used` means the agent received an excerpt.
It does not tell you if the excerpt contained the needed fields.

Use `--holdout` for the [third set of 16 tasks](../../scripts/codex-api-tasks.ts).
Run `bun scripts/codex-api-bench.ts --live --holdout` and then
`bun scripts/codex-api-bench.ts --live --holdout --native`. Compare the two groups separately.

- The odd-numbered tasks use eight packages outside the automatic lookup list. The packages are
  [Notion](https://www.npmjs.com/package/@notionhq/client/v/5.35.2),
  [Amazon S3](https://www.npmjs.com/package/@aws-sdk/client-s3/v/3.1190.0),
  [Pinecone](https://www.npmjs.com/package/@pinecone-database/pinecone/v/10.0.0),
  [SendGrid](https://www.npmjs.com/package/@sendgrid/helpers/v/8.0.0),
  [Mapbox GL JS](https://www.npmjs.com/package/mapbox-gl/v/3.37.0),
  [Sentry](https://www.npmjs.com/package/@sentry/core/v/11.27.0),
  [Algolia](https://www.npmjs.com/package/@algolia/client-search/v/5.67.0) and
  [Google Gen AI](https://www.npmjs.com/package/@google/genai/v/3.9.0).
  The agent can choose to search in both runs. A difference in this group alone does not
  measure an effect of automatic lookup.
- The even-numbered tasks use other parts of six SDKs from the second set. They cover
  Slack canvas edits and bookmarks, GitHub check annotations and review comments,
  Discord invites, viem block subscriptions, Zod datetime validation and ethers log filters.
  The GitHub checks use the declarations from OpenAPI types 27.0.0.

QuickJS runs each function with the example input and a second input that the model does not see.
Both results must match the specified request fields. The benchmark makes no calls to the target APIs.

The script saves each result in `.openbot-build/codex-api-bench/report-<timestamp>.json`.
Use `--report=<path>` to check the saved replies and print the totals offline.
The full score uses the live checks made before redaction. If redaction prevents execution,
the separate `replay` count excludes that task and lists its ID under `skipped`.
Add `--live` to finish an interrupted run in a new report. The Codex report counts completed
web search calls. Turn time includes search and excludes startup. Cost estimates use
OpenBot token rates and exclude search fees. The totals include lookup time. The lookup needs no
extra model request. Each row keeps the lookup time, source and status in `retrieval`. Replay and resume use the provider, model, mode and task set in the saved report.
Reports without a `suite` field use the original 20 tasks.

## History retrieval and replacement sessions

A replacement provider session receives a handoff of at most 32,000 characters, including headers
and message identifiers. The budget reserves 24,000 for recent messages, 4,000 for older excerpts,
2,000 for captured work steps, and 2,000 for instructions and references. Unused space can hold more
recent text. Large latest user and assistant messages keep their start and end. Excerpts are not
semantic summaries. Handoff construction stops reading pages when its packet is full and does not
start old provider processes to get work steps. Existing stored conversations and summaries remain.

Two deferred tools recover omitted text without model calls for search or summarization:

- `history_search` searches the calling conversation, with five results by default and ten maximum.
  Each excerpt is at most 400 characters. Its serialized tool result is at most 8,000 characters.
- `history_read` returns recent messages, a named message, or a page before a returned cursor or
  a returned `messageId` of the same conversation.
  A read of one visual reply by its `messageId` gives the page title and then the text of the page
  (`visual-page-text.ts`); a page with no text outside its scripts gives its source. In a list, a
  visual reply has only its title and a `page` hint.
  It returns ten messages by default and twenty maximum, within a 16,000-character serialized result.
  `nextOffset` continues a large message. With `includeWorkSteps`, `nextWorkStepsOffset` can be passed
  as `workStepsOffset` to continue a large or heavily escaped capture. Captures contain selected work
  steps, not raw provider reasoning or full tool results. Missing or corrupt captures do not block chat.

New captures use `provider-work-steps/v2` and the unique database session ID. Two providers can
use the same native session and turn IDs without sharing captures. Legacy capture files have no
ownership record. They remain on disk while their sessions remain recorded, but are not served as
history or handoff evidence. A new capture restores work-step access; saved chat text is unchanged.

The router requires an exact native-thread binding and the loaded client. It never falls back to
the personal conversation. Database reads check thread ownership and canonical conversation order.
The latest context-reset marker excludes earlier messages. Cursors name a stored anchor and the
current reset; supplied ordering values are not trusted. File reads are followed by another check
of reset, message existence, and message content. Channel history continues through `channel_history`
and its assignment checks. Messaging history stays within the current link's execution thread.

Claude model and effort changes use its live setters at the next turn, without replacing the
native session or restarting its query. Standing instruction or access changes retain the existing
refresh path. No-op profile saves do not unload sessions. Logs count provider-session starts by
reason and Claude configuration restarts, without conversation text.

Memory refresh behavior remains unchanged. The Codex fake-provider test proves that updated
instructions are sent on resume; it does not prove native model adoption. Claude prompt snapshots
stay off so they cannot freeze changed profile or memory text.

## Background memory review

`agent/memory-review.ts` reviews an agent's memories in the background. Each conversation has its
own count: the agent's own chat and each side thread. A review starts after 20 completed turns of a
conversation, after 15 minutes with no turn in a conversation that has 3 or more new turns, when
the user clears the chat, and when a side thread with new turns closes. Turns of channels,
messaging threads and routine runs do not count. A turn in which the agent changes its memories
itself starts the count again. While skill learning is not Off, the next review still reads that
turn, because a saved memory does not hold how the agent did the task; with Off, the turn moves the
last reviewed message. A deleted side thread is not reviewed, and its running review ends.
The counts and the last reviewed message are in memory only; after a restart, a review reads the
latest messages.

While reviews run (Memory review is not Off), the developer instructions tell the agent to apply a
correction of how it does one kind of task without a memory call or a word about saving it, unless
the user asks it to remember: the review keeps it, as a skill or, with skill learning Off, as a
memory. `ThreadLifecycle` reads `memoryReview()` at each start and resume of a session. A smoke run
measured the correction turn at about 20,000 input tokens in one request, against about 63,000 in
five requests when the agent saved the memory itself.

The number of turns is a setting of the server that runs the agents: Server settings > Memory >
Memory review, with 10, 20 (the default) or 40 turns, or Off. An owner or admin of a joined server sets
it through `memory-review-v1` (see [servers.md](servers.md)). Main owns
`openbot-memory-review-v1.json` (`MemoryReviewPreferenceStore`) and passes
`memoryReviewInterval()` to the agent service, which reads it at each use, so a change applies from
the next turn. Off starts no review of any kind: not after turns, a pause, a clear or a closed side
thread. The counts continue while it is off, so the first turn after it is on again can start a
review.

The review is one profile-client generation without tools, on the agent's own provider. It uses
the provider's default model (`defaultProviderModel`) when that model is listed and its standard
input price in `usage-pricing.ts` is lower than the price of the agent's model, with that model's
default reasoning effort. Otherwise, also when a price is not known, it uses the agent's own model
and reasoning effort. Benchmark v2 measured the review quality on `claude-haiku-5-5`. The review
does not reuse the main chat's prompt cache: its prompt and tools are not the chat's, so its input
is billed at the full rate. It reads the agent's profile, its memories, and the conversation since the last review and after
the latest context reset, with the side-question transcript budget. The prompt holds every
essential memory and as many searchable memories as fit 12,000 characters: first those that share
the most words with the reviewed conversation, then the newest. It states how many are not shown,
so a review stays the same size at any memory limit. Chat and memory text pass through
the secret redaction before the prompt is made. The model answers `add`, `update`, `forget` and
`archive` operations as JSON. `AgentMemories.applyReview` archives first, then commits the others as
one turn through the checks of the memory tools: the memory limit, the essential budget, duplicates
and the user's selections. A review does not change a memory that the user wrote or whose inclusion
the user chose, a memory whose text changed after the review read it, or a memory whose text the
redaction changed. A memory clear during the review drops all of its changes.

### Memory archive

An agent memory is active or archived (`projection_agent_memories.archived_at`, migration 85). The
memory limit counts only active memories, and the agent, the review prompt and the Memories list see
only them. When a new memory would pass the limit, `AgentMemoryStore` first moves the least recently
used memory to the archive: the oldest of `updated_at` and `last_used_at`, only from the memories
that the agent saved itself, that are not essential and whose inclusion the user did not choose. When
no memory can move, the save is refused as before. `search_memories` and site memories set
`last_used_at` at most once a day. When `search_memories` finds fewer active matches than it can
return, it also searches the archive, and restores each archived match. A save with the text of an
archived memory restores that memory. Archive and restore are `agent-memory.archived` and
`agent-memory.restored` events. Archiving keeps the memory's inclusion; a restore makes an essential
memory searchable only when the essential budget is full. The archive has no size limit. Clearing the
memories also deletes the archive, a duplicated agent gets a copy of it, and an instance transfer and
a data export include it. The user archives, restores and deletes archived
memories in Memories; a joined server serves this with `agent-memory-archive-v1`. Chat memory-change
lines do not show archive changes, because released clients refuse an unknown action.

Only one review runs at a time, and only when a profile-client slot stays free for the user. A
review that cannot start waits, and starts when the running review ends or at the next turn. A
clear's review that waits for longer reads the new chat, not the chat that the clear ended. A failed generation or an answer that is not JSON is logged
and shows nothing. A usage limit is skipped silently and does not mark the model. The changes show as a
memory-changes line with its own `memory-review-` turn id, in the conversation that was reviewed.
While a turn of that conversation runs, the line waits for the turn to end. Agent deletion and service stop end a running review.

### Skill suggestions

The same review can ask the user to save a skill. Main passes `reviewSkills` to the agent service:
the local read of the agent's skills (`listInstalledForChatTags`), with no Marketplace request.
Without it, or when it fails, the review suggests nothing. The prompt adds the agent's skills, with
`canUpdate` true only for a skill of the local library (`local-skill-<uuid>`), the texts of the
latest earlier skill questions in the chat, and the tool steps of the reviewed turns from their
traces, failed steps and the step after each first, at most 80. Step text passes through the secret
redaction too. The skill rules follow the background skill review of Hermes Agent (MIT): a signal
must fire (a correction of how the agent does a class of task, a technique that is not obvious and
worked, or a listed skill that was wrong), an update of a covering skill comes before a new skill,
a new skill has a class-level name, and environment failures, claims that a tool does not work,
errors that went away, tasks done once and attempts that never worked are not skills. The review
suggests at most one skill, and only when a signal fired. Main also passes `reviewSkillsFull`: true
when the agent's skill lock holds `INPUT_LIMITS.agentSkills` skills, so the install of a new skill
would fail. Then the prompt forbids `create` and the review drops a `create` answer, which an idea
from the OpenClaw skill workshop (MIT) suggested: check a limit when the review proposes, not when
the save fails. Update suggestions stay. When the read fails, the review can still suggest `create`.

Skill learning is a setting of the server that runs the agents: Server settings > Memory >
Skill learning, with Automatic (the default), Ask first, or Off. An owner or admin of a joined server
sets it through `skill-learning-v1` (see [servers.md](servers.md)). Main owns
`openbot-skill-learning-v1.json` (`SkillLearningPreferenceStore`) and passes `skillLearning()` to
the agent service, which reads it at each review. Off sends no skill rules, skills or work steps to
the review. Ask first shows the suggestion as a question, as below. Automatic saves the skill
without a question, as Hermes does.

In the Automatic mode, the review's message is the lesson in one to three sentences, not a question.
After the review commits its memory changes, a second profile-client generation without tools
writes the skill (`agent/skill-learning.ts`, after the Hermes skill review): the procedure first,
pitfalls on their steps, general rules only, in the user's language. It reads the lesson, the
redacted reviewed chat and its work steps, and for an update the current description and
instructions; it keeps every part that the chat does not show is wrong. It answers
`{description, instructions}` as JSON, at most 500 and 12,000 characters. Main's
`localSkillLearner` saves it in the local library: a new skill gets a YAML-safe `SKILL.md`, and an
update keeps the other files and frontmatter keys of the current revision, at that revision. The new
revision is installed for the agent only; when the install fails, the revision is withdrawn. The
chat then shows a "Created skill" or "Revised skill" line with the review's turn id, and a later
review reads it as an earlier skill line, so it does not save the same lesson again. The review
does not rewrite a skill whose text the redaction changes. When that is the case, when no
profile-client slot is free, or when the writer, the save or the install fails, the review shows
the question instead, so the lesson is not lost.

The answer's optional `skill` field is decoded apart from the operations, so a bad suggestion is
dropped and the memory changes still apply. The review also drops an update of a skill that is not
in the local library or that the agent does not have, and a new skill with the name of one the agent
has, and an update of a skill that has a skill line (created, revised or installed) in the reviewed
turns, because the agent already changed it. A line with a `memory-review-` turn id does not
count: after a clear, the line of the clear's review comes after the reset marker, so it is in the
next reviewed turns, and the next lesson for that skill must still revise it. In the Ask first mode, an accepted suggestion is a system message with the item type `skill-suggestion:create` or
`skill-suggestion:update:<skillId>` and the model's question as its text, shown after the
memory-changes line, also when the review changed no memory. Clients that do not know the item type
show it as the agent's message, and it counts as unread. The provider history does not have it, so
`deliveryPromptInput` puts it, with the skill-writing rules, before the user's first message after
it (`agent/skill-suggestion.ts`). When the user agrees, the agent saves the skill with
`create_skill`, or with `read_local_skill` and `revise_skill`, and the usual skill line shows. A later user message gets no note. When a clear of the context comes between
the reviewed chat and the user's answer, as when the clear started the review, the provider no
longer has that chat. Then the note also repeats it: the transcript of the cleared chat, newest
part first within 24,000 characters, and its tool steps.

The message also carries `skillSuggestion: { name }`: the skill name, redacted, and for an update the
name from the agent's skill list, not the model's. The field is in the stored message JSON, so it
needs no migration. The frozen Team API projections drop it; under `skill-learning-v1` the host adds
it back after the projection, and the team client copies it back after the decode (see
[servers.md](servers.md)). The mobile app and older clients show the text. The renderer draws a message with the name as the skill variant of the Marketplace suggestion
card (`SkillSuggestionChatCard`). Save, or Update, calls `agent.saveSkillSuggestion` with the agent
and the message id. `MemoryReview.saveSuggestion` reads the question and the chat that its review
read (`reviewedChat`), and runs the Automatic writer and save above, not a turn of the agent: about
7,500 tokens instead of a full turn with the agent's tools and history. The skill line then comes
with a `memory-review-` turn id; during a turn it waits, as a review's lines do. A second press, as
from another window, returns at once; a press after the skill line saves nothing again. The note
above is not added after a suggestion that a later skill line already saved. When the host saves
nothing (the message is gone, no model, the writer or the save fails, or a joined host does not serve
`skill-learning-v1`), the call returns `saved: false`, and the card sends a short yes as the user's
message, which the note turns into the save. The yes goes to the chat of the press, also when the
user opened another chat while the host wrote. On a joined server and in the web client, Save sends
`POST /v1/skill-suggestions/save` to the host, which runs the same save. The card is busy from the press, and done
when a skill line for the same skill follows (created for a new skill; revised or installed with the
same id for an update). After a user message that saved nothing, the card has no action, because a
later message gets no note. Dismiss and undo use the local dismissals of Marketplace suggestions.

### Skill fixes while the agent works

When skill learning is Automatic, an agent can also fix one of its local skills in the turn, without
a question first. This follows the skill patch of Hermes Agent: the developer instructions
(`skillRevision`) tell the agent to revise a `local-skill-` skill when the user corrects how it
follows that skill, or when a step fails and it finds the fix, and to change only that step. Not for
a one-time preference. Ask first and Off leave the line out, and they also replace the general skill
line ("Keep reusable procedures in skills") with one that tells the agent to save a skill only when
the user asks or agrees to a skill question. So in these modes the agent does not save a skill that
nobody asked for. The `create_skill` and `revise_skill` tools stay, so a request from the user still
works. The line is not in `tools/agent-context/budget.json`, because that fixture has no setting; the
fixture measures the Ask first and Off line, which has the same length as the general line of Automatic.

`revise_skill` publishes the next revision and installs it for the calling agent when that agent has
the skill (`installedRevision` is not null), so the chat shows one "Revised skill" line. Other agents
keep their revision until an explicit install. When the installed copy has changes that are not in
the lock file, the install is refused and the tool error says that the revision was saved and the
copy was kept; the agent installs it with `install_local_skill` and does not revise again.

There is no Undo control. Revisions are never deleted and a revision reaches only the agent that
made it, so the user asks the agent to undo the change: the guidance tells it to read the revision
before with `read_local_skill` and publish its files with `revise_skill`.

## Idle provider sessions

A loaded provider session holds processes: the CLI, its MCP servers and its background terminals.
OpenBot unloads a session that has no turn, keeps its identity, and resumes it at the next turn.

- Claude closes the `claude` process of an idle thread, and each ACP client closes an idle session
  (`IdleThreadPool` in `src/backend/idle-thread-pool.ts`). The client opens it again from the session.
  An Antigravity turn that ends while one of its tool calls still runs, such as a daemon command, holds
  the session's process (`AcpThread.workHold`, #9551). No idle release closes it, and the provider
  process stays, until the session does not change for 30 minutes, or for 4 hours at most. A command
  that is not a daemon holds the session while it runs, also with no output, until Antigravity reports
  its end, a Stop, or 4 hours after it started (#23225). Its wake in the agent's own chat waits as long.
  When memory is low, `releaseQuietBackgroundThreads` closes a held session that did not change for
  10 minutes.
  When Antigravity loads a session again, it can tell the agent that a server restart stopped its
  subagents and background tasks, also when nothing ran (#15853). So when OpenBot stops a session
  with no turn and no held work, the next prompt to that session starts with a note
  (`SESSION_RELOAD_NOTE`): no server restarted, and the agent's teammates and OpenBot tasks still run.
- One Codex app server holds every thread of its account, and stops the MCP servers of a thread only
  when it unloads that thread. `CodexIdleSessions` (`src/backend/agent/codex-idle-sessions.ts`)
  releases an agent session 5 minutes after its last turn ends. When a turn ends, it releases at once
  each idle session of the same app server except the newest one. `ThreadLifecycle.releaseIdleSession`
  keeps a session whose agent has a running, starting or compacting turn, a pending approval,
  question or browser takeover, or whose thread has a background terminal (`thread/backgroundTerminals/list`). It drops
  the routing before it sends `thread/unsubscribe`, so the next turn sends `thread/resume` after the
  unsubscribe. Codex unloads a thread with no subscriber after `thread_unload_delay_secs` (60 s by
  default) with no activity. That unload ends the thread's unified exec processes and its MCP servers.
  An agent delete sends `thread/archive` after the unsubscribe: Codex ends the thread before it answers,
  so Windows can remove the workspace (#6266).
- Codex keeps the commands of a turn after `turn/interrupt`. So the Stop of a chat turn (`AgentService.interrupt`:
  the Stop button, and a stop from a routine, channel or chat app) and "Stop all agents" also end the commands
  that the stopped turn started, and those of the subagent turns that this Stop interrupted
  (`CodexAppServerClient.stopTurnCommands`). When only subagents still work after the turn, the Stop ends the
  commands of each subagent turn that it interrupts. A subagent turn that an earlier stop interrupted keeps its
  commands. When a command returns control to Codex, only the command wait logic can stop it.
  This keeps independent background commands running, even in the same turn.
  For the other commands, OpenBot matches the thread's background terminals to the turn's
  `commandExecution` items by item ID or process ID, sends `thread/backgroundTerminals/terminate` for each, and
  lists them again. A command that the turn starts after the Stop ends too. Commands of earlier turns, such as
  a server, keep running. The step runs in the background for up to 5 s and only logs a failure. A stop by another
  agent (`interrupt_agent`) ends the commands of the turn that it stopped, on that turn's own thread, and only after
  the stop is allowed (#33406). A task Stop and the welcome skip do not use it; closing a task is a separate path
  (#25650) (#32760).
- The Codex app server keeps the tool list of each MCP server in memory for 30 minutes. With a valid
  list, a resumed thread does not wait for its MCP servers to start; without one, the first turn waits
  up to `mcp_optional_startup_grace_ms` (10 s) for each slow server. So `ProviderRuntime` stops an
  idle Codex app server 30 minutes after its last use, not after the 10 minutes of the other
  provider CLIs (#16388). A Workspace only Codex process still stops after 10 minutes.
- A message to a provider CLI that stopped for idleness is stored at once
  (`ProviderRuntime.wakesAfterIdleStop`), and the drain starts the CLI again, so the chat shows the
  agent working during the start. After a failed start, or after any other stop, a send waits for
  the start and returns its error (#26012). `scripts/opencode-idle-wake-send-e2e.ts` checks both.
- When the memory of a server is critical, `MemoryHold` releases every idle session of each kind at once.
- A routine session is ephemeral and is not released.
- Outside Windows, the Claude, Codex and Pi CLIs start as the leaders of their own process groups
  (`src/backend/provider-process-group.ts`). When the CLI exits, OpenBot sends SIGTERM to what is
  left of the group, then SIGKILL after 2 seconds. A child of an MCP server outlived the Claude CLI
  without this. Shell commands run in groups of their own, so a server that the agent started keeps
  running. Windows stops the tree with `taskkill /T`.

`bun run test:codex-idle-thread-release` checks the Codex release with a fake app server.
`scripts/provider-session-reuse-e2e.ts` checks that the group ends with the Claude and Codex CLIs.
ACP agents get no group: some leave their shell commands in the agent's group, and the group stop
would end a server that the user started from the agent.

After a command probe or the Pi process exits, OpenBot waits up to 250 ms for the last output.
It then closes its readers if a child still holds the pipes open. This does not signal the child.
The process launcher closes the readers in the process that owns them. An earlier command deadline
still applies. If a command expires or is cancelled before the launcher is ready, OpenBot removes
it from the queue. The direct fallback cannot start it later. `bun run test:process-launcher` checks
both launch paths and the last Pi response when another process holds the pipes open.

## Local turn measurements

The host writes one `[provider-turn]` line per finished trace at log level `info`.
Run `bun scripts/provider-turn-report.ts <path-to-providers.log>` to group the lines by provider,
host operating system and end status. To include the previous log, add its path as a second argument.
Use the `logs/providers` folder in the host's OpenBot data directory. Each optional total includes
the number of turns that supplied a value. A zero count means the value is unknown.

- Times are in milliseconds. When the delivery time is available, `elapsedMs` includes the wait
  from submission until the turn starts. `turnMs` starts at `turn/started`. Tool time includes commands.
  Overlapping intervals count once in each total. Only steps with both events supply time.
  Compare `timedCommands` with `commands` and check `turnsWithLimitedSteps` for incomplete traces.
  Command time includes the work of the command. It cannot isolate shell startup.
- Requests count distinct Codex usage records with new tokens, Claude assistant message IDs, or
  completed Pi assistant messages. Claude counts each ID once per turn, including background turns
  and subagent requests. It excludes synthetic messages. Other providers can omit this count.
  Internal retries can be invisible. The end status shows whether the turn finished. Check answer
  quality separately.
- Input counts separate cached reads, uncached input and cache creation. Cost totals separate
  provider cost reports, provider list prices, local estimates and mixed sources. A provider cost
  report alone cannot verify a subscription charge.

## Compaction ownership

Codex and Muse complete explicit compaction through turn events. Pi completes it through the request
response. Claude manages compaction natively. OpenCode also uses turn events: `thread/compact/start`
sends a bare `/compact` prompt as a turn in the session itself, and the `opencode/compaction` marker
ends it. A compaction turn that shows no completed marker fails. OpenCode 2.4.5 prepares its own
summary in the background (`compaction.background`, on by default), and `/compact` takes that summary.
Other ACP and custom ACP agents expose no explicit compaction operation to the OpenBot scheduler.
Unsupported or native-managed clients cannot reserve its queue for a no-op request. Request
completion clears the hold and keeps the minimum-growth guard.

Antigravity reports its context fill but has no compact operation, so its flavor sets the `handoff`
mode. `ThreadLifecycle.rotateProviderSession` saves the work steps, closes the session, and starts a
new session on the same public thread. Its first turn takes the history handoff, as after a provider
switch. The agent, thread, workspace and messages stay. Only the agent's own chat rotates: an
execution thread has no handoff. The harness also compacts by itself; that only lowers the reported
fill.

Codex retains the 80% threshold based on its last reported token usage and context-window size.
Cumulative account usage is not context occupancy. A missing report is not zero usage. No fixed
200,000-token context window or per-turn model summary is added. Codex 0.174.0 and later also
prepares its summary in the background (`features.async_compaction`), which only the OpenAI and Azure
providers support.

### Background compaction

The server switch "Background compaction" (`background-compaction-v1`, off by default, admin only)
is the only OpenBot path that adds an automatic model call. `BackgroundCompaction`
(`src/backend/agent/background-compaction.ts`) starts one preparation per thread when the usage
reaches 0.65 of the compaction point, through the optional `AgentClient.prepareCompaction`. A real
compaction, a provider, model or effort change, a session rotate, the thread's end, or the switch
going off drops it through `discardPreparedCompaction`. The state is in memory only: a restart loses
it, and the thread then compacts as before.

- Pi copies the session file and runs `compact` in a second Pi on a `--fork` of the copy. It gives the
  summary to the live Pi's extension (`/openbot-prepared-compaction`). Pi's next compaction takes it in
  `session_before_compact` with no model call, if the branch, model and size still fit.
- Claude forks the transcript at the last safe point with the SDK `forkSession`, and runs `/compact`
  on the copy in a second query. `applyPreparedCompaction` runs before the next turn, or for a
  cache-expiry compaction, when the next turn would pass Claude's threshold. It refuses while the
  session is busy or when the copy no longer fits. It closes the source, adds the source entries
  after the cut to the copy with `forkedFrom`, and `ThreadLifecycle.adoptCompactedSession` binds the
  copy as the active provider session. The source transcript stays unchanged. The history reader maps
  `forkedFrom` entries back to their source ids, so items are not repeated.

The design uses Hermes's on-demand discovery, stable instruction ordering, and bounded local
history recall as references. OpenBot retains each native provider's session and compaction rules.

## Model catalog

`ModelCatalog.refresh` (`src/backend/agent/model-catalog.ts`) reads `model/list` from each running
CLI the same way. It has no provider branch. A provider whose list differs sets `catalog` on its
driver in `src/backend/provider-drivers.ts`: Codex pages its list and reports a Fast tier, Claude
Code names its models itself, OpenCode drops models that the stored key cannot use and keeps its
free tier when discovery fails, and a custom agent gets the full request timeout. A new provider
adds its rule there, not in the catalog.

## Provider CLI updates

The runtime manager offers the latest upstream release of each provider CLI. It checks at startup,
every hour, and when the user selects `Check for updates` (`provider-runtime-releases.ts`). It uses GitHub
`releases/latest` for Codex, Pi, GitHub Copilot, Mistral and Gemini (`google-antigravity/antigravity-cli`), the npm `latest` tag for Claude, OpenCode, Kimi and Cline, `x.ai/cli/stable`
for Grok, the `muse-stable` channel for Muse, Cognition's `cli/current` manifest for Devin, and the ACP registry entry `cursor` for Cursor. The version in `native-runtime.lock.json` is what a first install uses before a check has
answered, and Bun, which is a tool runtime and not a provider, stays on it. When the last check
found no release for a provider that is not installed, `Download` and `Retry` look it up again,
with the blocklist, for up to 10 seconds, before they use the pinned version. A vendor can remove an old build, as
Cognition did for Devin CLI 3000.11.234 (#13549), so the pin alone can be a dead link.

Gemini (`antigravity`) does not update automatically from upstream GitHub releases, and OpenBot
does not show unsolicited update toasts for it. A newer upstream release stays available for manual
update in Settings > Providers. On each update check, OpenBot also reads `native-runtime.lock.json`
from `openbot-hub/openbot` `main`; when the pinned `antigravity` version in the lock advances (on
`main` or in the bundled lock), OpenBot automatically updates managed Gemini installs to that
pinned version, and first-time Gemini downloads install that pinned version.

Every upstream download is checked against its source's own hash: the GitHub asset `digest` for
Codex, Pi, Kimi, GitHub Copilot, Mistral and Gemini, the manifest `checksum` for Muse, the manifest `sha256` for Devin, and npm `dist.integrity` for Claude, OpenCode and Cline. x.ai and the ACP registry publish no hash,
so a Grok or Cursor release is trusted on TLS alone. A Cursor release must use
the pinned `downloads.cursor.com/lab` path for its target, with a build that starts with the
registry date, and keep the pinned command. An upstream install writes `openbot-install.json` with the SHA-256 of each
file it installed, and every start verifies that record and the binary's `--version` before the
install is used. The newest version in the store that verifies is the one that runs.

`provider-runtime-blocklist.json` on `main` names versions no installation may offer. It stops a
broken upstream release without an OpenBot release. When the OpenBot copy of a provider runs a blocked
version, the automatic update installs the version that the check offers, also when it is older, and then
removes the blocked copy. Each update check also removes a blocked copy that is not active. A copy that
another OpenBot process stamped in the retention time stays. A CLI that the user installed or configured stays. A list
that cannot be read blocks nothing.

The `Provider CLI canary` workflow (`.github/workflows/provider-cli-canary.yml`) finds a broken
release before many users install it. Every six hours it reads the newest release of each provider
for each target, installs the newest OpenCode through `ProviderRuntimeManager`, and runs the
conformance cases on it with the free `opencode/big-pickle` model and no account
(`bun run test:provider-cli-canary`). The run fails when the install is not the version that an
update installs now, so a failed release read cannot make it test the pinned CLI. Each turn fails
after five minutes, so a hung CLI still writes the report. The second failed run in a row opens one
issue, and a run that passes closes it. An issue that a person closes stays closed until the canary
passes and then fails two times again. The other
providers need an account, so the canary only reads their releases; `test:provider-conformance` runs
the same cases on each ACP driver over a fake agent.

The provider runtime holds new turns while it installs and activates that managed executable. It
keeps the previous client until the candidate is ready; activation failure removes the rejected
artifact and preserves the old runtime, so a release that does not start leaves the last working CLI
in use. Download status stays `finishing` until activation succeeds.

CLI resolution prefers an explicit `OPENBOT_*_PATH`, then the installed managed copy, then an
automatically discovered system CLI. When the managed copy wins, `resolveInstalledFirst` in
`src/backend/cli.ts` also resolves with no managed copy, at the same time, and a system CLI of the same or a newer
version runs instead: the user's CLI on `PATH` replaces a copy that is not newer. A version that
cannot be compared, such as two Cursor builds of one date, keeps the managed copy. Antigravity has
no `PATH` discovery, so it always runs the managed copy. Updates never run the system CLI's updater. An explicit path
suppresses managed update offers. Startup uses the same selection and reads the executable's version.
On macOS and Linux, discovery looks in the folders of the login-shell `PATH` (`loginSearchPath` in
`src/backend/cli.ts`, shared with ACP and custom agents and cached for 60 s), then in fixed user
folders: `~/.local/bin`, `~/.npm-global/bin`, `~/.volta/bin`, `~/.bun/bin`, the pnpm home, Homebrew
and the system folders. nvm folders are not searched, because only nvm's shell setup selects a
version. The login shell is `$SHELL` when it is a known POSIX shell or fish; otherwise macOS uses
`/bin/zsh`. The version probe and each process that OpenBot starts for the CLI (app server, ACP,
Claude sessions, sign-in and sign-out) start with the resolved `launchPath`: the login-shell
folders, then OpenBot's own, then the CLI's folder for a system copy. An app that Finder starts can
then run a `#!/usr/bin/env node` CLI. A CLI that exists but does not start reports whether the
managed copy or the user's copy failed.

A native system Codex with no `codex-code-mode-host` beside it, or in `codex-resources`, is
`incomplete`: GPT-6 and other code-mode models cannot run tools with it. A launcher is followed to
the program it starts, at most 4 steps, and the program found after them is checked too, by reading files only: the npm `@openai/codex/bin/codex.js`
(also through its Windows `.cmd` and `.ps1` shims and Bun's global `.bunx` shim) to the platform
package's `vendor/<target>/bin/codex`, a Scoop `.shim` to its `path`, and a shell script with one
`exec` of an absolute Codex path to that path. The check applies to the program found. A launcher
that cannot be followed this way, such as volta, mise or aqua, counts as complete. It runs only when no
complete Codex starts, and Settings > Providers offers the managed copy. A desktop window waits for
the user to click Download. A server (hosted, server mode, or a local server child) runs agents in
the background, often for routines that nobody watches, so `createSystemCliTracker` in `src/main/system-cli-tracker.ts`
downloads the managed copy once per process when an agent uses ChatGPT, the provider is on, the
managed copy is not downloaded, and the user did not choose "Use installed version". It checks
again at each provider status and each change to the agent list, so a server's first ChatGPT agent
starts the download without a restart. An explicit
`OPENBOT_CODEX_PATH` is never `incomplete`. The download replaces the CLI as Download in Settings
does. `bun run test:server-incomplete-codex` (`test:provider-update-busy` also runs it) checks
these decisions with the real runtime manager and resolver. It calls the tracker directly, so it
does not cover the agent-list event or the server kinds.

The start-up check verifies each installed copy, and a copy that fails is downloaded again. A file
can also go away while OpenBot runs: a cleanup of AppData or an antivirus program can remove
`codex-code-mode-host` and leave the `codex` program, which Windows keeps while it runs. Codex then
fails each command, and the resolver does not check OpenBot's own copy for this file. When an
agent starts a turn (`turn-started`), and at each provider status event,
`repairDamagedCopies` checks the files that a descriptor lists in
`requiredFiles` (Codex: the code-mode host and `rg`), for a ready copy that is in use and has no
`OPENBOT_*_PATH`. When one is missing, it downloads the same release again, or the newer release
that the release check knows. It runs the release lookup first when the known release is older,
and it never installs an older release: without a release that is not older, it only logs. The
commit puts back only the missing files in the existing folder, each one through a temporary name
and a rename, so it does not rename a folder whose program runs, and the provider update path
restarts Codex when it is idle. The turn that starts the repair can still fail its commands. Each
copy gets one repair attempt per run, so a file that an antivirus program removes again does not
start a download loop; Settings then shows the copy as ready, or the download error and Retry when
the download failed, and the next start checks it again. `bun run test:provider-runtime-repair`
(`test:provider-update-busy` also runs it) checks the repair, the folder that stays, the restart and
the limit.

Installed runtimes live in one store per computer, `appData/OpenBot/provider-runtimes`, which is the
path the packaged app always used: its `userData` is `appData/OpenBot`. Development profiles differ
per renderer port and per worktree, so a store inside `userData` started empty in each
one, fell back to the user's own CLI, and offered and downloaded the managed copy again. An explicit
`--user-data-dir` still keeps its own store, so automation and packaged smoke checks stay
self-contained. Partial downloads stay in the profile: two instances appending to one `.partial`
would interleave their bytes.

Several instances can therefore write to one store, and they do not all carry this manager: a
released build sweeps every `.installing-` directory it finds when it starts, whatever its age and
whoever is filling it, so this build stages under `.staging-` and keeps the older prefix only to
collect what those builds abandon.

Installing a version is idempotent, so a commit that finds the destination occupied verifies
it and adopts it instead of replacing it, and only a destination that fails verification is moved
aside. That replacement is claimed first, with a lock directory beside the staging ones. The claim
is built away from the path, with the name of its owner already inside it, and moved onto the path
in one step, which the filesystem grants to one instance at a time; the path therefore never exists
without naming an owner. That is what makes age evidence: a claim reads old only when the instance
that made it is gone, never because a live one is part-way through making it. Whoever holds the
claim reads the destination again, so a copy a sibling committed in the meantime is adopted and
never moved, and reads what it moved aside once more before replacing it: neither the claim nor the
reading before the move is a promise about the moment of the move, so a runtime that verifies goes
back where it was found and is adopted. Nothing that verifies is ever replaced. An install that
cannot be read back after it is committed is taken away the same way, and for the same reason: it
is moved first, read where nothing else can reach it, and put back if it verifies, because the
reading that rejected it can have failed only because a sibling was replacing the path as it ran. A claim as old as an abandoned stage is recovered by moving it away and reading who it
names: the rename is atomic, so what it moved is that instance's alone to read, and only the claim
whose name was read is the abandoned one. The name is read before the age, so the two cannot come
from different directories: a claim on the path is only ever replaced by a newer one, so an age that
reads old belongs to the directory the name came from, or to one it already replaced. A claim made in between belongs to an instance that recovered the
path first, and the instance that moved it takes nothing. The holder reads the claim again
immediately before it moves anything and releases it only while it is still the one that attempt
made, so an instance that lost its claim stops at the destination rather than after it. The sweep
leaves claims alone: it holds none itself, and would otherwise be one more unsynchronised writer of
the path the claim exists to serialise.

One thing the store cannot defend is an installed version, while released builds still carry the
manager this one replaces: their collector keeps the version they pin and the highest other one, and
deletes the rest whenever they start, reading no timestamps. A development instance running a
version in between loses it and downloads it again. The alternative -- a store of its own, filled by
copying every verified runtime across -- would keep a second copy of each CLI on every computer for
as long as both managers exist, which is the cost this store was made to remove, and the exposure
ends with the first release that carries the age rule.

An update that finds the version already in the store skips the transfer, not the activation: the
agent service has to be given the executable either way. Staging directories carry the pid and a
random suffix and are swept by age, never by name, so a sibling's install is not collected while it
runs. The manager stamps each version it takes into use -- the pinned one it verified, and the older
one it falls back to until the pinned one arrives -- and collection keeps anything stamped within two
days. Once the version it runs is `ready`, the manager keeps no older version to fall back on and stops
stamping the one it replaced, so that version goes when its last stamp leaves the window. Before
this, the store kept the last working older version of each CLI for good, and every update left two
copies on disk. When the computer has been awake for one check interval (one hour), the update check keeps
only what was stamped within three hours. So a version another instance or another
worktree's pin still runs is not removed; a collection that fails, as it does on Windows for an open
binary, never stops startup.

A provider that is off in this profile runs no CLI, so the manager does not stamp its versions. Pi
counts as in use while a key-only provider that runs on it is on. Its
provider page in Settings offers Delete (#3321), which removes every version of that CLI and
this profile's partial downloads of it, and leaves accounts and sign-ins alone. On a provider that
is on and runs the CLI that OpenBot downloaded, Delete first turns the provider off. An agent that
uses the provider stops it, as it stops the switch. It is refused while
the provider is on, while its download runs, and for a provider with an explicit CLI path. The same
age rule keeps a version another instance stamped, with one change: the manager remembers its own
last stamp of each directory, and a directory whose mtime is not later than that stamp counts as
unstamped. Otherwise the stamps this instance wrote before the user turned the provider off would
keep it for hours. A sibling stamp older than this instance's last one is hidden by it until the
sibling's next check stamps again. Each version is moved aside before it is deleted, so a version a
program holds open stays whole, and the removal then reports that it did not finish. The manager
stamps the version it activates, so an install it made in the same session is its own. Because a
provider that is off is not stamped, a sibling can collect its version; turning the provider on
reads the store again when that version is gone. Turning the provider on later downloads the CLI as
on first use.

Server settings > Storage shows the same downloads in its "Provider runtimes" cleanup row, for this
computer only. `removableRuntimes` answers the old versions and the download of each provider that is
off, counts a directory that is both once, and names those providers; a provider whose download runs
is left out. A provider that is on keeps its copy unless main reported a system version for it
(`setSystemVersion`): it then runs the user's CLI, so its copy runs nothing and counts as removable.
The row never moves a running provider to another CLI. `removeRemovableRuntimes` collects the old versions, then calls `removeDownload`
for each named provider at once, so each follows the rules above. A failure does not stop the
others; the error names the providers that failed, and the page measures again.

### Managed provider updates

The main process offers the version that the section above selects. The lock pins each provider
for `darwin-arm64`, `darwin-x64`, `linux-arm64`, `linux-x64`, and `win32-x64`; a platform with no pinned artifact reports
that it is not supported instead of offering a download. An older managed installation is display
metadata until the offered runtime passes the existing download and install checks. Runtime snapshots carry the previous version and an optional `availableVersion` through the
preload decoder. Cancellation and failure preserve the previous installation and its update offer.

Main updates the managed CLIs with no offer. After `startUpdateChecks`, each check (at start and
then each hour) starts the download of each managed CLI that has a newer version, before it sends its
status, so the renderer announces no offer. `providerUseChanged` does the same at once, for a provider
that is turned on or that stops using a CLI the user installed. When a check runs at that time, it starts
them after the check, so the download gets the latest version. Until a check starts the downloads,
`getStatus` does not offer the CLIs that it will update. A CLI the user installed, an explicit path and
an off provider keep the normal offer path. A failed update stays in `download-error` and is not started
again by itself. A cancelled update is not started again for the same version until the app restarts,
and stays offered. The decline is kept in memory only. The
download waits for idle agents through `updateRuntime`. The renderer shows a notification for such an
update only when it fails, with a Retry.

Provider settings show "Update all" in the Connected header when one or more providers that are on
have an offer. It calls `onUpdateProvider` for each of them, so it uses the same local or Team API path
as the Update button of one provider. The mobile server providers screen has the same action. Both leave out installer providers
such as Hermes.

`ProvidersProvider` starts the shared renderer runtime store for the active server. The store
announces each provider that gains an offer as one notification, from an effect over both the
runtime snapshot and the agent status, because the two arrive separately and either one can complete an offer. An explicit update opens
the same notification; revisioned snapshots move it through progress, failure, retry, and
completion. Only the crossing into "update available" is announced, so a dismissed notification
stays dismissed until the offer changes. Closing the notification does not cancel the download,
and later reports do not reopen it. A refusal that reaches neither the download nor the report it
makes - an update started while a workspace on another computer is open - is put on that same
notification with a Retry, because the user pressed a button and the outcome belongs on screen.
Fresh provider downloads retain their existing flow. These actions apply only to the local desktop
host.

A CLI the user installed themselves is not managed, but it still gets the update offer.
Each provider status row reports `cliSource`, and main passes the version of a `system` row to
`ProviderRuntimeManager.setSystemVersion`, which compares it against the offered version exactly as
it compares a managed installation. The row and the notification therefore use the one update offer,
the one Update button, and one entry point in the runtime store, `startProviderUpdate`. One path
runs behind it, whoever owns the CLI: the download installs the managed copy and
`updateProviderCli` activates it with `preferInstalled: false`, so it starts the copy it downloaded.
Later resolutions keep that copy while it is newer than the system install, which is left where it
is; when the user's CLI catches up, the user's CLI runs again. The user's CLI can be a launcher that
sets up its own environment, such as a `pi` script that picks `PI_CODING_AGENT_DIR` (#6327). The
status row therefore names the other CLI in `otherCliVersion`, and the Runtime section offers "Use
installed version". `chooseInstalledCli` saves the choice in the `installed` list of
`openbot-provider-use-v1.json`, and `chooseInstalledFirst` then runs the user's CLI also when the copy
is newer. The row then offers "Use OpenBot's version", and an update clears the choice. The offer
compares the release with the newer of the two CLIs, so a copy that is already the newest offers no
update. When the user's CLI goes away, main calls
`providerUseChanged`, which stamps the copy again, or reads the store when a sibling collected it. OpenBot never runs the CLI's own updater, so no version it offers depends
on another release channel. An explicit `OPENBOT_*_PATH` suppresses the offer, because that path
names the binary to run and the managed copy is not it. The owner comes from the last resolution of
the binary, not from the client that runs it, so a provider that is signed out still reports its own
install rather than reading as the managed copy. A failure keeps the reason the CLI gave, redacted,
in one error that goes to the provider row and to the caller - and on, through the Team API, to the
team's connected clients.

A hosted server (`OPENBOT_HOSTED_SERVER=1`, packaged Linux) has system Claude and Codex CLIs from its image, and the
image updates them at boot. That update can fail with no error, and the user cannot install a CLI
there. When a row is `outdated`, main calls `download` for the provider once per start, so the
managed copy replaces the old CLI with no offer (#4995). The row has no `cliSource`, because the
resolution failed. An off provider is left alone.

Codex keeps a lease on its state database backfill for 15 minutes, and a process that stops during
the backfill keeps it. Each Codex start in that time exits with "timed out waiting for state db
backfill", for any version. `ProviderRuntime` replaces that exit text with
`error.provider.codexStateBusy`, and an update whose new copy fails this way keeps the copy. Codex
gets `LONG_START_TIMEOUT_MS` on each start that has no wait of its own: at launch, also when the
launch starts all providers, and for an agent's own process. A stop in the request timeout during a
slow backfill (the first start after a hosted server's restore) starts the lease. At launch this
default is not a learned wait: a timeout after it gives the next start `LONG_START_TIMEOUT_MS` again,
not twice that time.

Every runtime the store reaches is on this computer: `window.openbot.providerRuntimes` addresses no
other one, while the agent status beside it describes whichever server is open. The store therefore
takes `isLocalServer`, and a workspace on another computer announces no offer and starts no update -
the same rule the provider row and the picker already follow. A server switch rebuilds that store,
so the version a user closed the notification on is kept by the notification module, which outlives
the switch: the offer is raised again on the way back only if the user never closed it.

Replacing the CLI is not a start, on either path: `#activateProviderClient` swaps the client of a
provider that has one, `#connect` connects one whose client is gone, and both skip
`onProvidersReady` for the replacement, because
that hook is restart recovery: it settles every unresolved delivery, and the other providers keep
running through the replacement, so a live turn would be recorded as `interrupted` - which
`MailboxStore.markTerminal` then refuses to correct. `onProviderResumed` schedules the deliveries
the replacement held back.

The update replaces the binary under a running client. A provider that has an agent in a turn -
a delivery on its way to one, which holds no turn id yet, or a context compaction, whose
`turn/started` `ContextCompaction.claimTurn` takes away from the agent - therefore makes the
update wait, as a restart the user asked for waits, before anything is downloaded. Main shows the
wait as a `downloading` runtime with no progress and the message `status.provider.updateWaiting`;
its Cancel aborts the wait. The wait does not hold new turns, so one long turn does not stop the
other agents of the provider; the update runs at the first moment with no turn. The check that finds
that moment also starts the hold, in one step. No turn may start on that provider until the new client is ready: the drain
scheduler skips an agent whose provider reports `isReplacingCli`, before it can reschedule the
delivery, and `onProviderResumed` schedules the held deliveries when the replacement ends, after a
failure as well as after a success.

## OpenCode and ACP

`src/backend/acp-connection.ts` owns ACP process transport. `acp-configuration.ts` owns
configuration and model discovery. `src/backend/acp-client.ts` owns session start/load,
streamed messages, permissions, tool bridging, and cancellation. `grok-client.ts` supplies xAI
login and billing hooks. The OpenCode driver starts `opencode acp` on the runtime OpenBot pins and
downloads, or on a CLI the user installed. Profile clients deny tool permissions.

OpenCode 2.x keeps the MCP servers of a session for its directory after `session/close`, so the
stdio servers that each chat and subagent started stayed until OpenCode stopped (#9254). OpenBot
starts each stdio server itself (`mcp-stdio-relay.ts`) and gives OpenCode a Streamable HTTP URL on
127.0.0.1 with a bearer token. The sessions of one directory share the relay of each server, and the
last of them to close stops it and its process group.

OpenCode also keeps one `openbot` server for each directory, so the sessions of one directory share
its token in the local MCP bridge. OpenCode gives a server 30 s to connect, then continues without it
and does not connect again while the settings stay the same (#10749). When the bridge did not list
its tools within that time after the session request, OpenBot gives the directory a new token and
resumes the session once. The earlier tokens stay valid until the last session of the directory closes.

On Windows, OpenCode picks PowerShell 7 first and accepts its Microsoft Store alias in `WindowsApps`.
Its process service (`@opencode/pty` 0.6.0) starts that alias only some of the time: Windows refuses it
with error 5 while another process of the Store package runs (anomalyco/opencode#64803). When `pwsh` on
the `PATH` is only that alias and `SHELL` is not set, `opencode-windows-shell.ts` sets `SHELL` to
Windows PowerShell in `System32`. A `shell` in the OpenCode config comes before `SHELL`, so the
user's choice still wins. OpenCode has no variable of its own for the shell, so the commands and the
stdio MCP servers of these agents also see this `SHELL`; GNU make on Windows reads it. Remove this
when an OpenCode release ships anomalyco/opencode#64901.

OpenCode adds its own system prompt, tools, skill listing and Code Mode catalog to each request of an
agent. `opencode-agent-defaults.ts` denies the parts that an OpenBot agent does not use: the
`question` tool (OpenBot has `ask_user`), the `opencode_list_mcp_resources` and
`opencode_read_mcp_resource` tools (OpenBot's MCP servers serve no resources), and the `report` and
`opencode` skills. These rules go in an `OPENCODE_CONFIG` file in the provider state folder, not in
`OPENCODE_CONFIG_CONTENT`, so a rule in the project's `opencode.json` comes after them and wins. The
global config (the XDG folder and `OPENCODE_CONFIG_DIR`) comes before that file, so the driver leaves
out each rule that a global name or pattern matches, also in an agent's rules. The global catch-all `"*"` only sets how OpenCode asks for tools and does not count.
When the user sets `OPENCODE_CONFIG`, or a global config file cannot be decoded, OpenBot adds no rule.
The `models` tool, the `explore` agent and all OpenBot tools stay; with two tools gone, the Code Mode
catalog shows 14 of 16 OpenBot tools, not 13, and `search` still finds the others. On OpenCode 2.2.6
a one-reply request goes from 5,987 to 5,288 o200k tokens (−11.7%), and a read-then-reply task from
12,130 to 10,732. `bun run bench:opencode-prompt-settings` runs the real driver and CLI against a fake
model on loopback in temporary XDG folders and reports the tokens, tools, skills and catalog of each
variant in `.openbot-build/opencode-prompt-settings-bench/report.json`. `bun run smoke:opencode-agent`
runs one agent turn with the core tools, a subagent and an OpenBot tool through `execute`, then checks
that global and project rules of the user win, in `.openbot-build/opencode-agent-smoke/report.json`.

Grok `agent stdio` ignores `--tools` and `--disallowed-tools`, so only environment and `config.toml`
switches remove a Grok feature. At each spawn, `grok-client.ts` turns off four features that an
OpenBot agent does not use: feedback (`GROK_FEEDBACK_ENABLED`), workflows (`GROK_WORKFLOWS`), the
turn summary (`GROK_TURN_SUMMARY`) and the skills of `~/.claude/skills` (`GROK_CLAUDE_SKILLS_ENABLED`).
An environment value wins over every Grok config layer, so OpenBot sets a switch only when the
user's environment and the layers below it (`$GROK_HOME/managed_config.toml`, `$GROK_HOME/config.toml`,
`GROK_CONFIG_PATH` and `GROK_CONFIG`) all leave its key unset. When a layer does not read or parse,
OpenBot sets no switch. A user can turn each feature back on in `config.toml`. On Grok CLI 1.0.70
and Grok Build Fast, feedback and workflows cost 1,707 prompt tokens in each request, the turn summary
is one more request of about 1,600 after each turn, and one developer's Claude skills cost 2,811 in
each request. The image, video, search, subagent and question tools stay: together they cost about
6,100, but an agent can use each of them. The session title request (about 500) has no switch. `bun run bench:grok-prompt-settings` measures these features
through a local proxy and a copy of the user's Grok login without its refresh token.
`bun run smoke:grok-agent` checks that an agent can still use a skill, the file and terminal tools,
a subagent and git, and that the user's `config.toml` value wins.

The pinned runtime is OpenCode 2 (`@opencode/cli`). Its platform tarballs carry no licence file, so
the stage step copies `LICENSE` from the `opencode-ai` tarball that `licensePackage` in
`native-runtime.lock.json` names. Every OpenCode install on the computer shares
`~/.local/share/opencode/opencode.db`. OpenCode 2 renames the `session` table of an OpenCode 1
database to `session_v2` (2.4.2 has this migration), and a database that it creates has no `session`
table. OpenCode 1 then refuses to start with "Database is not empty and has no session table"
(OpenCode issues #53221 and #61106); `ProviderRuntime` replaces that exit text with
`error.provider.opencodeDatabaseNewer`. When OpenBot's copy fails three starts in a row, the
installed CLI runs in its place only when it has the same major version: an installed OpenCode 1
does not run after OpenBot's OpenCode 2, and the user can still select it in Settings. OpenBot does
not move OpenCode to a separate database, because the threads would lose their sessions. OpenCode 2
differs from OpenCode 1 on the wire in three places that `acp-client.ts` handles: a missing session
is `-32602` "session not found: <id>" instead of an `-32603` service failure; `session/resume` can
fail with `ServiceUnavailableError` while the CLI starts (OpenCode issue #57204), so it is tried once
more after two seconds; and a model name starts with the provider id, not its name, so
`openCodeModelName` restores the group name.

OpenCode has no login step OpenBot can drive, because the account is one key: a spawn without it
lists the free models, and a spawn with it lists the paid Go catalog. OpenBot sends the stored key
only as `options.apiKey` of the `opencode-go` provider in `OPENCODE_CONFIG_CONTENT`, never as
`OPENCODE_API_KEY` or on the free `opencode` provider. OpenCode gives the free tier its anonymous key
only while that provider has no key, so a refused key there failed every free model with
"provider authentication required" (#7550). So `AcpAgentClient` derives `#signedIn` from the models
`session/new` returns, not from a credential, and a keyless OpenCode reports `available`.
`AcpProviderOptions.extraEnv` is read at every spawn, which is what lets a key saved in Settings
reach the next process with no other plumbing, and what carries `OPENCODE_DISABLE_AUTOUPDATE` to a
managed install so the CLI cannot update past the pin. `src/main/provider-credential-store.ts` holds
that optional key, encrypted by `safeStorage` in a `0o600` envelope under `userData`.

OpenCode uses its own key before that config key: the newest active `credential` row (OpenCode 2.4
also copies an `auth.json` key into that table once, when it makes its database), then
`OPENCODE_API_KEY` (checked on OpenCode 2.2.5 and 2.4.1, #15988). An old `OPENCODE_API_KEY` in the
host's environment, for example in a server's service file, thus shadowed the key saved in Settings.
With a stored key, `clearedInheritedOpenCodeKeyEnv` sets an inherited `OPENCODE_API_KEY` to an empty
value, which OpenCode treats as no key: the `opencode-go` provider uses the stored key, and the free
tier keeps its anonymous key as #7550 requires. A paid Zen model that used only that variable is not
listed while a key is stored.
Only a status (`missing`, `saved` or `unreadable`) crosses IPC; no getter returns the key. A file the store cannot read does not stop
startup: OpenCode runs keyless, Settings reports the key as unreadable, and the file stays until the
user saves or removes a key. The store writes a change to disk before it changes memory, so a
failed write changes neither. `ProviderRuntime.changeProviderCredential` applies a key change inside
the provider's serialized connection command. It refuses a provider that is running a turn, holds
deliveries while it writes, and reports success only after a new process runs with the new key.

OpenCode reports OpenCode Zen and OpenCode Go as a single catalog, on the separate endpoints
`opencode.ai/zen/v1` and `opencode.ai/zen/go/v1`, and OpenBot supports only Go. The saved key goes
only to the `opencode-go` provider, so OpenCode lists a paid Zen model only when the user signed in
to Zen in OpenCode itself (`opencode auth login`). That sign-in buys the model, so the catalog shows
each model that OpenCode lists. Checked in OpenCode 2.2.5 and 2.3.0: a key on `opencode-go` lists
the Go models and no paid Zen model (#6185).

The anonymous-key filter of OpenCode turns off only a model whose token price has an input cost
above 0. A Zen image or video model has its price under `cost.image`, so OpenCode lists it as `input
0`, keeps it, and offers its `generate_image` (2.2 and 2.3: `experimental_image_generate`) and
`generate_video` tools to a free model. The OpenCode service refuses each request with "Invalid
credential" or "Missing API key" (#15281, #6432). OpenCode Go has no image or video model, so the
Go key does not help. When `hasOpenCodeMediaSignIn` finds no sign-in that can pay for these models,
`openCodeAgentConfig` sends `experimental.image_generate` and `experimental.video_generate` as
`false`, which removes both tools. OpenBot's own `generate_image` and `generate_video` (OpenBot
credits) stay, and their guidance sends an agent to them when it has no media tool of its own.

A key keeps the tools only when its provider can pay for image or video models.
`readOpenCodeMediaProviders` reads OpenCode's own catalog from `opencode.db` (kv
`models-dev:v3:catalog` in 2.4, `models-dev:v2:catalog` in 2.2 and 2.3; the v3 `body` is a JSON
string) and keeps the providers that have a model of type `image` or `video`, with their `env` key
names. A provider entry or a model entry that does not decode is skipped. The result is cached
until the catalog `digest` changes, and only when the catalog row has the same `digest` as its
`:meta` row. A Zen key (`opencode`, `OPENCODE_API_KEY`) always counts. Before OpenCode stores a
catalog (its first start, or `OPENCODE_DB=:memory:`), or when the catalog cannot be read, the check
keeps the earlier rule: any `*_API_KEY` variable, and any key except an `opencode-go` key, keep the
tools, so a working provider key does not lose them. With a catalog, the check counts a
non-empty `*_API_KEY` variable that the catalog lists for such a provider, an `auth.json` entry or an
active `credential` row for such a provider, a custom endpoint with a key or headers whose id is
such a provider (`hasCustomProviderMediaKey`: the id `openai` gets the OpenAI image models of the
catalog), and a user OpenCode config (the global config files or `OPENCODE_CONFIG`) that sets an
`apiKey` for such a provider, sets `experimental.image_generate`/`video_generate`, or that OpenBot
cannot decode. A key for a provider with no image or video model, such as a custom endpoint for a
text model or a DeepSeek or Anthropic key, does not keep the tools: OpenCode would offer only the
Zen image model, and the image job would fail with "Invalid credential" (#17402). Checked with the
real OpenCode 2.4.2 and the catalogs of 2.4.2 and 2.2.5. `test:opencode-expired-key` checks the
config with a seeded catalog and with no catalog.

OpenCode first lists the models of a cached or built-in catalog and fetches the new catalog in the
background, about 3 s later. A first start of OpenCode 2.2.5 listed 80 of 88 models. The OpenCode
driver thus sets `catalog.relistAfterStart`: the list is read again 5 s after each start, and agents
do not leave a model that only the first list lacks. When the catalog fetch takes longer, for example
right after the computer wakes, also the second list lacks new models (#16212). So for a provider with
`catalog.partialListAtStart`, an agent leaves its model only when two starts in a row do not list it
(`moveAgentsOffModelsUnlistedTwice`). The count is kept in memory, so the first start after an
OpenBot restart never moves an agent. A model that is really gone moves at the next provider start,
for example after the idle release.

The same partial list is the session's model list right after a start. Before a turn, `applyConfig`
fails a model that the session does not list (#11964), so a queued message failed with "does not
offer" although OpenCode offered the model a moment later (#15963). OpenCode reloads its catalog when
it gets a model that it does not list, and refuses a model that is still missing with -32602 and
`data.modelId` (OpenCode 1.19 and 2). The OpenCode flavor sets `modelNotOffered` to match that
error, so OpenBot sends the model and lets OpenCode decide. That refusal fails the turn with
`ProviderModelNotOfferedError`, and so does a reply whose model list still does not have the model:
OpenCode 1.15 sets any model with no check. Other ACP agents keep the check before the send, because Antigravity
kept its own model and gave no error for a model that it did not list (#11797). Antigravity 1.5 can still refuse a
model that its session lists: the model change gets -32602 `Unknown model ID: <id>`. The Antigravity
flavor sets `listedModelRefused` to match only that error, so the refusal also becomes
`ProviderModelNotOfferedError`, and the agent moves to its next backup model (#20373).

The CLI reports no Go quota over ACP. `readOpenCodeGoUsage` (`src/backend/opencode-usage.ts`)
sends `opencode.ai/zen/go/v1/usage` the key the CLI uses. A saved key is the only key: the CLI
applies config `options.apiKey` last. With no saved key, it reads the CLI's own keys in the order
T3 Code uses: the active OpenCode Console row (`integration_id = 'opencode'`, `type: "key"`, no
self-hosted `metadata.server`) in the `credential` table of `$XDG_DATA_HOME/opencode/opencode.db`
(or `OPENCODE_DB`), then the Go key: the `opencode-go` key of `auth.json` (or `OPENCODE_AUTH_CONTENT`,
which also skips the database), or `OPENCODE_API_KEY` when that has none (#3548), then the `opencode`
key of `auth.json` with no self-hosted `metadata.server` (#16230). OpenCode 1 keeps the Console key only
there; OpenCode 2 copies it into the `credential` table once. A 401 or 403 tries the next key, and Go
answers 403 for a key with no Go subscription. The
database is opened read-only with a 100 ms busy timeout, because Effect cannot interrupt a blocked
SQLite call. `scripts/opencode-go-usage-e2e.ts` covers it.

`PREFERRED_MODEL_ORDER` (in the same file) reorders that catalog, because a provider with no
`defaultProviderModel` runs the first model of its list and OpenCode reports the third-party
services the user signed in to before its own — so the fallback used to pick a model behind a token
OpenBot can neither see nor refresh. `opencodeModelRank` sorts free models first, with
`OPENCODE_RECOMMENDED_FREE_MODELS` (`packages/contracts/src/agent-providers.ts`, chosen by
`bun run bench:opencode-free-models`) ahead of the rest in their order, then OpenCode's own paid models, then everything behind a separate sign-in. Inside one
tier the newest version comes first. The sort is stable, so the CLI's order stays between models of
one version.

When a fresh catalog no longer lists an agent's model, `moveAgentsOffUnlistedModels`
(`src/backend/agent/custom-endpoints.ts`) moves the agent on the same provider: to the listed model
whose effort the saved id names (`effortVariant`), else to the newest listed model of the same family
(`newestOfFamily`: the id without versions, dates and effort words, so `claude-opus-4-6` goes to
`claude-opus-5-5`), else to the default or the first model. Between two models of one version, the one
with the same variant wins, so `claude-opus-4-6-thinking` goes to `claude-opus-5-5-thinking`. The effort
that the saved id names, such as `high` in `gemini-3.1-pro-high`, comes before the stored effort.

Free means a display name ending in "Free", or an id in a short explicit list
(`opencode/big-pickle`): `model/list` carries no price and neither Go endpoint authenticates.
`isFreeOpencodeModel` in `packages/contracts/src/agent-providers.ts` is shared with the picker badge in
`packages/ui/src/components/provider-model-options.ts`, so a badge and a default cannot disagree
about what costs money. A model of a custom endpoint that Pi runs gets the badge by the same name
rule (`isFreeOpencodeModelName`). Pi gets cost 0 for each endpoint model, so its cost does not
show that a model is free.

A keyless OpenCode still lists models whose provider has no sign-in. OpenCode 2.1.1 fails a turn on
one with `-32000` "provider authentication required" and no provider ID. `OPENCODE_ACP_FLAVOR`
maps that code to `error.provider.opencodeAuthRequired`, which names the provider from the model ID
before its first `/` and lists the fixes: a Free model, a Go key, or `opencode auth login`.
OpenCode 2.2.5 sends the same error, with no reason, when OpenCode Go refuses a key, such as an
expired one (#9095). OpenBot sends its saved key only to OpenCode Go, so with a saved key and an
`opencode-go/` model the client's `savedKey` option makes the flavor show
`error.provider.opencodeKeyRefused`. With no saved key, a refused key and a missing key look the
same, and the text stays `error.provider.opencodeAuthRequired`.

OpenCode 2.2.5 sends a 401 and a 403 as the same `-32000`, but it keeps the provider's status in the
newest `session_message` row of the failed turn (`{"error":{"type":"provider.auth","status":403,…}}`).
OpenCode Go answers a bad key with 401, and refuses a valid key with 403, for example when the Go
plan is not active or the network is blocked. The client's `providerRefusalStatus` option reads that
row read-only (`readOpenCodeRefusalStatus` in `opencode-usage.ts`), and with a saved key a 403 shows
`error.provider.opencodeGoRequestRefused`, which does not ask for a new key (#12281). No row, another
status, or a database that cannot be read keeps `error.provider.opencodeKeyRefused`.

OpenCode 2.3.0 also sends each HTTP 401 and 403 of a provider as this `-32000`, with no status, also
when a firewall blocks a VPN address (#10166). The client's `providerKeyStored` option then reads
OpenCode's own store (`hasOpenCodeProviderKey` in `opencode-usage.ts`): an active `credential` row
of OpenCode 2, an `auth.json` entry, or `OPENCODE_AUTH_CONTENT`. With a key for the provider, the
flavor shows `error.provider.opencodeProviderRefused`: the provider refused the request, and a VPN,
a proxy or a blocked country can be the cause. A key in an environment variable or a config file is
not found, so the text stays `error.provider.opencodeAuthRequired`. An `opencode-go/` model keeps
that text too, because it names the fix in OpenBot's settings for an expired Go key.

A `credential` row for `opencode-go` wins over OpenBot's saved key, and OpenBot cannot override it
(OpenCode issue anomalyco/opencode#58394). With a saved key, the client's `savedKeyShadowed` option
reads the newest active row read-only (`readOpenCodeStoredKey` in `opencode-usage.ts`). When that key
differs from the saved key, a refused turn shows `error.provider.opencodeOwnGoKeyRefused`: OpenCode
used its own other key, and `opencode auth logout opencode-go` removes it (#15988). The same key, no
row, or an `auth.json` entry alone keeps `error.provider.opencodeKeyRefused`; OpenCode 2.2.5 uses
the config key before an `auth.json` entry.

#### Turns of a background subagent or shell command

OpenCode 2.2.0 sends session updates only for the execution that a `session/prompt` starts. When a
background subagent ends, OpenCode answers its result in a turn of its own (a `synthetic` row with
`source: subagent` in its store), and no update of that turn reaches the client (#3406). A shell
command that runs in the background does the same when it ends (#7713). The flag
`unsentBackgroundTurns` of `OPENCODE_ACP_FLAVOR` turns on the recovery in `acp-client.ts`:

- A tool call that ends with `rawOutput.metadata.status` "running" and a `sessionID` (a subagent)
  or a `shellID` (a shell command, OpenCode 2.2.7) started a background task. OpenBot then watches the session for 30 minutes, and longer while it changes.
  The idle pool does not close a watched session, because a closed one never reports the result.
- Every 2 seconds, when no prompt runs or opens, OpenBot reads `session/list`. When the session's
  `updatedAt` changes, it sends `session/load` with the session's own MCP servers, and collects the
  replay apart from live updates until the load answers, also after the request time limit. A
  prompt waits for the load meanwhile. A failed load is tried again at the next poll.
- The client keeps the ACP `messageId` of each message with text and the ID of each tool call that
  the chat showed. The replay's entries after the last shown one, the updates of the tool calls
  that are still open, and the added text of the message that the turn shows last go through the
  live update path in a turn with `unprompted: true`. OpenCode stores a message when it starts and
  its text when the step ends, so a replay can find it empty first. As for Claude
  (#1904), no delivery attaches to that turn, and a message sent meanwhile fails with
  `ProviderTurnActiveError` and waits in the queue.
- OpenBot ends that turn when the session sends nothing new for 15 seconds and no tool call is open,
  or after the stall limit while one is. A step that writes for longer can split one turn in two;
  nothing is lost. A stop cancels the turn and marks its open tool calls as stopped. For 30 seconds
  after any turn that does not complete, a replay marks new entries as shown and does not show
  them, because OpenCode can go on with a stopped turn (#2858).

The watch is in memory. A background task that ends while OpenBot is closed, or after OpenBot
loaded the session again, shows only in OpenCode's own store.

#### Model retries and the stall limit

OpenCode 2.2.7 waits 300 s for a model's response headers (`headerTimeout`; 30 minutes for a custom
endpoint), the same time as OpenBot's stall limit, and then sends the request again, up to three
times for a timeout. It reports each retry as a `session_info_update` with
`_meta["opencode/retry"]`, and a failed retried attempt as the same key with null. OpenBot ended
the turn as stalled at the moment when the retry started (#9941). `modelRetryUpdate` of
`OPENCODE_ACP_FLAVOR` makes OpenBot wait 1.2 times the limit, so the retry notice comes first. Only
the first timeout retry notice after other output or a steer counts as activity: a model that also
does not answer the retry fails the turn after about 11 minutes, with the stall message, and not
after all four attempts with OpenCode's raw error text. A retry after a rate limit, a provider
failure or a lost network comes sooner, and each of its notices keeps the turn open as before.

A provider failure, such as the 502 or 504 of an overloaded endpoint, gets 10 attempts in about 90 s.
`retryUpdate` of `OPENCODE_ACP_FLAVOR` shows each retry after a provider failure (`provider.internal`),
a timeout, a lost connection or a rate limit (`provider.rate-limit`) as the turn's status, with the
attempt number: OpenCode does not say how many attempts it makes. A rate limit can make OpenCode wait
for the provider's retry-after time, up to 15 minutes for each attempt, so without this status the chat
showed only that it waited (#22155). The first output after it replaces the status. When OpenCode gives up, a
`provider.internal` error shows `error.provider.opencodeProviderFailed`, also when its text matches
no OpenCode 1 pattern (#10129).

#### Text of two steps

OpenCode 2.2.0 gives the message of each step its own ACP `messageId`. With `messagePerId`, text of a
new `messageId` with no tool call before it starts a new paragraph of the same answer, so the text
of two steps does not show as one line. As for every ACP agent, text before a tool call is
commentary, which the chat folds into the turn's thinking.

Provider session IDs remain in `projection_provider_sessions`; migration 17 adds OpenCode while
preserving turn links. Provider switches keep the same agent, workspace, and local thread.
Migrations 17, 22, 23, 24 and 26 widen the table's provider `CHECK`. Migration 28 removes it, so a
new provider needs no table rebuild. `ProviderSessions.bindProviderSession` and the thread replay
accept only `AGENT_PROVIDERS` and reject other values before they write an event or a row.

### Gemini

The Gemini provider (id `antigravity`) starts the `acp` command of Google's Antigravity CLI
(`antigravity`, from GitHub `google-antigravity/antigravity-cli`). Google's license does not allow
redistribution, so the runtime manager downloads the archive on the user's computer. Each archive
holds only the program, which `nativeProviderRuntime` stages as `bin/antigravity`. The CLI prints its
version with `--version`. OpenBot never searches `PATH`, because the Antigravity editor installs an
`antigravity` command that is not this CLI. Up to 1.4.5 the provider ran the ACP server
`agy_acp_server` from the ACP registry; an install of it is not used (`legacyExecutableNames`), and
`antigravityTakesStateFolders` (1.5.3 and later) gates the accounts after the first.

The 1.5 CLI offers its Claude and GPT models to every client, so the flavor sends OpenBot's own
`clientInfo`. (1.4 offered them only to a client named `zed`.)

The CLI lists the plan's models best first, and the catalog keeps that order (`ownOrder`): an Ultra
plan on 1.5.5 lists Gemini 4 Argon, Gemini 3.8 Flash, Claude Opus 5.5, Claude Sonnet 5.5 and GPT-OSS
120B, a free plan Gemini 3.8 Flash first. The provider has no `defaultProviderModel`, so a new agent
runs the first one. A version sort puts Claude Opus 5.5 ahead of Gemini 4 Argon, and before
`modelVersion` skipped parameter counts, "GPT-OSS 120B" read as version 120 and came first. Google
lists Gemini 4 Carbon for a Google sign-in on a plan that has it (seen in #7913); CLI 1.5.5 also
added it for an Application Default Credentials sign-in (`AGY_ADC_AUTH`), which OpenBot does not use.
A saved Gemini API key lists the key's models: Gemini 4 Argon, the Flash models and Gemini 3.1 Pro,
with no Carbon, Claude or GPT. The key comes before the own Google sign-in, so an agent on Carbon
moves to another model (`moveAgentsOffUnlistedModels`), and the own account's row says that the key
is used in its place. Its Reconnect and Disconnect are hidden then, because the key would still serve
the turns.

The CLI ignores `GEMINI_HOME`. It takes its folders as flags: `--gemini-dir` as an absolute path
and `--app-data-dir` relative to the Gemini home (`antigravityArgv`). A relative `--gemini-dir` logs
`Failed to resolve GeminiDir ... must be an absolute path ... falling back to default`, and on
Windows no relative path reaches another drive. OpenBot passes the account's `GEMINI_HOME` (default `~/.gemini`) and
`antigravity-acp`, the folder that 1.4 used. On macOS the CLI keeps the Google token in one Keychain
item (`gemini`/`antigravity`) that every account would share. With `WSL_DISTRO_NAME` set it keeps the
token in the file `antigravity-oauth-token` in the app data folder, so every Antigravity process gets
`WSL_DISTRO_NAME=OpenBot` (`ANTIGRAVITY_ENV`). The CLI gives the variable to its tools and MCP
servers too. T3 Code testers report that CLI 1.5.16 and later use the Keychain when the system has one,
unless `AGY_CLI_FORCE_FILE_TOKEN_STORAGE` is set (pingdotgg/t3code#41982). `ANTIGRAVITY_ENV` does not set
it: a sign-in that such a CLI kept in the Keychain is not in the file, so the account would have to
sign in again. Only the usage command below gets it, and an account with no token file has no reading. On Linux the CLI still opens the sign-in page with `xdg-open` (checked in Docker with
1.5.4). `SSH_CONNECTION` also selects the file, but then the CLI refuses a browser sign-in. A confined process also cannot write the Keychain (#2988).

1.4 kept the token in `acp_token.json`, which 1.5 does not read. Before each start,
`importAntigravityToken` (`src/backend/antigravity-token-import.ts`) copies the old refresh token into
a new `antigravity-oauth-token` once, with an expired access token that the CLI refreshes, and writes
the marker `openbot-token-imported`. An account whose `settings.json` names another sign-in method gets
no copy. The old file stays, and after a sign-out the marker stops a second copy.

When the CLI cannot open `settings.json`, it has no sign-in method and answers `authRequired`. A sign-in
succeeds but cannot save the method, so the next process is refused again (#6200). On that answer
OpenBot reads the file itself (`antigravitySettingsUnreadable`). Any failure except a missing file fails
the start with a message that names the action: remove and add the account again, or, for the own
sign-in, quit the other apps that use Gemini and open OpenBot again. The row is in error, not signed out,
and keeps that message after the start limit, because a refresh cannot repair it (`#startStoppedMessage`).

Sign in is an ACP `authenticate` call with `oauth-personal`, in a separate process
(`src/backend/acp-sign-in.ts`). The CLI writes no sign-in link; it runs `open` (macOS) or `xdg-open`
(Linux) from `PATH`. So the sign-in process gets a private folder first on `PATH` with an `open` and an
`xdg-open` script that write the link to a file. OpenBot accepts only an `accounts.google.com` OAuth
page, registers it as a secret, and opens it in the desktop browser or in the host's private tab. A
failed browser launch gives an actionable error; the OAuth link and browser error details are not
logged. On Windows the CLI runs `C:\Windows\System32\rundll32.exe url.dll,FileProtocolHandler` by its
absolute path, so a folder on `PATH` cannot catch the link. There OpenBot makes no opener folder
(`googleSignInByOpenBot`): the page opens from the CLI itself. A remote host cannot relay it, as
with 1.4.5 (#4521), so OpenBot refuses a sign-in from another device before the process starts, and
a Reconnect does not sign the account out. A relayed sign-in from the desktop app that runs a server
on this computer is not from another device: its Team API session is a password session of the
owner, which only that app can open. The owner's other devices connect through Signal and stay
refused. The sign-in runs as a Connect on this computer, the CLI opens the page here, and the relay
ends with no page (#11677). The Windows test of 1.5.4 confirmed this. With 1.5.32 that page stays
black: it dials its WebSocket on its own port, and OpenBot cannot add `useWebSocket=false` to an
address it never sees. ACP sign-in opens it through `osappopen`, by the full path
`%SYSTEMROOT%\System32\rundll32.exe`, and refuses an SSH session (#32402). So on a Windows computer
the desktop app's Connect, Add account and Sign in again for Gemini start Log in with code
(`browserSignInOnThisComputer`), and the code entries that would repeat them are hidden. A valid
saved Google token answers `authenticate` with no browser page.
So a Reconnect of a connected Google sign-in, with no saved key, first calls ACP `logout`, which
`initialize` advertises in `agentCapabilities.auth.logout`. `logout` deletes `antigravity-oauth-token`
and `cache/acp-auth-state.json` only: it does not revoke the token at Google, and a copy of the old
refresh token still gets new access tokens. The Google page then opens. A Reconnect is
refused while a Gemini turn runs. When the sign-in stops after the logout answered, OpenBot stops the
old client and reports Gemini signed out; a failure keeps its own reason. A status probe must never
call `authenticate`. The serving client does not call it. OpenBot checks authentication through model
discovery (`session/new`), not the auth methods advertised by `initialize`. A session process
refreshes the token when its session opens. When Google refuses it, 1.5.4 answers `session/new` with
ACP's `authRequired` error and opens no browser; the flavor's `authRequiredSignsOut` then reports the
sign-out. Runtime installation alone does not confirm authentication.
The CLI gives the same `authRequired` answer when it cannot reach Google, and its log then says
`token may still be valid` (seen with 1.5.19, #18655). So the driver sets `rechecksFirstSignInFailure`:
the first start that finds no sign-in, also at launch, runs the 5, 10 and 20 s rechecks that other
providers get only after an idle wake. A recheck that fires while a Gemini start still runs, such as the
shared launch start of all providers, waits for the same delay again and does not count. A start that works,
or a sign-out from OpenBot, resets this, so
a user who is really signed out gets one series and no more. `scripts/antigravity-launch-sign-in-recheck-e2e.ts`
proves the recovery and the end of the series.
On Ubuntu 24.04, install a desktop browser and `xdg-utils` before sign-in. The Google
callback uses `127.0.0.1` on the host, so complete sign-in in a desktop session on that same
VM. A browser on another computer cannot complete this loopback callback. A server with no
desktop signs Gemini in with the code sign-in below.
CLI 1.5.18 refuses the browser sign-in with "No browser is available here" when the OpenBot process
has no `DISPLAY` and no `WAYLAND_DISPLAY`, also when a browser is installed (#17940). Thus the local
desktop on Linux also offers "Log in with code" for Gemini (`localCodeSignIn: "paste"`), and the
code sign-in for an added account. While a browser sign-in runs, "Paste the address" replaces it.

The local Server settings > Providers screen offers Connect for both a managed runtime and an
external runtime. Gemini has no device-code flow, so a remote host signs it in on a page in its
own browser. A Linux host advertises `provider-host-sign-in-v1` (Team API v7 only). Connect sends
`start` to the host. The host runs the same sign-in as its own Connect, and opens the Google link
from the CLI in a private tab of its browser. The client polls `status`, shows that tab through
the live view (`browser-view`), and closes the dialog on the `result`. The Google callback goes to
`127.0.0.1` on the host, so the host's browser completes it. No route carries the link or a
credential, and every route requires an owner or admin. A host on another platform does not
advertise the capability; open OpenBot in the host's desktop session to connect it there.

A host on any platform also advertises the `antigravity-code-sign-in-v1` marker (Team API v10). It
adds nothing to the wire: it tells a client that the released providers-v8 `codeLoginStart` route
signs Gemini in with `agy acp --login` (`ANTIGRAVITY_CODE_SIGN_IN` in `provider-drivers.ts`) and
answers with the `paste` shape. The CLI prints the Google link and also runs `open` or `xdg-open` with
it, so each start would open a Google tab on the host (#16705). The code sign-in, also of an added
account, therefore gets `SSH_CONNECTION` (`ANTIGRAVITY_LINK_ONLY_ENV`): then 1.5.4 prints the link
only. The ACP `authenticate` sign-in does not get it, because the CLI then refuses a browser sign-in.
The user opens the link on any device and
pastes the code, or the URL of the page they land on, with the released `codeLoginSubmit`. This
works on a server with no desktop and on a Windows host. A host before this marker refuses Gemini on
that route, so the desktop with a joined server, the web client and mobile offer the code sign-in
only when the host advertises it. It signs in the default Gemini account of the host. A runtime status of "Runtime installed" means only that the files are
available; "Connected" requires a successful provider check. A known authentication or launch
error takes priority over runtime readiness.

#### External runtime

Set `OPENBOT_ANTIGRAVITY_PATH` to an Antigravity CLI executable, 1.5.3 or later, that the OpenBot host
user can run, and restart OpenBot. The variable names the executable, not the directory. OpenBot reads
the version with `--version`. An invalid override remains an error: OpenBot does not replace it with
the managed runtime. Managed updates do not change the explicit override.

The CLI runs confined; `antigravityStatePaths` gives it the app data folder, `artifacts` and
`config/projects` in the Gemini home, and protects its settings files. Migration 22 adds `antigravity`
to `projection_provider_sessions`.

The CLI keeps the token, `settings.json` (which names the sign-in method) and its conversations in the
app data folder. Its own log there (`log/`) contains the Google account email (`applyAuthResult`).
OpenBot does not read that folder into its log or a diagnostics export. In the 1.5.4 tests the CLI wrote
nothing to stderr. So Gemini can hold more than one account: each account after the first gets
`GEMINI_HOME` set to its own folder, which `antigravityArgv` passes as `--gemini-dir`, and
`antigravityStatePaths` confines its process to that folder. The sandbox cannot
create folders in a new account's home, so OpenBot makes them.
A plan can serve models that the first account's does not, so the account check also reads the account's own
`model/list` (`ModelCatalog.read`) after it marks the account connected (#5217). The account row carries as
`models` only the ones that the provider's catalogue does not list: the picker shows the catalogue on the
account's entry, with the models an admin turned off left out, and then these. `updateAgent` accepts a model
of the agent's account. A failed list keeps the last one. `provider-accounts-v1` does not carry it;
`provider-account-models-v1` does, so the web client, a joined desktop and mobile show these models for the account.
The account sign-in is the same ACP `authenticate` call as the first account's; a Reconnect calls
`logout` first. So a Reconnect refuses while an agent on the account runs a turn, and it stops the
account's idle agent processes, which keep the old token. A saved Gemini API key belongs to the
first account: an account process never gets `GEMINI_API_KEY`. The ACP server reports no email. The driver's `readAccount`
(`readAntigravityEmail`) reads `id_token_email` from the account's token file instead, so each row names its Google
account, and a second account with the same email is refused as already added. A token that OpenBot copied from the
1.4 server has an empty email, and the row then shows its label. With a saved key, the first account names no email. A joined server relays the account's sign-in to the
client's browser with `provider-account-relay-v2`. A host with only `provider-account-relay-v1`, which
names Codex and Claude only, signs the account in through the live view.

The ACP server reports no plan usage. The CLI's headless `/usage` command does, and Antigravity's
terms (clause 6, rewritten about 2026-11-30) permit the unmodified CLI in headless mode. So for CLI
1.5.16 and later (`antigravityReportsUsage`; T3 Code testers confirmed the command on 1.5.16, 1.5.18
and 1.5.20, and an older CLI may run it as a billed prompt) the driver's `readRateLimits`
(`src/backend/antigravity-usage.ts`) runs the CLI's read-only `agy usage --json` on CLI 1.5.22 and
later (`antigravityHasUsageCommand`). CLI 1.5.16 to 1.5.21 run
`agy -p /usage --output-format json --print-timeout 20s --log-file <private home>/agy-usage.log`. The
log file is not the null device: on Windows the CLI cannot make a folder for `\\.\nul`, so the read
gave no usage. A signed-out `agy usage` exits with "Please sign in", which is a sign-in prompt too. The command ignores
`GEMINI_HOME` and refuses `--gemini-dir`: it reads `$HOME/.gemini/antigravity-cli` (on Windows
`USERPROFILE`). So each run gets a new private home, and its `antigravity-cli/antigravity-oauth-token`
is a symbolic link (on Windows a hard link when a symbolic link is refused) to the account's own token
file. OpenBot does not read or copy the token; the CLI reads its own file. The run gets
`AGY_CLI_FORCE_FILE_TOKEN_STORAGE=1`, `AGY_CLI_DISABLE_AUTO_UPDATE=true` and `SSH_CONNECTION`, so a
signed-out CLI prints a sign-in link and opens no browser, and none of the `AGY_*`, `GEMINI_*`,
`GOOGLE_*` and `SSH_*` variables of the app. A sign-in prompt on stdout or stderr stops the run at
once. A sign-in prompt, a timeout or an answer with no usage is a failed read, so the usage gate keeps
the last reading and waits before the next read. The log line names only the failure (`sign-in`,
`verify-account` or `other`) and the exit code, never the output: a verification answer holds a link
with a one-time token. When Google must verify the account ("Eligibility check failed", "Verify your
account"), the account's usage is `readFailed` with `readFailedReason: "accountVerification"`, in
place of the last reading, and the ring and the usage details say that Google must verify the account.
Another failed read that is not a sign-in prompt or a timeout shows `readFailed` only when the account
has no reading. A good reading, a sign-out and the removal of the account clear the failure. The
reason reaches joined clients with `usage-read-failed-reason-v1`; a peer without it gets only
`readFailed`. The
private home is deleted after the run. With no token file in the account's folder (a saved key, or a
sign-in that the CLI kept in the OS keyring) there is no reading.

The answer has groups of buckets with `id`, `window` (`5h` or `weekly`), `remaining_fraction` and
`reset_time`. A bucket ID `gemini-*` goes to the Gemini group (model word `gemini`), `gemini-argon-*`
and `gemini-carbon-*` to their own groups, and `3p-*` to the Claude and GPT group (`claude`, `gpt`), so
`usageQuotaForModel` finds the pool of an agent's model. The 5-hour bucket is the primary window and
the weekly one the secondary. A disabled bucket is left out. A reset before 2000 (Google sends
1970-01-01 for a full pool) and the rolling reset of an untouched bucket are not shown. A reading is
kept for 60 s for each token file, its inode and its change time, so a new sign-in reads again, and
a window that resets in that time reads again too. If an answer has `num_turns` above 0 or a `conversation_id`, the CLI
ran `/usage` as a billed prompt: OpenBot stops reading usage with that executable until it restarts.
`scripts/antigravity-usage-e2e.ts` checks these cases with a fake CLI.

An idle account, and an idle default provider, start no agent process to read their usage
(`usageLeavesSession`): they keep the reading of their last process until a window of it resets. Then
`readIdleUsage` runs only the usage command, with the usage gate's pacing, so the ring stays. When a read
fails, the host does not show a kept reading with a window that reset after that reading was taken. A Gemini account is never in an account pool
(`poolsProviderAccounts`): Google's forum answer says that it can suspend accounts that a tool
switches automatically. `ProviderAccounts.pool` ignores a Gemini pool that an older version saved,
and `setPool` refuses to turn one on (`error.provider.accountPoolUnsupported`) but turns one off.
The settings page and mobile offer the switch for Gemini only while a host reports such a pool (a host
before this change), so the user can turn it off there.

OpenBot does not call Google's internal Code Assist API (`cloudcode-pa`, `daily-cloudcode-pa`,
`v1internal`) for the quota or for an account verification link: the terms forbid other software to
use the Antigravity credentials directly, and Google can flag an account that calls its internal API.
The verification link comes only from the answer text or the CLI's own log (`antigravityAccountLink`).
The token file is read only for the account's email (`readAntigravityEmail`).
A saved Gemini API key comes before the Google sign-in, so the provider
status sets `apiKeyInUse`, and the API key section of the Gemini provider page says that the key,
not the plan, serves the turns.
A rate limit or quota refusal on the saved key says that the key reached it and that removing the
key gives back the plan (`savedKeyLimitMessage`, `geminiSavedKeyLimitFailure`). A quota of 0 for the
model, such as a free-tier key on Gemini 4 Argon (`limit: 0`), does not say to wait (#9517).

A limit failure stays a turn error, because Gemini has no usage reading to explain it. `GEMINI_REQUEST_FAILURES` in
`src/backend/acp-flavor-antigravity.ts` names a rate limit or quota, an unavailable model, and a
service failure from Google's status text. Antigravity does not document these texts.

Antigravity reports a spent per-user quota as answer text, `Usage Limit Reached` and Google's
reset time; 1.5 puts `⚠ ` before it. A failed MCP server gets the same prefix. The flavor shows it with `error.provider.antigravityQuotaReached`, not the rate-limit
text, because the quota resets in days. The server names no bucket, so the message says that the
limit can be for one model and that the plan's usage page can still show room.

When Google locks a group of models on the plan, the text is "Individual quota reached" or
"Third-party quota reached", followed by "Resets in" and a time (`GOOGLE_TIMED_QUOTA` in
`src/backend/agent/provider-diagnostics.ts`). This lock is not a turn error: `isPlanLimitDiagnostic`
accepts it, so the turn gets a plan-limit hold until the reset time from the text
(`providerResetDelayMs`). The agent moves to its backup model, or the usage-limit card shows the reset
time and keeps the message queued. The flavor shows it with `error.provider.antigravityQuotaLocked`,
which does not tell the user to choose another Gemini model, because the lock can cover it too
(#18869).

Antigravity 1.3.0 to 1.4.5 send ACP `usage_update` after each model step: `used` is the size of
the last model call, and `size` is the model's context window. The adapter turns it into
`thread/tokenUsage/updated`, also after a turn that OpenBot already ended. The update has no
category breakdown. The 1.5.4 CLI sends no `usage_update` (checked on macOS and Windows), so a
Gemini agent shows no context reading until the CLI sends it again.

Antigravity 1.4.3 also returns `usage` from `session/prompt`: the tokens of that prompt only, measured
from the session's total at the turn's start. A restored session starts from its saved total.
`src/backend/agent/usage-collection.ts` books each prompt result as its own counter (`promptId`, because
a delivery that runs again keeps its turn ID). Since 1.5, `outputTokens` already includes `thoughtTokens`, so OpenBot records
`outputTokens` as the CLI sends it. 1.4.1 and earlier return no `usage`.

Antigravity 1.3.0 keeps `session/prompt` open until its harness reports
`STATE_FULLY_IDLE`. A background task can thus keep a turn open after answer text
arrives. The adapter streams that text at once. A later tool or thought changes
the same message to commentary. It does not use a quiet period or a usage update
as proof that the turn ended.

Stop sends `session/cancel`, ends the local turn, and saves unfinished tool calls
as interrupted. Before the next message, `session/resume` rebuilds the harness
with the same session ID and saved history. A failed restore keeps that session
available for another attempt. This does not change Antigravity's task database
or provide early turn completion while its background tasks continue to run.

Team API v1–v4 do not know `antigravity`. The host hides Gemini agents, models, status, and
sign-in state from peers on those versions, and the `providers-v1` routes omit it. Team API v5
carries Gemini, and the `providers-v2` runtime routes let an owner or admin download or cancel the
host's Gemini runtime. Gemini signs in through a browser on the host. The `provider-host-sign-in-v1`
routes let an owner or admin start that sign-in and see the page through the live view.

### Cursor

The Cursor provider (id `cursor`) starts the Cursor CLI with `cursor-agent acp`. Cursor's terms do
not allow redistribution, so the runtime manager downloads the archive on the user's computer.
`extractZipTree` in `src/main/provider-runtime-archive.ts` extracts the Windows zip and accepts only
entries in its `dist-package` folder; staging renames that folder to `bin`. The CLI's `--version`
is not usable on Windows, where the launcher is a `.cmd` file, so staging writes
`cursor-package.json` and `verifyInstalledRuntime` reads the version from it. A lock install also
checks the SHA-256 of each file in `files`. `resolveCursorCli` looks for `cursor-agent` on `PATH`,
never `cursor`, which starts the Cursor editor.

Sign in is an ACP `authenticate` call with `cursor_login`, in a separate process, as for Gemini.
`CURSOR_API_KEY` in the environment also signs the CLI in. A confined Cursor process gets
`CURSOR_CONFIG_DIR=~/.cursor/openbot-confined` (`cursorConfinedEnv`): the CLI writes
`cli-config.json` when a session starts and fails when it cannot, and that file also holds the
user's permissions. `cursorStatePaths` lets it write `~/.cursor` and protects the user's settings,
hooks, rules, MCP and permission files there and in the CLI config folder, and the
`.workspace-trusted` and `mcp-approvals.json` files in each folder in `projects`. Migration 24 adds
`cursor` to `projection_provider_sessions`.

Since 2026.12.14 the CLI refuses `session/new`, `session/load` and `session/resume` in a folder that
it does not trust. `--trust` trusts only the folder that the process starts in, and a confined
process cannot write the marker that it saves. So before it opens a session, `AcpAgentClient` calls
the flavor's `trustFolder` (`trustCursorFolder`), which writes the CLI's own
`<data home>/projects/<slug of the real path>/.workspace-trusted` marker for the agent folder. The
model list and private prompts use an empty temporary folder (`cursorDiscoveryFolder`) that gets
the same marker, so OpenBot never trusts the folder that it runs in. The agent already works in its
folder, and earlier CLIs trusted every folder.

The CLI holds one sign-in for each computer user: `auth.json` in a fixed folder, or the login
Keychain on macOS, and `CURSOR_CONFIG_DIR` moves only its settings. So a Cursor account after the
first is not a home folder but one Cursor API key (`ProviderKeyAccountSupport` in
`provider-drivers.ts`, `accountSignIn: "key"` in the descriptor). `ProviderCredentialStore` keeps the
key encrypted under `cursor:<account id>`. `ProviderAccounts.connectKey` first asks Cursor whether it
accepts the key (`checkCursorApiKey`, the CLI's own `POST /auth/exchange_user_api_key`), because the
CLI answers a refused key and a failed connection with the same internal error. A process of the
account gets `CURSOR_API_KEY`, an empty `CURSOR_AUTH_TOKEN` and `AGENT_CLI_CREDENTIAL_STORE=memory`.
With the memory store the CLI (checked on 2026.10.01) does not read the sign-in of the computer user
and does not replace it with the tokens of the key; without it, the key's tokens overwrite that
sign-in. The variable is not in Cursor's documentation. So a CLI before 2026.10.01 offers no account
after the first (`supports` of the driver). A key account has no browser sign-in, no CLI
sign-out and no usage reading, and it is not in an account pool. A joined server adds one through
`provider-account-keys-v1`; the released sign-in routes of `provider-accounts-v1` refuse it.

The CLI reports no usage over ACP. The driver's `readRateLimits` (`src/backend/cursor-usage.ts`)
sends the request that the CLI sends itself, `aiserver.v1.DashboardService/GetCurrentPeriodUsage`
as Connect JSON to `https://api2.cursor.sh` or `CURSOR_API_ENDPOINT`, with the CLI's access token.
The token comes from where the CLI keeps it: on macOS the login Keychain item `cursor-access-token`
(account `cursor-user`), read with `/usr/bin/security` because the CLI writes it with that tool,
then `~/.cursor/auth.json`; on Linux `$XDG_CONFIG_HOME/cursor/auth.json` or
`~/.config/cursor/auth.json`; on Windows `%APPDATA%\Cursor\auth.json`. A Linux CLI from 2026.11.22 with
a desktop keyring keeps its sign-in in the Secret Service (service `cursor-credentials`, account
`cursor-user`) and leaves only `{"storedIn":"os-secret-store"}` in `auth.json`. With that marker the
reader runs `secret-tool search`, not `lookup`, so a locked keyring gives no reading and no unlock
prompt at each poll. It keeps a token until the CLI rewrites `auth.json`, which the CLI does after
each keyring write, and a read with no token (locked keyring, no session bus, no `secret-tool`) for 30
minutes. A Windows CLI from 2026.11.22 leaves the same marker and keeps its sign-in in `auth.dpapi`
next to `auth.json`: `{"version":1,"dpapi":"<base64>"}`, encrypted with DPAPI for the current user.
With that marker the reader decrypts the blob with `ProtectedData.Unprotect` in the system Windows
PowerShell, as the CLI does, and sends the blob on standard input. It keeps the result by the
modification time of `auth.dpapi`, with the same 30 minute reuse for a read with no token. The CLI
uses the Windows Credential Manager only when `CURSOR_CLI_WINDOWS_CREDENTIAL_MANAGER=1`; the reader
does not read it. Cursor does not document
this API. `autoPercentUsed` (Cursor's own models) fills the primary window and `apiPercentUsed`
(all other models) the secondary one, both for the billing cycle; the dock names them by slot for a
`cursor` row, because both windows have the same length. The total of that split plan
(`totalPercentUsed`), which the Cursor CLI shows first as "Included", goes to `tertiary`: the dock
lists it first as "Total", and the rail ring shows it, or a window that is used up, because the
models of that window then stop. Only the usage list and the ring read `tertiary`; the usage limit
check reads the two windows, and the Team API does not send it, so a peer shows the two windows. A
plan with only `totalPercentUsed` fills the primary window. The reader also sends `GetPlanInfo`: on a merged plan (`isMerged`), such as an X
subscription, the included usage covers Grok and Composer only, so `totalPercentUsed` alone fills the
primary window and the dock shows no other models window, as the Cursor app does. The Cursor app
keeps the split for a merged Enterprise team plan; the reader cannot see the membership type, so it
does not. That merged total is the Grok plan quota, so the reading sets `sharedQuotaWith: "grok"`
(not sent on the Team API): the page rail then shows the Grok ring alone when Grok has one. Its
hover card lists the Cursor reading too, and the ring draws the reading with the least left. A failed `GetPlanInfo` keeps the split. No token, a 401 or 403, or no percentage gives no reading. The dock poll calls
`readCursorUsage` directly, as it does for OpenCode, so it does not start the CLI for a reading.
`scripts/cursor-usage-e2e.ts` covers it.

The Grok reading comes from `_x.ai/billing`, the personal billing of the signed-in account. When
`_x.ai/auth/info` gives a `teamName`, the team sets the limits and that billing does not apply, so the
Grok client gives no reading, as the Grok CLI shows no usage for a team account.
`scripts/grok-team-usage-e2e.ts` covers it.

Team API v1–v5 do not know `cursor`. The host hides Cursor agents, models, status, and sign-in
state from peers on those versions, and the `providers-v1` to `providers-v3` routes omit it. A route
that reads an agent ID from the body answers 404 for a hidden agent (`requireVisibleBodyAgent`). A
peer cannot create an agent, or add one from a template, the marketplace or an import, when the host
would start it on a hidden provider (`newAgentProvider`). A custom endpoint saved with the id
`cursor` before the provider existed stays visible. Team API v6 carries Cursor, and `providers-v4`
lets an owner or admin download the host's Cursor runtime and sign it in from another device.

### Cline

The Cline provider (id `cline`) starts the Cline CLI with `cline --acp`. The runtime manager
downloads the npm platform package `@cline/cli-<os>-<arch>` and stages all of it except
`package.json`. OpenBot checks the CLI and its third-party notices against their pinned hashes.
It also downloads `LICENSE` from the `cli-v<version>` tag and checks its pinned hash. `resolveClineCli` refuses a CLI older than 3.0.68.

By default the CLI runs its sessions in a hub process that it detaches and that other Cline
processes share. That process outlives OpenBot and is outside a Workspace only sandbox, so every
Cline process, the sign-in included, gets `CLINE_SESSION_BACKEND_MODE=local` and
`CLINE_NO_AUTO_UPDATE=1` (`CLINE_ENV` in `provider-drivers.ts`). Sign in is an ACP `authenticate`
call with `cline`, as for Gemini. `CLINE_API_KEY` in the environment also signs the CLI in.
`cline --acp` lists only the models of the session's provider, which is `cline` (Cline Credits)
after that sign-in. `clineFreeModels` (`cline-free-models.ts`) adds the ClinePass and free models of
Cline's public recommended-models list. Each one sets the session's `provider` option (`cline-pass`
or `cline`) before the model, and a listed model sets the session's own provider back.
`clineStatePaths` lets a confined process write `~/.cline/data` and protects the global settings,
the MCP and connector settings, and the cron, task and connector databases there. The agents,
skills, hooks and plugins in `~/.cline` and `~/Documents/Cline` stay read-only. Cline answers a lost
session with the ACP error `-32002`, which `AcpAgentClient` reads as a missing session. Migration 26
adds `cline` to `projection_provider_sessions`.

Team API v1–v5 do not know `cline`. The host hides Cline agents, models, status, and sign-in state
from peers on those versions, as for Cursor. Team API v6 and `providers-v4` carry it, as for Cursor.

### Devin

The Devin provider (id `devin`) starts Cognition's Devin CLI with `devin acp`. The runtime manager
reads `static.devin.ai/cli/current/manifest.json` and downloads
`devin-<version>-<triple>.tar.gz` (`.zip` on Windows) from `static.devin.ai/cli/<version>/`. The
archives hold only `bin/` and `share/`. Staging keeps both, because Devin CLI 3000.11.234 has a
skill that reads its documentation in `share/devin/docs`, and refuses links and other special files.
The manifest gives a SHA-256 for each target and no size, so a `GET` with `Range: bytes=0-0` gives
the download size. `OPENBOT_DEVIN_PATH` selects another executable.

Sign in calls the ACP `authenticate` method `devin-browser`, which opens Devin's page in the system
browser. Devin CLI 3000.11.234 keeps the sign-in in `credentials.toml` of its XDG data folder
(`~/.local/share/devin`). It has no device-code sign-in. For a user at another device, the CLI gives
its page (`https://app.devin.ai/auth/cli/continue`, with a loopback `redirect_uri`) to OpenBot's
`open` command, and `provider-sign-in-relay-v2` relays it to the client's browser (#9561). Only a Linux host
advertises it: on macOS the CLI runs `/usr/bin/open` by its absolute path, and on Windows OpenBot has
no `open` command that the CLI uses, so OpenBot cannot take the page there. Sign out
runs `devin auth logout`. A signed-out Devin process answers `session/new` with an empty model list
and no error. `noModelsWhenSignedOut` reads that list as "sign-in required".

`devinStatePaths` lets a confined process write `devin/cli` and `devin/mcp` in the XDG data folder,
`devin` in the XDG cache folder and `~/.devin/plans`. Its config folder, `credentials.toml` and
`devin/cli/plugins` stay read-only, because every other Devin process loads them. `.devin` and
`.windsurf` in a workspace are project settings, so a confined process cannot write them. A model
change with `session/set_model` does not write a file. Devin answers a lost session with `-32016`
and `{ "cognition.ai/errorKind": "session_not_found" }`, which `DEVIN_ACP_FLAVOR` reads as a missing
session.

Devin CLI 3000.14.30821 keeps a session after a plain `session/close`, also in the background process
that outlives OpenBot for about 10 minutes, and a later `session/load` keeps the MCP servers that the
session got first. It advertises `sessionCapabilities.close._meta["cognition.ai/force"]`, so the ACP
client sends that `_meta` with each `session/close`, and a forced close before it loads a session that
it does not hold. The session then gets the new token of the OpenBot bridge (#12082).

Devin has no plan usage in the dock (`reportsUsage: false`). Over ACP the CLI sends only context
tokens and turn statistics. Its plan quota comes from a private API with the token of
`credentials.toml`, and OpenBot does not read that file or call that API.

No frozen Team API protocol knows `devin`. The host hides Devin agents, models, status, and sign-in
state from peers below protocol 8, and `providers-v8` carries it.

### GitHub Copilot

The GitHub Copilot provider (id `copilot`, issue #4637) starts GitHub's Copilot CLI with
`copilot --acp --no-auto-update`. The runtime manager reads `releases/latest` of
`github/copilot-cli` and downloads `copilot-<target>.tar.gz` (`.zip` on Windows). Each archive holds
only `copilot` (`copilot.exe`). The licence lets an app include the CLI only unchanged, so OpenBot
downloads it and does not ship it. `OPENBOT_COPILOT_PATH` selects another executable. Every Copilot
process gets `COPILOT_AUTO_UPDATE=false`, because `copilot login` refuses `--no-auto-update`. The
install check runs `copilot --version` with it too: without it, the CLI runs the newest package in its
cache and reports that version, so a newer cached package failed the check (#9888).

The executable unpacks its JavaScript package into `pkg/<platform>/<version>` of its cache folder
when that folder is missing. A confined process gets `COPILOT_CACHE_HOME` and
`COPILOT_PKG_CACHE_HOME` in its own temporary folder (`COPILOT_CONFINED_ENV`), so it never writes a
package that an unconfined process runs.

Sign in runs `copilot login`, which opens GitHub's page in the system browser and takes the result
on a `127.0.0.1` callback. A joined computer signs in the host with `copilot login --device-code`,
which prints "visit PAGE and enter code CODE". Copilot CLI 1.0.105 keeps the token in the system
keychain. It prefers `COPILOT_GITHUB_TOKEN`, `GH_TOKEN` and `GITHUB_TOKEN`, in that order, to the
keychain sign-in, so one of them in OpenBot's environment selects the account. The CLI has no
sign-out command: Sign out starts its ACP server and calls the ACP `logout` method
(`acpLogout`). It cannot sign out a token from the environment. A signed-out process answers
`session/new` with `-32000`. Not confirmed: a Linux server with no keychain service, and the form
of Copilot's error for a lost session, which `DEFAULT_ACP_FLAVOR` reads with the `-32002` rule.

`copilotStatePaths` lets a confined process write `~/.copilot` (or `$COPILOT_HOME`), with its
settings, instructions, hooks, skills, agents, plugins, MCP configuration and `pkg` read-only,
because every other Copilot process loads them. In a workspace, `.mcp.json`, `.github/mcp.json`,
`.github/copilot`, `.github/hooks`, `.github/skills` and `.github/agents` are project settings, so a
confined process cannot write them. Their parent folders, `.github` and the workspace, cannot be
renamed or removed, so the rules stay on those paths. The CLI reads `.github/instructions` and
`.github/copilot-instructions.md` as well; a confined process can write them, as it can write
`AGENTS.md`.

No frozen Team API protocol knows `copilot`. The host hides Copilot agents, models, status, and
sign-in state from peers below protocol 8, as for Devin.

### Mistral

The Mistral provider (id `mistral`) starts `vibe-acp`, the ACP server of Mistral Vibe. The runtime
manager reads `releases/latest` of `mistralai/mistral-vibe` and downloads
`vibe-acp-<triple>-<version>.tar.gz` (`.zip` on Windows). Each archive is a PyInstaller onedir build:
`vibe-acp` and its `_internal` folder both go to `bin/`, and the macOS and Linux links stay links.
The licence is Apache-2.0. The archive holds it in
`_internal/mistral_vibe-<version>.dist-info/licenses/LICENSE`, so the lock pins its hash in `files`.
`OPENBOT_MISTRAL_PATH` selects another executable. The `vibe` command is the terminal app, not the
ACP server, so the system search looks for `vibe-acp`.

Every Mistral process gets `VIBE_ENABLE_TELEMETRY=false` (`MISTRAL_ENV` in `provider-drivers.ts`).
In Vibe 3.1.0 this stops its usage events, its OpenTelemetry traces and its experiment fetch. An
organization's managed configuration from Mistral is a higher layer, so it can turn telemetry on
again. Only the terminal app checks for updates; `vibe-acp` does not update itself (from the source,
not confirmed in a run).

Each Mistral session runs in a `vibe-acp` process of its own (`sessionProcesses`). Vibe 3.1.2 keeps
one MCP server of each name for the whole process, and its server fingerprint holds the header names
but not their values. In one shared process, each session's `openbot` call went out with the bearer
token of the session that opened last, so OpenBot ran it in that session's chat (#9805). Vibe loads
a session that another process created (`session/load`), so an idle session closes with its
process and opens again in a new one. A process with one session uses about 150 MB on Linux.

Vibe 3.1.0 lists the ACP auth method `browser-auth`. Sign in calls `authenticate` with it: the CLI
opens Mistral's sign-in page in the browser of the host and polls Mistral until the sign-in ends. It
has no `127.0.0.1` callback and no device code (`localCodeSignIn: null`). A client that sets
`_meta["browser-auth-delegated"]` at `initialize` also gets `browser-auth-delegated`: its `start`
gives the page and opens no browser, and its `complete` polls Mistral until the user finishes there.
That is the code sign-in of a joined server (`acp-delegated` in `provider-drivers.ts`): the host gives
the page as a `link` on the released providers-v8 `codeLoginStart`, and a client offers it only on a
host with `mistral-code-sign-in-v1`. Vibe 3.2.2 signs in with OIDC. On a host with a display (a
server runs OpenBot on Xvfb), its automatic choice gives a page that returns to
`http://127.0.0.1:8766/callback` on the host, which the user's device cannot open (#28165). So this
sign-in sets `VIBE_CLI_OIDC_FLOW=device`: the page is Mistral's device page with the code filled in.
Vibe 3.2.1 and earlier use OIDC only when `VIBE_CLI_OIDC_ENABLED` is on, so by default they keep the
console page and the variable changes nothing. The
sign-in saves an API key in the system keychain (`ai.mistral.vibe`, `MISTRAL_API_KEY`), or in
`$VIBE_HOME/.env` when there is no keychain, and can write the provider and console address to
`config.toml`. `MISTRAL_API_KEY` in OpenBot's environment also signs in. A signed-out process answers
`session/new` with `-32000` and "Missing API key for mistral provider.". Sign out starts the ACP
server and calls `_auth/signOut` (`acpLogout`). It cannot sign out a key from the environment:
Vibe refuses with `-32602`. The keychain item is global, so Mistral has no added accounts.

`mistralStatePaths` lets a confined process write `$VIBE_HOME` (`~/.vibe`) for its logs, locks,
history and caches. Its settings stay read-only, because every other Vibe process loads them:
`config.toml`, `.env`, `trusted_folders.toml`, `hooks.toml`, `AGENTS.md`, `tools`, `skills`,
`skills.toml`, `skills-registry-cache`, `agents`, `prompts`, `plugins`, `projects.toml`,
`local_projects.toml`, `managed_config_cache.json` and `connector_bootstrap_cache.json`. Vibe writes
`trusted_folders.toml` at startup when it is missing, and stops when it cannot. So OpenBot makes an
empty file first (`makeMistralTrustedFolders`), and never changes one that exists. `.vibe` in a
workspace is project settings, so a confined process cannot write it.

Vibe 3.1.0 reads `AGENTS.md`, `.vibe` and `.agents/skills` only in a trusted folder. Its ACP trust
decision writes `trusted_folders.toml`, so OpenBot sends the workspace in the session's
`additionalDirectories` instead (`workspaceAsAdditionalDirectory` in `MISTRAL_ACP_FLAVOR`). A folder
there is trusted for that session only.

A model or thinking change with `session/set_config_option` applies to the session, and then Vibe
saves it as the default in `config.toml`. A confined process cannot write that file, and the save
fails with `-32602` and "Layer 'user-toml': cannot write config file". `AcpFlavor.configSetUnsaved`
reads that failure as a change that applied. A Full access Mistral agent saves the value, so it
becomes the default of each new Vibe session, also in a terminal. Vibe answers a lost session with
`-32602` and `{ session_id: <id> }`, which `MISTRAL_ACP_FLAVOR` reads as a missing session.
An older Vibe cannot read a session that a newer Vibe saved: Vibe 3.1.0 refuses the plugin skill
names of 3.1.1 and later (`vibe-security:<skill>`), and a block of the newest Vibe moves the copy back
to the pinned version. Vibe answers that `session/load` with `-31002` and "Invalid Unified session
store: …". `isUnloadableSession` in `acp-client.ts` reads it as a missing session, so the chat starts a
new Vibe session with the history handoff, as for a damaged session database (#19447).

No frozen Team API protocol knows `mistral`. The host hides Mistral agents, models, status, and
sign-in state from peers below protocol 8, and `providers-v8` carries it.

### Kimi

The Kimi provider (id `kimi`) starts the Kimi Code CLI with `kimi acp`. The runtime manager
downloads Kimi Code 2.x from `MoonshotAI/kimi-code`. Each release archive contains one executable,
`kimi` or `kimi.exe`. The installer checks the archive and extracts it into `bin`. It gets the
MIT license from the same tag. The lock holds the hashes of the archive, executable and license.
The update check reads the stable version of `@moonshot-ai/kimi-code` from npm. For a different
2.x version it checks the exact CLI tag and archive digest on GitHub. This repository also publishes
the Kimi desktop app. The latest release of the repository can be a desktop release.

When Kimi is on, the runtime manager automatically upgrades a managed Kimi CLI 1.x installation
to Kimi Code 2.x. It waits for the provider to become idle before it switches. A system CLI in
use or an explicit `OPENBOT_KIMI_PATH` prevents the automatic upgrade. The blocklist still
applies. OpenBot verifies an old pinned copy against the hashes in
`kimi.legacy`. The 1.52.0 archives include a Python runtime with relative symbolic links. Only
this older package needs those links. `resolveKimiCli` accepts version 1.52.0 and newer.

OpenBot sets `KIMI_CLI_NO_AUTO_UPDATE=1`. Kimi Code 2.x uses `kimi login --region global` or
`kimi login --region mainland-cn` for device sign-in. Kimi CLI 1.x uses `kimi login` or
`kimi login --json` for a device code. On macOS and Linux, OpenBot sets `BROWSER=true` for code
sign-in. To sign out, OpenBot sends the ACP `logout` request to Kimi Code 2.x. It runs
`kimi logout` for Kimi CLI 1.x. Confinement protects the settings, plugins, skills and
executables of the selected CLI in its own folder.

On the first start of Kimi Code, `carryKimiSignIn` can copy the saved 1.x sign-in if there is no
2.x sign-in. A marker prevents a second copy after sign-out. If Kimi Code confirms that the saved
1.x session ID is missing, OpenBot runs `kimi migrate --run` once per client and tries the imported
ID `ses_<uuid>`. New sessions in 2.10.1 use `session_<uuid>`. If migration fails or a listed session
will not open, the old binding stays in place. The normal missing-session path applies only when
the imported session is also missing. The OpenBot chat and original Kimi files stay in place.

Before a new or restored session, `McpToolCheck` asks the connected apps for their tool lists.
It omits an app from Kimi if an input schema exceeds 15,000 UTF-8 bytes. Kimi CLI 1.x also needs
tool names to start with a letter and contain only ASCII letters, digits, underscores and hyphens.
Kimi Code can convert the names itself. A failed or slow check leaves the app available. The
check waits up to 10 seconds and does not launch a local command outside a confined agent.
A change to the server settings starts a new check.

Kimi CLI 1.x can return `end_turn` with no output after an HTTP error. Kimi Code 2.x can report
HTTP 403 as an authentication error. `kimi-turn-failure.ts` checks up to 128 KiB at the end of
the local log for 1.x or the session's event file for 2.x. It takes only the HTTP status from a
matching request. If the record is missing, stale or incomplete, OpenBot keeps the usual error
handling. This check never sends the prompt again.

Kimi CLI 1.52.0 has no ACP configuration options, so OpenBot changes the model with
`session/set_model`. Kimi moves the session to the model, and then saves the model as its default in
`config.toml`. A Workspace only Kimi process cannot write that file, and the save fails with `-32603`
and the path in `data.details`. `AcpFlavor.modelSetUnsaved` reads that failure as a model change
that applied. A Full access Kimi agent saves the model, so it becomes the default model of each new
Kimi session, also in a terminal.

The CLI reports no usage over ACP. The driver's `readRateLimits` (`src/backend/kimi-usage.ts`)
sends the request of the CLI's `/usage` command, `GET <base_url>/usages`, with the CLI's access
token. The CLI's version selects the folder: `KIMI_SHARE_DIR` or `~/.kimi` for the Python CLI 1.x,
`KIMI_CODE_HOME` or `~/.kimi-code` for Kimi Code 2.x. Both write `base_url` and the token key into
`[providers."managed:kimi-code"]` of `config.toml`, and the token into `credentials/<key without
"oauth/">.json`. `KIMI_CODE_BASE_URL` comes first, then `base_url`, then `https://api.kimi.com/coding/v1`.
The reader accepts only an `https` address. The rolling 5-hour window (the shortest window of
`limits[]`, else `usages.limit_5h`) fills the primary window. The weekly quota (`usage`, else
`usages.limit_7d`) and the monthly quota (`usages.limit_month_total`) share the secondary window and
`tertiary`, as OpenCode's do: the one that stops a turn first is the secondary window. No sign-in, a
401, 403 or 404, or an answer with no quota gives no reading. The token lasts 15 minutes, and the CLI refreshes it only during a turn, so an
expired token fails the read and the dock keeps the last reading. An account with no Kimi Code plan
has no reading, so a Kimi limit failure stays a turn error. The dock poll calls `readKimiUsage`
directly, with the CLI that the last Kimi client ran on, so it does not start or wake the CLI for a
reading. Before a Kimi client runs, the poll has no reading.

No frozen Team API protocol knows `kimi`. The host hides Kimi agents, models, status, and sign-in
state from peers below protocol 8, and `providers-v8` carries it.

Team API v4 has its own frozen provider-aware schema and adapters. Versions 1–3 remain registered
with their released provider vocabulary. The host filters OpenCode agents, models, status,
sidebar references, and runtime events before encoding an older client's response. Requests for
an OpenCode agent from those clients return 404. WebRTC keeps its v2 frame transport and selects
the v4 application codec when the peer advertises the `opencode` capability.

Team API v5 is the v4 schema with `antigravity` and `acp` added to the providers and auth kinds
(`v5-base.ts`). WebRTC selects it when the peer advertises `local-providers`, and HTTPS negotiates
it from the protocol range. A v4 peer still gets the filtered view. A peer counts the host's
custom agents from the `acp` models; the host never sends an agent's command, arguments or
environment.

Team API v6 is the v5 schema with `cursor` and `cline` added to the providers and auth kinds, and
`=` and `,` added to the agent model charset for Cursor model ids (`v6-base.ts`). WebRTC and the
event stream select it when the peer advertises `local-providers-v2`, and HTTPS negotiates it from
the protocol range. `GET /v1/agents/models` sends a v1–v5 peer only the ids its charset accepts. A
v5 peer still gets the filtered view.

The v4, v5, v6 and v7 base schemas are one codec, `provider-aware-codec.ts`. Each `v<N>-base.ts` passes
`createProviderAwareCodec` a frozen profile: the providers, the signed-in auth kinds and the agent
model charset. The v7 profile also raises the capability limit from 64 to 128 (`v7-base.ts`).
Nothing else differs between these versions. Do not edit a released profile.

Team API v8 opens the profile: `providers` and `authKinds` are `"open"`, so any id that matches
`OPEN_PROVIDER_ID` (`^[a-z][a-z0-9-]{0,63}$`) passes, and each provider status row can carry a
`displayName` of up to 80 characters (`v8-base.ts`). The codec still rejects a malformed row. A
provider added after v8 needs no new protocol version. The `providers-v8` routes
(`/v1/admin/providers/v8/*`) carry the runtimes as a keyed list, not as one fixed object.

The host hides a provider from a peer below v8 when that protocol's frozen list does not have it
(`FROZEN_PROVIDERS` in `src/main/team-api/provider-visibility.ts`). So a new provider is hidden
from old peers with no change there. Do not edit those lists. A key-only provider
(`KEY_ONLY_PROVIDERS`, now Inception, DeepSeek and OpenRouter) is not in any frozen list, so a v8
peer is the first to see it. The `providers-v8` key routes read, set and clear its key. A key set
there starts the host's Pi download when Pi cannot start, and does not wait for it. Until Pi is
ready no process uses the key, so the route saves only the key; the provider is checked again when Pi
is ready. The `providers-v5` and `providers-v1` key routes refuse its key.

A v8 client keeps the agents of a provider that its build does not know (`ForeignProviderId`,
`AgentProviderRef`). The agent stays in the list and chat works, because the host runs it. The
provider and model pickers show the agent disabled, with "Update OpenBot to use {name}" and the
neutral `unknown` logo. They do not reset the agent. The model picker and the backup models leave
out the models of that provider. Host types (`AgentProviderId`, the database, the drivers) stay
closed.

### Hermes

The Hermes provider (id `hermes`) starts the user's own Hermes Agent with `hermes acp`. OpenBot has
no managed runtime for it: a newer Hermes moves `state.db` and `config.yaml` in `~/.hermes` forward,
and the user's own older Hermes then cannot read them. `resolveHermesCli` looks for `hermes` on
`PATH` and in `~/.local/bin`, and on Windows also in `bin` of `HERMES_HOME` and of
`%LOCALAPPDATA%\hermes`, where the Hermes Windows installer puts it. It reads the version from
`hermes acp --version`, or from `Hermes Agent vX.Y.Z` in `hermes --version` before Hermes 0.14.
On Windows, `where.exe` for each provider CLI also searches the User and Machine `PATH` that the registry
holds now, after the `PATH` that OpenBot got at start, so a check finds a CLI that was installed or
repaired while OpenBot was open.

A missing CLI is `not-installed`. On macOS and Linux, with no `OPENBOT_HERMES_PATH`, its row has a
Download: `HermesInstaller` (`src/main/hermes-installer.ts`) runs the official installer as the
OpenBot user. The script is pinned to the commit of one release (`HERMES_INSTALLER`), and OpenBot
checks its SHA-256 before it runs. It runs one `--stage <name> --json` at a time, with no browser,
computer-use or setup stage, so each stage moves the progress bar and Cancel stops its process
group. Hermes goes to `~/.hermes` and `~/.local/bin/hermes`, as a terminal install puts it, and
OpenBot does not update or remove it. The installer status is an optional `providers.hermes` in the
runtime snapshot: `not-downloaded`, `downloading`, `finishing`, `download-error`, and `ready` when
Hermes is installed, so that a server's row offers its Connect. Team API protocols below 8 never
carry it; `providers-v8` adds the row, and an older client drops it. On Windows and with
`OPENBOT_HERMES_PATH`, the row opens the `hermes-install` guide. The process keeps
the user's `HERMES_HOME` (or `~/.hermes`, `%LOCALAPPDATA%\hermes` on Windows), so the user's memories,
skills, sign-ins and `SOUL.md` apply. `hermesStatePaths` lets a confined process write that folder
and protects the Hermes code, `config.yaml`, `.env`, `SOUL.md`, skills, hooks, cron, plugins and
profiles in it. On a server, that is the Hermes of the service user (`/var/lib/openbot`, or `/data` in
Docker); the server packages include `libatomic1`, which the Node.js of the Hermes installer needs.
`scripts/hermes-server-e2e.ts` installs Hermes in the release image with `HermesInstaller` and runs a
turn on a mock model.

Sign in runs `hermes auth add nous --type oauth`, the Nous Portal device-code login. Its first
question imports shared Nous credentials, and EOF answers yes, so the code sign-in closes the CLI's
input (`closeInput`). `parseCliCodePrompt` takes the `Open:` URL, not the `Portal:` URL that Hermes
prints first. `signInFile` watches the change time of `auth.json`, so a `hermes setup` or `hermes
auth` in a terminal ends a `sign-in-required` state. Models are `provider:model` ids with the name
`<Provider> · <model>`; the picker groups them by provider. A `nous:` model counts as a
subscription in analytics.

Hermes 0.21.5 advertises `session/resume`, but a resume of a missing session makes a new session
and the reply does not carry its id: each later prompt to the saved id would end as "refusal".
`HERMES_ACP_FLAVOR.loadInsteadOfResume` restores with `session/load`, whose reply for a missing
session is null, which the SDK gives as `{}`; a reply with no `modes` is a missing session.
Hermes before 0.22.1, and Hermes 0.22.2, keep one MCP server of each name for the whole process,
so in one shared process each session's `openbot` call went out with the bearer token of the first
session. OpenBot then ran it as that session's agent, and a message to that agent was refused as a message to
itself (#13120). Hermes 0.22.3 gives each session its own servers (`GatewayACPAgent`,
`gateway/session_local_mcp.py`). Hermes 0.22.1 had them too, but Hermes 0.22.2 is a rebuild of the
older line without them, and shares the servers again (#15923). Both Hermes flavors set
`sessionProcessesBefore: "0.22.3"`: when `initialize` reports an older `agentInfo.version`,
each session runs in a Hermes process of its own, as for Mistral. Hermes keeps its sessions in
`state.db`, so an idle session closes with its process and loads again in a new one. A version that
`isVersion` does not read keeps the shared process. `bun run test:hermes-session-processes` checks
0.21.3, 0.22.2 and 0.22.3 with a fake `hermes` agent.
Hermes reads only one project context file: `.hermes.md` or `HERMES.md` before `AGENTS.md`. It
reads project skills only in a git root that `skills.trusted_project_dirs` names. A Hermes turn can
stop sending updates while the agent compresses a long chat. The built-in and custom Hermes
clients wait up to 12 minutes without activity before they stop the turn. Sign-in, session setup
and other providers keep their existing limits.

When Hermes reports `admitted_turn_failed`, OpenBot reads the structured `failure_reason` or a
known error message from Hermes. It can identify account, model, input, network and service
errors even after partial output. Some older Hermes clients send an HTTP error as a reply with
`end_turn`. OpenBot counts that reply as a failure only when Hermes sends no token usage and the
whole reply matches a known Hermes error report with an HTTP status. A reply that quotes an
error in other text stays in the chat. OpenBot redacts and limits the provider detail before
display. An unknown failure keeps the general Hermes error. Team API protocols below 8 hide Hermes.
Protocol 8 and newer carry it as any other provider ID.

OpenBot gives its Hermes agents two `agent` settings, `HERMES_AGENT_SETTINGS` in
`src/backend/hermes-settings.ts`: `coding_context: focus` shows the skills of non-coding categories
by name only, and `disabled_toolsets: [browser]` removes the Hermes browser tools, because each agent
has `openbot_browser`. `hermesSettingsEnvironment` writes them to a `config.yaml` in
`<provider state>/hermes-settings/<hash>/` and sets `HERMES_MANAGED_DIR` to that folder. Hermes
merges a managed `config.yaml` over the user's, and a Hermes process that saves its settings removes
the managed keys from the user's file. So OpenBot sets only the keys that the user's `config.yaml`
does not have, and sets nothing when `HERMES_MANAGED_DIR` is set, when `/etc/hermes` exists, or when
it cannot read the user's file. The chat client and the profile client both get the folder. This has
two limits. Commands that the agent runs keep `HERMES_MANAGED_DIR`, so in them
`hermes config set` refuses the two keys as "managed by your administrator". OpenBot reads the
user's file when the Hermes process starts, so a key that the user adds while an agent runs applies
only after the next start, and a settings save of that process can remove it from the user's file.
`bun run bench:hermes-prompt-settings` measures each setting with real
turns on a free Nous Portal model in a temporary Hermes profile, and writes
`.openbot-build/hermes-prompt-settings-bench/report.json`. On Hermes 0.21.5 the two settings take a
reply from 14,524 to 12,159 prompt tokens (−16%). A Hermes home outside `~/.hermes` installs its
own runtime and rewrites the shared `hermes` launchers, so the bench uses a profile, which shares the
user's runtime, and stops when the launchers change.

Hermes hides all MCP tools behind its own `tool_search`, `tool_describe` and `tool_call`. In Hermes
0.23.1, the default `tools.tool_search.enabled: auto` is the same as `on`, and a session cannot turn it
off. Behind OpenBot's own search, the model had to find OpenBot's `tool_call` with the Hermes search,
and the Hermes `tool_call` refused `openbot.channel_result` (#9312). So the Hermes flavors, also that of
a custom `hermes` agent, set `catalogAsMcpTools`: `AcpClient` gives the bridge `withCatalogTools`,
which adds each catalog tool to its namespace and removes OpenBot's `tool_search` and `tool_describe`.
OpenBot's `tool_call` stays for the instructions that name it. Hermes names a tool
`mcp__editor_openbot_<tag>__<tool>`, and the developer instructions give that form. A tool's guidance
goes in the root `description` of its schema, which the Hermes `tool_describe` shows and its search
does not read; in the tool description it moved results down. The tools that every agent has directly
get it too, because OpenBot's `tool_describe` is not listed. The browser core guidance comes with the
first browser result (`browserToolsPrimer`), as for the other providers. With the Hermes search off,
the model gets all tools: about 230 KB of schemas with 142 catalog tools. `bun run test:hermes-catalog-tools`
(`HERMES_REPO`, `HERMES_PYTHON`) gives the tools of the real bridge to the tool search of a Hermes
checkout and writes `.openbot-build/hermes-catalog-tools-e2e/report.json`.

### Custom agents

The provider `acp` runs ACP programs that the user saves. The model id names the agent:
`<agentId>/<model>`, or `<agentId>/default` for an agent that lists no models. So `agent_json` does
not change, and the agent id pattern (`CUSTOM_AGENT_ID_PATTERN`) has no `_`, which `isAgentModel`
refuses. `src/backend/custom-acp-agents-client.ts` is one `AgentClient` over one `AcpAgentClient`
for each agent and working folder, which it starts when a thread first needs it: an agent can serve
one folder for each process (Command Code refuses a session in a second folder). `model/list` uses
one more process for each agent, in a private temporary folder, so the probe session never opens on
a process that serves a thread. A session id gets the prefix `<agentId>:<folderTag>:` (12 hex
characters of the SHA-256 of the folder), so two agents, or two folders of one agent, that give the
same session id stay apart; a session saved before this keeps its `<agentId>:<sessionId>` id, and
the folder of its resume finds its process. Requests that an agent sends get an id of the router's
own. A thread on another agent than its model reads as a missing session, and the
runtime hands the conversation over as for a provider switch. When a process that serves a thread
exits, the router exits, and every custom agent restarts. When a model list process exits, the
next list starts another.

`src/main/custom-agent-store.ts` keeps `custom-agents.json`: env names in plain text and all env
values in one `safeStorage` ciphertext. `list()` returns summaries; only the backend gets the
values. `customAgents.check` starts the program in a temporary folder, sends `initialize`, opens one
`session/new` there with no MCP servers to read the model names, and stops its process group. A
failed `session/new` (an agent that needs sign-in first) gives no models and does not fail the
check. The registry install check (`acp-registry-install.ts`) sends `initialize` only. The scan (`src/backend/acp-agent-scan.ts`) looks up the preset names on the
login-shell `PATH` and in the user's folders, and never starts a file. An agent and its check start
with the `PATH` that its command was looked up in (`agentLaunchPath`): the absolute folders of the
login-shell `PATH`, then those of OpenBot's own, so an app that Finder starts can still run a
`#!/usr/bin/env node` agent. A `PATH` saved on the agent wins. Claude agent sessions start with the
same `PATH`, so their Bash tool and hooks find the user's tools; an `env.PATH` in the Claude settings
wins. The agents run confined with no state paths. Migration 23 adds `acp` to
`projection_provider_sessions`. The host hides `acp` agents, models, status, and sign-in state from
peers before protocol 5, and the `customAgents` IPC group is local only.

A custom agent can have a usage prompt (`usagePrompt`, "Usage command" in the form), one line such
as `/usage`. `customAgents.usage` asks each agent that has one: `ProviderRuntime.customAgentUsage`
sends it through `readUsageText` on the agent's model list process, in the session that no thread
owns (`privatePrompt`). The answer is redacted and kept to `CUSTOM_AGENT_LIMITS.usageAnswer`
characters. OpenBot does not read a percent from it, so `acp` keeps `reportsUsage: false`: the rail
shows the agent's logo with no ring, and its hover card shows the text. The renderer polls with the
plan usage interval, only while the local server is active. One read runs at a time, and a read from
the last minute answers the next request. While `acp` is released, the read returns the last answers
and starts the router again only when an answer is older than an hour or its prompt changed. A read
that times out cancels the prompt in the agent. A prompt that the agent does not answer itself is a
model turn on each read. The registry install result of `acp-registry-v1` has no `usagePrompt`, so
the summary check accepts a summary without it. An older build drops `usagePrompt` from `custom-agents.json`
the next time it saves the file. An instance transfer does not carry it, because the import never
saves a custom agent.

### Local detection and endpoint edit

The `providerDetection` IPC group scans local model servers and custom agents, loads the models of
an address, and reads and writes the Local detection settings
(`src/main/provider-detection-settings-store.ts`). `customProviders.update` edits a saved endpoint:
a key or headers that the renderer does not send stay as stored, and a new origin with a kept key is
refused. Both are local only: `providerAdmin` and the Team API take `PeerCustomProviderChanges`
(`list`, `save` and `remove`), so a peer cannot reach them. The renderer
store (`features/custom-providers/stores/provider-detection-store.ts`) marks the found rows that are
saved, and a joined host gets no detection and no Edit.

### Local provider switches

The Providers section can turn each built-in provider off on this computer.
`ProviderUseSettingsStore` saves the choices in `openbot-provider-use-v1.json`.
A missing file leaves all providers on. An unreadable or newer file stays unchanged.

`ProviderRuntime` filters off providers before CLI checks and model discovery. It also
refuses explicit connection and sign-in requests for them. The managed runtime loader
skips their executable version checks. Turning a provider on checks it again.

`AgentService` uses the model-assignment lock when it turns a provider off. It refuses
the change while an agent uses the provider. New model assignments use the same lock.
The switch is local IPC only; released Team API adapters stay unchanged. Remote
clients receive the host's filtered model list.

### Provider variables

Each provider page in Settings → Providers has an Environment section: variables that each process of
the provider starts with, such as API keys and base URLs (`provider-environment-v1`,
`src/main/provider-environment-store.ts`). Claude, Codex and Gemini take them. Names and plain values
are in `openbot-provider-environment-v1.json`. A sensitive value is in the encrypted provider key file
under `openbot:provider-env:<provider>:<NAME>`; a read gives `stored: true` and never the value. The
host refuses an invalid or repeated name, and a name that OpenBot sets for each process
(`PROVIDER_ENVIRONMENT_RESERVED_NAMES`: `PATH`, `HOME`, `NODE_OPTIONS`, the process marker and the
account folder variable). `ProviderClientContext.providerEnvironment` gives each spawn the values, after
OpenBot's own, so they replace a saved key or an inherited value of the same name. A change restarts
the provider when its turns end (`ProviderRuntime.spawnSettingsChanged`), and an agent's own process,
such as one of an account after the first, before the agent's next turn.

A proxy such as [CLIProxyAPI](https://github.com/router-for-me/CLIProxyAPI), which signs in to many
accounts and shares the requests between them, is one use:

| Provider | Variables | Requests |
| --- | --- | --- |
| Claude | `ANTHROPIC_BASE_URL`, `ANTHROPIC_AUTH_TOKEN`, and an empty `ANTHROPIC_API_KEY` | `POST /v1/messages` |
| Codex | `OPENAI_BASE_URL` (with `/v1`) and `OPENAI_API_KEY` | `POST /v1/responses` |
| Gemini | `AGY_LLM_GATEWAY_URL` and `AGY_LLM_GATEWAY_API_KEY` | `/v1beta/models/...`, and the model list from `/v1/models` and `/v1beta/models` |

Each sends the key as `Authorization: Bearer`. The token of Claude Code comes before a claude.ai
sign-in, and Claude Code then reports itself signed in, also on a server with no Claude login. With
`ANTHROPIC_API_KEY` or `ANTHROPIC_AUTH_TOKEN` in the variables, OpenBot does not give the saved
Anthropic key, which Claude Code would send as `x-api-key` next to the token. With
`AGY_LLM_GATEWAY_URL` or `GEMINI_API_KEY`, it does not give the saved Gemini key. Without "Use my
Claude Code setup", OpenBot copies the `env` of the user's Claude settings into the flag settings,
which come before the process environment; when the variables name a gateway (`ANTHROPIC_BASE_URL`
and `ANTHROPIC_AUTH_TOKEN`), the copy leaves out the variables that choose the API and its credential
(`withoutReplacedGateway` in `claude-client.ts`). With the setup on, the user's settings file loads as
it is and its values still win.

Codex does not read a base URL from its environment while it has a ChatGPT sign-in, so
`codexVariableOverrides` turns `OPENAI_BASE_URL` into `-c` overrides of the app-server: a model provider
`openbot_environment` with `wire_api=responses` and, when the variable is there, `env_key=OPENAI_API_KEY`.
Checked with Claude Code 2.1.325, Codex 0.167.2 and Antigravity CLI 1.5.9 against a local server that
logged each request. Grok is not in the list: with a Grok sign-in, Grok CLI 1.0.52 sends the Grok token
to `GROK_XAI_API_BASE_URL` and ignores `XAI_API_KEY`.

The user's own Codex settings can also give Codex another model provider (`model_provider`, such as
Ollama) or a model list file (`model_catalog_json`). Codex then lists those models in `model/list`, and
OpenBot shows them on the ChatGPT tab (#9956). With each good model list, `readCodexModelSource` reads
`config/read` and the Codex status row gets `modelSource`. The model picker shows it on the ChatGPT tab
in place of the pool and version line, so the user sees why the list is not OpenAI's. The
`openbot_environment` provider above is not a source: the user set it on this page, and Codex keeps
OpenAI's list with it. A joined server gives the source on `provider-model-source-v1`.

A ChatGPT account after the first has its own empty Codex home, so its Codex does not read the user's
`config.toml`. When OpenBot starts the Codex of such an account, `codexSharedRouteOverrides` reads that
file in the own home and gives the model route to the app-server as `-c` overrides (#33006):
`model_catalog_json` as an absolute path (a relative path is relative to the own home) when the file is
there, `openai_base_url`, and `model_provider` with the settings of that provider. It gives a provider
only when the provider has `requires_openai_auth = true` (only then does the ChatGPT account of the
request change), and only when OpenBot can give all of its settings: `name`, `base_url`, `wire_api`,
`env_key`, `env_key_instructions`, `requires_openai_auth` and the retry and timeout settings, with
whole numbers only. A provider with another setting (a sign-in setting, headers, `query_params`) gets
no route, so the account does not get half of it. It gives no address with a user name, a password, a
query or a fragment, because the overrides are on the command line. It gives nothing to an account that
signed in with an API key or that has `model_provider`, `openai_base_url` or `model_catalog_json` in the
`config.toml` of its own home, and nothing else from the file: profiles, MCP servers, sign-in and
workspace settings stay in each home. The `openbot_environment` overrides come last, so
`OPENAI_BASE_URL` still wins. `codexStartSettings` puts `openai_base_url` in the start key, so a changed
route or catalog restarts the own process and the process of each account before its next turn. Run
`bun scripts/codex-account-route-e2e.ts` to check it with the real Codex app-server.

The commands that agents run can read the variables: Claude Code and the Antigravity CLI pass their
environment on, and Codex leaves out the names with `KEY`, `SECRET` or `TOKEN`. With a proxy, the proxy
picks the account for each request, so the account of an agent and the account pool no longer choose the
account that answers.

### Backup models and failover

An agent keeps an ordered list of backup models (`AgentBackupModels`, at most 8) in `agent_json`.
The settings page, the admin route `agent-backup-models-v1`, and the `update_profile` tool set it.
When the list is automatic, `UsageLimitGate` and `AgentService.#usageLimitMove` move the agent to the
first ready model in the order that no hold covers. `usageLimitReturn` keeps the model the agent
left, and the agent goes back to it when its hold ends. A model the user picks drops the return.
An effort that the user or an agent picks on the backup model is also the effort that the agent goes
back with, when its own model takes that effort (#16007). Otherwise the agent goes back with the effort
that it had before the move.

Each backup model can have its own effort (`AgentBackupModelChoice.reasoningEffort`). With no effort
saved, the backup follows the effort of the agent's own model. The move uses the backup's effort, else
the `usageLimitReturn` effort, else the agent's effort, and then the effort that the model takes. The
settings page shows each backup model in the model picker with its effort when the host advertises
`agent-backup-model-effort-v1`, and the usage-limit card uses the same effort.

Two holds move an agent:

- A plan usage limit holds the queue of every agent on that provider account and model until the
  reset. A usage reset that the user starts also ends it (see [Usage reset credits](#usage-reset-credits)).
- A provider error holds nothing. `TurnLifecycle` checks the turn's error with `classifyFailure`.
  The causes are `billing`, `provider_unavailable`, `rate_limit`, `authentication`, `network` and
  `timeout`. When the turn did no work yet (`!acted`) and the agent has a ready backup, the turn's
  messages go back to the queue and `UsageLimitGate.failed` passes over that model for 10 minutes.
  The next drain moves the agent, and the turn runs again on the backup with no error banner. The
  hold also ends when a turn on the model completes. A restart clears the holds, so the first drain
  after it goes back. The return is marked `cause: "provider-error"`, so the notes read
  `model-switch:provider-error` and `model-switch:provider-error-ended`.

`ModelRecovery` (`src/backend/agent/model-recovery.ts`) decides when an agent goes back after a usage
limit or a spent balance. Only positive proof lets it go back:

- a turn on the model that started after the newest block and completed;
- a fresh usage reading of the model's group below 100 %;
- the reset time that the provider stated, after it passes, when no newer reading shows a full
  window;
- a user action: a usage reset, a new key or a new sign-in.

No reading, a failed reading and a timeout are not proof. The return read runs beside the backup's
work and never holds the queue; it waits up to 35 s. A provider with a usage reader is read again
after 5 and 10 minutes. When no reading comes, the agent goes back for one try after the hold, and
the note reads `status.agent.modelTriedAfterLimit`. A limit with no reset time holds the model for
10 minutes, then 20, 40 and up to 4 hours while the limit comes back with no proof between. A
reading of a full window also keeps the model out of the backup order of other agents until proof or
the try, also while the usage is read again; a missing reading alone does not. The state stays in memory, so after a restart the first return reads the usage
again and counts the restart as the start of a first 10 minute hold. The holds of the gate also stay
in memory: after a restart, held work runs once on the limited model before the limit holds it again.

A backup that a usage limit holds (a plan limit, or a provider error with `usageLimit`) is not
skipped for the full reset time that the provider stated, because that time can be too late (#31623).
When an agent leaves its model and such a backup comes first in the order,
`UsageLimitGate.mayTrial` lets the agent move to it for one try. A try comes at least 5 minutes after
the last request on that provider account and model, for all agents together, and only a real move
(`AgentService.#followUsageLimit`) takes it (`trialStarted`). In an account pool, a held member gets
the try only when no other member is ready. A try that works ends the hold through
`UsageLimitGate.completed`. A try that fails adds no `ModelRecovery` strike and keeps the hold end;
the agent goes on down the backup order. A spent balance, a refused sign-in, a model that the
provider does not offer, a missing license and a usage reading of a full window get no try.

A turn that wrote text or ran a tool fails with its error, as with no backup. Tasks, channel tasks,
a refused `turn/start`, and a provider that fails to start do not fail over. A message runs again at
most once for each model that failed it, so a move that cannot happen shows the error on the next
failure; the check for a ready backup runs again when the turn ends.

On Windows and Linux a Workspace only agent skips each backup on a `confined-process` provider,
because the host cannot confine it (see `canConfineProcesses`). The Backup models page on desktop,
the web client and mobile marks such a backup "Does not work with Workspace only · skipped" and
does not offer it in "Add backup model". It reads the agent's access and the `workspaceOnlyUnavailable`
flag that `withWorkspaceOnlyLimit` puts on each model, so a host without
`workspace-only-process-limit-v1` shows no mark. A usage limit of Claude or Codex holds the queue, so
the chat shows the usage limit card: when each saved backup is skipped for Workspace only or is at its
limit, the card shows `chat.usageLimit.workspaceOnly`, also with no other model to offer. A limit that
comes as a turn error uses `AgentService.#blockedBackups`: the error is
`error.agent.backupModelsWorkspaceOnly` when a Workspace only skip is part of it, or
`error.agent.backupModelsAtLimit` otherwise.

### Usage read pacing

Each desktop window, web tab and phone polls the plan usage every five minutes, and each poll reaches
the host. A usage endpoint allows few requests an hour for each login: Claude's is shared with Claude
Code and answers HTTP 429 for an hour or more when a client asks too often. So `UsageReadGate`
(`src/backend/agent/usage-read-gate.ts`) paces the reads of each provider's own sign-in in
`ProviderRuntime.usage`, and of each account after the first in `ProviderAccounts.usage`. One read runs
at a time; a request that comes during it waits and takes its reading. A reading answers for four
minutes, a little less than the poll, so one view still gets a new reading at each poll. After a failed
read, the next one waits 5 minutes, then 10, 20 and 40, up to an hour. Between reads and during the wait,
the last reading stays on the rail, also when one of its windows has reset.
A window that resets after the last read starts a read before the four minutes end, but not during the
wait after a failure; a window that had already reset when the provider sent the reading does not.

A read outside the poll of the provider's own sign-in, with the dock's model, also counts: when Codex
starts, its reading replaces the kept one and the next poll does not read again. The read after a usage
limit has no model, so for a provider whose limits depend on the model it resets the gate, and the next
poll reads. These reads, and the reads of a usage reset, are not paced. A credential change, another
login, a sign-out, turning the provider off or a new key resets the gate and forgets the kept reading and
reset credits, so the next poll reads at once and no view shows the old login's reading; a read that
started before the reset does not set the next read time. An account check or a usage reset of an
account after the first also counts as a read.

The values follow t3code (one refresh in five minutes for each host, one at a time) and openusage (5
minutes, doubling up to an hour). CodexBar and openusage first wait for `Retry-After`; the Claude Agent
SDK and the Codex app-server do not give OpenBot that header, so the gate uses only the doubling.
`scripts/usage-read-pacing-e2e.ts` checks the gate with a fake Codex.

### Usage reset credits

Codex can give an account usage reset credits: one restores the spent usage limits of the account at
once (issue #2859). `account/rateLimits/read` counts them in `rateLimitResetCredits.availableCount`,
and `account/rateLimitResetCredit/consume` spends one; both are stable Codex app-server methods since
0.156.0. `ProviderRuntime.#refreshUsage` keeps the count of each client with its usage reading.
`usageResets` reads the provider's own sign-in again while its process runs, and keeps the last count
while it is released; an account after the first uses the reading that the dock keeps (see
[Usage read pacing](#usage-read-pacing)). An account whose reading has no count is left out. `resetUsage` sends the consume with a new
`idempotencyKey` for each reset the user asks for, through the running client, an agent's process or a
short one in the account's folder. Then it reads the account's usage again and sends `usage-changed`.
After the answer `reset`, or `nothingToReset` (no limit of the account is spent), `AgentService` calls
`UsageLimitGate.accountReset`, which ends each limit of that account, so its held agents start again. Other providers have no credits: `resetUsage` refuses them.

Settings > Providers shows **Reset usage** in the ⋯ menu of a connected account that has a credit.
The confirmation names the credits left, and the answer shows under the accounts. A joined server
uses the optional `provider-usage-reset-v1` routes (see [Admin capabilities](servers.md#admin-capabilities)).

### Work on credits

A ChatGPT plan can have credits: when a plan window is spent, Codex keeps taking turns and spends
them (issues #4013 and #6046). The `rateLimits` snapshot of `account/rateLimits/read` holds
`credits: { hasCredits, unlimited, balance }` for the `codex` bucket; a model's own bucket has `null`.
`decodeRateLimitCredits` (`src/backend/protocol.ts`) keeps only whether credits remain
(`hasCredits || unlimited`), and `normalizeAccountUsage` puts it in `AccountUsageLimit.creditsAvailable`.
A full reading with `null` sets `false`. An `account/rateLimits/updated` push with `null` keeps the
last value, as Codex's own view does. OpenBot does not show the balance, and it does not read
`ordinaryUsageAllowed`: a turn still goes to Codex, and Codex decides if it uses credits.

`spentUsageWindow` (`packages/team-client/src/plan-limits.ts`) gives `onCredits` for such an account.
Then the composer shows **Using credits** in place of **Usage limit reached**, with the plan reset
time, and the model picker and the iPhone agent screen do not mark the model as stopped. A notice
closed while on credits shows again when the credits run out.

The released usage routes and the `usage-changed` event of the Team API send only `id`, `primary` and
`secondary`. A joined server reads the flag with the optional `usage-credits-v1` route (see
[Admin capabilities](servers.md#admin-capabilities)) each time it reads usage, and `withUsageCredits`
adds it. A limit from an event has no flag, so `keepUsageCredits` keeps the last one. When the flag of
a client's own quota changes, `ProviderRuntime.#noteCredits` sends `usage-credits-changed`, an event
with no data that only `usage-credits-v1` peers get, and the client reads the usage again. A host
without the capability gives no flag, and the client shows **Usage limit reached** as before.

### How many accounts a provider keeps

A provider keeps up to 100 accounts, the default account included (`MAX_PROVIDER_ACCOUNTS`).
`ProviderAccountStore` refuses the next account with `error.provider.accountLimit`. The released
codecs of `provider-accounts-v1`, `provider-account-models-v1`, `provider-account-pool-v1` and
`provider-usage-reset-v1` read at most 10 accounts of one provider, and they are frozen. Two protocol 10
capabilities make these lists, and the `leftOut` list of a pool update, longer when both peers send them:
`provider-many-accounts-v1`
([`provider-many-accounts-v1.ts`](../../packages/contracts/src/team-protocol/provider-many-accounts-v1.ts))
lets them hold 20 accounts, and `provider-many-accounts-v2`
([`provider-many-accounts-v2.ts`](../../packages/contracts/src/team-protocol/provider-many-accounts-v2.ts))
lets them hold 100. The rows keep their frozen shapes. `peerProviderAccountLimit` gives the limit of a
peer from its capabilities.

| Peer | Rule |
| --- | --- |
| Client with `provider-many-accounts-v2` | Reads and sends lists of up to 100 accounts of one provider. Settings allows 100 accounts. |
| Client with only `provider-many-accounts-v1` | Works while each provider has 20 accounts or fewer. When a list would hold more, or an add would make the 21st account, the host refuses it with 409 `error.team.providerAccountListNeedsUpdate` before it changes anything. |
| Client with neither | Works while each provider has 10 accounts or fewer. When a list would hold more, or a sign-in, a code sign-in, a key, a saved Claude API key or a relay sign-in would add the 11th account, the host refuses it with 409 `error.team.providerAccountListNeedsUpdate` before it changes anything (`requireProviderAccountsFit` in [`route-provider-accounts.ts`](../../src/main/team-api/route-provider-accounts.ts)). |
| Current client, host without `provider-many-accounts-v2` | Settings allows 20 accounts when the host has `provider-many-accounts-v1`, and 10 when it has neither. The host keeps its own limit. |
| Older app on the same computer | Does not delete or change an account file with more accounts than its limit: its store reads the `accounts` list without a limit, and opens the file read-only if a pool leaves out more accounts than its limit (10 or 20). But its preload decoder refuses an agent status with more accounts of one provider than its limit ("Invalid agent status response."), so that app cannot show agent status until it is updated again. |

Run `bun run test:provider-many-accounts` to check the limits through the Team API and the account store.

### How the account pool picks an account

A provider with a pool (`pools[provider]` in `provider-accounts.json`) gives each agent turn an account
from the pool. `ProviderAccountPool.strategy` selects how
([`provider-account-pool.ts`](../../src/backend/agent/provider-account-pool.ts)):

- **Fill first** (`fillFirst`, the default, not written to the file): `pickPoolAccount` keeps all
  agents on the open account whose longest window resets first. The next account starts only when the
  first one is near its limit (85% of a window of 24 hours or less, 95% of a longer window).
- **Spread** (`spread`): `pickSpreadPoolAccount` gives each open account a share: the room left
  (the smallest `100 - buffer - used` of its windows) divided by the agents on it, plus one. An
  account with no usage reading gets the mean room of the read accounts, or 50 when no account has a
  reading. A new agent goes to the account with the largest share. An agent with an account stays on
  it until another account has a share 1.25 times larger, so agents do not move at each reading.

When no account is open, both strategies use the least used account. `setPool` keeps the strategy
when an update gives none, so a pool change from a client without the strategy keeps Spread. Turning
the pool off deletes the entry and its strategy. An older app on the same computer ignores the
`strategy` key and uses Fill first; its next pool write drops the key.

A joined server reads and sets the strategy through the protocol 10 capability
`provider-account-pool-strategy-v1`
([`provider-account-pool-strategy-v1.ts`](../../packages/contracts/src/team-protocol/provider-account-pool-strategy-v1.ts)).
The frozen `provider-account-pool-v1` rows keep their shape, and the client merges the strategy list
into them (`withProviderAccountPoolStrategies`). An update when the pool is off does nothing. A client
sends the strategy only after the v1 pool update, and only to a host with the capability; Settings
hides the choice for a host without it.

The pool entry of the model picker lists the shared models and the own models of each connected
member (`ProviderAccountStatus.models`), for example the Claude models of an Antigravity account. A
pooled turn goes only to a member that lists its model: `#readyPoolMembers` keeps a member only when
`#modelChoiceReady` finds the model in that account's list. When a person or an agent selects a model
that the current account does not list and gives no account, the update check
(`AgentService.#poolAccountForModel`) puts the agent on a ready member that lists it, or, when none is
ready, on a member that lists it, where the agent waits at that limit. The local status marks the pool
with `accountModels`. A joined client sets it only for a host with the protocol 10 capability
`provider-account-pool-models-v1`, because an older host refuses these models for a pooled agent.

When an admin removes an account that a running turn uses, the account stays until the turn ends
(`status.provider.accountRemovesAfterTurn`). Then OpenBot moves its agents to other accounts and
removes it. A restart before the turn ends cancels the removal.

### Account code sign-in

An account after the first of Codex, Grok or Claude can also sign in with a code (`accountCodeSignIn` in the
descriptor, `accounts.codeSignIn` in `provider-drivers.ts`). The browser sign-in of a second account
is not always possible, for example when the browser stays signed in to the first account.
`ProviderAccounts.connectWithCode` runs the CLI's device sign-in
(`codex login --device-auth`, `grok login --device-auth`) in the home folder of the account and gives
the page and the code; the person types the code on any device. The client reads
`codeSignInStatus` until the sign-in ends. A new account whose sign-in fails, expires or is
cancelled is removed. This computer always has it. A joined server offers it with
`provider-account-code-v1` (start, submit, status, cancel; owner or admin), and the desktop and the web
client hide "Add account with code" and "Log in with code" on a host that does not have it.

Claude has a `paste` sign-in (`claude auth login --claudeai`): the page shows a code after the
sign-in, the person pastes it into the dialog, and `ProviderAccounts.submitCode` types it into the
CLI. The code is a credential: it goes to the CLI's stdin only, and no reply or log line has it. As
for Claude's own sign-in, only a Linux computer can run it (`pasteCodeSignInSupported`), so the
clients offer it for Claude only there: on this computer by its platform, and on a joined server by
`providers-v3`, which only a host that can run a pasted code advertises. Mobile
does not offer it yet: the phone signs an account in on the page that the host relays.

An added Gemini account signs in with the same `agy acp --login` link and code as the default
account (`ANTIGRAVITY_ACCOUNT_CODE_SIGN_IN`, piped input, so it runs on every platform). This
computer offers it on Linux and Windows. A host on any platform advertises the
`antigravity-account-code-sign-in-v1` marker (Team API v10) with the providers admin, and the
desktop with a joined server, the web client and mobile then show "Add account with code" and
"Log in with code" for Gemini through the released `provider-account-code-v1` routes. A host before
the marker has the same sign-in (since v0.79.0), but a client cannot know it, so the clients hide the
action there (#27061). When the CLI cannot open a browser on the host ("No browser is available here" or
"couldn't open a web browser"), the ACP sign-in fails with `error.provider.geminiNoBrowserUseCode`.
When the browser sign-in of an account comes from another device, the host stops before it opens a
page and names the code action: `error.provider.geminiOtherDeviceAccount` ("Add account with code")
for a new account, `error.provider.geminiOtherDeviceUseCode` ("Log in with code") for an account
that is already added.

### Disconnect the own sign-in

Settings > Providers shows **Disconnect** in the ⋯ menu of the connected own sign-in of Claude,
Codex, Grok, Muse, Cursor, Devin, GitHub Copilot, Mistral and Gemini (issue #3487). Claude and Codex have an `accounts.signOut` command
(`claude auth logout`, `codex logout`), which also signs out an account folder before its removal.
Grok, Muse, Cursor, Devin, GitHub Copilot, Mistral and Gemini have a driver `signOut` (`grok logout`, `muse logout`,
`cursor-agent logout`, `devin auth logout`, the ACP `logout` method of `copilot --acp` and of
`antigravity acp`, and the `_auth/signOut` extension method of `vibe-acp`)
for the own sign-in only. Gemini's `logout` deletes the token file of the default Gemini home, as a
Reconnect does; it does not revoke the token at Google. A Gemini account after the first has no
sign-out: **Remove account** deletes its folder. Muse offers it only on this computer with no OpenBot key saved
(`apiKeyInUse`): the key keeps Muse connected, and the key dialog removes it. Cline and Pi have no sign-out command.
`ProviderRuntime.signOutProvider` refuses while the provider runs a turn, cancels a
sign-in, and runs that command with no home variable, so it signs out the user's own home folder.
On this computer a terminal CLI shares that folder and the macOS keychain item, so it signs out too;
the confirmation says so. Gemini is the exception: OpenBot keeps its sign-in in a token file of
its own (`ANTIGRAVITY_ENV`), so a terminal Gemini CLI keeps its sign-in, and the confirmation says so. Then OpenBot stops the client and reports the provider signed out, as a
Gemini Reconnect does. A failed sign-out keeps the client and shows its reason. Agents keep the own
sign-in and wait for a Reconnect. The accounts after the first and their folders stay, but they
need the connected CLI, so they wait too. A joined server uses the optional `provider-sign-out-v1`
route.

## Provider settings and the ACP registry

`AgentClient` remains the provider boundary. ACP session ownership, history replay, and turn
completion stay together. Boolean and select settings can include grouped choices. The client
processes configuration notifications while idle. Model and reasoning continue to use their
existing fields. Permission, access, and approval settings remain under OpenBot controls: the agent's
Permissions level decides them, not an ACP setting.

Additional overrides are stored in validated agent JSON, by provider identity. A custom ACP
identity includes its custom agent ID. Saved overrides are separate from the current descriptors
and effective values. Missing choices remain saved and have a reset action. Changes made during
a turn apply before the next turn. Reset has a durable refresh marker, so restart cannot restore
the old provider value. No SQL migration is required.

The ACP registry uses `https://cdn.agentclientprotocol.com/registry/v1/latest/registry.json`.
Registry installation records are separate from saved custom-agent configuration. Native and npm
distributions use staged installation and published integrity data. A `uvx` entry requires `uvx`
on the host. An ACP initialization check runs before activation. Failed or cancelled preparation
keeps the previous command. Removal stops the idle ACP runtime and removes managed files only;
it keeps saved agent IDs, settings, secrets, workspaces, and conversations. Manual commands remain
available. Installation always targets the selected host.

## Pi

Pi uses its native `--mode rpc` interface. It does not use an ACP wrapper. Requests have IDs;
`agent_settled` completes a turn. A successful `prompt` response only accepts the prompt. Cancellation
clears queued work before abort. Session paths and the active conversation branch are preserved.
Models come from the running CLI. A small extension uses Pi's `registerMcpServer` interface to
register configured MCP servers and OpenBot tools. Pi hashes a tool name that is longer than 64
characters, and `tool_search` cannot find a hashed name, so the server names are short
(`piMcpServerName`, `openbot_` and 8 hex characters). Secrets are supplied through process state,
not copied into the extension source. A Workspace only Pi runs in a sandbox that its MCP servers
would inherit, so OpenBot starts each stdio server itself (`mcp-stdio-relay.ts`) and registers it
in Pi as a Streamable HTTP server on 127.0.0.1, with a bearer token. Each Pi session of the server
starts its own process, and the process stops with that session or with the thread. The Access
setting does not limit MCP servers, as for Claude and Codex (#6191).

Managed Pi archives come from official GitHub releases and use the published SHA-256 digest.
Sign-in opens Pi in a host terminal. Close Pi after sign-in to refresh models in OpenBot.
Remote clients must complete sign-in on the host. There is no separate Pi account screen.

## Inception

Inception is a provider of its own that runs on Pi's managed CLI. Its driver sets `cliProvider: "pi"`,
so it resolves Pi's downloaded binary and has no runtime or download of its own. After a Pi update, a
running Inception process restarts on the new binary when its turns end. Connect and Reconnect on the
row open the key dialog, and the composer's sign-in opens the Providers settings, because a key is the
only sign-in. The key is stored as the `inception` API key. `pi-key-providers.ts` writes a key-free extension that
calls `pi.registerProvider("inception", …)` with the Mercury models; the key is in the process
environment and a `globalThis` slot, because Pi runs extensions again on `switch_session`. The
Inception client lists only the `inception` models, with bare ids such as `mercury-3`. The Pi client
does not load this extension, so it keeps only the user's own `inception` models. Without a key the provider has no models and asks for a key. Team API v8 carries Inception; peers
below v8 do not see it.

## DeepSeek

DeepSeek works as Inception does: a provider of its own on Pi's managed CLI (`cliProvider: "pi"`),
with a key as its only sign-in (`KEY_ONLY_PROVIDERS` in contracts). The key is stored as the
`deepseek` API key. Pi has a built-in `deepseek` provider, so the extension from
`pi-key-providers.ts` calls `pi.registerProvider("deepseek", ...)` with the key and no models. A
registration with only the key keeps Pi's DeepSeek models, endpoint and thinking levels (checked in
Pi 1.4.0), so OpenBot keeps no DeepSeek model list. Pi prefers a `deepseek` key in its own
`auth.json` to the registered `apiKey`, so the extension also sets the `Authorization` header,
which replaces either key. A 401 or a 402 from a key provider shows a text about the saved key or
the account balance (`#failureText` in `pi-client.ts`). The DeepSeek client lists only the `deepseek`
models, with bare ids such as `deepseek-v4-pro`. The Pi client loads no key extension, so it keeps
the user's own `deepseek` models, for example from `DEEPSEEK_API_KEY` in Pi's environment.
Peers see DeepSeek from v8, as Inception.

## OpenRouter

OpenRouter works as DeepSeek does: a key-only provider on Pi's managed CLI. The key is stored as the
`openrouter` API key. Pi has a built-in `openrouter` provider with OpenRouter's model list (401 models
in Pi 1.1.0 and 1.4.0), so the extension registers only the key and the `Authorization` header, and
OpenBot keeps no OpenRouter model list. Pi sends some models to OpenRouter's Anthropic Messages
endpoint and the others to its chat completions endpoint; both read the header. On the Anthropic
Messages endpoint Pi also sends the key from its own `auth.json` as `x-api-key`, so the extension sets
that header to the OpenBot key too (checked in Pi 1.4.0 with a local server). Pi's own
`/api/models/user` request still uses a key from `auth.json` when the user saved one there; it reads
the model list and sends no turn content. Model ids keep
OpenRouter's `<lab>/<model>` form, such as `anthropic/claude-opus-5.5`, and the client passes them to
Pi unchanged. The catalog drops the aliases that start with `~`, such as
`~anthropic/claude-sonnet-latest`, because `isAgentModel` refuses that character, and the default is
`anthropic/claude-sonnet-5.5`. The model picker groups the models by lab (`openRouterLab` in
`provider-model-options.ts`) and marks the `:free` models as free. A 402 means the account has no
credits. Peers see OpenRouter from v8, as Inception.

### OpenRouter speed tiers

Some OpenRouter models have faster endpoints that cost more per token. A request selects one with
`service_tier`: `fast` (OpenRouter's `priority` endpoints) or `ultrafast`. When the faster endpoint
cannot serve the request, OpenRouter falls back to a slower tier and bills the tier that served it.
OpenRouter's per-model endpoint list is the only list that names the tier of an endpoint, and it has
no bulk filter. `openrouter-service-tiers.ts` reads the public ZDR endpoint list
(`https://openrouter.ai/api/v1/endpoints/zdr`) in one request, with no key and no user data. It keeps
the result for one hour, waits at most 5 s, and keeps the last result when the read fails; it reads
again after 5 minutes. Only one read runs at a time, and it skips an entry that it cannot decode. It reads
the list while Pi lists the models, also when the runtime lists the models again while it runs (`relistWhileRunning`), so a failed read does not stay until the next start. A model gets `serviceTiers` `fast`, and also `ultrafast` when it
has one, only when it has a `priority` endpoint in that list. A model whose fast endpoint is not in
that list shows no speed. The catalog maps them with `serviceTierFields`, so the desktop, web and mobile
pickers and `agent-speed-v1` show Speed as for Codex and Claude, with no protocol change.

The drain scheduler sends `serviceTier` in each OpenRouter `turn/start`: `fast`, `ultrafast`, or `null`
for the standard speed, a model with no tiers, or a model that is not in the list. `PiAgentClient` writes the tier to a
`service-tier` file in the key extension folder of the thread, or removes the file for `null`. The
OpenRouter key extension reads that file in `before_provider_request` for each request and adds
`service_tier`, also for compaction and subagent requests of that thread. Pi 1.10.0 has no tier
support of its own. `scripts/openrouter-speed-e2e.ts` checks the list, the picker fields and the
request body with a fake Pi and a fake endpoint list (`.openbot-build/openrouter-speed-e2e/`).

## Muse

Muse uses the official `@muse-code/sdk` to run `muse serve` over MSP. The SDK is pinned to `1.4.2`;
newer SDK versions must meet the three-day dependency rule before adoption. The native integration
supplies `sessionMcp`, preserves native session identity, and reads durable items to recover missed
events before completion. A cached model list does not prove authentication. Connect starts the
`muse serve` device sign-in and opens its page, because `muse login` with no terminal never opens
it; an explicit Meta API key uses OpenBot's encrypted credential store. The account check asks a
short-lived `muse serve` host, which gets the same key, for the experimental `account/read`. The
session host does not opt in to experimental MSP, so its strict event decoders see no experimental
variants. A Muse CLI without `account/read` stays "not verified" and keeps running.

Muse profile generation fails before the CLI starts. The pinned native host still starts inherited
MCP servers with `--disable-shell`, `--disable-write`, empty hooks, and session `mcpServers: {}`.
It cannot meet the tool-free profile requirement. Generate the profile with another provider,
then select Muse for the agent. The local echo test and synthetic MCP marker record this limit in
`.openbot-build/muse-check/profile-mcp.mjs` and `profile-mcp-report.json`; this is not a live model
authentication test.

Managed Muse downloads use the official stable-channel manifest and artifact SHA-256 values.
The CLI remains an optional download, outside the OpenBot package. OpenBot does not overwrite
provider account files or run upstream self-updaters against managed installations. Both Pi and
Muse use the existing process confinement boundary. Workspace-only mode fails closed on hosts
without confinement support.

## Protocol compatibility

Team API v7 adds Pi and Muse provider values. Released v1–v6 adapters remain unchanged. Older
clients do not receive providers they cannot decode. Custom agents already named `pi` or `muse`
remain valid; the names are reserved only for new custom-agent creation.

Optional `providers-v5` routes include the new runtimes and write-only provider keys.
`agent-session-settings-v1` adds read, set, reset, and an agent-ID-only invalidation event.
`acp-registry-v1` adds registry administration. `custom-agents-v1` lists, adds, replaces and removes
the host's custom agents with the parsers and change service of the local Settings; the trial start
and the usage answers stay local. Each administrative route checks the host role; clients hide
unsupported controls. MCP-over-ACP transport is outside this change.

## Local context indication

The desktop uses the shared context design from PR #1786. Optional `contextStates` on the local
runtime snapshot carries numeric context use and the latest compaction state. Released Team
adapters omit this field. Remote web and mobile clients retain their current contracts.

The snapshot includes only active personal provider sessions. Reset, session replacement and
provider changes remove the old indication. A provider change publishes a runtime snapshot before
the next turn, so retired counts do not remain on screen. Execution-thread data does not enter
personal chat.

Optional `threadContextStates` carries the same state for the active provider session of each open
side thread, keyed by its `threadId`. The side thread's message box shows it. It is local only, as
`contextStates` is, and `fitRuntimeSnapshot` drops it first. A `handoff` provider cannot replace the
session of a side thread, so its `autoCompactAt` is null there.
Codex uses `tokenUsage.last.totalTokens` and its reported `modelContextWindow`. Claude reads the
SDK `getContextUsage({ detail: "summary" })` result after a turn. This uses the previous response
and local estimates; it avoids full per-category token-count requests. The read runs outside the
stream consumer, has a two-second deadline, and cannot block the next turn. Old or unsupported
reports stay absent. Claude counts carry an estimate flag, which the context ring and popover
display. The same result also gives the category rows. `claude-context-categories.ts` maps the row
names to the fixed `AGENT_CONTEXT_CATEGORIES` ids, moves tool calls and results out of the messages
row with `messageBreakdown`, and puts the rest of the total in `other`. Deferred tool rows, the
free space and the compaction buffer are not in the total, so they are left out. Only the ids and
counts leave the adapter: no row name, file path, tool or server name. Other providers give a
total only, so the popover shows no breakdown for them. Native `status` and `compact_boundary` events drive Claude's compaction notice. Claude's
`post_tokens` counts messages without the system prompt and tools, so its compaction marker omits
the token comparison. Later local estimates do not restore that comparison.

The progress percentage is an estimate based on elapsed time and the preceding compaction duration
in this process. It never proves completion. Terminal provider events control success and failure.
The latest marker and timing are runtime state, not new saved conversation messages. A provider
summary is not copied into this state.

`agent:compact-context` asks for a compaction now, below the threshold too. The popover offers it
when `autoCompactAt` is set, which means that OpenBot compacts the thread (`events`, `request` or
`handoff`). It refuses while a turn, a queued message or a session start needs the session. It is
local only: the Team API has no route, and a joined server's agent shows no ring.
`agent:tasks:compact-context` does the same for one open side thread. It refuses while the thread
has an active turn or delivery, or while its session compacts or waits after a refused start.
