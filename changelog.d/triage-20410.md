### Fixed

- A Claude agent now stays on its own model when Claude's safety rules block a message. Before, Claude
  Code could move the rest of the chat to a different model without a note, for example Sonnet for an
  Opus agent. Now the blocked message shows the usual "blocked" error, and you can send it again with
  different words.
