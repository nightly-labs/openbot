### Fixed

- A channel task no longer stops when OpenCode or Claude Code cannot find the saved session of the
  channel chat. OpenBot now starts a new session and runs the task once more by itself, as it does
  in a direct chat. Before, the task stopped with "failed" until you clicked Continue.
- An agent that gave work to a channel now gets only one note when that task fails, and the note
  tells it that you can continue the task in the channel. Before, the agent got one more note each
  time the task failed again after Continue, and each note told it to send the request again, which
  could start the same work two times. The result still comes back when the task finishes. On a
  joined server, the server must also be on this version.
