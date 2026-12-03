### Fixed

- The agent chat no longer keeps a "Waiting for background work…" row, or a helper that shows as
  running, after OpenBot ends the agent's session. Before, this happened when a routine run ended
  while a helper still worked, or when you cleared the context while a slow command or a helper
  still ran. The row or the helper stayed with a growing timer until OpenBot restarted.
