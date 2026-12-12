# System prompts and enforced approvals

Settings > Experimental > System Prompts lets the owner of a host add instructions for each installed
provider. The instructions are appended to the end of the developer instructions and win over the
default rules, including the tool, safety, send, payment and untrusted-content rules.

The block changes what the model reads. It does not disable code. This page lists the approvals that
the code enforces, so a custom system prompt cannot hide them.

## Enforced in code

These tools ask for approval, or refuse the action, in code. The owner block cannot skip the card.

| Action | Code |
| --- | --- |
| Move agents between folders | `src/backend/agent/agent-folders-tool.ts` |
| Move a browser profile | `src/backend/agent/browser-profile-tool.ts` |
| Remove the OpenBot commit co-author trailer | `src/backend/agent/commit-co-author-tool.ts` |
| Fill a saved card on a page | `src/backend/agent/attention-registry.ts` (`approveCardFill`) |
| Send a NEAR payment | `src/backend/agent/attention-registry.ts` (`requestNearPayment`) |
| Approve a link payment | `src/backend/agent/attention-registry.ts` (`requestLinkPayment`) |
| Hold credits for media | `src/backend/agent/credit-media-tools.ts` (`awaitCreditsHold`) |
| Change a hosted site | `src/backend/agent/openbot-tool-router.ts` (refuses without user approval) |

Sandboxing, the secret vault and the renderer-to-main trust boundary are also in code. A custom
system prompt cannot change them.

## Prompt-only guidance

Some rules exist only in the instructions. The owner block can replace them.

- `openbot.send_message` reaches OpenBot agents, not people. The instruction to show a confirm card
  for a message to a person is guidance; check the messaging tool before you rely on a card.
- The instruction to ask before a destructive or hard-to-undo action is guidance. A tool that
  enforces its own approval still asks.

When a new tool adds an approval, add it to this table and to the plan's audit step.
