### Fixed

- A thread or chat that already has the agent's answer no longer fails when a teammate's result
  comes later and the agent has nothing to add. Before, the agent got an error when it tried to end
  that turn quietly, ran the turn one more time, and then the thread showed "The thread failed" with
  "ChatGPT received the results from its teammates, then ended the turn with no answer. Ask the
  agent to continue." A result that comes before any answer still runs once more and shows that
  error when the agent gives no answer. On a joined server, the server must also be on this version.
