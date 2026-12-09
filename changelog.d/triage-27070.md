### Fixed

- When an agent made its chat shorter during a turn (it compacted the context) and then ended the
  turn with no answer, OpenBot showed nothing, and the agent stopped. Now the chat shows that the
  agent ended the turn with no answer, and a backup model runs the message again when you set one.
  A `/compact` that you type still ends quietly. On a joined server, the server must also be on the
  new version.
