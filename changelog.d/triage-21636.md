### Fixed

- A routine run that ends while a helper still works no longer leaves that helper shown as
  "Working" in the agent's chat. Before, the helper row kept a growing timer until OpenBot
  restarted, although the helper had stopped. OpenBot now also clears the "Waiting for background
  work…" row of any session that it ends itself.
