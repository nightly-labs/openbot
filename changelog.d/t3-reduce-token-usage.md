### Changed

- Claude agents now compact a long chat at 200K tokens by default. Before, Claude Code compacted at
  400K on a 1M model. Each step of a long chat reads less context, so long chats use less of your
  usage limit and answer faster. To keep the old size, set Server settings > Providers > Claude >
  Context to "Claude Code default". A size that you set before stays. When the server is a joined
  server, the server must also be on this version.
- Codex, OpenCode, Antigravity, Pi, Inception, DeepSeek and OpenRouter agents now also compact a long
  chat at 200K tokens by default, before they reach the model limit. Each of these providers has its
  own Context size in Server settings > Providers, on desktop, the web client and the mobile app. To
  keep the old behavior for a provider, set its Context to "Model limit". When the server is a joined
  server, the server must also be on this version to show and use these sizes.
- When several task reports of an agent wait while the agent is busy, they now start one turn
  together, not one turn each.
- Agents whose CLI does not load your own skills get a shorter list of them in each step: the folder
  once, and a short description for each skill. With many skills, the last ones show by name only.
- The saved memory line in the instructions of agents that get their memories there no longer
  changes after each save, so these agents keep their prompt cache.

### Fixed

- A long Claude or Pi chat that stays idle for close to an hour is now compacted before its prompt
  cache expires, also when OpenBot already stopped the idle provider CLI. Before, the compaction did
  not run in that case, so the next message wrote the full context to the cache again. The
  compaction now also starts at 100K tokens, not 200K.
- "Compact now" and the compaction before the next message now work on a Claude, Pi or other chat
  whose idle provider CLI OpenBot stopped. Before, only Codex chats resumed the session first.
