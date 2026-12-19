# Suggested next prompt

After a turn completes, the host can ask the provider for the next message that the user will
probably send. The composer shows it as gray text in the empty message field. The idea comes from
T3 Code.

## Host

- `src/backend/agent/prompt-suggestions.ts` keeps one open offer for each provider thread.
  `turn-lifecycle.ts` makes the offer in `#completeTurn` and removes it on `turn/started`.
- The host makes an offer only for a completed turn in the agent's own chat lane, when all the
  deliveries of the turn come from the user. Quiet turns, continuations, tasks, channels, routines
  and the messaging lane get no offer.
- Claude: the Agent SDK option `promptSuggestions: true`. The SDK sends a `prompt_suggestion`
  message after the result. `claude-client.ts` sends it as the `openbot/prompt-suggestion`
  notification for the last completed turn. The SDK sends none on the first turn of a session.
  It also sends none when the prompt cache is cold (more than 10,000 uncached tokens, or about 5
  minutes after the last turn, also after a restart) or when its filter refuses the text (for
  example more than 12 words). So after a pause, the second quick turn is the first with a
  suggestion (checked on Claude Code 2.1.309).
- Codex: the app-server request `thread/sample` with `expectedTurnId` and a fixed prompt
  (`PROMPT_SUGGESTION_SAMPLE_PROMPT`). It does not change the thread history and sends no turn or
  item notifications (checked on Codex 0.174.0). A stale turn gets error `-32600`.
- Pi has no prediction of its own. After the turn, `pi-client.ts` copies the complete lines of the
  session file to a private temporary folder and starts a second Pi on the copy with `--session`.
  It uses the arguments and environment of the live Pi (key and MCP extensions, instructions) and
  the same model and thinking level, so the copy keeps the session ID and the request can use the
  prompt cache of the turn. A guard extension blocks every tool call and each compaction, and the
  copy cancels each extension dialog. The copy answers `PROMPT_SUGGESTION_SAMPLE_PROMPT`. OpenBot
  stops it after 2 minutes and deletes the folder, and deletes folders older than 10 minutes that a
  stopped process left. A session file larger than 32 MB gets no suggestion. Like the live Pi, the
  copy connects the MCP servers of the agent and loads the user's Pi extensions, so their start and
  session hooks run again. This keeps the prompt cache (decided by the developer on 2026-12-15).
  The live session file does not change.
- ACP agents: with the switch on when the agent process starts, `initialize` sends
  `clientCapabilities.session.promptSuggestions: {}`. The agent can then send the unstable session
  update `prompt_suggestions_update`. `acp-client.ts` reads it before the ACP SDK (version 1.9.0
  does not know it and would refuse it), takes the first suggestion that has only text blocks, and
  sends it as `openbot/prompt-suggestion` for the running or last turn of the session. No known
  agent sends it yet (`claude-agent-acp` 0.117.1 does not, as T3 Code found).
- One sample runs for each thread. A new turn or a newer sample stops the older one
  (`PromptSuggestions.sample`), which also stops a Pi copy.
- The host masks the text with the chat text mask (`redactPostText` and the saved secret values),
  and drops a text with no letter or digit or a text longer than 500 characters. It also drops a
  text with letters of a script (for example Han, Cyrillic or Arabic) that the last 5 user messages
  of the chat do not use (#32858). Latin always passes, Han, Hiragana and Katakana count as one
  script, and a chat whose user messages have no letter skips this check. Then it emits the
  AgentEvent `prompt-suggestion` with the public thread ID.
- Each suggestion is one more short model request on the same provider account. Most of its input
  comes from the prompt cache.

## Setting

One switch for each server, on by default. Only an admin can change it
(`src/main/prompt-suggestions-preference-store.ts`, `host-admin:*-prompt-suggestions`). A Claude
session always starts with `promptSuggestions: true`. Before each turn, `claude-client.ts` sets the
flag setting `promptSuggestionEnabled` with `applyFlagSettings` when the switch changed: `false` when
off, and `null` when on, so a `promptSuggestionEnabled: false` in the user's own Claude settings still
applies. A change thus applies to a running session at its next turn. An ACP agent gets the switch
only when its process starts. The host checks the switch again before it emits, so "off" also stops
a suggestion that is already on its way.

## Team API

The optional capability `prompt-suggestion-v1` (protocol 10) gates the `prompt-suggestion` event
and the admin routes `/v1/admin/host/prompt-suggestions` and `/v1/admin/host/prompt-suggestions/update`.
A client that does not send the capability gets no event. A member who cannot see the agent gets no
event.

## Clients

- Desktop and web client: `ComposerEditor` shows the text with a Tab key chip. Tab, the right
  arrow key or a click on the chip puts it in the field. Escape removes it for that turn. The renderer shows a suggestion
  only for the last completed turn of the agent's main thread
  (`src/renderer/src/features/conversation/prompt-suggestions.ts`).
- Mobile: the chat composer shows the text in place of the placeholder. A space as the first
  character puts it in the field. The phone keeps it in memory only.

## Tests

- `scripts/claude-prompt-suggestion-smoke.ts`: two real Claude sessions. One starts with the switch
  off and turns it on, the other starts on and turns it off. It checks that the CLI makes no
  suggestion while the switch is off and that a suggestion comes for the last turn while it is on.
- `scripts/claude-prompt-suggestion-e2e.ts`: the agent service with a stand-in Claude CLI: masking,
  the flag changes in a running session, the host drop while off, and no suggestion for a turn from
  another agent.
- `scripts/pi-prompt-suggestion-e2e.ts`: the agent service with a stand-in Pi: the copy keeps the
  session ID and the live arguments, a reply with no words is dropped, a new turn stops a slow copy,
  no copy starts while the switch is off, and each copy folder is deleted.
- `scripts/acp-prompt-suggestion-e2e.ts`: the agent service with a stand-in OpenCode: the capability
  follows the switch, a suggestion before and after the prompt answer, the first text-only
  suggestion, and the host drop while off.
- `scripts/team-api-routes-e2e.ts`: the admin routes and the capability.
