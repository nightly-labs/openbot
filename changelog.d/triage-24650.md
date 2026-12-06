### Fixed

- A workflow step or a routine run of an OpenCode agent no longer fails when OpenCode does not open its chat in time. It waits in the queue and starts again later, as for other providers. Before, the step failed at once with "OpenCode did not open this chat in time, so this message did not start. Send the message again." This also applies to servers.
- A message to an OpenCode agent now starts when OpenCode does not finish reading its chat after a background task. OpenBot opens the chat again and sends the message. Before, the message failed after 5 minutes with the same text, and only a second try worked.
