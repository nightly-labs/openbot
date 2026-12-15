### Added

- A new "Background compaction" switch in Server Settings > Experimental. When it is on, a Claude or
  Pi agent prepares the summary of a long chat while it works, so the chat does not stop on
  "Compacting context" when it gets too long. Each prepared summary is one more model call. The
  switch is off by default. A joined server must also be on the new version to show it.

### Changed

- An OpenCode agent now compacts a long chat in the same OpenCode session, and it can use the
  summary that OpenCode prepared while it worked. Before, OpenBot started a new session and sent it
  a copy of the chat history. "Compact now" now also works in OpenCode side threads.
