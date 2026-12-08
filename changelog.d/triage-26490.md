### Fixed

- Tell an agent when a message that it handed to a teammate did not run. Before, when the teammate's
  provider failed and the message expected no reply, no agent knew, and the work stopped until you
  found it. Now the sending agent gets a note with the reason, and it can send the message again or
  tell you. When you retry such a message in the chat and it fails again, it now shows as failed, not
  as done. On a joined server, the server must also be on the new version.
