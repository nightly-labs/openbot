### Fixed

- Wait for the background commands of a Muse agent before OpenBot restarts for an update, and show
  "Waiting for background work…" in the chat while they run. Before, the update stopped the command
  with no notice in the chat, and OpenBot could also stop an idle Muse process while it ran a command.
- For an agent on a joined server, the server must also be on this version.
