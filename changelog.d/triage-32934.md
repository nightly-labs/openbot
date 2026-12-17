### Fixed

- Compact now on an OpenCode chat that was already compacted no longer shows "Compacting this chat failed", and two clicks no longer stop automatic compaction. Before, OpenBot counted OpenCode's "nothing to compact" answer as a failed compaction. When the chat is almost full and OpenCode still cannot compact it, OpenBot now says that the chat does not fit in the model's context window.
