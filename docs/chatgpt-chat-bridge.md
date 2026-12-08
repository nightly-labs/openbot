# ChatGPT Chat Bridge

The Chat Bridge lets a person carry on a chat with ChatGPT by hand while an agent's provider has
reached its usage limit. It adds no new connection to ChatGPT.

## What it does

When the usage-limit card shows for an agent on this computer, it has a **ChatGPT Chat Bridge**
button. The button opens a panel with two steps:

1. **Copy prompt and open ChatGPT.** OpenBot builds a handoff prompt, copies it, and opens
   `https://chatgpt.com/` in the default browser. The person pastes the prompt into ChatGPT.
2. **Add reply to this chat.** The person pastes the ChatGPT reply into the panel. OpenBot sends it
   to the same agent and conversation as a normal message, marked `[Chat Bridge]`.

The handoff prompt holds the agent name, its instruction file, provider and model, workspace path,
the first open task and its progress, the agent memories, the names of attached files, and the
latest finished messages that fit in 60,000 characters. The oldest messages are dropped first.
Secrets are redacted. File contents are not included: attach a file in ChatGPT by hand if needed.

The agent keeps its identity, workspace, task, and conversation, because the reply goes into the
existing conversation. The message waits while the agent's model has no allowance. It runs when the
model is available again, or when the person switches model.

## Switch back to Codex

The Chat Bridge does not change the agent's provider. The agent returns to Codex when the allowance
returns, or when the person uses the existing return option (`usageLimitReturn`).

## Automatic fallback

Use **Backup models** in agent settings for automatic fallback. Choose official free or local
providers there. The usage-limit card sends the held message to the next ready backup model.

## Limits and rules

- OpenBot does not call ChatGPT, read its session, or read its replies. It only opens the site and
  copies text to the clipboard. The person does every send and paste.
- The bridge is for a local server. Remote servers do not show it.
- The panel does not avoid a usage limit. It is a manual way to ask a different service.

## Code

- `src/renderer/src/features/conversation/chat-bridge.ts`: prompt builder and reply framing.
- `src/renderer/src/features/conversation/usage-limit-ask.ts`: reads the local conversation and sends the reply.
- `packages/ui/src/features/conversation/BackupModels.tsx`: `UsageLimitAskCard` and its bridge panel.
- `chatgpt-bridge` external destination: `app-handlers.ts` maps it to a fixed URL.
