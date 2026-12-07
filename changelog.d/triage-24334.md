### Fixed

- Keep a Grok turn open while Grok compacts a long chat, and show "Compacting context" during that
  time. Before, a slow compaction ended the turn after 12 minutes with "Grok stopped responding", so
  routines that run each hour on a Grok agent failed with no result.
