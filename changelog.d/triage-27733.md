### Fixed

- Show "The provider manages automatic compaction." in the Context popover of a Hermes agent. Before,
  it said "This agent does not compact its context.", but Hermes compresses its context by itself.
- Keep a confirm card of a Hermes agent, such as the card to send a bug report, open after 5 minutes.
  Before, the card could close when Hermes stopped waiting for the tool call at its default limit of 300
  seconds. When you set a lower `timeouts.mcp.tool_call` in Hermes, the card still closes at that
  limit.
